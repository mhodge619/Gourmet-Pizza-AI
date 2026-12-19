import type { Item, Menu, OptionKind } from "./schema";
import { choiceOption } from "./choices";

export function normalize(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}|['’]/gu, "")
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ")
    // Speech-to-text writes the shop's "Shoppe" as "shop", so treat both spellings alike.
    .replace(/shoppe/g, "shop").trim();
}

type Row = { id: string; name?: string; label?: string; aliases?: string[] };

// A menu alias can itself end in parentheses. Only split off an actual answer.
export function itemSelection(menu: Menu, item: string) {
  const choice = item.match(/\s*\(([^()]+)\)\s*$/);
  if (!choice || lookup(menu.items,item,false).kind !== "not_found") return { name: item };
  return { name: item.slice(0, choice.index).trim(), answer: choice[1].trim() };
}

export function specialtyHalves(menu: Menu, item: string) {
  const match = item.trim().match(/^half\s+(.+?)(?:\s*[,/&+]\s*|\s+)(?:and\s+)?half\s+(.+)$/i);
  return match?.slice(1).map(part => itemSelection(menu,part));
}

export function choiceName(menu: Menu, item: Item, group: string, id: string) {
  return choiceOption(menu,item,group,id)?.name ?? menu.ingredients.find(i => i.id === id)?.name ?? id.replaceAll("_"," ");
}
type Result = { kind: "match"; id: string } | { kind: "ambiguous"; options: string[] }
  | { kind: "not_found"; suggestions: string[] };

function distance(a: string, b: string) {
  let costs = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 0; i < a.length; i++) {
    const next = [i + 1];
    for (let j = 0; j < b.length; j++)
      next.push(Math.min(next[j] + 1, costs[j + 1] + 1, costs[j] + Number(a[i] !== b[j])));
    costs = next;
  }
  return costs[b.length];
}

function matches(options: string[]): Result {
  return options.length === 1 ? { kind: "match", id: options[0] } : { kind: "ambiguous", options };
}

export function lookup(rows: Row[], query: string, fuzzy = true): Result {
  const key = normalize(query).replaceAll(" ", "");
  if (!key) return { kind: "not_found", suggestions: [] };
  const entries = rows.map(row => ({
    id: row.id, names: [row.id, row.name, row.label, ...row.aliases ?? []]
      .filter(Boolean).map(name => normalize(name!).replaceAll(" ", "")),
  }));
  const exact = entries.filter(row => row.names.includes(key));
  if (exact.length) return matches(exact.map(row => row.id));
  const ranked = entries.map(row => {
    const score = Math.min(...row.names.map(candidate => {
      if (key.replace(/s$/, "") === candidate.replace(/s$/, "")) return 0.5;
      return distance(key, candidate);
    }));
    return { id: row.id, score };
  }).sort((a,b) => a.score - b.score);
  const best = ranked[0]?.score;
  // A typo must never turn one numeric size or weight into a different one.
  if (best <= 0.5 || (fuzzy && !/\d/.test(key) && key.length >= 5 && best === 1))
    return matches(ranked.filter(r => r.score === best).map(r => r.id));
  return { kind: "not_found", suggestions: ranked.filter(r => r.score <= 3).slice(0,3).map(r => r.id) };
}

// A rough "sounds like" spelling: "say bon" and "C'est Bon" both become "sbn".
export function soundKey(value: string) {
  const text = normalize(value).replace(/\b(the|an?|pizzas?|salads?|please)\b/g, " ").replace(/ /g, "")
    .replace(/ph/g, "f").replace(/ck|q/g, "k").replace(/x/g, "ks").replace(/c(?=[eiy])/g, "s")
    .replace(/c/g, "k").replace(/z/g, "s").replace(/dg/g, "j").replace(/gh/g, "g");
  return text ? (text[0] + text.slice(1).replace(/[aeiouyhw]/g, "")).replace(/(.)\1+/g, "$1") : "";
}

// Callers name salads without the word "salad" ("a Florentine", "the Caesar").
function itemRows(menu: Menu) {
  return menu.items.map(item => /\ssalad$/i.test(item.name)
    ? { ...item, aliases: [...item.aliases, item.name.replace(/\s+salad$/i, "")] } : item);
}

// Menu items that sound like what the caller said, closest first.
export function soundAlikes(menu: Menu, query: string, limit = 3) {
  const key = soundKey(query);
  if (key.length < 2) return [];
  const allowed = Math.max(1, Math.round(key.length / 3));
  // The start of a long name counts too ("Chili Bill's" for Chili Bill's BBQ Chicken Salad),
  // half a point behind a whole-name match.
  const score = (name: string) => {
    const other = soundKey(name);
    const start = key.length >= 3 && other.length > key.length
      ? distance(key, other.slice(0, key.length)) + 0.5 : Infinity;
    return Math.min(distance(key, other), start);
  };
  return menu.items.map(item => ({ id: item.id, score: Math.min(...[item.name, ...item.aliases].map(score)) }))
    .filter(row => row.score <= allowed).sort((a,b) => a.score - b.score).slice(0, limit);
}

export function optionRows(menu: Menu, kind: OptionKind) {
  return menu.pizza_options[kind].map(option => {
    const ingredient = menu.ingredients.find(i => i.id === option.id);
    const aliases = [...option.aliases, ...ingredient?.aliases ?? []];
    const shortNames = aliases.filter(a => a.endsWith(" " + kind)).map(a => a.slice(0,-kind.length-1));
    return { ...option, name: option.name ?? ingredient?.name ?? option.id,
      aliases: [...aliases, ...shortNames] };
  });
}

export function itemByName(menu: Menu, text: string): Result {
  const items = itemRows(menu);
  // Keep full aliases (including those ending in "pizza") ahead of generic wording.
  const direct = lookup(items, text);
  if (direct.kind !== "not_found") return direct;
  const bare = text.replace(/^(the|an?) /, "");
  if (bare !== text) {
    const withoutArticle = lookup(items,bare);
    if (withoutArticle.kind !== "not_found") return withoutArticle;
  }
  if (!/ pizzas?$/.test(text)) return direct;
  const pizzas = menu.items.filter(i => i.type !== "simple");
  const recipe = text.replace(/ pizzas?$/, "");
  const match = lookup(pizzas,recipe);
  return match.kind !== "not_found" || bare === text ? match : lookup(pizzas,bare.replace(/ pizzas?$/, ""));
}

export function resolve(menu: Menu, kind: "item" | "size" | "ingredient" | "variant" | OptionKind,
  query: string, item?: Item): Result {
  const text = normalize(query);
  switch (kind) {
    case "item": {
      const found = itemByName(menu, text);
      if (found.kind !== "not_found") return found;
      // Nothing by spelling. One item that sounds exactly the same is safe to assume;
      // otherwise offer the closest-sounding names so the caller can pick.
      const alike = soundAlikes(menu, text);
      if (alike.length && alike[0].score === 0 && alike[1]?.score !== 0) return { kind: "match", id: alike[0].id };
      return { kind: "not_found", suggestions: [...new Set([...alike.map(a => a.id), ...found.suggestions])].slice(0, 3) };
    }
    case "ingredient": return lookup(menu.ingredients, query);
    case "variant": return lookup(item?.type === "simple" ? item.variants : [],
      text.replace(/^one /, "1 ").replace(/^two /, "2 ").replace(/\b(pounds?|lbs?)\b/, "lb"), false);
    case "size": {
      const digits = text.match(/\d+/g);
      if (digits && digits.length > 1) return { kind: "ambiguous", options: menu.sizes.map(s => s.id) };
      if (digits) return lookup(menu.sizes, digits[0], false);
      if (text === "small") return { kind: "ambiguous",
        options: [...menu.sizes].sort((a,b) => a.inches - b.inches).slice(0,2).map(s => s.id) };
      const numeric = menu.sizes.filter(s => s.aliases.some(a => a.endsWith(" inch") &&
        (" " + text + " ").includes(" " + a.split(" ")[0] + " ")));
      return numeric.length ? matches(numeric.map(s => s.id)) : lookup(menu.sizes, text, false);
    }
    default: return lookup(optionRows(menu, kind), query);
  }
}
