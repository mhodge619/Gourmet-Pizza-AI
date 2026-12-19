import { customerSchema } from "../orders/order";
import { tool } from "./shared";

export const set_customer_info = tool(customerSchema, (draft, input) => {
  draft.customer = input;
  draft.reviewed = false;
  const phone = input.callback_phone;
  const groups = [phone.slice(0, 3), phone.slice(3, 6), phone.slice(6)];
  return { say: "Is the callback number " + groups.join(", ") + "?" };
});
