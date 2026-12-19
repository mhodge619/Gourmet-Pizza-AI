"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Pronunciations, pizzaNames } from "../../../lib/menu/pronunciations";

export default function Editor({ pizzas, initial }: { pizzas: ReturnType<typeof pizzaNames>; initial: Pronunciations }) {
  const [saved,setSaved] = useState(initial);
  const [values,setValues] = useState(initial);
  const [query,setQuery] = useState("");
  const [category,setCategory] = useState("");
  const [missing,setMissing] = useState(false);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [audio,setAudio] = useState("");
  const changed = pizzas.filter(p => (values[p.id] ?? "") !== (saved[p.id] ?? ""));
  const visible = pizzas.filter(p => (!category || category === p.category) &&
    (!missing || !saved[p.id]) && p.name.toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => {
    window.speechSynthesis?.getVoices();
  },[]);

  useEffect(() => {
    if (!changed.length) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true; };
    window.addEventListener("beforeunload",warn);
    return () => window.removeEventListener("beforeunload",warn);
  },[changed.length]);

  function preview(text: string) {
    const synth = window.speechSynthesis;
    const voice = synth?.getVoices().find(v => v.localService && v.lang.startsWith("en"));
    if (!voice) return setAudio("No local English voice is ready. Try again or install a Windows speech voice.");
    synth.cancel();
    const sample = new SpeechSynthesisUtterance(text);
    sample.voice = voice;
    sample.onerror = e => {
      if (!["canceled","interrupted"].includes(e.error)) setAudio("Preview unavailable. Check your device audio.");
    };
    setAudio("");
    synth.speak(sample);
  }

  async function save() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/pronunciations",{
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify(Object.fromEntries(changed.map(p=>[p.id,values[p.id]]))),
      });
      const next = await response.json();
      if (!response.ok) return setMessage(next.error ?? "Could not save. Please retry.");
      setSaved(next);
      setValues(next);
      setMessage("Saved on this computer.");
    } catch { setMessage("Could not save. Check the local app and retry."); }
    finally { setBusy(false); }
  }

  const field = "min-h-11 rounded-lg border border-tan bg-white px-3 text-base focus:outline-2 focus:outline-green";
  return <section className="tool-console">
    <Link href="/" className="font-bold text-green underline">← Gourmet Pizza AI</Link>
    <h1 className="mt-6 font-serif text-4xl font-bold">Pizza pronunciations</h1>
    <p className="mt-3 max-w-2xl text-lg">Spell each name the way Eric should say it. Try “wah-HAH-kah” for Oaxaca, or use your own spelling. Leave blank to use the menu name.</p>
    <p className="mt-2 text-brown">Listen uses an English voice on your device. Eric’s voice may sound different. Text orders and tickets keep the menu names.</p>
    <div className="mt-6 flex flex-wrap items-center gap-3">
      <input type="search" aria-label="Search pizzas" placeholder="Search pizzas" className={field+" min-w-0 grow"} value={query} onChange={e=>setQuery(e.target.value)} />
      <select aria-label="Pizza category" className={field+" max-w-full"} value={category} onChange={e=>setCategory(e.target.value)}>
        <option value="">All categories</option>
        {[...new Set(pizzas.map(p=>p.category))].sort().map(c=><option key={c}>{c}</option>)}
      </select>
      <label className="flex items-center gap-2"><input type="checkbox" checked={missing} onChange={e=>setMissing(e.target.checked)} /> Only unfilled</label>
    </div>
    <div className="sticky top-0 z-10 mt-5 rounded-t-xl bg-rail px-4 py-3 text-cream">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><strong>{Object.keys(saved).length} of {pizzas.length} saved</strong> · {visible.length} shown
          <p role="status" className="text-sm">{message || (changed.length ? changed.length+" unsaved" : "Voice practice only")}</p>
        </div>
        <button disabled={busy || !changed.length} onClick={save} className="min-h-11 cursor-pointer rounded-lg bg-cream px-4 font-bold text-green-dark disabled:cursor-default disabled:opacity-60">{busy ? "Saving…" : "Save changes"}</button>
      </div>
      {audio && <p role="alert">{audio}</p>}
    </div>
    <div className="divide-y divide-tan rounded-b-xl border border-tan bg-paper">
      {!visible.length && <p className="p-5">No pizzas match these filters.</p>}
      {visible.map(p=><div key={p.id} className="grid gap-2 p-4 sm:grid-cols-[1fr_1.5fr] sm:items-center">
        <label htmlFor={p.id}><strong className="font-serif text-lg">{p.name}</strong>
          <span className="block text-sm text-brown">{p.category}</span></label>
        <div className="flex gap-2">
          <input id={p.id} className={field+" min-w-0 grow"} disabled={busy} maxLength={100} spellCheck={false}
            placeholder="Sounds like…" value={values[p.id] ?? ""} onChange={e=>{
              setValues({...values,[p.id]:e.target.value}); setMessage("");
            }} />
          <button type="button" aria-label={"Listen to "+p.name} onClick={()=>preview(values[p.id]?.trim() || p.name)}
            className="cursor-pointer rounded-lg bg-green px-4 font-bold text-white hover:bg-green-dark">Listen</button>
        </div>
      </div>)}
    </div>
  </section>;
}
