import React, { useEffect, useRef, useState } from "react";
import type { Kitchen, KitchenCommand } from "../../lib/kitchen/state";

type Props = { state: Kitchen; disabled: boolean; change: (action: KitchenCommand) => void; loading?: boolean };

const key = "min-h-12 min-w-12 cursor-pointer rounded-lg border-2 px-3 text-lg font-bold disabled:cursor-not-allowed disabled:opacity-40";
const quiet = key + " border-[#6B5F4C] bg-[#3A332B] text-cream hover:bg-[#4A4136]";

function updatedAt(iso: string | null) {
  return iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—";
}

// Pinned staff bar: pickup wait and the pause switch, always in view.
export function KitchenControls({ state, disabled, change, loading = false }: Props) {
  const { pickup_wait_minutes: wait, accepting_orders: open, updated_at: updated } = state;
  // Pausing turns callers away, so it asks first. Resuming doesn't.
  const [confirming, setConfirming] = useState(false);
  const showConfirm = confirming && open && !disabled;

  return <section aria-label="Pickup wait" className="on-dark bg-rail text-cream shadow-[0_4px_12px_rgb(43_38_32/.3)]">
    {!open && <p role="alert" className="bg-alert px-5 py-3 text-center text-lg font-bold text-white">
      Orders paused · New calls and order submissions are blocked.
    </p>}
    <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
      <div className="min-w-36">
        <h2 className="text-sm font-bold text-[#E9DDBF]">Pickup wait</h2>
        <p aria-live="polite" className="font-serif text-4xl leading-tight font-bold tabular-nums">
          {loading ? "…" : wait === null ? <>Not set<span className="block font-sans text-sm font-normal text-[#E9DDBF]">Eric won&apos;t quote a time</span></> : wait + " min"}
        </p>
        <p className="text-sm text-[#E9DDBF]">{loading ? "Loading pickup wait…" : "Last updated " + updatedAt(updated)}</p>
      </div>
      <fieldset disabled={disabled} className="flex min-w-0 flex-wrap items-center gap-2">
        <legend className="sr-only">Change pickup wait</legend>
        <button className={quiet} aria-label="Wait minus 5 minutes" disabled={wait === null || wait <= 5} onClick={() => change({action:"adjust", delta:-5})}>−5</button>
        <button className={quiet} aria-label="Wait plus 5 minutes" disabled={wait === null || wait >= 120} onClick={() => change({action:"adjust", delta:5})}>+5</button>
        {[25,30,40].map(minutes => <button key={minutes} aria-pressed={wait === minutes}
          className={quiet + " aria-pressed:border-cream aria-pressed:bg-cream aria-pressed:text-rail"}
          onClick={() => change({action:"set", minutes})}>{minutes} min</button>)}
        <button className={quiet} disabled={wait === null} onClick={() => change({action:"clear"})}>Clear</button>
      </fieldset>
      <div className="ml-auto">
        {showConfirm
          ? <div role="group" aria-label="Confirm pause" onKeyDown={e => { if (e.key === "Escape") setConfirming(false); }} className="flex flex-wrap items-center gap-2 rounded-xl bg-[#3A332B] p-2">
            <p className="px-2 font-bold">Pause new orders? Eric will turn callers away.</p>
            <button autoFocus className={quiet} onClick={() => setConfirming(false)}>Keep taking orders</button>
            <button className={key + " border-white bg-alert text-white hover:bg-alert-dark"}
              onClick={() => { setConfirming(false); change({action:"pause"}); }}>Pause orders</button>
          </div>
          : <button type="button" role="switch" aria-checked={open} aria-label="Accepting orders" disabled={disabled}
            className={"flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 px-4 text-lg font-bold disabled:cursor-not-allowed disabled:opacity-60 " +
              (open ? "border-sage bg-green text-cream hover:bg-green-dark" : "border-white bg-alert text-white hover:bg-alert-dark")}
            onClick={() => open ? setConfirming(true) : change({action:"resume"})}>
            <span aria-hidden="true" className="flex w-11 rounded-full bg-black/25 p-1"><span className={"size-5 rounded-full bg-white " + (open ? "ml-auto" : "")}/></span>
            <span>{loading ? "Checking orders…" : open ? "Accepting orders" : "Temporarily paused"}
              <span className="block text-left text-sm font-normal">{loading ? "Please wait" : open ? "Tap to pause" : "Tap to resume"}</span></span>
          </button>}
      </div>
    </div>
    <div aria-hidden="true" className="gingham h-3.5 border-y-2 border-gold" />
  </section>;
}

// Shown only while loading. A local copy, because importing the real one would pull Zod into the browser.
const loadingState: Kitchen = { pickup_wait_minutes: null, accepting_orders: true, updated_at: null };

export function PickupWait({ resetting }: { resetting: boolean }) {
  const [state,setState] = useState<Kitchen>();
  const [saving,setSaving] = useState(false);
  const [offline,setOffline] = useState(false);
  const [error,setError] = useState("");
  const revision = useRef(0);

  useEffect(() => {
    if (resetting || saving) return;
    const controller = new AbortController();
    const version = revision.current;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const response = await fetch("/api/kitchen", { cache:"no-store", signal:controller.signal });
        if (!response.ok) throw new Error();
        const latest = await response.json();
        if (controller.signal.aborted || version !== revision.current) return;
        setState(latest);
        setOffline(false);
      } catch {
        if (controller.signal.aborted) return;
        setOffline(true);
      }
      timer = setTimeout(refresh,2000);
    }
    void refresh();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [resetting,saving]);

  async function change(input: KitchenCommand) {
    revision.current++;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/kitchen", {
        method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(input),
        signal:AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error();
      setState(await response.json());
    } catch {
      setError("Could not confirm the change. Check the current pickup wait.");
    } finally {
      setSaving(false);
    }
  }

  return <>
    {/* Until the first load, show the same bar disabled so the page doesn't jump. */}
    {state ? <KitchenControls state={state} disabled={offline || saving || resetting} change={change} />
      : <KitchenControls state={loadingState} disabled loading change={() => {}} />}
    {(offline || error) && <p role="alert" className="bg-[#F8E8E4] px-6 py-2 font-bold text-alert-dark">
      {offline ? "Kitchen status unavailable. Retrying…" : error}
    </p>}
  </>;
}
