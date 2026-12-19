import type { Order } from "../../lib/orders/order";
import { lineDetails, money, type Labels } from "./labels";

// Plain text only: the shop's Epson TM-U220B is a dot-matrix printer, so no colors or images.
export function kitchenTicket(order: Order, labels: Labels): string[] {
  const when = new Date(order.createdAt).toLocaleString("en-US",
    { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const phone = order.customer.callback_phone.replace(/^(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3");
  const out = [
    "AI PHONE ORDER - DEMO",
    "ORDER " + order.id,
    when,
    order.customer.first_name + "  " + phone,
    order.customer.order_type.toUpperCase(),
  ];
  if (order.pickup_wait_minutes != null) out.push("Quoted wait: " + order.pickup_wait_minutes + " min");
  if (order.allergy_flag) {
    out.push("", "*** ALLERGY ***");
    for (const note of order.staff_notes.filter(n => n.category === "allergy")) out.push(note.details);
    out.push(order.called_back ? "Customer called back" : "NOT CALLED BACK");
  }
  for (const note of order.staff_notes.filter(n => n.category !== "allergy"))
    out.push(note.category.replaceAll("_", " ").toUpperCase() + ": " + note.details);
  out.push("--------------------------------");

  for (const line of order.lines) {
    const d = lineDetails(line, labels);
    out.push(line.quantity + " x " + d.title + "  " + money(line.price.line_cents));
    if (d.size) out.push("   " + d.size);
    if (d.options.length) out.push("   " + d.options.join(", "));
    for (const { side, foods } of d.additions)
      out.push("   ADD " + (side === "whole" ? "" : side.toUpperCase() + " HALF: ") + foods);
    for (const food of d.removals) out.push("   NO " + food.toUpperCase());
    if (line.notes) out.push("   NOTE: " + line.notes);
    if (line.price.price_pending) out.push("   PRICE PENDING: " + line.price.unknown.join(", "));
  }

  out.push("--------------------------------",
    (order.price_pending ? "Known amount " : "Subtotal ") + money(order.subtotal) + " before tax");
  if (order.tax !== undefined) out.push("Sales tax " + money(order.tax), "Total with tax " + money(order.total));
  if (order.price_pending) out.push("Team to confirm final total");
  const approved = order.history.findLast(h => h.action === "approve");
  out.push(approved
    ? "Approved by staff " + new Date(approved.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    : "NOT APPROVED YET");
  out.push("Demo prices are unverified");
  return out;
}

function escape(text: string) {
  return text.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
}

// The text column fits the 76 mm paper rolls the TM-U220B uses; the printer's own driver sets the paper size.
export function ticketHtml(order: Order, labels: Labels) {
  return `<!doctype html><title>Ticket ${escape(order.id)}</title><style>
    @page { margin: 3mm; }
    body { margin: 0; width: 70mm; font: 12pt/1.3 "Courier New", monospace; color: #000; }
    pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; }
  </style><pre>${escape(kitchenTicket(order, labels).join("\n"))}</pre>`;
}

// Prints from a hidden frame so the dashboard itself never changes. Windows asks which printer to use.
export function printKitchenTicket(order: Order, labels: Labels) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0;right:0;bottom:0";
  document.body.append(frame);
  const doc = frame.contentDocument!;
  doc.open();
  doc.write(ticketHtml(order, labels));
  doc.close();
  const view = frame.contentWindow!;
  view.addEventListener("afterprint", () => frame.remove());
  view.focus();
  view.print();
  setTimeout(() => frame.remove(), 60_000); // backup cleanup if afterprint never fires
}
