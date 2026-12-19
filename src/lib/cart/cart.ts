import { normalize, optionRows } from "../menu/resolve";
import { choiceOption } from "../menu/choices";
import { optionKinds, type Menu } from "../menu/schema";
import { orderTotals, priceLine } from "../pricing/price";
import { describe, moneyForSpeech } from "./readback";
import type { Cart, Input, Update, Flag, PricedLine } from "./types";
import { RuleError, validate } from "./validate";

export function emptyCart(): Cart {
  return { lines: [], nextId: 1, flags: [], allergy_flag: false };
}

function noticeIds(cart: Cart, menu: Menu) {
  const ids = new Set<string>();
  if (cart.allergy_flag) ids.add("allergy_general");
  for (const line of cart.lines) {
    for (const kind of optionKinds) {
      const option = optionRows(menu,kind).find(o => o.id === line[`${kind}_id`]);
      if (option?.customer_notice) ids.add(option.customer_notice);
    }
    if (line.price.price_pending || menu.pricing_rules.tax.rate === null) ids.add("price_pending");
  }
  return [...ids];
}

function allergyWarnings(cart: Cart, menu: Menu) {
  const details = normalize(cart.flags.filter(f => f.category === "allergy").map(f => f.details).join(" "));
  if (!details) return [];
  const warnings: string[] = [];
  for (const line of cart.lines) {
    const items = menu.items.filter(i => i.id === line.item_id || i.id === line.second_half?.item_id);
    // Side options (a dip, a drink) are not ingredients. Only pizza recipe choices name one.
    const chosen = [line, line.second_half].flatMap(recipe => !recipe ? [] : Object.entries(recipe.choices)
      .map(([group,id]) => choiceOption(menu,menu.items.find(i => i.id === recipe.item_id)!,group,id)?.ingredient));
    const ids = new Set([line.cheese_id, line.sauce_id, ...chosen, ...line.add.map(a => a.ingredient)]);
    for (const item of items)
      if (item.type !== "simple") item.components.forEach(c => ids.add(c.ingredient));
    for (const food of menu.ingredients) {
      if (ids.has(food.id) && food.allergen_hints.some(h => details.includes(normalize(h))))
        warnings.push("The menu lists " + food.name + " on " +
          (line.second_half ? "the split pizza" : items[0].name) + ". Please have the team check.");
    }
  }
  return warnings;
}

export function summarize(cart: Cart, menu: Menu) {
  const known = cart.lines.flatMap(l => l.price.total === null ? [] : [l.price.total]);
  const subtotal = known.length || !cart.lines.length ? known.reduce((a,b) => a+b,0) : null;
  const notices = noticeIds(cart,menu);
  const price_pending = notices.includes("price_pending");
  const { tax, total } = orderTotals(subtotal,price_pending,menu);
  const flags = [...new Set(cart.flags.map(f => f.category))];
  const badges = [
    ...(cart.allergy_flag ? ["ALLERGY"] : []),
    ...(notices.includes("gf_not_allergen_safe") ? ["GF"] : []),
    ...(notices.includes("vegan_partial_only") ? ["VEGAN REQ"] : []),
    ...(price_pending ? ["PRICE PENDING"] : []),
  ];
  const lines = cart.lines.map(l => describe(l,menu)).join(". ");
  const amount = subtotal === null ? "" : (price_pending ? " Known amount" : " Subtotal") +
    " before tax is " + moneyForSpeech(subtotal) + ".";
  const final = total === null ? "" : " Your total with tax is " + moneyForSpeech(total) + ".";
  const readback = lines ? lines + "." + amount + final : "Your cart is empty.";
  const warnings = allergyWarnings(cart,menu);
  const say = [readback, ...warnings, ...notices.map(id => menu.policies.notices[id].say)].join(" ");
  return { lines: cart.lines, subtotal, tax, total, price_pending, notices, flags, badges, readback, warnings, say,
    allergy_flag: cart.allergy_flag, needs_attention: price_pending || cart.allergy_flag || flags.includes("staff_request") };
}

function response(cart: Cart, menu: Menu, line?: PricedLine, warnings: string[] = [], error?: RuleError) {
  const summary = summarize(cart,menu);
  return { cart, result: { ...summary, ok: !error, line, line_id: line?.line_id,
    error: error ? { code: error.code, message: error.message, options: error.options, retry_items: error.retry_items } : null,
    warnings: [...warnings,...summary.warnings, ...cart.lines.flatMap(l => l.price.unknown.map(u => "PRICE_PENDING: " + u))],
    say: error ? [error.message, ...(cart.allergy_flag ? [menu.policies.notices.allergy_general.say] : [])].join(" ")
      : summary.say } };
}

export function flagForStaff(cart: Cart, flag: Flag, menu: Menu) {
  const details = normalize(flag.details);
  const allergy = flag.category === "allergy" ||
    menu.policies.escalation_triggers.allergy_keywords.some(k => details.includes(normalize(k)));
  const extra: Flag[] = [{ ...flag }];
  if (allergy && flag.category !== "allergy") extra.push({ category: "allergy", details: flag.details });
  return response({ ...cart, flags: [...cart.flags, ...extra], allergy_flag: cart.allergy_flag || allergy },menu);
}

// Preserve safety information even when the requested pizza needs correction.
export function flagNotes(cart: Cart, details: string, menu: Menu) {
  const text = normalize(details);
  const triggers = menu.policies.escalation_triggers;
  const extra: Flag[] = [];
  const allergy = triggers.allergy_keywords.some(k => text.includes(normalize(k)));
  if (allergy) extra.push({ category: "allergy", details });
  if (triggers.staff_request_keywords.some(k => text.includes(normalize(k))))
    extra.push({ category: "staff_request", details });
  if (!extra.length) return cart;
  return { ...cart, flags: [...cart.flags, ...extra], allergy_flag: cart.allergy_flag || allergy };
}

function change(cart: Cart, input: Input | Update, menu: Menu, pizza?: boolean) {
  const old = "line_id" in input ? cart.lines.find(l => l.line_id === input.line_id) : undefined;
  if (input.notes && input.notes !== old?.notes) cart = flagNotes(cart,input.notes,menu);
  try {
    if (!old && pizza === undefined) throw new RuleError("NOT_FOUND","Which line did you mean?");
    const { line, warnings } = validate(cart,input,menu,pizza ?? !!old?.size_id,old);
    const priced = { ...line, price: priceLine(line,menu) };
    const lines = old ? cart.lines.map(l => l === old ? priced : l) : [...cart.lines,priced];
    const next = { ...cart, lines, nextId: cart.nextId + (old ? 0 : 1) };
    return response(next,menu,priced,warnings);
  } catch (error) {
    if (!(error instanceof RuleError)) throw error;
    return response(cart,menu,undefined,[],error);
  }
}

export function addPizza(cart: Cart, input: Input, menu: Menu) {
  return change(cart,input,menu,true);
}
export function addItem(cart: Cart, input: Input, menu: Menu) {
  return change(cart,input,menu,false);
}
export function updateLine(cart: Cart, input: Update, menu: Menu) {
  return change(cart,input,menu);
}
export function removeLine(cart: Cart, input: { line_id: string }, menu: Menu) {
  const lines = cart.lines.filter(l => l.line_id !== input.line_id);
  if (lines.length === cart.lines.length)
    return response(cart,menu,undefined,[],new RuleError("NOT_FOUND","Which line did you mean?"));
  return response({ ...cart, lines },menu);
}
export function clearCart(cart: Cart, input: { confirmed: boolean }, menu: Menu) {
  if (input.confirmed !== true)
    return response(cart,menu,undefined,[],new RuleError("MISSING_REQUIRED","Would you like to start over?"));
  // Preserve safety flags and the line counter throughout this session.
  return response({ ...cart, lines: [] },menu);
}
