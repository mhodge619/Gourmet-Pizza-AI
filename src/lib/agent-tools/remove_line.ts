import { z } from "zod";
import { removeLine } from "../cart/cart";
import { menu } from "../menu/load";
import { apply, tool, line_id } from "./shared";

export const remove_line = tool(z.strictObject({
  line_id,
}), (draft, input) => apply(draft, removeLine(draft.cart, input, menu)));
