import { z } from "zod";

const word = z.string().trim().min(1);
const list = z.array(word);
const id = word.regex(/^[a-z0-9_]+$/);
const status = z.enum(["verified", "online_menu_unverified", "stale_2019_menu", "inferred_unverified", "synthetic_demo"]);
export type Status = z.infer<typeof status>;
const fact = { status: status.optional(), source: id.optional() };
const named = { ...fact, id, name: word, aliases: list.default([]) };
const positive = z.int().positive();
const money = z.number().nonnegative()
  .refine(n => Number.isSafeInteger(Math.round(n * 100)) && Math.round(n * 100) / 100 === n,
    "Use a dollar amount with at most two decimal places")
  .transform(n => Math.round(n * 100)).nullable();

function unique<T extends z.ZodType<{ id: string }>>(schema: T) {
  return z.array(schema).superRefine((rows, ctx) => {
    const seen = new Set<string>();
    rows.forEach(({ id }, i) => {
      if (seen.has(id)) ctx.addIssue({ code: "custom", path: [i, "id"], message: "Duplicate id " + id });
      seen.add(id);
    });
  });
}

// Notes may also appear inside a size-to-price map.
function withoutNotes(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutNotes);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value)
    .filter(([key]) => key !== "note" && !key.startsWith("_"))
    .map(([key, v]) => [key, withoutNotes(v)]));
}

const option = z.strictObject({
  ...named, name: word.optional(), default: z.boolean().optional(),
  upcharge: z.union([money, z.literal("premium_topping_rate"), z.record(id, money)]),
  allowed_sizes: list.optional(), customer_notice: id.optional(), replaces_default: z.boolean().optional(),
});
const options = unique(option).refine(rows => rows.filter(r => r.default).length === 1, "Choose exactly one default");
const ingredient = z.strictObject({
  ...named, kind: z.enum(["topping", "sauce", "cheese", "dough", "finish"]),
  topping_tier: z.enum(["regular", "premium"]).nullish(), byo_available: z.boolean().optional(),
  allergen_hints: list.default([]),
});
// A side or an upgrade belongs to a dish. It is not a new pizza topping.
const itemOptionGroup = z.strictObject({
  ...fact, id, prompt: word, required: z.boolean(),
  options: unique(z.strictObject({
    ...named, upcharge: money, counts_as_pizza: z.boolean().optional(),
  })).min(1),
});
const common = {
  ...named, category: id, description: word.optional(), tags: list.default([]),
  choice_groups: unique(z.strictObject({
    ...fact, id, prompt: word, options: list.min(1), labels: z.record(id, word).optional(), required: z.boolean(),
  })).default([]),
};
const item = z.discriminatedUnion("type", [
  z.strictObject({ ...common, type: z.literal("simple"),
    counts_as_pizza: z.boolean().optional(),
    option_groups: unique(z.strictObject({ id, included: z.array(id).default([]) })).default([]),
    variants: unique(z.strictObject({ ...named, price: money })).min(1) }),
  z.strictObject({ ...common, type: z.enum(["byo_pizza", "specialty_pizza"]),
    prices: z.record(id, money),
    components: z.array(z.strictObject({ ...fact, ingredient: id, removable: z.boolean().default(true),
      amount: z.enum(["normal", "double"]).default("normal") })),
    optional_adds: z.array(z.strictObject({ ...fact, ingredient: id, price: money })).default([]),
  }),
]);

// Separate rate metadata from the variable size keys.
const rates = z.object(fact).catchall(money).transform(({ status, source, ...prices }) =>
  ({ status, source, prices: prices as Record<string, number | null> }));
const menu = z.strictObject({
  meta: z.strictObject({
    restaurant_name: word, location_label: word, data_version: word, currency: z.literal("USD"),
    default_status: status, default_source: id, notice: word,
    sources: unique(z.strictObject({ id, description: word, date: word, status })),
  }),
  sizes: unique(z.strictObject({ ...fact, id, label: word, inches: positive, slices: positive, aliases: list })).min(1),
  ingredients: unique(ingredient),
  pizza_options: z.strictObject({ ...fact, dough: options, style: options, sauce: options, cheese: options }),
  pricing_rules: z.strictObject({
    ...fact,
    topping_price: z.strictObject({ ...fact, regular: rates, premium: rates }),
    double_topping: z.strictObject({ ...fact, charge_as_toppings: positive }),
    half_and_half: z.strictObject({ ...fact, allowed_sizes: list, surcharge: money }),
    specialty_halves: z.strictObject({
      status, source: id, pairing: z.literal("any_two"), sizes: z.literal("all"),
      price: z.literal("average_round_up_per_pizza"),
    }),
    half_topping_charge: z.strictObject({ ...fact, fraction: z.number().min(0).max(1) }),
    specialty_add_topping: z.strictObject({ ...fact, rate: z.enum(["topping_price_by_tier", "regular_topping_price"]) }),
    specialty_remove_ingredient: z.strictObject({ ...fact, discount: money }),
    tax: z.strictObject({ ...fact, rate: z.number().min(0).max(1)
      .refine(rate => Math.round(rate * 10000) / 10000 === rate, "Use at most four decimal places").nullable() }),
  }),
  categories: unique(z.strictObject({ ...named, kind: word })),
  item_options: unique(itemOptionGroup),
  items: unique(item).min(1),
});

export const optionKinds = ["dough", "style", "sauce", "cheese"] as const;
export type OptionKind = typeof optionKinds[number];

export const menuSchema = z.preprocess(withoutNotes, menu.superRefine((m, ctx) => {
  type Path = (string | number)[];
  function check(valid: boolean, path: Path, message: string) {
    if (!valid) ctx.addIssue({ code: "custom", path, message });
  }
  const sizes = m.sizes.map(s => s.id);
  const ingredients = m.ingredients.map(s => s.id);
  function allowed(ids: string[], path: Path) {
    ids.forEach((s,i) => check(sizes.includes(s), [...path,i], "Unknown size " + s));
  }
  function prices(table: Record<string, unknown>, path: Path) {
    allowed(Object.keys(table), path);
    for (const size of sizes) check(Object.hasOwn(table, size), [...path,size], "Missing price, use null if unknown");
  }
  const rules = m.pricing_rules;
  for (const tier of ["regular","premium"] as const)
    prices(rules.topping_price[tier].prices, ["pricing_rules","topping_price",tier]);
  allowed(rules.half_and_half.allowed_sizes, ["pricing_rules","half_and_half","allowed_sizes"]);
  for (const k of optionKinds) m.pizza_options[k].forEach((o,i) => {
    const path = ["pizza_options",k,i];
    allowed(o.allowed_sizes ?? [], [...path,"allowed_sizes"]);
    if (o.upcharge && typeof o.upcharge === "object") allowed(Object.keys(o.upcharge), [...path,"upcharge"]);
    if (k === "sauce" || k === "cheese")
      check(m.ingredients.some(r => r.id === o.id && r.kind === k), [...path,"id"], "Unknown " + k);
    else check(!!o.name, [...path,"name"], "Missing option name");
  });
  m.items.forEach((row,i) => {
    const path = ["items",i];
    check(m.categories.some(c => c.id === row.category), [...path,"category"], "Unknown category");
    row.choice_groups.forEach((group,j) => {
      group.options.forEach((v,n) =>
        check(ingredients.includes(v), [...path,"choice_groups",j,"options",n], "Unknown ingredient " + v));
      for (const key of Object.keys(group.labels ?? {}))
        check(group.options.includes(key), [...path,"choice_groups",j,"labels",key], "Label for an unknown choice");
    });
    if (row.type === "simple") {
      check(!row.choice_groups.length, [...path,"choice_groups"], "Use option_groups for simple items");
      row.option_groups.forEach((ref,j) => {
        const group = m.item_options.find(g => g.id === ref.id);
        const groupPath = [...path,"option_groups",j];
        check(!!group, [...groupPath,"id"], "Unknown option group " + ref.id);
        ref.included.forEach((value,n) => check(!!group?.options.some(o => o.id === value),
          [...groupPath,"included",n], "Unknown included option " + value));
      });
      return;
    }
    prices(row.prices, [...path,"prices"]);
    for (const key of ["components","optional_adds"] as const)
      row[key].forEach((c,j) => check(ingredients.includes(c.ingredient), [...path,key,j,"ingredient"], "Unknown ingredient"));
  });
  function sources(value: unknown, path: Path) {
    if (!value || typeof value !== "object") return;
    for (const [k,v] of Object.entries(value)) {
      if (v !== undefined && (k === "source" || k === "default_source"))
        check(m.meta.sources.some(s => s.id === v), [...path,k], "Unknown source");
      else sources(v,[...path,k]);
    }
  }
  sources(m, []);
}));

const speech = word.refine(s => !/allergen-free|nut-free|safe for|guaranteed/i.test(s), "Remove safety assurance");
const notice = z.strictObject({ ...fact, status, say: speech, basis: word.optional() });
const handoff = z.strictObject({ ...fact, handled_by_ai: z.literal(false), say: speech });
export const policiesSchema = z.preprocess(withoutNotes, z.strictObject({
  meta: z.strictObject({ data_version: word, notice: word }),
  business: z.strictObject({ ...fact, status, name: word, address: word, hours: z.strictObject({ ...fact, text: word }) }),
  ordering: z.strictObject({
    ...fact, status, order_types_in_demo: z.tuple([z.literal("pickup")]),
    delivery: handoff, payment: handoff, pickup_time_quote: handoff,
    specials_and_coupons: z.strictObject({ ...fact, applied_by_ai: z.literal(false), say: speech }),
    max_pizzas_per_ai_order: z.strictObject({ ...fact, value: positive, say: speech }),
    required_customer_info: z.tuple([z.literal("first_name"), z.literal("callback_phone")]),
  }),
  notices: z.strictObject({ allergy_general: notice, gf_not_allergen_safe: notice, vegan_partial_only: notice,
    price_pending: notice, ai_disclosure: notice, order_sent: notice }).catchall(notice),
  escalation_triggers: z.strictObject({ ...fact, status, allergy_keywords: list.min(1), staff_request_keywords: list.min(1) }),
}));

export type Menu = z.infer<typeof menuSchema> & { policies: z.infer<typeof policiesSchema> };
export type Item = Menu["items"][number];

