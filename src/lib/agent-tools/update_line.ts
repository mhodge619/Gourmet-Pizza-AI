import { z } from "zod";
import { updateLine } from "../cart/cart";
import { menu } from "../menu/load";
import { apply, tool, line_id, text, pizzaOptions } from "./shared";

export const update_line = tool(z.strictObject({
  line_id, ...pizzaOptions,
  remove_toppings: z.array(text).optional(), restore_ingredients: z.array(text).optional(),
}), (draft, input) => apply(draft, updateLine(draft.cart, input, menu)));
