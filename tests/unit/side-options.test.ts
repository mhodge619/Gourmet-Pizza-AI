import { expect, test } from "vitest";
import { addItem, addPizza, emptyCart, updateLine } from "../../src/lib/cart/cart";
import { menu } from "../../src/lib/menu/load";

const add = (item: string, variant?: string, cart = emptyCart()) => addItem(cart,{ item, variant },menu);

test("a kid's meal takes all three answers in one set of parentheses", () => {
  const { result } = add("Kid's Meal (Chicken strips, Apple slices, Water)");
  expect(result.error).toBeNull();
  expect(result.lines[0].choices).toEqual({ entree: "chicken_strips", kids_side: "apple_slices", drink: "water" });
  expect(result.lines[0].price.total).toBe(700);
  expect(result.readback.toLowerCase()).toContain("chicken strips, with apple slices, with water");
});

test("a missing kid's meal answer is asked for, and the retry keeps what the caller already said", () => {
  const { cart, result } = add("Kid's Meal (Mac and cheese, Potato wedges)");
  expect(cart.lines).toHaveLength(0);
  expect(result.error?.code).toBe("MISSING_REQUIRED");
  expect(result.say).toBe("Water or regular milk?");
  expect(result.error?.retry_items).toEqual([
    "Kid's Meal (Mac and Cheese, Potato Wedges, Water)", "Kid's Meal (Mac and Cheese, Potato Wedges, Regular Milk)",
  ]);
  expect(add(result.error!.retry_items![1]).result.error).toBeNull();
});

test("a kid's meal pizza uses its listed charge and counts toward the pizza limit", () => {
  const meal = add("Kid's Meal (Personal cheese pizza, Apple slices, Water)");
  expect(meal.result.lines[0].price.total).toBe(812);
  let cart = meal.cart;
  for (let n = 0; n < 9; n++) cart = addPizza(cart,{ item: "Tony Bennoni", size: "large" },menu).cart;
  expect(cart.lines).toHaveLength(10);
  expect(addPizza(cart,{ item: "Tony Bennoni", size: "large" },menu).result.error?.code).toBe("QUANTITY_LIMIT");
  // A kid's meal without a pizza does not count.
  const strips = add("Kid's Meal (Chicken strips, Apple slices, Water)");
  let other = strips.cart;
  for (let n = 0; n < 10; n++) other = addPizza(other,{ item: "Tony Bennoni", size: "large" },menu).cart;
  expect(other.lines).toHaveLength(11);
});

test("dessert pizzas count toward the pizza limit", () => {
  let cart = emptyCart();
  for (let n = 0; n < 10; n++) cart = add("Bananarama","7",cart).cart;
  expect(cart.lines).toHaveLength(10);
  expect(add("Bananarama","7",cart).result.error?.code).toBe("QUANTITY_LIMIT");
});

test("a sandwich side upgrade adds the charge listed with the sandwich", () => {
  expect(add("Turkey Sub").result.error?.code).toBe("MISSING_REQUIRED");
  expect(add("Turkey Sub (Potato chips)").result.lines[0].price.total).toBe(1200);
  const soup = add("Turkey Sub (Cup of soup)").result.lines[0].price;
  expect(soup.total).toBe(1349);
  expect(soup.breakdown.map(p => p.label)).toEqual(["Turkey Sub","Cup of Soup"]);
});

test("a salad comes with its listed dressing, and a different one is price pending", () => {
  const usual = add("Italian Antipasto Salad","entree").result.lines[0];
  expect(usual.choices).toEqual({ dressing: "italian" });
  expect(usual.price).toMatchObject({ total: 1425, price_pending: false });
  const swap = add("Italian Antipasto Salad (Ranch)","entree").result.lines[0];
  expect(swap.price).toMatchObject({ total: 1425, price_pending: true, unknown: ["Ranch"] });
  // A dinner salad lists every dressing, so the caller picks one at no charge.
  expect(add("Dinner Salad","half").result.error?.code).toBe("MISSING_REQUIRED");
  expect(add("Dinner Salad (Thousand Island)","half").result.lines[0].price).toMatchObject({ total: 350, price_pending: false });
});

test("pasta sauce can come through the sauce field, and an unclear sauce charge stays pending", () => {
  const pesto = addItem(emptyCart(),{ item: "Spaghetti (Regular)", sauce: "pesto" },menu).result;
  expect(pesto.error).toBeNull();
  expect(pesto.lines[0].price.total).toBe(1400);
  const alfredo = add("Chicken Alfredo (Alfredo)").result.lines[0].price;
  expect(alfredo).toMatchObject({ total: 1600, price_pending: true });
});

test("a side option can be changed later and the price follows", () => {
  const { cart } = add("Turkey Sub (Potato chips)");
  const { result } = updateLine(cart,{ line_id: "L1", choices: { sandwich_side: "sweet potato fries" } },menu);
  expect(result.error).toBeNull();
  expect(result.lines[0].price.total).toBe(1449);
  expect(add("Turkey Sub (Chicken strips)").result.error?.code).toBe("MISSING_REQUIRED");
});
