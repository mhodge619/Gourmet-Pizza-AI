import { z } from "zod";
import { addPizza } from "../cart/cart";
import { menu } from "../menu/load";
import { apply, tool, text, pizzaOptions } from "./shared";

export const add_pizza = tool(z.strictObject({
  item: text, ...pizzaOptions, size: text,
}), (draft, input) => apply(draft, addPizza(draft.cart, input, menu)));
