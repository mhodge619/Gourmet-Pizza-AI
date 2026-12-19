import type { Item, Menu, Status } from "./schema";

// One shape for every question an item can ask: a pizza recipe choice
// (Parmesana's protein) or a side-dish option (wing dip, sandwich side, kid's meal drink).
export type ChoiceOption = {
  id: string; name: string; aliases: string[];
  cents: number | null; // charge on top of the base price; null = price pending
  counts_as_pizza: boolean; ingredient?: string; status?: Status;
};
export type ChoiceGroup = {
  id: string; prompt: string; required: boolean; options: ChoiceOption[];
  default?: string; status?: Status;
};

export function itemGroups(menu: Menu, item: Item): ChoiceGroup[] {
  if (item.type !== "simple") return item.choice_groups.map(group => ({
    id: group.id, prompt: group.prompt, required: group.required, status: group.status,
    options: group.options.map(id => {
      const food = menu.ingredients.find(i => i.id === id)!;
      return { id, name: group.labels?.[id] ?? food.name, aliases: [food.name, ...food.aliases],
        cents: 0, counts_as_pizza: false, ingredient: id, status: group.status };
    }),
  }));
  return item.option_groups.map(ref => {
    const group = menu.item_options.find(g => g.id === ref.id)!;
    // An option the item's own listing includes costs nothing extra. Anything else uses its listed charge.
    const options = group.options.map(o => ({
      id: o.id, name: o.name, aliases: o.aliases, status: o.status,
      cents: ref.included.includes(o.id) ? 0 : o.upcharge, counts_as_pizza: o.counts_as_pizza ?? false,
    }));
    // One listed dressing (an Italian salad's Italian) is part of the dish, so it needs no question.
    return { id: group.id, prompt: group.prompt, required: group.required, status: group.status, options,
      default: ref.included.length === 1 ? ref.included[0] : undefined };
  });
}

export function choiceOption(menu: Menu, item: Item, group: string, id: string) {
  return itemGroups(menu,item).find(g => g.id === group)?.options.find(o => o.id === id);
}

// Kid's meal pizzas count toward the AI order's pizza limit, like dessert pizzas.
export function countsAsPizza(menu: Menu, line: { item_id: string; size_id?: string; choices: Record<string,string> }) {
  const item = menu.items.find(i => i.id === line.item_id)!;
  if (line.size_id || (item.type === "simple" && item.counts_as_pizza)) return true;
  return Object.entries(line.choices).some(([g,id]) => choiceOption(menu,item,g,id)?.counts_as_pizza);
}
