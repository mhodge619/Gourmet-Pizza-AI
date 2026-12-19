import { expect, test } from "vitest";
import { consoleMenu } from "../../src/app/dev/tools/catalog";
import { add_item } from "../../src/lib/agent-tools/add_item";
import { add_pizza } from "../../src/lib/agent-tools/add_pizza";
import { emptyCart } from "../../src/lib/cart/cart";
import { initialKitchen } from "../../src/lib/kitchen/state";
import { menu } from "../../src/lib/menu/load";
import { itemGroups } from "../../src/lib/menu/choices";

const items = consoleMenu(menu);

// A single category can exercise over 500 combinations on a slower laptop.
test.each(menu.categories)("$name — every picker portion and choice works through the tools", { timeout: 20_000 }, category => {
  const rows = items.filter(row => row.category === category.name);
  expect(rows.map(row => row.id).sort()).toEqual(menu.items.filter(i => i.category === category.id).map(i => i.id).sort());
  for (const row of rows) {
    const item = menu.items.find(i => i.id === row.id)!;
    const groups = itemGroups(menu,item);
    // Try every option of every group, filling the other required groups with their first option.
    const tries: string[][] = [[]];
    groups.forEach((group,g) => group.options.forEach(option => tries.push(groups.flatMap((other,o) =>
      o === g ? [option.name] : other.required && !other.default ? [other.options[0].name] : []))));
    for (const answers of tries) for (const portion of row.portions) {
      const name = answers.length ? row.name + " (" + answers.join(", ") + ")" : row.name;
      const draft = { sessionId:"menu-check", kitchen:initialKitchen, reviewed:false, cart:emptyCart() };
      const result = row.simple
        ? add_item(draft,{item:name,variant:portion.id},()=>"unused")
        : add_pizza(draft,{item:name,size:portion.id},()=>"unused");
      const incomplete = groups.some(g => g.required && !g.default && !answers.length);
      if (incomplete) { expect(result.error?.code,name).toBe("MISSING_REQUIRED"); continue; }
      expect(result.error,name + " " + portion.label).toBeNull();
      expect(result.line?.item_id).toBe(row.id);
      const options = Object.entries(result.line!.choices).map(([g,id]) => groups.find(x => x.id === g)!.options.find(o => o.id === id)!);
      const extra = options.reduce((n,o) => n + (o.cents ?? 0),0);
      expect(result.line?.price.total,name).toBe(portion.price! + extra);
      expect(result.line?.price.price_pending,name).toBe(options.some(o => o.cents === null));
      for (const answer of answers) expect(result.description?.toLowerCase()).toContain(answer.toLowerCase());
    }
  }
});

test("an incomplete recipe answer is clarified even if it matches a generic ingredient name", () => {
  const item = menu.items.find(i => i.choice_groups.some(g=>g.id==="protein"))!;
  const group = item.choice_groups[0];
  const short = menu.ingredients.find(i=>group.labels?.[i.id])!;
  const draft = { sessionId:"choice", kitchen:initialKitchen, reviewed:false, cart:emptyCart() };
  const result = add_pizza(draft,{item:item.name+" ("+short.name+")",size:menu.sizes[0].id},()=>"unused");
  expect(result.error?.code).toBe("MISSING_REQUIRED");
  expect(draft.cart.lines).toHaveLength(0);
});
