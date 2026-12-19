import { readFileSync } from "node:fs";
import type { z } from "zod";
import { menuSchema, policiesSchema, optionKinds, type Menu, type Status } from "./schema.ts";

function read<T>(name: string, schema: z.ZodType<T>): T {
  const file = "data/restaurant/" + name + ".json";
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    throw new Error(file + " (root) " + String(error));
  }
  const result = schema.safeParse(data);
  if (!result.success) throw new Error(result.error.issues.map(issue =>
    file + " " + (issue.path.join(".") || "(root)") + " — " + issue.message).join("\n"));
  return result.data;
}

type Fact = { status?: Status; source?: string };
// Only enrich freshly parsed records. Price maps and arrays must keep their original keys.
function inherit<T extends Fact>(record: T, parent: Fact) {
  record.status ??= parent.status;
  record.source ??= parent.source;
}

function load(): Menu {
  const m = read("menu", menuSchema);
  const policies = read("policies", policiesSchema);
  const defaults = { status: m.meta.default_status, source: m.meta.default_source };
  for (const row of [...m.sizes, ...m.ingredients, ...m.categories, ...m.items, m.pizza_options, m.pricing_rules])
    inherit(row, defaults);
  for (const group of m.item_options) {
    inherit(group, defaults);
    for (const option of group.options) inherit(option, group);
  }
  for (const item of m.items) {
    for (const choice of item.choice_groups) inherit(choice, item);
    const children = item.type === "simple" ? item.variants : [...item.components, ...item.optional_adds];
    for (const child of children) inherit(child, item);
  }
  const { topping_price, ...rules } = m.pricing_rules;
  for (const row of Object.values(rules)) if (typeof row === "object") inherit(row, m.pricing_rules);
  inherit(topping_price, m.pricing_rules);
  inherit(topping_price.regular, topping_price);
  inherit(topping_price.premium, topping_price);
  for (const k of optionKinds) m.pizza_options[k].forEach((o,i) => {
    inherit(o, m.pizza_options);
    if (o.customer_notice && !Object.hasOwn(policies.notices, o.customer_notice))
      throw new Error(`menu.json pizza_options.${k}.${i}.customer_notice — missing in policies.json`);
  });
  inherit(policies.business.hours, policies.business);
  for (const row of Object.values(policies.ordering))
    if (typeof row === "object" && !Array.isArray(row)) inherit(row, policies.ordering);
  return { ...m, policies };
}

// Module caching keeps file access out of the resolver, pricing and cart.
export const menu = load();
