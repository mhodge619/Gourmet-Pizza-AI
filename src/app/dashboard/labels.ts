import type { Menu, Status } from "../../lib/menu/schema";
import type { PricedLine } from "../../lib/cart/types";
import { itemGroups } from "../../lib/menu/choices";

// Only send the menu labels needed for kitchen tickets. Prices come from saved orders.
export function ticketLabels(menu: Menu) {
  const names = Object.fromEntries([
    ...menu.ingredients, ...menu.pizza_options.dough, ...menu.pizza_options.style,
  ].map(row => [row.id, row.name]));
  const cheeses = new Set(menu.ingredients.filter(i => i.kind === "cheese").map(i => i.id));
  const items = Object.fromEntries(menu.items.map(item => [item.id, {
    name: item.name,
    choices: Object.fromEntries(itemGroups(menu,item).map(g =>
      [g.id, Object.fromEntries(g.options.map(o => [o.id,o.name]))])),
    variants: Object.fromEntries(item.type === "simple" ? item.variants.map(v => [v.id, v.name]) : []),
    cheeses: item.type === "simple" ? [] : item.components.map(c => c.ingredient).filter(id => cheeses.has(id)),
  }]));
  return {
    names, items,
    sizes: Object.fromEntries(menu.sizes.map(size => [size.id, size.label])),
    standardStyle: menu.pizza_options.style.find(style => style.default)?.id,
    defaultCheese: menu.pizza_options.cheese.find(c => c.default)?.id,
    replacements: menu.pizza_options.cheese.filter(c => c.replaces_default).map(c => c.id),
  };
}

export type Labels = ReturnType<typeof ticketLabels>;

export function lineDetails(line: PricedLine, labels: Labels) {
  const item = labels.items[line.item_id];
  const name = (id: string) => labels.names[id] ?? id.replaceAll("_"," ");
  const answer = (itemId: string, group: string, id: string) =>
    labels.items[itemId]?.choices[group]?.[id] ?? name(id);
  const options: string[] = [];
  if (line.variant_id) options.push(item?.variants[line.variant_id] ?? name(line.variant_id));
  if (line.size_id) {
    if (line.style_id && line.style_id !== labels.standardStyle) options.push(name(line.style_id));
    if (line.dough_id) options.push(name(line.dough_id));
    if (!line.second_half) {
      if (line.sauce_id && !line.remove.includes(line.sauce_id)) options.push(name(line.sauce_id));
      if (!line.sauce_id) options.push("Sauce not listed");
    }

    // A replacement changes only the default cheese, not other recipe cheeses.
    const cheeses = new Set(line.second_half ? [] : item?.cheeses);
    if (line.cheese_id) {
      if (labels.replacements.includes(line.cheese_id) && labels.defaultCheese)
        cheeses.delete(labels.defaultCheese);
      cheeses.add(line.cheese_id);
    }
    for (const id of cheeses) if (!line.remove.includes(id)) options.push(name(id));
  }
  let title = item?.name ?? name(line.item_id);
  if (line.second_half) {
    const right = line.second_half;
    title = "Left: " + title + " / Right: " + (labels.items[right.item_id]?.name ?? name(right.item_id));
    for (const [group,id] of Object.entries(line.choices)) options.push("Left: " + answer(line.item_id, group, id));
    for (const [group,id] of Object.entries(right.choices)) options.push("Right: " + answer(right.item_id, group, id));
  } else {
    for (const [group, id] of Object.entries(line.choices))
      if (group !== "sauce") options.push(group + " · " + answer(line.item_id, group, id));
  }

  const additions = ["whole","left","right"].flatMap(side => {
    const foods = line.add.filter(a => a.placement === side)
      .map(a => (a.amount === "double" ? "Double " : "") + name(a.ingredient));
    return foods.length ? [{ side, foods: foods.join(", ") }] : [];
  });
  return {
    title,
    size: line.size_id && (labels.sizes[line.size_id] ?? line.size_id),
    options, additions, removals: line.remove.map(name),
  };
}

const sources: Record<Status,string> = {
  verified: "",
  online_menu_unverified: "Online menu – unverified",
  stale_2019_menu: "2019 menu – verify",
  inferred_unverified: "Inferred – verify",
  synthetic_demo: "Demo value",
};

export function sourceText(statuses: Status[]) {
  return [...new Set(statuses)].map(s => sources[s]).filter(Boolean).join(" · ");
}

export function money(cents: number | null) {
  return cents === null ? "Pending" : "$" + (cents / 100).toFixed(2);
}
