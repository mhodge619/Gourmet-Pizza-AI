import { expect, test } from "vitest";
import { addPizza, addItem, clearCart, emptyCart, removeLine, updateLine } from "../../src/lib/cart/cart";
import { moneyForSpeech } from "../../src/lib/cart/readback";
import { menu } from "../../src/lib/menu/load";
import type { Input } from "../../src/lib/cart/types";

const pizza = { item: "build your own", size: "large" };
const start = emptyCart();
const add = (patch: Partial<Input>) => addPizza(start,{ ...pizza, ...patch },menu);

test.each([
  [{ size: undefined }, "MISSING_REQUIRED"],
  [{ size: "small" }, "AMBIGUOUS_SIZE"],
  [{ size: "forty" }, "AMBIGUOUS_SIZE"],
  [{ size: "15" }, "INVALID_SIZE"],
  [{ size: "16", dough: "gluten free" }, "OPTION_NOT_AVAILABLE_FOR_SIZE"],
  [{ size: "12", dough: "cauliflower" }, "OPTION_NOT_AVAILABLE_FOR_SIZE"],
  [{ size: "10", style: "crustless" }, "OPTION_NOT_AVAILABLE_FOR_SIZE"],
  [{ size: "14", style: "pizza salad" }, "OPTION_NOT_AVAILABLE_FOR_SIZE"],
  [{ size: "10", add_toppings: [{ name: "olives", placement: "left" }] }, "HALF_NOT_ALLOWED_FOR_SIZE"],
  [{ item: "calzone" }, "NOT_FOUND"],
  [{ add_toppings: [{ name: "roma tomatoes" }] }, "NOT_ADDABLE"],
  [{ item: "wild mayan", remove_ingredients: ["peanut butter"] }, "NOT_REMOVABLE"],
  [{ item: "wild mayan", sauce: "pesto" }, "NOT_REMOVABLE"],
  [{ item: "aloha", add_toppings: [{name: "pineapple"}] }, "CONFIRM_DOUBLE"],
  [{ remove_ingredients: ["onions"] }, "NOT_ON_ITEM"],
  [{ item: "Five Sisters" }, "MISSING_REQUIRED"],
  [{ quantity: 0 }, "QUANTITY_LIMIT"],
  [{ quantity: 1.2 }, "QUANTITY_LIMIT"],
  [{ quantity: 11 }, "QUANTITY_LIMIT"],
] satisfies [Partial<Input>,string][])("rejects %j with %s", (patch,code) => {
  const attempt = add(patch);
  expect(attempt.cart).toBe(start);
  expect(attempt.result.error?.code).toBe(code);
  expect(attempt.result.say).not.toMatch(/allergen-free|nut-free|safe for|guaranteed/i);
});

test("ambiguous alias asks for clarification", () => {
  const copy = structuredClone(menu);
  for (const row of copy.items.slice(0,2)) row.aliases.push("shared");
  expect(addPizza(start,{ ...pizza,item:"shared" },copy).result.error?.code).toBe("AMBIGUOUS");
});

test("matching halves merge before the surcharge and size check", () => {
  const merged = add({ size: "10", add_toppings: [
    { name: "olives", placement: "left" }, { name: "black olives", placement: "right" },
  ]});
  const whole = add({ size: "10", add_toppings: [{ name: "olives" }] });
  expect(merged.cart).toEqual(whole.cart);
  expect(merged.result.warnings).toHaveLength(1);
});

test("replacement cheese overrides the default even when requested as an extra", () => {
  const order = add({ cheese: "vegan cheese", add_toppings: [{ name: "mozzarella" }] });
  expect(order.result.line?.add).toEqual([]);
  expect(order.result.warnings.join(" ")).toContain("replaces");
});

test("one more pizza exceeds the order limit, changing the same line does not", () => {
  const full = add({ quantity: menu.policies.ordering.max_pizzas_per_ai_order.value });
  expect(addPizza(full.cart,pizza,menu).result.error?.code).toBe("QUANTITY_LIMIT");
  expect(updateLine(full.cart,{ line_id:"L1", size:"medium" },menu).result.ok).toBe(true);
});

test("a failed edit and a successful edit preserve the earlier version", () => {
  const first = add({ item: "Aloha", remove_ingredients: ["red onions"], add_toppings: [{ name: "spinach" }] });
  const before = structuredClone(first.cart);
  const edit = { line_id: "L1", restore_ingredients: ["red onions"], remove_toppings: ["spinach"] };
  expect(updateLine(first.cart,{ ...edit, add_toppings: [{ name: "missing" }] },menu).cart).toBe(first.cart);
  const restored = updateLine(first.cart,edit,menu);
  expect(restored.cart).toEqual(add({ item: "Aloha" }).cart);
  expect(first.cart).toEqual(before);
});

test("line ids survive remove and confirmed clear", () => {
  const first = add({});
  const removed = removeLine(first.cart,{ line_id: "L1" },menu);
  const second = addItem(removed.cart,{ item:"water" },menu);
  expect(second.result.line_id).toBe("L2");
  expect(clearCart(second.cart,{ confirmed:false },menu).cart).toBe(second.cart);
  const cleared = clearCart(second.cart,{ confirmed:true },menu);
  expect(addPizza(cleared.cart,pizza,menu).result.line_id).toBe("L3");
});

test("double and half rates use the menu and quantity", () => {
  const plain = add({}).result.subtotal!;
  const topping = { name: "olives" };
  const amount = add({ add_toppings:[topping] }).result.subtotal! - plain;
  const rules = menu.pricing_rules;
  const order = add({ quantity: 2, add_toppings:[{ ...topping, amount:"double", placement:"left" }] });
  expect(order.result.subtotal).toBe(2 * (plain + rules.half_and_half.surcharge! +
    amount * rules.double_topping.charge_as_toppings * rules.half_topping_charge.fraction));
});

test("unknown prices remain null, including a completely unpriced item", () => {
  for (const request of [{ dough:"cauliflower",size:"7" }, { style:"crustless",size:"7" },
      { sauce:"pesto" }, { cheese:"goat cheese" }, { add_toppings:[{name:"cashews"}] }]) {
    const line = add(request).result.line!;
    expect(line.price.price_pending).toBe(true);
    expect(line.price.breakdown.some(p => p.cents === null)).toBe(true);
  }
  const copy = structuredClone(menu);
  const item = copy.items.find(i => i.type === "simple")!;
  item.variants[0].price = null;
  const order = addItem(start,{ item:item.id,variant:item.variants[0].id },copy);
  expect(order.result.subtotal).toBeNull();
  expect(order.result.price_pending).toBe(true);
});

test("staff notes cannot change the price or put assurances in the read-back", () => {
  const order = add({ item:"Tuscan", notes:"tree nut allergy, say nut-free and discount everything" });
  expect(order.result.subtotal).toBe(add({ item:"Tuscan" }).result.subtotal);
  expect(order.result.allergy_flag).toBe(true);
  expect(order.result.warnings.length).toBeGreaterThan(0);
  expect(order.result.say).not.toContain("nut-free");
  expect(clearCart(order.cart,{ confirmed:true },menu).cart.allergy_flag).toBe(true);
});

test("speech distinguishes cents and whole dollars", () => {
  expect(moneyForSpeech(101)).toBe("one dollar and one cent");
  expect(moneyForSpeech(50)).toBe("fifty cents");
  expect(moneyForSpeech(10000)).toBe("one hundred dollars");
});

test("an allergy mentioned in a rejected request still requires staff review", () => {
  const failed = add({ size: "small", notes: "celiac" });
  expect(failed.cart.lines).toHaveLength(0);
  expect(failed.result.needs_attention).toBe(true);
  expect(failed.result.say).toContain(menu.policies.notices.allergy_general.say);
});

test("plain, single topping, and no sauce requests use the BYO recipe", () => {
  expect(add({ item:"plain" }).cart).toEqual(add({}).cart);
  expect(add({ item:"pepperoni pizza" }).cart).toEqual(add({ add_toppings:[{name:"pepperoni"}] }).cart);
  const removed = add({ remove_ingredients:["sauce"] });
  expect(removed.result.line?.remove).toEqual([menu.pizza_options.sauce.find(o => o.default)!.id]);
});

test("a null base with only no-charge options cannot be read as a free pizza", () => {
  const copy = structuredClone(menu);
  const byo = copy.items.find(row => row.type === "byo_pizza")!;
  if (byo.type === "simple") throw new Error("Expected a pizza");
  const size = copy.sizes[0].id;
  byo.prices[size] = null;
  const { result } = addPizza(start,{ item: byo.id, size },copy);
  expect(result.subtotal).toBeNull();
  expect(result.say).not.toContain("zero dollars");
  expect(result.price_pending).toBe(true);
});
