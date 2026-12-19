import { optionKinds, type Item, type Menu } from "../menu/schema";
import { choiceName, optionRows } from "../menu/resolve";
import type { Line } from "./types";

const small = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const tens = "zero ten twenty thirty forty fifty sixty seventy eighty ninety".split(" ");

export function words(n: number): string {
  if (n < 20) return small[n];
  if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? "-" + small[n % 10] : "");
  const scale = n < 1000 ? 100 : 1000;
  return words(Math.floor(n / scale)) + (scale === 100 ? " hundred" : " thousand") +
    (n % scale ? " " + words(n % scale) : "");
}

export function moneyForSpeech(cents: number) {
  const dollars = Math.floor(cents / 100);
  const change = cents % 100;
  const whole = words(dollars) + (dollars === 1 ? " dollar" : " dollars");
  if (!change) return whole;
  if (dollars && change >= 10) return words(dollars) + " " + words(change);
  return (dollars ? whole + " and " : "") + words(change) + (change === 1 ? " cent" : " cents");
}

const list = new Intl.ListFormat("en-US");
export function describe(line: Line, menu: Menu) {
  const item = menu.items.find(i => i.id === line.item_id)!;
  const name = (id: string) => menu.ingredients.find(i => i.id === id)!.name.toLowerCase();
  const answers = (recipe: Item, choices: Record<string,string>) => Object.entries(choices)
    .map(([group,id]) => choiceName(menu,recipe,group,id).toLowerCase());
  const size = menu.sizes.find(s => s.id === line.size_id);
  let text = words(line.quantity) + " ";
  if (size) text += words(size.inches) + "-inch ";
  if (line.second_half) {
    const other = menu.items.find(i => i.id === line.second_half!.item_id)!;
    const half = (recipe: Item, choices: Record<string,string>) =>
      "half " + recipe.name + answers(recipe,choices).map(label => " with " + label).join("");
    text += half(item,line.choices) + " and " + half(other,line.second_half.choices);
  } else text += item.name;
  if (item.type === "simple") {
    if (item.variants.length > 1) text += ", " + item.variants.find(v => v.id === line.variant_id)!.name;
  } else {
    for (const kind of optionKinds) {
      const row = optionRows(menu,kind).find(o => o.id === line[`${kind}_id`]);
      if (!row || line.choices[kind] || line.remove.includes(row.id)) continue;
      const included = item.components.some(c => c.ingredient === row.id);
      if (included || (row.default && (kind === "style" || kind === "dough"))) continue;
      text += (kind === "dough" ? " on " : ", with ") + row.name.toLowerCase().replace("&", "and");
    }
  }
  if (!line.second_half)
    for (const label of answers(item,line.choices)) text += (/^no /.test(label) ? ", " : ", with ") + label;
  for (const id of line.remove) text += ", no " + name(id);
  for (const placement of ["whole","left","right"]) {
    const foods = line.add.filter(a => a.placement === placement)
      .map(a => (a.amount === "double" ? "double " : "") + name(a.ingredient));
    if (foods.length) text += ", with " + list.format(foods) +
      (placement === "whole" ? "" : " on the " + placement + " half");
  }
  // Free-form notes stay with staff and cannot put claims into spoken text.
  return text;
}

