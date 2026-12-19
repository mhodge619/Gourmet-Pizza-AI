import { z } from "zod";
import { addItem } from "../cart/cart";
import { menu } from "../menu/load";
import { apply, tool, text, common } from "./shared";

export const add_item = tool(z.strictObject({
  item: text, variant: text.optional(), ...common,
}), (draft, input) => apply(draft, addItem(draft.cart, input, menu)));
