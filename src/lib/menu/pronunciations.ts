import { z } from "zod";
import type { Menu } from "./schema";

export type Pronunciations = Record<string,string>;

export function pizzaNames(menu: Menu) {
  return menu.items.filter(item => item.type !== "simple").map(item => ({
    id:item.id, name:item.name,
    category:menu.categories.find(c => c.id === item.category)!.name,
  })).sort((a,b) => a.name.localeCompare(b.name,"en"));
}

export function pronunciationSchema(menu: Menu) {
  const ids = new Set(pizzaNames(menu).map(p => p.id));
  const spelling = z.string().trim().max(100).regex(/^[\p{L}\p{M} '\u2019-]*$/u)
    .refine(s => !s || /\p{L}/u.test(s));
  return z.record(z.string().refine(id => ids.has(id)),spelling);
}

// Only rewrite speech fields. Prices, item IDs and customer or kitchen text stay intact.
export function voiceReply<T extends { say: string; readback?: string }>(
  reply: T, menu: Menu, entries: Pronunciations,
) {
  const names = new Map(pizzaNames(menu).filter(p => entries[p.id]).map(p => [p.name,entries[p.id]]));
  const alternatives = [...names.keys()].sort((a,b) => b.length-a.length)
    .map(name => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = new RegExp("(?<![\\p{L}\\d])(" + alternatives.join("|") + ")(?![\\p{L}\\d])","gu");
  // The shop says "Shoppe" like "shop" (Shoppemade = "shop-made"). Voices otherwise say "shop-ee".
  const speak = (text: string) => (names.size ? text.replace(pattern, name => names.get(name)!) : text)
    .replace(/Shoppe(?=made|['’]s|\b)/g, "Shop");
  return { ...reply, say:speak(reply.say), ...(reply.readback ? { readback:speak(reply.readback) } : {}) };
}
