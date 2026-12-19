import { expect, test } from "vitest";
import { addPizza, emptyCart, summarize } from "../../src/lib/cart/cart";
import { menu } from "../../src/lib/menu/load";
import { resolve } from "../../src/lib/menu/resolve";

const pizzas = menu.items.filter(i => i.type === "specialty_pizza" || i.type === "byo_pizza");

// Every name a caller might say must find exactly that item, never a different one or a tie.
test("every item name and alias finds that item", () => {
  for (const item of menu.items)
    for (const name of [item.name, ...item.aliases]) {
      // "BLT" is both the sandwich's alias and the BLT Salad's short name, so the caller is asked.
      const expected = name === "blt" ? { kind: "ambiguous", options: ["blt_salad","the_shoppes_blt"] }
        : { kind: "match", id: item.id };
      expect([name, resolve(menu,"item",name)]).toEqual([name, expected]);
    }
});

test("every ingredient name and alias finds that ingredient", () => {
  for (const food of menu.ingredients)
    for (const name of [food.name, ...food.aliases])
      expect([name, resolve(menu,"ingredient",name)]).toEqual([name, { kind: "match", id: food.id }]);
});

test("spoken specialty names still resolve with an article and the word pizza", () => {
  for (const pizza of pizzas.filter(p=>p.type==="specialty_pizza")) {
    const spoken = "the " + pizza.name.replace(/^the /i,"") + " pizza";
    expect(resolve(menu,"item",spoken),spoken).toEqual({kind:"match",id:pizza.id});
  }
});

test("a split retains aliases ending in pizza and aliases with parentheses", () => {
  const recipes = pizzas.filter(i=>i.type==="specialty_pizza" && !i.choice_groups.length);
  const other = recipes[0];
  const size = menu.sizes[0].id;
  for (const recipe of recipes) for (const alias of recipe.aliases.filter(a=>/ pizza$|\)$/.test(a))) {
    const {result} = addPizza(emptyCart(),{item:"half "+other.name+" and half "+alias,size},menu);
    expect(result.line?.second_half?.item_id,alias).toBe(recipe.id);
  }
});

test("all 75 website pizzas are on the menu with a price for every size", () => {
  expect(pizzas).toHaveLength(75);
  for (const pizza of pizzas) {
    if (pizza.type === "simple") continue;
    expect(Object.values(pizza.prices).every(p => p !== null && p > 0)).toBe(true);
  }
});

test("each specialty pizza can be ordered at every size and is priced by the engine", () => {
  for (const pizza of pizzas) {
    if (pizza.type !== "specialty_pizza") continue;
    const choices = Object.fromEntries(pizza.choice_groups.filter(g => g.required).map(g => [g.id, g.options[0]]));
    for (const size of menu.sizes) {
      const added = addPizza(emptyCart(),{ item: pizza.name, size: size.id, choices } as never,menu);
      expect([pizza.name, size.id, added.result.error?.code]).toEqual([pizza.name, size.id, undefined]);
      expect(summarize(added.cart,menu).subtotal).toBe(pizza.prices[size.id]);
    }
  }
});

test("new pizzas: double toppings, a required choice and a fixed base", () => {
  const surfer = addPizza(emptyCart(),{ item: "california surfer", size: "large" },menu);
  expect(summarize(surfer.cart,menu).subtotal).toBe(3009);
  const ask = addPizza(emptyCart(),{ item: "parmesana", size: "medium" },menu);
  expect(ask.result.error?.code).toBe("MISSING_REQUIRED");
  const rio = addPizza(emptyCart(),{ item: "Rio", size: "ten", remove_ingredients: ["refried beans"] },menu);
  expect(rio.result.error?.code).toBe("NOT_REMOVABLE");
  const sprat = addPizza(emptyCart(),{ item: "jack sprat", size: "ten", remove_ingredients: ["cashews"] },menu);
  expect(sprat.result.error).toBeNull();
});

test("spoken \"shop\" spellings find the Shoppe items", () => {
  for (const [query,id] of [["shop salad","shoppe_salad"],["the shop salad","shoppe_salad"],
    ["shop made lasagna","shoppemade_lasagna"],["the shops blt","the_shoppes_blt"],["shoppe salad","shoppe_salad"]])
    expect(resolve(menu,"item",query),query).toEqual({ kind: "match", id });
});
