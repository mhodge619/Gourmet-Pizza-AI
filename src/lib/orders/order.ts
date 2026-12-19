import type { Kitchen } from "../kitchen/state";
import { z } from "zod";
import { summarize } from "../cart/cart";
import type { Cart, Flag } from "../cart/types";
import { menu } from "../menu/load";

export const sessionId = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/, "Use letters, digits, underscores or hyphens for the session ID.");
export const customerSchema = z.strictObject({
  first_name: z.string().trim().min(1).max(60),
  callback_phone: z.string().regex(/^\d{10}$/, "Enter a ten-digit demo phone number without punctuation."),
  order_type: z.literal("pickup").default("pickup"),
});
type Customer = z.infer<typeof customerSchema>;

export const decisionSchema = z.strictObject({
  action: z.enum(["approve", "reject", "called_back"]),
  reason: z.string().trim().min(1).max(500).optional(),
}).refine(d => d.action !== "reject" || d.reason, "A rejection needs a reason.");
type Decision = z.infer<typeof decisionSchema>;
type Status = "pending_review" | "needs_attention" | "approved" | "rejected";

export type Draft = {
  kitchen: Kitchen;
  sessionId: string;
  cart: Cart;
  customer?: Customer;
  reviewed: boolean;
  order?: Order;
};

export function ticket(cart: Cart) {
  const summary = summarize(cart, menu);
  return {
    lines: cart.lines,
    subtotal: summary.subtotal,
    tax: summary.tax,
    total: summary.total,
    price_pending: summary.price_pending,
    allergy_flag: cart.allergy_flag,
    flags: {
      allergy: cart.allergy_flag,
      staff_request: summary.flags.includes("staff_request"),
      special_request: summary.flags.includes("special_request"),
      gf: summary.notices.includes("gf_not_allergen_safe"),
      vegan_req: summary.notices.includes("vegan_partial_only"),
    },
    staff_notes: cart.flags,
    needs_attention: summary.needs_attention,
  };
}

export type Order = ReturnType<typeof ticket> & {
  pickup_wait_minutes?: number;
  id: string;
  sessionId: string;
  createdAt: string;
  customer: Customer;
  status: Status;
  called_back: boolean;
  history: (Decision & { at: string })[];
};

export function appendFlags(order: Order, cart: Cart): Order {
  const fields = ticket(cart);
  const added: Flag[] = cart.flags.slice(order.staff_notes.length);
  const allergy = added.some(f => f.category === "allergy");
  const review = allergy || added.some(f => f.category === "staff_request");
  return {
    ...order, ...fields, tax: order.tax, total: order.total,
    called_back: allergy ? false : order.called_back,
    status: review && order.status !== "rejected" ? "needs_attention" : order.status,
  };
}

export function decide(order: Order, decision: Decision): Order | string {
  if (order.status === "approved" || order.status === "rejected")
    return "A final decision has already been recorded.";
  if (decision.action === "approve" && order.allergy_flag && !order.called_back)
    return "Record the allergy callback before approval.";
  if (decision.action === "called_back" && order.called_back)
    return "A callback has already been recorded.";
  return {
    ...order,
    status: decision.action === "approve" ? "approved" : decision.action === "reject" ? "rejected" : order.status,
    called_back: order.called_back || decision.action === "called_back",
    history: [...order.history, { ...decision, at: new Date().toISOString() }],
  };
}
