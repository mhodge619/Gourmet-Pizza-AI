import { z } from "zod";
import { summarize } from "../cart/cart";
import { menu } from "../menu/load";
import { missing, tool } from "./shared";

export const get_order_summary = tool(z.strictObject({}), draft => {
  const summary = summarize(draft.cart,menu);
  draft.reviewed = true;
  const readback = summary.readback + (draft.customer ? " For pickup." : "");
  return { readback, missing: missing(draft), say: summary.say.replace(summary.readback, readback) };
});
