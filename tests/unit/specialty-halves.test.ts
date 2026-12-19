import { expect, test } from "vitest";
import { addPizza, emptyCart, updateLine, flagForStaff } from "../../src/lib/cart/cart";
import { menu } from "../../src/lib/menu/load";
import { priceLine } from "../../src/lib/pricing/price";
import { lineDetails, ticketLabels } from "../../src/app/dashboard/labels";

const pizzas = menu.items.filter(i => i.type !== "simple").filter(i => i.type === "specialty_pizza");
const item = "half Ay Chihuahua and half Balboa Island";
const size = "large";

test("all specialty pairs in every size average both prices and round once before quantity", () => {
  let odd = 0;
  for (const s of menu.sizes) for (const [index,a] of pizzas.entries()) {
    for (const b of pizzas.slice(index+1)) {
      const price = priceLine({ line_id:"L1", item_id:a.id, second_half:{item_id:b.id, choices:{}},
        size_id:s.id, choices:{}, notes:"", add:[], remove:[], quantity:2 },menu);
      const left = a.prices[s.id], right = b.prices[s.id];
      if (left === null || right === null) {
        expect(price.price_pending).toBe(true);
      } else {
        const sum = left + right;
        odd += sum % 2;
        expect(price.total).toBe(sum + sum % 2);
      }
    }
  }
  expect(odd).toBeGreaterThan(0);
});

test("each specialty resolves by menu name on either side, including recipe choices", () => {
  const labels = ticketLabels(menu);
  const name = (p: typeof pizzas[number]) => p.name + p.choice_groups.map(g =>
    " (" + menu.ingredients.find(i=>i.id===g.options[0])!.name + ")").join("");
  for (const [index,p] of pizzas.entries()) {
    const q = pizzas[(index+1)%pizzas.length];
    const {result} = addPizza(emptyCart(),{item:"half "+name(p)+", half "+name(q),size},menu);
    expect(result.error,p.name).toBeNull();
    expect(result.readback).toContain(q.name);
    expect(lineDetails(result.line!,labels).title).toBe("Left: "+p.name+" / Right: "+q.name);
  }
});

test("one pizza survives resizing and quantity changes without losing the second recipe", () => {
  const {cart} = addPizza(emptyCart(),{item:"half Ay Chihuaha half Balboa Island",size},menu);
  expect(cart.lines).toHaveLength(1);
  for (const s of menu.sizes) {
    const {result} = updateLine(cart,{line_id:"L1",size:s.id,quantity:2},menu);
    expect(result.readback).toContain(item);
    expect(result.line?.second_half?.item_id).toBe("balboa_island");
    expect(result.line?.size_id).toBe(s.id);
  }
  expect(addPizza(emptyCart(),{item:"half Ay Chihuahua half unknown",size},menu).cart.lines).toHaveLength(0);
});

test("missing recipe answers prompt without adding a partial order", () => {
  const required = pizzas.filter(i=>i.choice_groups.some(g=>g.required));
  for (const p of required) {
    const {result} = addPizza(emptyCart(),{item:"half Balboa Island half "+p.name,size},menu);
    expect(result.error?.code).toBe("MISSING_REQUIRED");
    expect(result.say).toContain(p.name);
    expect(result.lines).toHaveLength(0);
  }
});

test("unknown half stays pending and allergy checks include the second recipe", () => {
  const copy = structuredClone(menu);
  const second = copy.items.find(i=>i.id==="balboa_island")!;
  if (second.type === "simple") throw Error("Expected pizza");
  for (const key of Object.keys(second.prices)) second.prices[key] = null;
  const {cart,result} = addPizza(emptyCart(),{item,size},copy);
  expect(result.price_pending).toBe(true);
  expect(result.subtotal).toBeNull();
  const ingredient = copy.ingredients.find(i=>i.id===second.components[0].ingredient)!;
  ingredient.allergen_hints = ["testhint"];
  const flagged = flagForStaff(cart,{category:"allergy",details:"testhint"},copy);
  expect(flagged.result.say).toContain(ingredient.name);
});
