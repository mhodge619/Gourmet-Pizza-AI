"use client";

import Link from "next/link";
import { useState } from "react";
import type { ToolName } from "../../../lib/agent-tools";
import type { respond } from "../../../lib/agent-tools/shared";
import examples from "../../../../demo/tool-inputs.json";
import { MenuPicker, type MenuEntry } from "./menu-picker";
import { money, sourceText } from "../../dashboard/labels";

const steps: [ToolName, object, string][] = [
  ["add_pizza", examples.add_pizza, "Start with the caller’s pizza."],
  ["add_item", { item: examples.add_item.item }, "Leave the portion blank to hear the follow-up question."],
  ["add_item", examples.add_item, "Answer the question with a full order."],
  ["set_customer_info", examples.set_customer_info, "Use the sample name and 555 number."],
  ["get_order_summary", {}, "Read the order back from the cart."],
  ["submit_order", examples.submit_order, "Check the read-back before confirming the caller said yes."],
];

type Reply = ReturnType<typeof respond>;
const pretty = (value: unknown) => JSON.stringify(value, null, 2);

function Receipt({ cart }: { cart?: Reply["cart"] }) {
  return <section className="self-start border border-[#dfd9ca] bg-white p-6 shadow-sm">
    <header className="flex items-center justify-between border-b-2 pb-4">
      <h2 className="font-serif text-3xl">Live cart</h2>
      <span className="font-mono text-sm">{cart?.order_id ?? "DRAFT"}</span>
    </header>
    {cart?.status && <p className="mt-4 bg-green-100 p-3 font-semibold">
      {cart.status.replaceAll("_"," ")} · {cart.order_id}
    </p>}
    {cart?.customer && <p className="pt-4 text-sm">{cart.customer.first_name} · {cart.customer.callback_phone} · Pickup</p>}
    {!!cart?.badges.length && <p className="mt-3 bg-amber-100 p-2 text-sm font-bold">{cart.badges.join(" · ")}</p>}
    {!cart?.lines.length && <p className="py-10 text-center text-stone-500">Run a tool to add your first item.</p>}
    {cart?.lines.map(line => <article key={line.line_id} className="border-b border-dashed border-stone-300 py-4">
      <div className="flex justify-between gap-3">
        <span className="font-mono text-sm text-stone-500">{line.line_id}</span>
        <p className="grow first-letter:uppercase">{line.description}</p>
        <strong className="tabular-nums">{money(line.price.total)}</strong>
      </div>
      {line.notes && <p className="mt-2 break-words text-sm">Note · {line.notes}</p>}
      {line.price.price_pending && <p className="font-bold text-amber-900">Price pending · {line.price.unknown.join(", ")}</p>}
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer underline">Price breakdown</summary>
        {line.price.breakdown.map((p,i) => <div key={i} className="flex justify-between py-1">
          <span>{p.label}</span><span>{money(p.cents)}</span>
        </div>)}
      </details>
      <p className="mt-2 text-xs text-[#914026]">
        {sourceText(line.price.statuses)}
      </p>
    </article>)}
    <div className="flex justify-between gap-2 pt-5 text-lg font-bold">
      <span>{cart?.price_pending ? "Known amount" : "Subtotal"} before tax</span>
      <span>{cart?.subtotal ?? "—"}</span>
    </div>
    {!!cart?.lines.length && <>
      <div className="flex justify-between"><span>Sales tax</span><span>{cart.tax ?? "Pending"}</span></div>
      <div className="flex justify-between font-bold"><span>Total with tax</span><span>{cart.total ?? "Pending"}</span></div>
    </>}
    {cart?.staff_notes.map((note,i) => <p key={i} className="mt-3 break-words text-sm">
      <strong>{note.category.replaceAll("_"," ")}</strong> · {note.details}
    </p>)}
  </section>;
}

export default function Console({ items }: { items: MenuEntry[] }) {
  const [session,setSession] = useState("");
  const [step,setStep] = useState<number | null>(0);
  const [name,setName] = useState<ToolName>("add_pizza");
  const [args,setArgs] = useState(pretty(examples.add_pizza));
  const [reply,setReply] = useState<Reply>();
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const [picking,setPicking] = useState(false);

  function choose(tool: ToolName, index: number | null) {
    setName(tool);
    setStep(index);
    setArgs(pretty(index === null ? examples[tool] : steps[index][1]));
    setError("");
  }

  function restart() {
    setSession(crypto.randomUUID());
    setReply(undefined);
    setPicking(false);
    choose("add_pizza",0);
  }

  async function run(tool: ToolName, json: string, index: number | null) {
    let input;
    try { input = JSON.parse(json); }
    catch { setError("Check the JSON for missing quotes, commas or brackets."); return; }
    const sessionId = session || crypto.randomUUID();
    setSession(sessionId);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/tools/" + tool,{
        method:"POST", headers: { "Content-Type":"application/json" },
        body: JSON.stringify({ sessionId, args: input }),
      });
      const result = await response.json();
      if (!result.cart) { setError(result.error?.message ?? "Check the request."); return; }
      setReply(result);
      if (index !== null && index + 1 < steps.length &&
          (result.ok || (index === 1 && result.error?.code === "MISSING_REQUIRED"))) {
        choose(steps[index+1][0],index+1);
      }
    } catch {
      setError("Could not reach the local tool server. Check that it is running.");
    } finally { setBusy(false); }
  }

  function tryItem(tool: "add_item" | "add_pizza" | "get_order_summary", input: object) {
    const json = pretty(input);
    setStep(null);
    setName(tool);
    setArgs(json);
    void run(tool,json,null);
  }

  return <div className="tool-console">
    <div className="mb-5 flex items-center justify-between gap-3 text-sm">
      <Link className="underline" href="/">← Gourmet Pizza AI</Link>
      <button disabled={busy} onClick={restart} className="cursor-pointer rounded border px-3 py-2 hover:bg-white">New session</button>
    </div>
    <h1 className="font-serif text-5xl tracking-tight">Tool console</h1>
    <p className="mt-2 text-sm">Use demo details only. A new session starts a fresh cart and keeps saved orders.</p>
    <div className="mt-7 grid gap-6 md:grid-cols-[1.15fr_1fr]">
      <div className="min-w-0">
        <MenuPicker items={items} busy={busy} sent={!!reply?.order_id} onTry={tryItem}
          open={picking} setOpen={setPicking} />
        {picking && !!reply?.cart.lines.length && !reply.order_id &&
          <button type="button" className="min-h-11 w-full cursor-pointer rounded-lg border-2 border-green bg-paper font-bold text-green"
            onClick={()=>tryItem("get_order_summary",{})} disabled={busy}>Read back draft</button>}
        <section hidden={picking} className="rounded-lg bg-[#203d32] p-5 text-white">
          <div className="mb-2 flex justify-between text-xs font-bold uppercase tracking-widest text-amber-200">
            <span>{step === null ? "Manual mode" : "Scenario 1"}</span>
            <span>{step !== null && (reply?.order_id ? "Sent" : "Step " + (step+1) + " of " + steps.length)}</span>
          </div>
          <p className="mb-5 text-sm">{reply?.order_id ? "Order sent. Start a new session for another order."
            : step === null ? "Edit the arguments and run the selected tool." : steps[step][2]}</p>
          <label className="block text-sm font-semibold">Tool
            <select className="mt-1 w-full rounded bg-white p-2 font-mono text-base text-stone-900"
              disabled={busy} value={name} onChange={e => choose(e.target.value as ToolName,null)}>
              {Object.keys(examples).map(key => <option key={key}>{key}</option>)}
            </select>
          </label>
          <label className="mt-4 block text-sm font-semibold">JSON arguments
            <textarea value={args} disabled={busy} spellCheck={false} rows={Math.min(11,Math.max(3,args.split("\n").length))}
              onChange={e => { setArgs(e.target.value); setStep(null); }}
              className="mt-1 w-full rounded bg-[#10271f] p-3 font-mono text-sm font-normal text-white" />
          </label>
          <button onClick={() => run(name,args,step)} disabled={busy}
            className="mt-3 w-full cursor-pointer rounded bg-amber-300 py-3 font-bold text-stone-900 hover:bg-amber-200 disabled:opacity-60">
            {busy ? "Running…" : name === "submit_order" && !reply?.order_id ? "Confirm & submit demo order" : "Run tool"}
          </button>
        </section>
        <section aria-live="polite" className="mt-5 break-words">
          {error && <p role="alert" className="text-red-800">{error}</p>}
          {reply && <>
            <h2 className="mb-2 font-semibold">{reply.ok ? "Tool response" : picking ? "Check this choice" : reply.error?.code}</h2>
            <p>{reply.say}</p>
            {reply.warnings.map((w,i) => <p className="mt-2 text-sm text-amber-900" key={i}>{w}</p>)}
            <details className="mt-3">
              <summary className="cursor-pointer text-sm underline">Full JSON response</summary>
              <pre className="mt-2 max-h-96 overflow-auto bg-white p-3 text-xs">{pretty(reply)}</pre>
            </details>
          </>}
        </section>
        {session && <p className="mt-4 break-all font-mono text-xs text-stone-500">Session {session}</p>}
      </div>
      <Receipt cart={reply?.cart} />
    </div>
  </div>;
}
