import { z } from "zod";
import { clearCart } from "../cart/cart";
import { menu } from "../menu/load";
import { apply, tool } from "./shared";

export const clear_cart = tool(z.strictObject({
  confirmed: z.boolean(),
}), (draft, input) => apply(draft, clearCart(draft.cart, input, menu)));
