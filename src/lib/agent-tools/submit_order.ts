import { z } from "zod";
import { updateLine } from "../cart/cart";
import { menu } from "../menu/load";
import { words } from "../cart/readback";
import { ticket } from "../orders/order";
import { failure, tool } from "./shared";

export const submit_order = tool(z.strictObject({ customer_confirmed: z.boolean() }), (draft, input, nextId) => {
  if (!input.customer_confirmed) return failure("CONFIRMATION_REQUIRED","Please review the order before confirming.");
  if (!draft.order && !draft.kitchen.accepting_orders)
    return failure("ORDERING_PAUSED", "I'm sorry, we're not taking new orders for just a few minutes. Please try calling back a little later.");
  if (!draft.order) {
    if (!draft.cart.lines.length) return failure("EMPTY_CART","Your cart is empty.");
    if (!draft.customer) return failure("MISSING_REQUIRED","Please provide a first name and callback number.");
    if (!draft.reviewed) return failure("SUMMARY_REQUIRED","Read the latest order summary before confirming.");
    // Run each line through the same M1 edit checks before saving.
    for (const line of draft.cart.lines) {
      const { result } = updateLine(draft.cart, { line_id: line.line_id }, menu);
      if (result.error) return { error: result.error, say: result.say };
      if (JSON.stringify(result.line?.price) !== JSON.stringify(line.price))
        return failure("PRICE_CHANGED","Please review the updated menu and rebuild the order.");
    }
    const fields = ticket(draft.cart);
    draft.order = {
      ...(draft.kitchen.pickup_wait_minutes === null ? {} : { pickup_wait_minutes: draft.kitchen.pickup_wait_minutes }),
      ...fields, id: nextId(), sessionId: draft.sessionId, createdAt: new Date().toISOString(),
      customer: draft.customer, status: fields.needs_attention ? "needs_attention" : "pending_review",
      called_back: false, history: [],
    };
  }
  const wait = draft.order.pickup_wait_minutes;
  const estimate = wait ? " We're looking at about " + words(wait) + " minutes for pickup right now." : "";
  return { notices: ["order_sent"], say: "Order " + draft.order.id + ". " + menu.policies.notices.order_sent.say + estimate };
});
