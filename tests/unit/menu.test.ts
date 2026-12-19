import { expect, test } from "vitest";
import raw from "../../data/restaurant/menu.json";
import policies from "../../data/restaurant/policies.json";
import { menu } from "../../src/lib/menu/load";
import { resolve } from "../../src/lib/menu/resolve";
import { menuSchema, policiesSchema } from "../../src/lib/menu/schema";

test("record overrides and inheritance survive conversion to integer cents", () => {
  for (const row of menu.items) {
    const original = raw.items.find(i => i.id === row.id)!;
    expect(row.status).toBe(original.status ?? raw.meta.default_status);
    expect(row.source).toBe(original.source ?? raw.meta.default_source);
    if (row.type === "simple") {
      for (const variant of row.variants) expect(variant.status).toBe(row.status);
    } else {
      for (const [key,value] of Object.entries(original.prices!))
        expect(row.prices[key]).toBe(value === null ? null : Math.round(value * 100));
    }
  }
  expect(menu.pricing_rules.topping_price.premium.source).toBe(raw.meta.default_source);
  expect(menu).not.toHaveProperty("_sizes_note");
});

test("broken references, duplicate ids, fractional cents and unsafe wording fail validation", () => {
  const copy = structuredClone(raw);
  copy.items[0].components![0].ingredient = "missing";
  copy.sizes.push(copy.sizes[0]);
  copy.items[0].prices!["7in"] = 0.001;
  const parsed = menuSchema.safeParse(copy);
  expect(parsed.success).toBe(false);
  expect(parsed.error?.issues.map(i => i.path.join("."))).toEqual(expect.arrayContaining([
    "items.0.components.0.ingredient", "items.0.prices.7in", "sizes." + raw.sizes.length + ".id",
  ]));
  const bad = structuredClone(policies);
  bad.notices.allergy_general.say = "guaranteed";
  expect(policiesSchema.safeParse(bad).success).toBe(false);
});

test.each([
  ["size","large","14in"],["size","large 12-inch","12in"],
  ["item","CRABBY BILL’S","crabby_bills"],["item","crabby bills","crabby_bills"],
  ["ingredient","olives","black_olives"],["ingredient","mushroms","mushrooms"],
  ["ingredient","pineapples","pineapple"],
] as const)("resolve %s %s", (kind,query,id) => {
  expect(resolve(menu,kind,query)).toEqual({kind:"match",id});
});

test("small is ambiguous and calzones are absent", () => {
  expect(resolve(menu,"size","small")).toEqual({kind:"ambiguous",options:["7in","10in"]});
  expect(resolve(menu,"item","calzone").kind).toBe("not_found");
});

test("a choice label cannot refer to a different ingredient outside its group", () => {
  const copy = structuredClone(raw);
  const item = copy.items.find(i=>i.choice_groups?.length)!;
  const group = item.choice_groups![0];
  Object.assign(group,{labels:{unknown:"Unknown"}});
  expect(menuSchema.safeParse(copy).success).toBe(false);
});

test("all policy notices avoid assurances", () => {
  for (const notice of Object.values(menu.policies.notices))
    expect(notice.say).not.toMatch(/allergen-free|nut-free|safe for|guaranteed/i);
});
