import { menu } from "../menu/load";
import { flagNotes } from "../cart/cart";
import { appendFlags, type Draft } from "../orders/order";
import { store, type Store } from "../orders/store";
import { failure, respond } from "./shared";
import { add_pizza } from "./add_pizza";
import { add_item } from "./add_item";
import { update_line } from "./update_line";
import { remove_line } from "./remove_line";
import { clear_cart } from "./clear_cart";
import { flag_for_staff } from "./flag_for_staff";
import { set_customer_info } from "./set_customer_info";
import { get_order_summary } from "./get_order_summary";
import { submit_order } from "./submit_order";
import { search_menu } from "./search_menu";

const handlers = {
  add_pizza, add_item, update_line, remove_line, clear_cart,
  flag_for_staff, set_customer_info, get_order_summary, submit_order, search_menu,
};
export type ToolName = keyof typeof handlers;
export function isToolName(name: string): name is ToolName {
  return Object.hasOwn(handlers, name);
}
const afterSubmission = new Set(["get_order_summary","submit_order","flag_for_staff","search_menu"]);

// Keep safety information even when the request is missing another required field.
function captureRequests(draft: Draft, args: unknown) {
  if (!args || typeof args !== "object") return;
  const values = Object.entries(args).flatMap(([key,value]) => {
    if (["query","notes","item","size","variant","dough","style","sauce","cheese","details"].includes(key))
      return [value];
    if (["remove_ingredients","restore_ingredients","remove_toppings"].includes(key))
      return Array.isArray(value) ? value : [value];
    if (key === "add_toppings") return Array.isArray(value) ? value.map(t => t?.name) : [value];
    return [];
  });
  for (const value of values) {
    if (typeof value !== "string" || draft.cart.flags.some(f => f.details === value.trim())) continue;
    const flagged = flagNotes(draft.cart,value.trim(),menu);
    if (flagged === draft.cart) continue;
    draft.cart = flagged;
    draft.reviewed = false;
    if (draft.order) draft.order = appendFlags(draft.order,flagged);
  }
}

export function runTool(sessionId: string, name: string, args: unknown, db: Store = store) {
  return db.session(sessionId, (draft, nextId) => {
    if (!isToolName(name))
      return respond(draft, failure("UNKNOWN_TOOL","Choose a listed tool."));

    const reply = draft.order && !afterSubmission.has(name)
      ? failure("ALREADY_SUBMITTED","The order was sent. I can leave a note for the team.")
      : handlers[name](draft,args,nextId);
    // A failed correction or declined confirmation also invalidates the last readback.
    if (!draft.order && reply.error && name !== "search_menu" && reply.error.code !== "ORDERING_PAUSED")
      draft.reviewed = false;
    if (name !== "flag_for_staff" || reply.error) captureRequests(draft,args);
    return respond(draft,reply);
  });
}
