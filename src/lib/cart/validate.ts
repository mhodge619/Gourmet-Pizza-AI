import { itemByName, itemSelection, lookup, normalize, optionRows, resolve, specialtyHalves } from "../menu/resolve";
import { optionKinds, type Menu, type Item } from "../menu/schema";
import type { Cart, Input, Update, Line, Addition } from "./types";
import { countsAsPizza, itemGroups, type ChoiceGroup } from "../menu/choices";

export class RuleError extends Error {
  code: string;
  options: string[];
  retry_items?: string[];
  constructor(code: string, message: string, options: string[] = [], retryItems?: string[]) {
    super(message);
    this.code = code;
    this.options = options;
    this.retry_items = retryItems;
  }
}

function required(result: ReturnType<typeof lookup>) {
  if (result.kind === "match") return result.id;
  if (result.kind === "ambiguous") {
    const names = result.options.map(s => s.replaceAll("_"," "));
    throw new RuleError("AMBIGUOUS", "Did you mean " + names.join(" or ") + "?", result.options);
  }
  throw new RuleError("NOT_FOUND", "I don't see that on our menu.", result.suggestions);
}

function sizeId(menu: Menu, size?: string) {
  if (!size?.trim()) throw new RuleError("MISSING_REQUIRED", "Which size would you like?");
  const match = resolve(menu,"size",size);
  if (match.kind === "match") return match.id;
  const ambiguous = match.kind === "ambiguous" || !/\d/.test(size);
  const ids = match.kind === "ambiguous" ? match.options : menu.sizes.map(s => s.id);
  const labels = menu.sizes.filter(s => ids.includes(s.id)).map(s => s.inches + "-inch");
  throw new RuleError(ambiguous ? "AMBIGUOUS_SIZE" : "INVALID_SIZE",
    "Which size would you like, " + labels.join(" or ") + "?", labels);
}

type Pizza = Exclude<Item,{ type: "simple" }>;
type Changes = Partial<Input> & Partial<Update>;

function configure(line: Line, pizza: Pizza, input: Changes, menu: Menu, warnings: string[]) {
  const ingredient = (id: string) => menu.ingredients.find(i => i.id === id)!;
  const components = pizza.components.map(c => ingredient(c.ingredient));
  for (const kind of optionKinds) {
    const rows = optionRows(menu,kind);
    const key = `${kind}_id` as const;
    const base = components.filter(c => c.kind === kind);
    const standard = rows.find(o => o.default)!;
    const current = base.find(c => c.id === standard.id) ?? base[0];
    const request = input[kind];
    if (line.choices[kind]) {
      line[key] = line.choices[kind];
      continue;
    }
    if (request !== undefined) {
      const selected = required(lookup([...rows, ...base.filter(c => !rows.some(r => r.id === c.id))], request));
      if (kind === "sauce" && selected !== current?.id &&
          pizza.components.some(c => c.ingredient === current?.id && !c.removable))
        throw new RuleError("NOT_REMOVABLE", "That's the base of that pizza, so it can't come off.");
      line[key] = selected;
    } else {
      line[key] ??= kind === "sauce" || kind === "cheese" ? current?.id : standard.id;
    }
    const selected = rows.find(o => o.id === line[key]);
    if (selected?.allowed_sizes && !selected.allowed_sizes.includes(line.size_id!)) {
      const sizes = menu.sizes.filter(s => selected.allowed_sizes!.includes(s.id)).map(s => s.label);
      throw new RuleError("OPTION_NOT_AVAILABLE_FOR_SIZE",
        selected.name + " is listed for " + sizes.join(", ") + ". Which would you like?", sizes);
    }
    if (selected?.replaces_default && current?.id === standard.id)
      warnings.push(selected.name + " replaces " + standard.name + ".");
  }
}

function toppings(line: Line, pizza: Pizza, input: Changes, menu: Menu, warnings: string[]) {
  const idFor = (name: string) => required(resolve(menu,"ingredient",name));
  for (const name of input.remove_toppings ?? []) {
    const id = idFor(name);
    if (!line.add.some(t => t.ingredient === id)) throw new RuleError("NOT_ON_ITEM","That topping wasn't added.");
    line.add = line.add.filter(t => t.ingredient !== id);
  }
  for (const name of input.restore_ingredients ?? []) {
    const id = idFor(name);
    if (!line.remove.includes(id)) throw new RuleError("NOT_ON_ITEM","That ingredient wasn't removed.");
    line.remove = line.remove.filter(i => i !== id);
  }
  for (const name of input.remove_ingredients ?? []) {
    const kind = normalize(name);
    const id = pizza.type === "byo_pizza" && (kind === "sauce" || kind === "cheese")
      ? menu.pizza_options[kind].find(o => o.default)!.id : idFor(name);
    const component = pizza.components.find(c => c.ingredient === id);
    if (!component || line.remove.includes(id)) throw new RuleError("NOT_ON_ITEM","That isn't on this pizza.");
    if (!component.removable) throw new RuleError("NOT_REMOVABLE","That's the base of that pizza, so it can't come off.");
    line.remove.push(id);
  }

  for (const request of input.add_toppings ?? []) {
    const name = request.name.replace(/^(extra|double)\s+/i,"");
    const id = idFor(name);
    const food = menu.ingredients.find(i => i.id === id)!;
    const cheese = menu.pizza_options.cheese;
    if (cheese.some(c => c.id === id && c.default) &&
        cheese.some(c => c.id === line.cheese_id && c.replaces_default)) continue;
    if (!food.byo_available && !pizza.optional_adds.some(a => a.ingredient === id))
      throw new RuleError("NOT_ADDABLE","I can't confirm we offer that as an add-on. I can leave a note for the team.");
    const topping: Addition = { ingredient: id, placement: request.placement ?? "whole",
      amount: name === request.name ? request.amount ?? "normal" : "double" };
    if (!["left","right","whole"].includes(topping.placement) || !["normal","double"].includes(topping.amount))
      throw new RuleError("INVALID_OPTION","Please confirm the topping amount and placement.");
    const existing = line.add.find(a => a.ingredient === id);
    const included = pizza.components.some(c => c.ingredient === id) && !line.remove.includes(id);
    if (included && topping.amount !== "double")
      throw new RuleError("CONFIRM_DOUBLE","It already has " + food.name + ". Want extra " + food.name + "?");
    if (!existing) line.add.push(topping);
    else if (existing.placement === topping.placement && topping.amount === "double") existing.amount = "double";
    else if (existing.placement !== topping.placement && existing.placement !== "whole" &&
        topping.placement !== "whole" && existing.amount === topping.amount) {
      existing.placement = "whole";
      warnings.push(food.name + " on both halves changed to whole.");
    } else throw new RuleError("CONFIRM_DOUBLE","Please confirm the amount and placement of " + food.name + ".");
  }
  if (line.add.some(t => line.remove.includes(t.ingredient)))
    throw new RuleError("AMBIGUOUS","Please confirm which toppings to keep.");
  const half = menu.pricing_rules.half_and_half;
  if (!line.second_half && line.add.some(t => t.placement !== "whole") && !half.allowed_sizes.includes(line.size_id!))
    throw new RuleError("HALF_NOT_ALLOWED_FOR_SIZE","Please choose a size for half and half.",
      menu.sizes.filter(s => half.allowed_sizes.includes(s.id)).map(s => s.label));
}

function findItem(menu: Menu, input: Changes, pizza: boolean) {
  if (!input.item?.trim()) throw new RuleError("MISSING_REQUIRED","What would you like?");
  const query = normalize(input.item);
  // A topping name ("sausage pizza") means build your own, before any sound-alike guess.
  if (pizza && itemByName(menu,query).kind === "not_found") {
    const byo = menu.items.find(i => i.type === "byo_pizza");
    const name = query.replace(/^(the|an?) /,"").replace(/ pizzas?$/,"");
    if (byo && name === "plain") return byo;
    const topping = resolve(menu,"ingredient",name.replace(/^(extra|double) /,""));
    if (byo && topping.kind === "match") {
      input.add_toppings = [{ name }, ...input.add_toppings ?? []];
      return byo;
    }
  }
  const result = resolve(menu,"item",query);
  if (result.kind === "not_found" && result.suggestions.length) {
    const names = result.suggestions.map(id => menu.items.find(i => i.id === id)!.name);
    throw new RuleError("NOT_FOUND","I don't see that exactly. Did you mean " + orList(names) + "?",
      names, names);
  }
  const id = required(result);
  return menu.items.find(i => i.id === id)!;
}

const orList = (names: string[]) => new Intl.ListFormat("en-US",{ type: "disjunction" }).format(names);

function specialty(menu: Menu, name: string) {
  const id = required(resolve(menu,"item",name));
  const pizza = menu.items.find(i => i.id === id)!;
  if (pizza.type !== "specialty_pizza")
    throw new RuleError("INVALID_OPTION","Which two specialty pizzas would you like to split?");
  return pizza;
}

// The group that a sauce request answers: a pizza recipe's "sauce" or a pasta's sauce.
function sauceGroup(item: Item, groups: ChoiceGroup[]) {
  return groups.find(g => item.type === "simple" ? g.id.endsWith("sauce") : g.id === "sauce");
}

// The same choice rules apply to a whole recipe, either half and a side.
// A spoken answer arrives in parentheses after the name. Several answers are separated by commas,
// like "Kid's Meal (Chicken strips, Apple slices, Water)".
function recipeChoices(menu: Menu, item: Item, input: Changes, answer?: string, half = false) {
  const groups = itemGroups(menu,item);
  if (answer !== undefined && !groups.length)
    throw new RuleError("INVALID_OPTION","Please confirm the changes for " + item.name + " with staff.");
  for (const key of Object.keys(input.choices ?? {}))
    if (!groups.some(g => g.id === key)) throw new RuleError("NOT_FOUND","Please check that choice.");

  const chosen: Record<string,string> = {};
  const nameOf = (group: ChoiceGroup) => group.options.find(o => o.id === chosen[group.id])?.name;
  const ask = (group: ChoiceGroup) => new RuleError("MISSING_REQUIRED",
    (half ? "For the " + item.name + " half, " : "") + group.prompt, group.options.map(o => o.id),
    half ? undefined : group.options.map(o => item.name + " (" +
      groups.map(g => g.id === group.id ? o.name : nameOf(g)).filter(Boolean).join(", ") + ")"));
  function pick(group: ChoiceGroup, value: string, spoken = false) {
    const key = normalize(value);
    // A short spoken answer can describe two preparations of the same ingredient.
    if (spoken && group.options.filter(o => normalize(o.name).endsWith(" " + key)).length > 1) throw ask(group);
    const match = lookup(group.options,value,false);
    if (match.kind !== "match" || (chosen[group.id] && chosen[group.id] !== match.id)) throw ask(group);
    chosen[group.id] = match.id;
  }

  const sauce = sauceGroup(item,groups);
  if (sauce && input.sauce !== undefined) pick(sauce,input.sauce);
  for (const group of groups) if (input.choices?.[group.id] !== undefined) pick(group,input.choices[group.id]);
  if (answer !== undefined) {
    if (groups.length === 1) pick(groups[0],answer,true);
    else {
      const whole = groups.filter(g => lookup(g.options,answer,false).kind === "match");
      const parts = whole.length === 1 ? [answer] : answer.split(/\s*[,;]\s*/).filter(Boolean);
      const unanswered = () => groups.find(g => !chosen[g.id] && g.required) ?? groups.find(g => !chosen[g.id]) ?? groups[0];
      for (const part of parts) {
        const fits = groups.filter(g => lookup(g.options,part,false).kind === "match");
        if (fits.length !== 1) throw ask(fits[0] ?? unanswered());
        pick(fits[0],part,true);
      }
    }
  }
  for (const group of groups) {
    if (chosen[group.id]) continue;
    if (group.default) chosen[group.id] = group.default;
    else if (group.required) throw ask(group);
  }
  // Keep the menu's group order so tickets and read-backs list answers consistently.
  return Object.fromEntries(groups.filter(g => chosen[g.id]).map(g => [g.id, chosen[g.id]]));
}

// Build a fresh candidate. A failed edit never touches the original line.
export function validate(cart: Cart, changes: Input | Update, menu: Menu, pizza: boolean, old?: Line) {
  const input: Changes = { ...changes };
  const halves = pizza && !old && input.item ? specialtyHalves(menu,input.item) : undefined;
  const selection = !old && !halves && input.item ? itemSelection(menu,input.item) : undefined;
  if (selection) input.item = selection.name;
  const item = old ? menu.items.find(i => i.id === old.item_id)!
    : halves ? specialty(menu,halves[0].name) : findItem(menu,input,pizza);
  if (pizza === (item.type === "simple")) throw new RuleError("NOT_FOUND","Please check the item type.");
  const quantity = input.quantity ?? old?.quantity ?? 1;
  const limit = menu.policies.ordering.max_pizzas_per_ai_order;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) throw new RuleError("QUANTITY_LIMIT",limit.say);
  const warnings: string[] = [];
  // Dessert pizzas and a kid's meal pizza count toward the limit too.
  const done = (line: Line) => {
    const others = cart.lines.filter(l => l.line_id !== line.line_id && countsAsPizza(menu,l))
      .reduce((n,l) => n + l.quantity,0);
    if (countsAsPizza(menu,line) && others + line.quantity > limit.value) throw new RuleError("QUANTITY_LIMIT",limit.say);
    return { line, warnings };
  };

  const line: Line = {
    line_id: old?.line_id ?? "L" + cart.nextId, item_id: item.id, quantity,
    notes: input.notes ?? old?.notes ?? "", choices: { ...old?.choices },
    add: old?.add.map(a => ({ ...a })) ?? [], remove: [...old?.remove ?? []],
    dough_id: old?.dough_id, style_id: old?.style_id, cheese_id: old?.cheese_id, sauce_id: old?.sauce_id,
  };
  if (pizza) line.size_id = sizeId(menu,input.size ?? old?.size_id);
  if (item.type === "specialty_pizza" && (halves || old?.second_half)) {
    const other = specialty(menu,old?.second_half?.item_id ?? halves![1].name);
    if (input.cheese || input.choices || input.remove_ingredients?.length || input.restore_ingredients?.length ||
        (input.sauce && (old || ![item,other].some(p => p.choice_groups.some(g => g.id === "sauce")))))
      throw new RuleError("INVALID_OPTION","Please have the team confirm recipe changes on a split specialty.");
    if (!old) line.choices = recipeChoices(menu,item,input,halves![0].answer,true);
    line.second_half = old?.second_half ?? {
      item_id: other.id, choices: recipeChoices(menu,other,input,halves![1].answer,true),
    };
    // Both recipes keep their own sauce and cheese. Only dough and style are shared.
    configure(line,item,input,menu,warnings);
    delete line.sauce_id;
    delete line.cheese_id;
    const components = [...item.components,...other.components];
    toppings(line,{...item,components,optional_adds:[]},input,menu,warnings);
    return done(line);
  }
  const choices = { ...line.choices, ...input.choices };
  const sauce = sauceGroup(item,itemGroups(menu,item));
  if (sauce && input.sauce !== undefined && !input.choices?.[sauce.id]) delete choices[sauce.id];
  line.choices = recipeChoices(menu,item,{...input,choices},selection?.answer);
  if (item.type === "simple") {
    const sauceAnswered = sauce && input.sauce !== undefined;
    if (input.size || optionKinds.some(k => input[k] && !(k === "sauce" && sauceAnswered)) || input.add_toppings || input.remove_ingredients ||
        input.remove_toppings || input.restore_ingredients)
      throw new RuleError("INVALID_OPTION","Those changes apply to pizzas only.");
    const variant = input.variant ?? old?.variant_id;
    if (!variant && item.variants.length !== 1) {
      const names = item.variants.map(v => v.name);
      throw new RuleError("MISSING_REQUIRED","For the " + item.name + ", would you like " + names.join(" or ") + "?",names);
    }
    line.variant_id = variant ? required(resolve(menu,"variant",variant,item)) : item.variants[0].id;
  } else {
    configure(line,item,input,menu,warnings);
    toppings(line,item,input,menu,warnings);
  }
  return done(line);
}
