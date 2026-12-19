import { z } from "zod";
import { flagForStaff } from "../cart/cart";
import { menu } from "../menu/load";
import { apply, tool } from "./shared";

export const flag_for_staff = tool(z.strictObject({
  category: z.enum(["allergy","staff_request","special_request","price_question","other"]),
  details: z.string().trim().min(1).max(500),
}), (draft, input) => apply(draft, flagForStaff(draft.cart, input, menu)));
