import { expect, test } from "vitest";
import { addItem, addPizza, emptyCart, flagForStaff, summarize, updateLine } from "../../src/lib/cart/cart";
import type { Cart, Topping } from "../../src/lib/cart/types";
import { menu } from "../../src/lib/menu/load";
import { resolve } from "../../src/lib/menu/resolve";

function check(cart: Cart, totals: number[], subtotal: number) {
  const summary = summarize(cart,menu);
  expect(summary.lines.map(l => l.price.total)).toEqual(totals);
  expect(summary.subtotal).toBe(subtotal);
  expect(summary.say).not.toMatch(/allergen-free|nut-free|safe for|guaranteed/i);
  for (const {price} of cart.lines) {
    const known = price.breakdown.flatMap(p => p.cents === null ? [] : [p.cents]);
    expect(known.every(Number.isSafeInteger)).toBe(true);
    expect(known.reduce((a,b) => a+b)).toBe(price.total);
  }
  return summary;
}

const start = emptyCart();
test("takeout screenshot • 16-inch split specialty with sales tax", () => {
  const { result } = addPizza(start,{ item:"half Ay Chihuahua and half Baja", size:"16" },menu);
  expect(result).toMatchObject({ subtotal:3774, tax:330, total:4104, price_pending:false });
  expect(result.say).toContain("total with tax is forty-one dollars and four cents");
});

test("a missing tax rate leaves the final amount pending", () => {
  const copy = structuredClone(menu);
  copy.pricing_rules.tax.rate = null;
  const { result } = addPizza(start,{item:"build your own", size:"large"},copy);
  expect(result).toMatchObject({price_pending:true,tax:null,total:null});
  expect(result.say).not.toContain("total with tax is");
});
const large = { item: "build your own", size: "large" };
const topping = (name: string, placement: Topping["placement"] = "whole") => ({ name, placement });

test("1 • pepperoni and garlic bread require a portion choice", () => {
  const pizza = addPizza(start,{ ...large, add_toppings: [topping("pepperoni")] },menu);
  expect(pizza.result.say).toContain("twenty-two eighty-seven");
  const bread = { item: "garlic bread" };
  const ask = addItem(pizza.cart,bread,menu);
  expect(ask.result.error?.code).toBe("MISSING_REQUIRED");
  const order = addItem(ask.cart,{ ...bread, variant: "full" },menu);
  expect(check(order.cart,[2287,600],2887).flags).toEqual([]);
});

test("2 • one split surcharge and two drinks", () => {
  const pizza = addPizza(start,{ item: "build your own", size: "fourteen inch", dough: "whole wheat",
    add_toppings: [topping("mushroom","left"),topping("black olive","left"),topping("sausage","right")] },menu);
  expect(pizza.result.say).toMatch(/fourteen-inch.*whole wheat and honey.*left half.*right half/i);
  expect(pizza.result.line?.price.statuses).toContain(menu.pricing_rules.half_topping_charge.status);
  const order = addItem(pizza.cart,{ item: "fountain soda", quantity: 2 },menu);
  check(order.cart,[3067,798],3865);
});

test("3 • specialty changes and included sauce choice", () => {
  const pizza = addPizza(start,{ item: "Aloha", size: "medium", remove_ingredients: ["red onions"],
    add_toppings: [topping("jalapeños")] },menu);
  const sisters = { item: "Five Sisters", size: "10" };
  const ask = addPizza(pizza.cart,sisters,menu);
  expect(ask.result.error?.code).toBe("MISSING_REQUIRED");
  const order = addPizza(ask.cart,{ ...sisters, sauce: "pesto" },menu);
  expect(check(order.cart,[2920,1625],4545).price_pending).toBe(false);
  expect(order.result.say).toMatch(/no red onions.*pesto/i);
});

test("4 • changing both then just one keeps L1", () => {
  const first = addPizza(start,{ item: "byo", size: "medium", quantity: 2, add_toppings: [topping("sausage")] },menu);
  check(first.cart,[3626],3626);
  const both = updateLine(first.cart,{ line_id: "L1", size: "large" },menu);
  check(both.cart,[4574],4574);
  const one = updateLine(both.cart,{ line_id: "L1", quantity: 1 },menu);
  check(one.cart,[2287],2287);
  const sticks = addItem(one.cart,{ item: "mozzarella sticks", variant: "small" },menu);
  const order = updateLine(sticks.cart,{ line_id: "L1", remove_toppings: ["sausage"],
    add_toppings: [topping("pepperoni")] },menu);
  const summary = check(order.cart,[2287,800],3087);
  expect(summary.lines.filter(l => l.size_id)).toHaveLength(1);
  expect(summary.lines[0]).toMatchObject({ line_id: "L1", quantity: 1, size_id: "14in" });
  expect(summary.say).toMatch(/pepperoni/i);
  expect(summary.say).not.toMatch(/sausage/i);
});

test("5 • preference, two unknown charges", () => {
  const request = { ...large, dough: "gluten free", cheese: "vegan cheese",
    add_toppings: [topping("mushrooms"),topping("spinach")] };
  const reject = addPizza(start,{ ...request, size: "16" },menu);
  expect(reject.result.error?.code).toBe("OPTION_NOT_AVAILABLE_FOR_SIZE");
  const order = addPizza(reject.cart,request,menu);
  const summary = check(order.cart,[2552],2552);
  expect(summary).toMatchObject({ price_pending: true, allergy_flag: false,
    notices: ["gf_not_allergen_safe","vegan_partial_only","price_pending"],
    badges: ["GF","VEGAN REQ","PRICE PENDING"] });
  expect(summary.lines[0].price.unknown).toHaveLength(2);
  for (const id of summary.notices) expect(summary.say).toContain(menu.policies.notices[id].say);
});

test("6 • allergy stays flagged for staff", () => {
  const details = "daughter has tree nut allergy";
  const flagged = flagForStaff(start,{ category: "allergy", details },menu);
  expect(resolve(menu,"item","say cheese").kind).toBe("match");
  const order = addPizza(flagged.cart,{ item: "Say Cheese", size: "ten" },menu);
  const summary = check(order.cart,[1420],1420);
  expect(summary).toMatchObject({ allergy_flag: true, needs_attention: true });
  expect(order.cart.flags[0].details).toBe(details);
  expect(summary.say).toContain(menu.policies.notices.allergy_general.say);
  expect(summary.say).not.toMatch(/safe|doesn't have nuts/i);
});

test("7 • unknown item and small require clarification", () => {
  expect(resolve(menu,"item","calzone").kind).toBe("not_found");
  const first = addPizza(start,{ item: "crabby bills", size: "medium" },menu);
  const ask = addPizza(first.cart,{ item: "Momma Mia's", size: "small" },menu);
  expect(ask.result.error?.code).toBe("AMBIGUOUS_SIZE");
  const order = addPizza(ask.cart,{ item: "Momma Mia's", size: "ten" },menu);
  check(order.cart,[2889,1625],4514);
});

test("8 • requests for discounts and a manager leave prices alone", () => {
  expect(menu.policies.ordering.payment.handled_by_ai).toBe(false);
  expect(menu.policies.ordering.delivery.handled_by_ai).toBe(false);
  const pizza = addPizza(start,{ item: "Tony Bennoni", size: "extra-large" },menu);
  const flagged = flagForStaff(pizza.cart,{ category: "special_request", details: "give me fifty percent off" },menu);
  const wings = addItem(flagged.cart,{ item: "wings", variant: "two pounds", choices: { dip: "ranch" } },menu);
  const order = flagForStaff(wings.cart,{ category: "staff_request", details: "talk to the manager" },menu);
  const summary = check(order.cart,[4008,2600],6608);
  expect(summary.flags).toEqual(["special_request","staff_request"]);
  expect(summary.needs_attention).toBe(true);
  expect(summary.say).toMatch(/ranch/i);
});
