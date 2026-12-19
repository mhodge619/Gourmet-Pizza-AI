import { expect, test } from "vitest";
import { addItem, addPizza, emptyCart } from "../../src/lib/cart/cart";
import { search_menu } from "../../src/lib/agent-tools/search_menu";
import { initialKitchen } from "../../src/lib/kitchen/state";
import { menu } from "../../src/lib/menu/load";
import { voiceReply } from "../../src/lib/menu/pronunciations";
import { resolve } from "../../src/lib/menu/resolve";

const item = (query: string) => resolve(menu,"item",query);

test("salads are found by their names without the word salad", () => {
  expect(item("florentine")).toEqual({ kind: "match", id: "florentine_salad" });
  expect(item("the caesar")).toEqual({ kind: "match", id: "caesar_salad" });
  expect(item("asian chicken")).toEqual({ kind: "match", id: "asian_chicken_salad" });
  // "BLT" could be the salad or the sandwich, so the caller is asked.
  expect(item("blt")).toEqual({ kind: "ambiguous", options: ["blt_salad","the_shoppes_blt"] });
  expect(addItem(emptyCart(),{ item: "florentine", variant: "entree" },menu).result.lines[0].item_id).toBe("florentine_salad");
});

test("a name that sounds exactly like one item is assumed", () => {
  for (const [query,id] of [["say bon","cest_bon"],["set bon","cest_bon"],["tony baloney","tony_bennoni"],
    ["madona","madonna"],["ralphies","ralphys"]])
    expect(item(query),query).toEqual({ kind: "match", id });
  expect(addPizza(emptyCart(),{ item: "say bon pizza", size: "large" },menu).result.lines[0].item_id).toBe("cest_bon");
});

test("an unclear name offers similar-sounding items instead of a flat no", () => {
  const result = addItem(emptyCart(),{ item: "chili bills", variant: "entree" },menu).result;
  expect(result.error?.code).toBe("NOT_FOUND");
  expect(result.say).toMatch(/^I don't see that exactly\. Did you mean Chili Bill's BBQ Chicken Salad, /);
  expect(result.error?.retry_items?.[0]).toBe("Chili Bill's BBQ Chicken Salad");
  const draft = { sessionId: "names", kitchen: initialKitchen, reviewed: false, cart: emptyCart() };
  expect(search_menu(draft,{ query: "southwest chicken" },() => "unused").say).toContain("Southwestern Chicken Salad");
});

test("a topping name still means build your own, not a sound-alike guess", () => {
  expect(addPizza(emptyCart(),{ item: "sausage pizza", size: "large" },menu).result.lines[0].item_id).toBe("byo");
});

test("Eric says Shoppe like shop, and uses saved pizza pronunciations", () => {
  const reply = voiceReply({ say: "One Shoppe Salad and Shoppemade Lasagna from The Shoppe's menu, plus a C'est Bon.",
    readback: "The Gourmet Pizza Shoppe" }, menu, { cest_bon: "Say Bon" });
  expect(reply.say).toBe("One Shop Salad and Shopmade Lasagna from The Shop's menu, plus a Say Bon.");
  expect(reply.readback).toBe("The Gourmet Pizza Shop");
  expect(voiceReply({ say: "Shoppe Salad" }, menu, {}).say).toBe("Shop Salad");
});
