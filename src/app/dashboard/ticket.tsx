import { useState } from "react";
import type { Order } from "../../lib/orders/order";
import type { PricedLine } from "../../lib/cart/types";
import { lineDetails, money, sourceText, type Labels } from "./labels";
import { printKitchenTicket } from "./print";

type Action = Order["history"][number]["action"];
export type Decide = (id: string, action: Action, reason?: string) => Promise<void>;

function time(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function TicketLine({ line, labels }: { line: PricedLine; labels: Labels }) {
  const details = lineDetails(line,labels);
  const price = line.price;
  return <li className="py-4">
    <div className="flex items-baseline gap-2 text-lg font-bold">
      <span className="w-7 shrink-0 text-brown tabular-nums">{line.quantity}×</span>
      <h3 className="grow font-serif">{details.title}</h3>
      <span className="shrink-0 tabular-nums">
        {price.price_pending && price.line_cents !== null && <small>Known </small>}
        {money(price.line_cents)}
      </span>
    </div>
    <div className="ml-9">
      <p className="mt-1 leading-6 text-brown">
        {details.size && <strong className="mr-2">{details.size}</strong>}
        {details.options.join(" · ")}
      </p>
      {details.additions.map(({ side, foods }) =>
        <p key={side} className="mt-2 flex items-start gap-2 font-semibold">
          <span className="rounded bg-[#DCE8E3] px-2 py-0.5 text-sm font-black uppercase text-green-dark">{side}</span>
          {foods}
        </p>)}
      {details.removals.map(food =>
        <p key={food} className="mt-2 text-lg font-black text-alert">NO {food}</p>)}
      {line.notes && <p className="mt-2 whitespace-pre-wrap rounded border-l-4 border-gold bg-[#F6EEDD] p-2 font-bold">Note · {line.notes}</p>}
      {price.price_pending && <p className="mt-2 font-bold text-note">
        Pending · {price.unknown.join(", ")}
      </p>}
      <p className="mt-2 text-sm font-semibold text-note">{sourceText(price.statuses)}</p>
      <details className="mt-1">
        <summary className="flex min-h-12 w-fit cursor-pointer items-center font-bold text-brown underline decoration-tan underline-offset-4">Price breakdown</summary>
        <ul className="divide-y divide-tan rounded border border-tan bg-cream px-3">
          {price.breakdown.map((part,i) => <li key={i} className="py-2">
            <div className="flex justify-between gap-3">
              <span>{part.label}</span>
              <span className="tabular-nums">{money(part.cents)}</span>
            </div>
            <p className="text-sm text-note">{sourceText(part.statuses)}</p>
          </li>)}
        </ul>
      </details>
    </div>
  </li>;
}

function Flags({ order }: { order: Order }) {
  const badges = [
    order.price_pending && "PRICE PENDING", order.flags.gf && "GF",
    order.flags.vegan_req && "VEGAN REQ", order.flags.staff_request && "STAFF REQUEST",
    order.flags.special_request && "SPECIAL REQUEST",
  ].filter(Boolean);
  return <>
    {order.allergy_flag && <div className={"mt-4 rounded-lg px-4 py-3 " +
      (order.called_back ? "border-2 border-alert bg-[#F8E8E4] text-alert-dark" : "bg-alert text-white")}>
      <p className="text-xl font-black"><span aria-hidden="true">⚠ </span>ALLERGY · {order.called_back ? "Callback recorded" : "Call customer before approving"}</p>
      {order.staff_notes.filter(f => f.category === "allergy").map((note,i) =>
        <p className="mt-1 whitespace-pre-wrap text-lg font-bold" key={i}>{note.details}</p>)}
    </div>}
    {!!badges.length && <div className="mt-3 flex flex-wrap gap-2">
      {badges.map(badge => <span key={String(badge)} className="rounded bg-[#F2D27A] px-2.5 py-1 text-sm font-black text-rail">{badge}</span>)}
    </div>}
    {order.staff_notes.filter(f => f.category !== "allergy").map((note,i) =>
      <p key={i} className="mt-2 whitespace-pre-wrap">
        <strong className="capitalize">{note.category.replaceAll("_"," ")}</strong> · {note.details}
      </p>)}
  </>;
}

function Actions({ order, decide, offline }: { order: Order; decide: Decide; offline: boolean }) {
  const [rejecting,setRejecting] = useState(false);
  const [reason,setReason] = useState("");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const blocked = order.allergy_flag && !order.called_back;

  async function save(action: Action) {
    setBusy(true);
    setError("");
    try {
      await decide(order.id, action, action === "reject" ? reason.trim() : undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this decision.");
    } finally {
      setBusy(false);
    }
  }

  const button = "min-h-12 cursor-pointer rounded-lg border-2 px-4 text-lg font-bold disabled:cursor-not-allowed disabled:opacity-45";
  return <fieldset disabled={busy || offline} className="mt-5">
    {rejecting ? <form onSubmit={e => { e.preventDefault(); if (reason.trim()) void save("reject"); }}>
      <label className="block text-lg font-bold">Reason for rejection
        <textarea autoFocus required maxLength={500} rows={2} value={reason}
          onChange={e => setReason(e.target.value)}
          className="mt-1 w-full rounded-lg border-2 border-tan bg-white p-3 text-lg font-normal" />
      </label>
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" className={button + " border-tan hover:border-brown"} onClick={() => { setRejecting(false); setError(""); }}>Cancel</button>
        <button disabled={!reason.trim()} className={button + " border-alert bg-alert text-white hover:bg-alert-dark"}>Confirm rejection</button>
      </div>
    </form> : <div className="flex flex-wrap gap-2">
      <button className={button + " border-alert text-alert hover:bg-[#F8E8E4]"}
        onClick={() => setRejecting(true)}>Reject</button>
      {!order.called_back && <button onClick={() => save("called_back")}
        className={button + " grow " + (blocked ? "border-alert bg-alert text-white hover:bg-alert-dark" : "border-brown hover:bg-cream")}>Mark called back</button>}
      <button onClick={() => save("approve")} disabled={blocked} aria-describedby={blocked ? order.id + "-locked" : undefined}
        className={button + " grow border-green bg-green text-cream hover:bg-green-dark"}>Approve</button>
    </div>}
    {blocked && !rejecting && <p id={order.id + "-locked"} className="mt-2 font-bold text-alert-dark">Call the customer, then tap Mark called back to unlock Approve.</p>}
    {error && <p className="mt-2 font-bold text-alert" role="alert">{error}</p>}
  </fieldset>;
}

type Props = { order: Order; labels: Labels; decide: Decide; offline: boolean; fresh?: boolean };

export default function Ticket({ order, labels, decide, offline, fresh = false }: Props) {
  const open = order.status === "pending_review" || order.status === "needs_attention";
  const stamp = new Date(order.createdAt);
  const phone = order.customer.callback_phone.replace(/^(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3");
  const actions = { approve: "Approved", reject: "Rejected", called_back: "Called back" };
  const danger = order.allergy_flag && !order.called_back && open;
  return <article aria-label={"Order " + order.id + (danger ? ", allergy, call customer before approving" : fresh ? ", new" : "")}
    className="min-w-0 drop-shadow-[0_3px_5px_rgb(43_38_32/.2)] [overflow-wrap:anywhere]">
    {/* Hanging clip that holds the ticket on the rail. */}
    <div aria-hidden="true" className="mx-auto -mb-1 h-4 w-14 rounded-b-md bg-gold" />
    <div className={"ticket-tear rounded-b-xl bg-paper " + (danger ? "outline-4 -outline-offset-4 outline-alert" : fresh ? "outline-4 -outline-offset-4 outline-green" : "")}>
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-dashed border-tan px-5 pt-3 pb-2">
        <h2 className="font-serif text-3xl font-bold tabular-nums">{order.id}</h2>
        {fresh && <span className="rounded-full bg-green px-3 py-1 text-base font-bold text-cream">New</span>}
        <time dateTime={order.createdAt} className="text-lg font-bold text-brown">
          {stamp.toLocaleDateString("en-US",{ month: "short", day: "numeric" })} · {time(order.createdAt)}
        </time>
      </header>
      <div className="px-5 pt-3 pb-5 text-lg">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-2xl font-bold">{order.customer.first_name}</p>
          <span className="rounded-full bg-rail px-3 py-0.5 text-sm font-bold capitalize text-cream">{order.customer.order_type}</span>
        </div>
        <p className="text-xl tabular-nums text-brown">{phone}</p>
        {order.pickup_wait_minutes != null && <p className="mt-2 font-bold">Pickup wait quoted · {order.pickup_wait_minutes} min</p>}
        <Flags order={order} />
        <ul className="mt-3 divide-y divide-dashed divide-tan border-t-2 border-ink">
          {order.lines.map(line => <TicketLine key={line.line_id} line={line} labels={labels} />)}
        </ul>
        <div className="flex items-baseline justify-between gap-2 border-t-2 border-ink pt-3">
          <span className="font-bold">{order.price_pending ? "Known amount" : "Subtotal"} before tax</span>
          <span className="tabular-nums">{money(order.subtotal)}</span>
        </div>
        {order.tax !== undefined && <>
          <div className="flex justify-between"><span>Sales tax</span><span>{money(order.tax)}</span></div>
          <div className="flex items-baseline justify-between gap-2 font-bold">
            <span>Total with tax</span><strong className="font-serif text-3xl tabular-nums">{money(order.total)}</strong>
          </div>
        </>}
        {order.price_pending && <p className="mt-1 font-semibold text-note">A team member will confirm the final total.</p>}
        {order.history.map((entry,i) =>
          <p key={i} className="mt-2"><strong>{actions[entry.action]}</strong> · {time(entry.at)}
            {entry.reason && <span className="block whitespace-pre-wrap">{entry.reason}</span>}
          </p>)}
        {open && <Actions order={order} decide={decide} offline={offline} />}
        {order.status === "approved" && <button type="button" onClick={() => printKitchenTicket(order, labels)}
          className="mt-4 min-h-12 w-full cursor-pointer rounded-lg border-2 border-ink px-4 text-lg font-bold hover:bg-cream">
          <span aria-hidden="true">🖨 </span>Print ticket</button>}
      </div>
    </div>
  </article>;
}
