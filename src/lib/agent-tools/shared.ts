import { z } from "zod";
import { addPizza, summarize } from "../cart/cart";
import { describe } from "../cart/readback";
import { menu } from "../menu/load";
import { appendFlags, type Draft } from "../orders/order";

export const text = z.string().trim().min(1).max(200);
export const line_id = z.string().regex(/^L[1-9]\d*$/, "Use a cart line ID such as L1.");
export const common = { quantity: z.int().optional(), notes: z.string().trim().max(500).optional() };

const topping = z.strictObject({
  name: text, placement: z.enum(["whole","left","right"]), amount: z.enum(["normal","double"]).optional(),
});
const toppings = z.array(topping);
const fallback = text.transform((value): unknown => value.split(",").map(entry => {
  const parts = entry.split(":").map(s => s.trim());
  return { name: parts[0], placement: parts[1], amount: parts.length > 3 ? "" : parts[2] };
})).pipe(toppings);

export const pizzaOptions = {
  ...common, size: text.optional(), dough: text.optional(), style: text.optional(),
  sauce: text.optional(), cheese: text.optional(), add_toppings: z.union([toppings, fallback]).optional(),
  remove_ingredients: z.array(text).optional(),
};

export function missing(draft: Draft) {
  return menu.policies.ordering.required_customer_info.filter(key => !draft.customer?.[key]);
}

export function displayPrice(cents: number | null) {
  return cents === null ? null : "$" + (cents / 100).toFixed(2);
}

export function cartView(draft: Draft) {
  const summary = summarize(draft.cart, menu);
  return {
    ...summary,
    lines: summary.lines.map(line => ({ ...line, description: describe(line,menu) })),
    subtotal_cents: summary.subtotal, subtotal: displayPrice(summary.subtotal),
    tax_cents: summary.tax, tax: displayPrice(summary.tax),
    total_cents: summary.total, total: displayPrice(summary.total),
    customer: draft.customer ?? null, missing: missing(draft),
    staff_notes: draft.cart.flags, order_id: draft.order?.id, status: draft.order?.status,
  };
}

export function failure(code: string, message: string) {
  return { error: { code, message }, say: message };
}

export function invalid(error: z.ZodError) {
  const issue = error.issues[0];
  // Zod names unexpected keys in its error. Those keys may contain caller instructions.
  if (issue.code === "unrecognized_keys") return failure("INVALID_INPUT", "Please check the requested details.");
  return failure("INVALID_INPUT", (issue.path.join(".") || "Request") + " — " + issue.message);
}

type Reply = {
  error?: { code: string; message: string; options?: string[]; retry_items?: string[] } | null;
  say?: string;
  warnings?: string[];
  notices?: string[];
  matches?: unknown[];
  readback?: string;
  missing?: string[];
  line_id?: string;
  line?: ReturnType<typeof addPizza>["result"]["line"];
  description?: string;
  line_total?: string | null;
};

export function tool<T>(schema: z.ZodType<T>, run: (draft: Draft, input: T, nextId: () => string) => Reply) {
  return (draft: Draft, args: unknown, nextId: () => string): Reply => {
    const parsed = schema.safeParse(args);
    return parsed.success ? run(draft, parsed.data, nextId) : invalid(parsed.error);
  };
}

export function apply(draft: Draft, change: ReturnType<typeof addPizza>): Reply {
  if (change.cart !== draft.cart) {
    draft.cart = change.cart;
    draft.reviewed = false;
    if (draft.order) draft.order = appendFlags(draft.order, draft.cart);
  }
  const { line, line_id, error, warnings, say } = change.result;
  const description = line && describe(line,menu);
  // Save the full cart read-back for the summary. Never shorten allergy warnings.
  const brief = description && !error && !draft.cart.allergy_flag
    ? (draft.cart.lines.length > 1 ? "I've got " : "That's ") + description + "."
    : say;
  return {
    error, warnings, say: brief, line, line_id, description,
    line_total: line && displayPrice(line.price.line_cents),
  };
}

export function respond(draft: Draft, reply: Reply) {
  const cart = cartView(draft);
  const notices = [...new Set([...cart.notices, ...reply.notices ?? []])];
  let say = reply.say ?? cart.say;
  for (const id of notices) {
    const message = menu.policies.notices[id].say;
    if (!say.includes(message)) say += " " + message;
  }
  return {
    ...reply, ok: !reply.error, error: reply.error ?? null, say, notices,
    warnings: reply.warnings ?? cart.warnings, cart, order_id: cart.order_id, status: cart.status,
  };
}

// Keep free text on the staff ticket. Returning it to the model can turn it into a second prompt.
export function conversationReply(reply: ReturnType<typeof respond>) {
  const { cart, line } = reply;
  return {
    ...reply,
    line: line && { ...line, notes: undefined },
    cart: {
      ...cart,
      lines: cart.lines.map(row => ({ ...row, notes: undefined })),
      customer: cart.customer && { order_type: cart.customer.order_type },
      staff_notes: undefined,
    },
  };
}
