import { useState } from "react";
import { normalize } from "../../../lib/menu/resolve";
import { money } from "../../dashboard/labels";
import type { consoleMenu } from "./catalog";

export type MenuEntry = ReturnType<typeof consoleMenu>[number];
type TryItem = (tool: "add_item" | "add_pizza", input: object) => void;
const field = "mt-1 min-h-11 w-full rounded-lg border border-tan bg-white px-3 text-base text-ink";

function ItemForm({ item, onTry }: { item: MenuEntry; onTry: TryItem }) {
  const [portion,setPortion] = useState(item.portions.length === 1 ? item.portions[0].id : "");
  const [answers,setAnswers] = useState<Record<string,string>>({});
  // Several answers travel in one set of parentheses, separated by commas.
  const given = item.choices.map(c => answers[c.id]).filter(Boolean);
  const missing = item.choices.some(c => c.required && !c.included && !answers[c.id]);
  function tryItem() {
    const name = given.length ? item.name + " (" + given.join(", ") + ")" : item.name;
    if (item.simple) onTry("add_item",{item:name,variant:portion || undefined});
    else onTry("add_pizza",{item:name,size:portion});
  }
  return <div className="mt-4 space-y-3 border-t border-tan pt-3">
    <div>
      <h3 className="font-serif text-xl font-bold">{item.name}</h3>
      <p className="text-sm text-brown">{item.category} {item.detailsSource && "· " + item.detailsSource}</p>
    </div>
    {item.description && <p>{item.description}</p>}
    <label className="block font-bold">{item.simple ? "Portion" : "Pizza size"} · Base price
      {item.source && <span className="block text-sm text-note">{item.source}</span>}
      <select className={field} value={portion} onChange={e=>setPortion(e.target.value)}>
        {item.portions.length > 1 && <option value="">{item.simple ? "Ask for a portion" : "Choose a size"}</option>}
        {item.portions.map(p=><option key={p.id} value={p.id}>{p.label} · {money(p.price)}</option>)}
      </select>
    </label>
    {item.choices.map(choice => <label key={choice.id} className="block font-bold">{choice.prompt}
      <select className={field} value={answers[choice.id] ?? ""}
        onChange={e=>setAnswers({...answers,[choice.id]:e.target.value})}>
        <option value="">{choice.included ? "Comes with " + choice.included
          : choice.required ? "Ask for a choice" : "Leave unspecified"}</option>
        {choice.options.map(label=><option key={label}>{label}</option>)}
      </select>
    </label>)}
    <button type="button" disabled={!item.simple && !portion} onClick={tryItem}
      className="min-h-12 w-full cursor-pointer rounded-lg bg-green font-bold text-white hover:bg-green-dark disabled:cursor-default disabled:opacity-50">
      {(!portion || missing) ? "Check the follow-up question" : "Add to demo cart"}
    </button>
  </div>;
}

export function MenuPicker({ items, busy, sent, onTry, open, setOpen }: {
  items: MenuEntry[]; busy: boolean; sent: boolean; onTry: TryItem; open: boolean; setOpen: (open: boolean) => void;
}) {
  const [query,setQuery] = useState("");
  const [selected,setSelected] = useState("");
  const term = normalize(query);
  const visible = items.filter(i=>[i.name, i.category, ...i.aliases].some(s=>normalize(s).includes(term)));
  const item = visible.find(i=>i.id===selected) ?? (visible.length === 1 ? visible[0] : undefined);
  return <details open={open} onToggle={e=>setOpen(e.currentTarget.open)}
    className="mb-4 rounded-xl border border-tan bg-paper p-4 shadow-sm">
    <summary className="cursor-pointer font-serif text-xl font-bold text-green">Try a menu item</summary>
    <p className="mt-2 text-sm text-brown">Try a draft without a call. Close this panel to use the tools manually.</p>
    {sent && <p className="mt-2 font-bold">Start a new session to try another item.</p>}
    <fieldset disabled={busy || sent} className="mt-3 min-w-0">
      <label className="block font-bold">Search by name or category
        <input type="search" className={field} value={query} onChange={e=>{setQuery(e.target.value); setSelected("");}} />
      </label>
      <select aria-label="Menu item" className={field} value={item?.id ?? ""} onChange={e=>setSelected(e.target.value)}>
        <option value="">{visible.length ? "Choose an item ("+visible.length+")" : "No matching items"}</option>
        {visible.map(i=><option key={i.id} value={i.id}>{i.name}</option>)}
      </select>
      {item && <ItemForm key={item.id} item={item} onTry={onTry} />}
    </fieldset>
  </details>;
}
