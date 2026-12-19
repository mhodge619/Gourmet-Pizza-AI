import { useEffect, useState } from "react";
import type { Order } from "../../lib/orders/order";
import { money, sourceText } from "../dashboard/labels";
import type { CartView } from "./session";

function StaffDecision({ sessionId, id }: { sessionId: string; id: string }) {
  const [order, setOrder] = useState<Order>();
  const [offline, setOffline] = useState(false);
  const [removed, setRemoved] = useState(false);

  // Keep watching after the caller hangs up. Staff may still be reviewing.
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const response = await fetch("/api/orders/by-session/" + sessionId, { signal, cache: "no-store" });
        if (response.status === 404) {
          setRemoved(true);
          return;
        }
        if (!response.ok) throw new Error();
        const latest: Order = await response.json();
        if (signal.aborted) return;
        setOrder(latest);
        setOffline(false);
        if (latest.status === "rejected") return;
      } catch {
        if (signal.aborted) return;
        setOffline(true);
      }
      timer = setTimeout(refresh, 1500);
    }
    void refresh();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [sessionId]);

  const approved = order?.status === "approved";
  const rejected = order?.status === "rejected";
  const status = removed ? "This demo order was cleared."
    : offline ? "Checking staff decision again…"
    : approved ? "Confirmed by staff"
    : rejected ? "Not accepted: " + order.history.find(d => d.action === "reject")?.reason
    : "Sent to the team. Waiting for staff to confirm…";
  return <div role="status" className={"mx-5 mt-4 rounded-xl border-2 p-4 " +
    (approved ? "border-green bg-[#E6EFEA]" : rejected ? "border-alert bg-[#F8E8E4]" : "border-tan bg-cream")}>
    <p className="text-sm font-bold text-brown">Order {id}</p>
    <p className={"mt-1 text-lg font-bold " + (approved ? "text-green" : rejected ? "text-alert" : "")}>
      {approved && <span aria-hidden="true">✓ </span>}{status}
    </p>
  </div>;
}

function itemCount(cart?: CartView) {
  return cart?.lines.reduce((sum, line) => sum + line.quantity, 0) ?? 0;
}

function TotalLine({ cart }: { cart?: CartView }) {
  return <>
    {!!cart?.lines.length && <>
      <div className="flex justify-between"><span>{cart.price_pending ? "Known charges" : "Subtotal"} before tax</span><span>{cart.subtotal ?? "Pending"}</span></div>
      <div className="flex justify-between"><span>Sales tax</span><span>{cart.tax ?? "Pending"}</span></div>
    </>}
    <div className="flex items-baseline justify-between font-bold">
      <span>Total with tax</span>
      <span className="font-serif text-3xl">{cart?.lines.length ? cart.total ?? "Pending" : "—"}</span>
    </div>
  </>;
}

// The customer's live order, drawn as a paper kitchen ticket.
export function Cart({ cart, sessionId }: { cart?: CartView; sessionId: string }) {
  return <aside id="order" aria-label="Your order" className="scroll-mt-4 drop-shadow-[0_3px_6px_rgb(43_38_32/.18)] lg:sticky lg:top-6">
    <div className="ticket-tear rounded-b-2xl bg-paper [overflow-wrap:anywhere]">
      <div className="flex items-end justify-between gap-3 border-b-2 border-dashed border-tan px-5 pt-4 pb-3">
        <h2 className="font-serif text-3xl font-bold">{cart?.order_id ? "Your order" : "Your ticket"}</h2>
        <span className="rounded-full bg-rail px-3 py-1 text-sm font-bold text-cream">Pickup</span>
      </div>
      {cart?.order_id && <StaffDecision key={sessionId} id={cart.order_id} sessionId={sessionId} />}
      <div aria-live="polite" className="px-5">
        {!!cart?.badges.length && <p className="mt-4 font-bold text-note">{cart.badges.join(" · ")}</p>}
        {!cart?.lines.length
          ? <p className="py-10 text-center leading-7 text-brown">Your items will appear here as Eric adds them.</p>
          : <ul className="my-2 divide-y divide-dashed divide-tan">{cart.lines.map(line =>
            <li key={line.line_id} className="py-4">
              <div className="flex justify-between gap-4 text-lg">
                <span className="font-bold first-letter:uppercase">{line.description}</span>
                <span className="shrink-0 text-right font-bold tabular-nums">
                  {line.price.price_pending && line.price.line_cents !== null && <small className="font-normal">Known </small>}
                  {money(line.price.line_cents)}
                </span>
              </div>
              {sourceText(line.price.statuses) && <p className="mt-1.5 text-sm font-semibold text-note">
                <span aria-hidden="true">◆ </span>{sourceText(line.price.statuses)}
              </p>}
            </li>)}</ul>}
        <div className="grid gap-1 border-t-2 border-ink pt-4 tabular-nums">
          <TotalLine cart={cart} />
        </div>
        {cart?.price_pending && <p className="mt-2 font-semibold text-note">A team member will confirm missing prices.</p>}
      </div>
      <p className="mt-5 px-5 pb-5 text-sm leading-6 text-brown">Demo orders need employee approval. Use only a made-up name and phone number.</p>
      <div aria-hidden="true" className="gingham h-4 rounded-b-2xl border-t-2 border-green" />
    </div>
  </aside>;
}

// Phones only: the total stays pinned to the bottom, like a receipt stub. Tapping it jumps to the ticket.
export function TotalStub({ cart }: { cart?: CartView }) {
  const count = itemCount(cart);
  return <>
    <div aria-hidden="true" className="h-24 lg:hidden" />
    <a href="#order" className="fixed inset-x-0 bottom-0 z-10 flex min-h-[72px] items-center justify-between gap-3 border-t-4 border-gold bg-rail px-5 py-3 text-cream shadow-[0_-4px_12px_rgb(43_38_32/.25)] lg:hidden">
      <span className="leading-tight">
        <span className="block text-sm text-[#E9DDBF]">{count ? count + (count === 1 ? " item" : " items") : "No items yet"} · Total with tax</span>
        <span className="font-serif text-2xl font-bold tabular-nums">{cart?.lines.length ? cart.total ?? "Pending" : "—"}</span>
      </span>
      <span className="rounded-full border-2 border-cream/70 px-4 py-2 font-bold">View order</span>
    </a>
  </>;
}
