import { z } from "zod";
import { menu } from "../menu/load";
import { normalize, optionRows, resolve, soundAlikes, specialtyHalves } from "../menu/resolve";
import type { Item } from "../menu/schema";
import { itemGroups } from "../menu/choices";
import { text, tool } from "./shared";

function menuEntry(item: Item) {
  return {
    ...item, sizes: item.type === "simple" ? undefined : menu.sizes,
    // Pizza recipe choices and side options share one list. Charges come from the cart, not from here.
    choice_groups: itemGroups(menu,item).map(group => ({
      id: group.id, prompt: group.prompt, required: group.required, status: group.status,
      options: group.options.map(o => o.name), included: group.default && [group.default],
      item_values: group.options.map(o => item.name + " (" + o.name + ")"),
    })),
    option_groups: undefined,
  };
}

const noMatch = { matches: [], say: "I don't see that on our menu." };

function matchingRows<T extends {id:string}>(rows: T[], result: ReturnType<typeof resolve>) {
  if (result.kind === "not_found") return [];
  const ids = result.kind === "match" ? [result.id] : result.options;
  return rows.filter(row => ids.includes(row.id));
}

function menuItems(requested: string, term: string, item: ReturnType<typeof resolve>) {
  const named = matchingRows(menu.items,item);
  if (named.length) return named;
  const category = menu.categories.find(c => normalize(c.name) === requested);
  if (category) return menu.items.filter(i => i.category === category.id);
  return menu.items.filter(i => i.tags.some(tag => normalize(tag) === term));
}

export const search_menu = tool(z.strictObject({ query: text }), (draft, { query }) => {
  const question = query.replace(/[?!.]+$/, "").replace(/^(do you (have|offer)|can i get) (an? )?/i, "");
  const requested = normalize(question).replace(/^(what|which) (.+) do you (have|offer)$/,"$2")
    .replace(/^(whats|what is) (on |in )?/,"");
  const term = requested.replace(/ pizzas?$/,"");
  if (/^(specialty )?half (and )?half( specialty)?$/.test(term)) {
    return {
      matches: [menu.pricing_rules.specialty_halves],
      say: "Any two menu specialties can share a pizza in any size. Which two would you like?",
    };
  }
  const halves = specialtyHalves(menu,question);
  if (halves) {
    const recipes: Item[] = [];
    for (const half of halves) {
      const result = resolve(menu,"item",half.name);
      if (result.kind !== "match") return noMatch;
      const item = menu.items.find(i => i.id === result.id);
      if (item?.type !== "specialty_pizza") return noMatch;
      recipes.push(item);
    }
    return { matches: recipes.map(menuEntry), rule: menu.pricing_rules.specialty_halves,
      say: "The menu lists " + recipes.map(i => i.name).join(" and ") + ". Any two menu specialties can share a pizza in any size." };
  }
  const item = resolve(menu,"item",requested);
  const dough = resolve(menu,"dough",term);
  if (item.kind === "not_found" && dough.kind === "match") {
    const option = optionRows(menu,"dough").find(row => row.id === dough.id)!;
    const sizes = menu.sizes.filter(size => !option.allowed_sizes || option.allowed_sizes.includes(size.id));
    const notices = option.customer_notice ? [option.customer_notice] : [];
    if (option.upcharge === null) notices.push("price_pending");
    return {
      matches: [{ ...option, sizes }], notices,
      say: "We list " + option.name + " for " + sizes.map(size => size.label).join(", ") + ".",
    };
  }
  let items = menuItems(requested,term,item);
  const ingredients = items.length ? [] : matchingRows(menu.ingredients,resolve(menu,"ingredient",term));
  if (!items.length && !ingredients.length) {
    const category = menu.categories.find(c => normalize(c.id) === requested);
    if (category) items = menu.items.filter(i => i.category === category.id);
  }
  const matches = [...items.map(menuEntry), ...ingredients];
  if (!matches.length) {
    // Offer close-sounding names, so a misheard "say bon" or "tony baloney" still finds its pizza.
    const names = soundAlikes(menu,term).map(a => menu.items.find(i => i.id === a.id)!.name);
    return names.length ? { matches: [], did_you_mean: names,
      say: "I don't see that exactly. Did you mean " +
        new Intl.ListFormat("en-US",{ type: "disjunction" }).format(names) + "?" } : noMatch;
  }
  if (!items.length && ingredients.length === 1) {
    const ingredient = ingredients[0];
    const alias = ingredient.aliases.find(a => normalize(a) === term);
    return { matches, say: alias ? "We list " + alias + " as " + ingredient.name + "."
      : "Yes, " + ingredient.name + " is on the menu." };
  }
  const names = new Intl.ListFormat("en-US").format(matches.slice(0,3).map(m => m.name));
  const description = items.length === 1 && items[0].description ? " " + items[0].description : "";
  const caution = draft.cart.allergy_flag || description ? " The menu doesn't list every ingredient. A team member will check." : "";
  const intro = term === "vegetarian" ? "Our menu marks " + names + " as vegetarian." : "The menu lists " + names + ".";
  const more = matches.length > 3 ? " Would you like to hear more?" : "";
  return { matches, say: intro + description + caution + more };
});
