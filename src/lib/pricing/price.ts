import type { Line } from "../cart/types";
import { optionKinds, type Menu, type Status } from "../menu/schema";
import { choiceName, optionRows } from "../menu/resolve";
import { choiceOption } from "../menu/choices";

type Part = { label: string; cents: number | null; statuses: Status[] };
type Fact = { status?: Status };

// Calculate once on the complete order. Integer basis points avoid fractional-cent drift.
export function orderTotals(subtotal: number | null, pending: boolean, menu: Menu) {
  const rate = menu.pricing_rules.tax.rate;
  if (pending || subtotal === null || rate === null) return { tax: null, total: null };
  const basisPoints = Math.round(rate * 10000);
  const tax = Math.floor((subtotal * basisPoints + 5000) / 10000);
  return { tax, total: subtotal + tax };
}

// Input is a resolved, validated line. Breakdown amounts include quantity.
export function priceLine(line: Line, menu: Menu) {
  const item = menu.items.find(i => i.id === line.item_id)!;
  const size = line.size_id!;
  const rules = menu.pricing_rules;
  const parts: Part[] = [];
  const ingredient = (id: string) => menu.ingredients.find(i => i.id === id)!;
  function add(label: string, cents: number | null, ...facts: (Fact | undefined)[]) {
    const statuses = facts.flatMap(f => f?.status ? [f.status] : []);
    parts.push({ label, cents: cents == null ? null : cents * line.quantity, statuses: [...new Set(statuses)] });
  }

  if (item.type === "simple") {
    const variant = item.variants.find(v => v.id === line.variant_id)!;
    add(item.name, variant.price, item, variant);
  } else {
    const sizeFact = menu.sizes.find(s => s.id === size);
    const other = line.second_half && menu.items.find(i => i.id === line.second_half!.item_id);
    if (other && other.type === "specialty_pizza") {
      const left = item.prices[size], right = other.prices[size];
      // Round the combined unit once, before add() multiplies by quantity.
      const cents = left == null || right == null ? null : Math.ceil((left + right) / 2);
      add("Half " + item.name + ", half " + other.name, cents, item, other, sizeFact, rules.specialty_halves);
    } else add(item.name, item.prices[size], item, sizeFact);
    for (const kind of optionKinds) {
      const option = optionRows(menu, kind).find(o => o.id === line[`${kind}_id`]);
      if (!option || line.choices[kind] || line.remove.includes(option.id)) continue;
      // A specialty's own sauce and cheese are already in its base price.
      if (item.components.some(c => c.ingredient === option.id)) continue;
      const rate = option.upcharge;
      const premium = rules.topping_price.premium;
      const cents = rate === "premium_topping_rate" ? premium.prices[size]
        : rate && typeof rate === "object" ? rate[size] ?? null : rate;
      add(option.name, cents, option, ingredient(option.id), rate === "premium_topping_rate" ? premium : undefined);
    }

    for (const topping of line.add) {
      const food = ingredient(topping.ingredient);
      const optional = line.second_half ? undefined : item.optional_adds.find(a => a.ingredient === food.id);
      const specialty = item.type === "specialty_pizza" ? rules.specialty_add_topping : undefined;
      const tier = specialty?.rate === "regular_topping_price" ? "regular" : food.topping_tier;
      const rate = tier ? rules.topping_price[tier] : undefined;
      const base = optional ? optional.price : rate?.prices[size] ?? null;
      const half = topping.placement !== "whole" ? rules.half_topping_charge : undefined;
      const double = topping.amount === "double" ? rules.double_topping : undefined;
      const amount = base === null ? null : base * (double?.charge_as_toppings ?? 1) * (half?.fraction ?? 1);
      // A future fractional rate needs a confirmed rounding policy.
      const cents = Number.isSafeInteger(amount) ? amount : null;
      add(`${double ? "Double " : ""}${food.name} (${topping.placement})`, cents,
        food, optional ?? rate, specialty, half, double);
    }
    if (!line.second_half && line.add.some(a => a.placement !== "whole"))
      add("Half and half", rules.half_and_half.surcharge, rules.half_and_half);
    for (const id of line.remove) {
      const rule = rules.specialty_remove_ingredient;
      add("No " + ingredient(id).name, rule.discount === null ? null : -rule.discount, ingredient(id), rule);
    }
  }

  for (const recipe of [line,line.second_half]) {
    if (!recipe) continue;
    const selected = menu.items.find(i => i.id === recipe.item_id)!;
    // Included choices cost nothing; a side upgrade uses the charge listed with that item.
    for (const [group,id] of Object.entries(recipe.choices)) {
      const option = choiceOption(menu,selected,group,id);
      add(choiceName(menu,selected,group,id), option ? option.cents : null,
        option, option?.ingredient ? ingredient(option.ingredient) : undefined);
    }
  }

  const unknown = parts.filter(p => p.cents === null).map(p => p.label);
  const known = parts.flatMap(p => p.cents === null ? [] : [p.cents]);
  // Zero-cost defaults alone cannot establish a price for an unknown base.
  const total = parts[0].cents === null && known.every(n => n === 0)
    ? null : known.reduce((a,b) => a + b, 0);
  return {
    total, line_cents: total, unit_cents: total === null ? null : total / line.quantity,
    breakdown: parts, unknown, unknownComponents: unknown, price_pending: unknown.length > 0,
    statuses: [...new Set(parts.flatMap(p => p.statuses))],
  };
}
