"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Order } from "../../lib/orders/order";
import type { Labels } from "./labels";
import Ticket, { type Decide } from "./ticket";
import { PickupWait } from "./pickup-wait";
import { Nameplate } from "../brand";
import { newArrivals, playChime, unlockSound, type Arrival } from "./alerts";

const groups = [
  ["pending_review", "New", "No new orders. Submitted pickup orders will appear here."],
  ["needs_attention", "Needs attention", "No orders need attention."],
  ["approved", "Approved", "No orders have been approved yet."],
  ["rejected", "Rejected", "No orders have been rejected."],
] as const;

export default function Dashboard({ labels, staff }: { labels: Labels; staff: boolean }) {
  const [orders,setOrders] = useState<Order[]>();
  const [selected,setSelected] = useState<Order["status"]>("pending_review");
  const [offline,setOffline] = useState(false);
  const [message,setMessage] = useState("");
  const revision = useRef(0);
  const [resetting,setResetting] = useState(false);
  const [arrivals,setArrivals] = useState<Arrival[]>([]);
  const [sound,setSound] = useState(false);
  // Refs, because the 2-second poll below reads them without restarting.
  const soundOn = useRef(false);
  const seen = useRef<Set<string> | undefined>(undefined);

  async function toggleSound() {
    if (soundOn.current) {
      soundOn.current = false;
      setSound(false);
      return;
    }
    const ok = await unlockSound();
    soundOn.current = ok;
    setSound(ok);
    if (ok) playChime(false); // a sample, so staff know the volume is up
    else setMessage("This browser blocked sound. Tap Turn on sound again.");
  }

  async function resetDemo() {
    if (!window.confirm("Clear all demo orders, draft carts and pickup time, and resume orders? End active calls first. This cannot be undone.")) return;
    setResetting(true);
    setMessage("");
    try {
      const response = await fetch("/api/orders", {
        method: "DELETE", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed: true }),
      });
      if (!response.ok) throw new Error();
      revision.current++;
      setOrders([]);
      // Order numbers restart after a reset, so start the "already seen" list over.
      seen.current = new Set();
      setArrivals([]);
      setSelected("pending_review");
      setMessage("Demo reset. Start a new call to practice again.");
    } catch {
      setMessage("Could not confirm reset. Check the dashboard before retrying.");
    } finally {
      setResetting(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    let loading = false;
    async function refresh() {
      if (loading) return;
      loading = true;
      const version = revision.current;
      try {
        const response = await fetch("/api/orders", {
          cache: "no-store",
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
        });
        if (response.status === 401) {
          window.location.replace("/staff");
          return;
        }
        if (!response.ok) throw new Error();
        const data: Order[] = await response.json();
        // A slow poll must never undo a decision that finished after it started.
        if (!controller.signal.aborted && version === revision.current) {
          setOrders(data);
          const fresh = newArrivals(seen.current, data);
          seen.current = new Set(data.map(o => o.sessionId));
          if (fresh.length) {
            setArrivals(old => [...old, ...fresh]);
            if (soundOn.current) playChime(fresh.some(a => a.urgent));
          }
          setOffline(false);
        }
      } catch {
        if (!controller.signal.aborted && version === revision.current) setOffline(true);
      } finally {
        loading = false;
      }
    }
    void refresh();
    const timer = setInterval(refresh,2000);
    return () => { clearInterval(timer); controller.abort(); };
  },[]);

  const decide: Decide = async (id, action, reason) => {
    setMessage("");
    const response = await fetch("/api/orders/" + encodeURIComponent(id), {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, reason }), signal: AbortSignal.timeout(10000),
    });
    const updated = await response.json();
    if (!response.ok) throw new Error(updated.error?.message ?? "Unable to save the decision.");
    revision.current++;
    setOrders(current => current?.map(o => o.id === id ? updated : o));
    const result = { approve: "approved", reject: "rejected", called_back: "callback recorded" };
    setMessage(id + " · " + result[action]);
  };

  // The alert stays up until staff tap it or every new order has been decided.
  const waiting = arrivals.filter(a => orders?.some(o => o.id === a.id &&
    (o.status === "pending_review" || o.status === "needs_attention")));
  const urgent = waiting.some(a => a.urgent);

  // Show the count in the browser tab too, so it's visible from another tab.
  useEffect(() => {
    const base = "Employee dashboard | Gourmet Pizza AI";
    document.title = waiting.length ? `(${waiting.length}) New order · ${base}` : base;
  }, [waiting.length]);

  function viewArrivals() {
    setSelected(urgent ? "needs_attention" : "pending_review");
    setArrivals([]);
    setMessage("");
  }

  const active = groups.find(([key]) => selected === key)!;
  const visible = (orders ?? []).filter(o => o.status === selected)
    .sort((a,b) => b.createdAt.localeCompare(a.createdAt));
  const tool = "inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border-2 px-4 font-bold";
  return <div className="dashboard">
    <header className="on-dark bg-rail text-cream">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 pt-3 pb-2 sm:px-6">
        <Nameplate />
        <h1 className="font-serif text-2xl font-bold">Employee dashboard</h1>
          {staff && <form action="/api/staff" method="post">
            <button className="cursor-pointer rounded-lg border border-gold px-4 py-2" name="action" value="logout">Sign out</button>
          </form>}
        <div role="status" className="flex items-center gap-2 text-[#E9DDBF]">
          <span aria-hidden="true" className={"size-3 rounded-full " + (offline ? "bg-[#F0A396]" : orders ? "bg-sage" : "bg-amber-300")}/>
          {offline ? "Reconnecting…" : orders ? "Live · Every 2 seconds" : "Loading orders…"}
        </div>
        <button type="button" onClick={toggleSound} aria-pressed={sound}
          className={tool + " ml-auto " + (sound ? "border-sage text-cream hover:bg-[#3A332B]" : "border-[#F2D27A] bg-[#F2D27A] text-rail hover:bg-[#F6DE9B]")}>
          <span aria-hidden="true">{sound ? "🔔" : "🔕"}</span>{sound ? "Sound on" : "Turn on sound"}
        </button>
      </div>
    </header>
    {/* Wait time and pause stay pinned on the counter tablet (and larger) while staff scroll tickets. */}
    <div className="z-20 md:sticky md:top-0">
      <PickupWait resetting={resetting} />
    </div>
    <div className="mx-auto max-w-7xl px-4 pb-10 sm:px-6">
      <div role="alert">
        {waiting.length > 0 && <button type="button" onClick={viewArrivals}
          className={"mt-5 flex min-h-16 w-full cursor-pointer items-center justify-between gap-4 rounded-xl border-4 px-5 py-3 text-left text-xl font-bold text-white shadow-md " +
            (urgent ? "border-[#F0A396] bg-alert hover:bg-alert-dark" : "border-sage bg-green hover:bg-green-dark")}>
          <span>
            {urgent ? "⚠ Call the customer before approving · " : "🔔 New order · "}
            {waiting.map(a => a.id).join(", ")}
          </span>
          <span className={"shrink-0 rounded-lg bg-white px-4 py-2 text-lg " + (urgent ? "text-alert" : "text-green")}>View</span>
        </button>}
      </div>
      <div role="group" aria-label="Filter orders" className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {groups.map(([key,label]) => {
          const count = orders?.filter(order => order.status === key).length ?? 0;
          const alarm = key === "needs_attention" && count > 0;
          const badge = alarm ? "bg-alert text-white" : selected === key ? "bg-cream text-rail" : "bg-[#E9DDBF] text-rail";
          return <button key={key} aria-pressed={selected === key} onClick={() => { setSelected(key); setMessage(""); }}
            className={"flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 px-3 text-base font-bold lg:text-lg " +
              "aria-pressed:border-rail aria-pressed:bg-rail aria-pressed:text-cream " +
              (alarm ? "border-alert bg-paper text-alert" : "border-tan bg-paper text-ink hover:border-brown")}>
            {label}<span className={"min-w-8 rounded-full px-2 py-0.5 text-base " + badge}>{count}</span>
          </button>;
        })}
      </div>
      <p role="status" className="mt-4 text-lg font-bold text-green empty:hidden">{message}</p>
      {offline && <p className="mt-4 rounded-xl border-2 border-alert bg-[#F8E8E4] p-4 text-lg font-bold text-alert-dark" role="alert">
        Orders may be out of date. Decisions are paused while the dashboard reconnects.
      </p>}
      {/* The rail the paper tickets hang from, like the kitchen line. */}
      <div aria-hidden="true" className="mt-6 h-3 rounded-full border-b-[3px] border-gold bg-rail" />
      {!orders ? <p className="py-16 text-center text-lg text-brown">Loading orders…</p>
        : !visible.length && <p className="py-16 text-center text-lg text-brown">{active[2]}</p>}
      <section aria-label={active[1] + " orders"}
        className="grid items-start gap-x-5 gap-y-6 pt-1 md:grid-cols-2 xl:grid-cols-3">
        {visible.map(order => <Ticket key={order.sessionId} order={order} decide={decide} labels={labels}
          offline={offline || resetting} fresh={waiting.some(a => a.id === order.id)} />)}
      </section>
      {!staff && <footer className="mt-14 flex flex-wrap items-center gap-3 border-t border-tan pt-5">
        <span className="font-bold text-brown">Demo tools</span>
        <Link className={tool + " border-tan bg-paper hover:border-brown"} href="/dev/tools" target="_blank" rel="noopener">
          Tool console<span className="sr-only"> (opens in a new tab)</span><span aria-hidden="true">↗</span>
        </Link>
        <button onClick={resetDemo} disabled={!orders || offline || resetting}
          className={tool + " border-alert bg-paper text-alert hover:bg-[#F8E8E4] disabled:cursor-not-allowed disabled:opacity-50"}>
          {resetting ? "Resetting…" : "Reset demo"}
        </button>
      </footer>}
    </div>
  </div>;
}
