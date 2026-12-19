import { itemGroups } from "../../../lib/menu/choices";
import type { Menu, Status } from "../../../lib/menu/schema";
import { sourceText } from "../../dashboard/labels";

// Show listed base prices only. All cart charges still come from the add tools.
export function consoleMenu(menu: Menu) {
  return menu.items.map(item => {
    const category = menu.categories.find(c => c.id === item.category)!;
    const groups = itemGroups(menu,item);
    const portions = item.type === "simple"
      ? item.variants.map(v => ({id:v.id, label:v.name, price:v.price}))
      : menu.sizes.map(s => ({id:s.id, label:s.label, price:item.prices[s.id]}));
    const base = [item.status, ...(item.type === "simple" ? item.variants.map(v=>v.status) : [])];
    const details = [category.status, ...groups.map(g => g.status), ...(item.type === "simple" ? [] : menu.sizes.map(s=>s.status))];
    const sources = (values: (Status | undefined)[]) => sourceText(values.filter((s): s is Status => !!s));
    return {
      id: item.id, name: item.name, category: category.name, aliases: item.aliases,
      description: item.description, simple: item.type === "simple", portions,
      source: sources(base),
      detailsSource: sources(details),
      choices: groups.map(group => ({
        id: group.id, prompt: group.prompt, required: group.required,
        included: group.options.find(o => o.id === group.default)?.name,
        options: group.options.map(o => o.name),
      })),
    };
  }).sort((a,b) => a.name.localeCompare(b.name,"en"));
}
