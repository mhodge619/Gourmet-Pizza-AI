import { afterAll, expect, test, vi } from "vitest";
import { mkdtempSync, readFileSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { POST as call } from "../src/app/api/tools/[name]/route";
import { GET as cart } from "../src/app/api/cart/[sessionId]/route";
import { GET as orders } from "../src/app/api/orders/route";
import { GET as find } from "../src/app/api/orders/by-session/[sessionId]/route";
import { POST as decision } from "../src/app/api/orders/[id]/route";
import { runTool } from "../src/lib/agent-tools";
import { createStore } from "../src/lib/orders/store";
import examples from "../demo/tool-inputs.json";
import { sessionOptions } from "../src/app/call/session";
import { DELETE as reset } from "../src/app/api/orders/route";
import { menu } from "../src/lib/menu/load";
import { kitchenTicket } from "../src/app/dashboard/print";
import { ticketLabels } from "../src/app/dashboard/labels";
import { GET as kitchen, POST as updateKitchen } from "../src/app/api/kitchen/route";
import { GET as start } from "../src/app/api/session/route";
import { initialKitchen } from "../src/lib/kitchen/state";

const temp = vi.hoisted(() => ({ file: "" }));
vi.mock("../src/lib/orders/store", async importOriginal => {
  const original = await importOriginal<typeof import("../src/lib/orders/store")>();
  temp.file = join(mkdtempSync(join(tmpdir(),"pizza-test-")), "orders.json");
  return { ...original, store: original.createStore(temp.file) };
});
afterAll(() => {
  rmSync(join(dirname(temp.file),"kitchen.json"), { force:true });
  rmSync(temp.file, { force: true });
  rmdirSync(dirname(temp.file));
});

const request = (input?: unknown) => new Request("http://localhost/",{
  method: "POST", body: JSON.stringify(input), headers: { "content-type":"application/json" },
});
const context = <T,>(params: T) => ({ params: Promise.resolve(params) });
const session = (sessionId: string) => context({sessionId});
async function post(sessionId: string, name: string, args: unknown) {
  const response = await call(request({ sessionId, args }),context({ name }));
  return response.json();
}
const confirmOrder = (id: string) => post(id,"submit_order",examples.submit_order);
const act = (id: string, action: string, reason?: string) => decision(request({action,reason}),context({id}));

async function review(id: string) {
  expect((await post(id,"set_customer_info",examples.set_customer_info)).ok).toBe(true);
  return post(id,"get_order_summary",{});
}

test("read back the phone in three groups and preserve the leading zero", async () => {
  const result = await post("phone", "set_customer_info", examples.set_customer_info);
  expect(result.say).toBe("Is the callback number 909, 555, 0101?");
  expect(result.cart.customer.callback_phone).toBe("9095550101");
});

test("Scenario 1 via HTTP handlers, concurrent retries and a fresh server",async () => {
  const id = "scenario1";
  expect((await find(request(),session(id))).status).toBe(404);
  const first = await post(id,"add_pizza",examples.add_pizza);
  expect(first).toMatchObject({ok:true,line_id:"L1",line_total:"$22.87"});
  const ask = await post(id,"add_item",{item:examples.add_item.item});
  expect(ask.error.code).toBe("MISSING_REQUIRED");
  expect(ask.cart.lines).toHaveLength(1);
  const second = await post(id,"add_item",examples.add_item);
  expect(second.line_id).toBe("L2");
  expect(await (await cart(request(),session(id))).json()).toMatchObject({
    subtotal:"$28.87", tax:"$2.53", total:"$31.40", tax_cents:253, total_cents:3140,
  });
  expect((await review(id)).readback).toContain("twenty-eight eighty-seven");
  const submissions = await Promise.all([confirmOrder(id),confirmOrder(id)]);
  const number = submissions[0].order_id;
  expect(number).toMatch(/^G-\d{3}$/);
  expect(submissions[1].order_id).toBe(number);
  const saved = await (await find(request(),session(id))).json();
  expect(saved).toMatchObject({ id:number, sessionId:id, status:"pending_review", subtotal:2887, tax:253, total:3140,
    customer:examples.set_customer_info, price_pending:false, history:[] });
  expect(saved.lines[0].price.breakdown.length).toBeGreaterThan(1);
  expect(await (await orders(new Request("http://localhost/"))).json()).toEqual([saved]);
  expect((await post(id,"remove_line",{line_id:"L1"})).error.code).toBe("ALREADY_SUBMITTED");
  const restarted = createStore(temp.file);
  const retry = await runTool(id,"submit_order",examples.submit_order,restarted);
  expect(retry.order_id).toBe(number);
  expect((await act(number,"approve")).status).toBe(200);
  expect((await act(number,"reject","too late")).status).toBe(409);
  expect((await restarted.bySession(id))?.status).toBe("approved");
});

test("allergy callback gate, late staff notes and decision history", async () => {
  const id = "scenario6";
  const flagged = await post(id,"flag_for_staff",examples.flag_for_staff);
  expect(flagged.notices).toContain("allergy_general");
  const search = await post(id,"search_menu",{query:"Say Cheese"});
  expect(search.matches[0].status).toBeTruthy();
  expect(search.say).not.toMatch(/allergen-free|nut-free|safe for|guaranteed/i);
  await post(id,"add_pizza",{item:"Say Cheese",size:"ten"});
  await review(id);
  const { order_id, status } = await confirmOrder(id);
  expect(status).toBe("needs_attention");
  expect((await act(order_id,"approve")).status).toBe(409);
  expect((await act(order_id,"called_back")).status).toBe(200);
  await post(id,"flag_for_staff",{category:"allergy",details:"another allergy"});
  expect((await act(order_id,"approve")).status).toBe(409);
  await act(order_id,"called_back");
  const result = await (await act(order_id,"approve")).json();
  expect(result).toMatchObject({status:"approved",allergy_flag:true,flags:{allergy:true},subtotal:1420});
  expect(result.staff_notes[0]).toEqual(examples.flag_for_staff);
  expect(result.history).toHaveLength(3);
});

test("unknown prices and special requests persist without a discount",async () => {
  const id = "diet";
  await post(id,"add_pizza",{item:"byo", size:"large", dough:"gluten free", cheese:"vegan cheese",
    add_toppings:"mushrooms:whole, spinach:whole"});
  await post(id,"flag_for_staff",{category:"special_request",details:"check coupon"});
  await post(id,"flag_for_staff",{category:"staff_request",details:"manager"});
  await review(id);
  const result = await confirmOrder(id);
  expect(result).toMatchObject({ status:"needs_attention",cart:{price_pending:true,subtotal_cents:2552,tax:null,total:null} });
  expect((await act(result.order_id,"reject")).status).toBe(400);
  const rejected = await (await act(result.order_id,"reject","Demo only")).json();
  expect(rejected).toMatchObject({status:"rejected",flags:{vegan_req:true,gf:true,staff_request:true,
    special_request:true,allergy:false},price_pending:true,history:[{action:"reject",reason:"Demo only"}]});
});

test("draft isolation, customer requirements, explicit confirmation and fresh read-back", async () => {
  const id = "edits";
  expect((await confirmOrder(id)).error.code).toBe("EMPTY_CART");
  await post(id,"add_pizza",examples.add_pizza);
  expect((await post("other","get_order_summary",{})).cart.lines).toEqual([]);
  expect((await confirmOrder(id)).error.code).toBe("MISSING_REQUIRED");
  expect((await post(id,"get_order_summary",{})).missing).toContain("callback_phone");
  await review(id);
  expect((await post(id,"submit_order",{customer_confirmed:false})).ok).toBe(false);
  const changed = await post(id,"update_line",examples.update_line);
  expect(changed.cart.lines).toHaveLength(1);
  expect((await confirmOrder(id)).error.code).toBe("SUMMARY_REQUIRED");
  expect((await post(id,"remove_line",examples.remove_line)).cart.lines).toEqual([]);
  await post(id,"add_item",examples.add_item);
  expect((await post(id,"clear_cart",examples.clear_cart)).cart.lines).toHaveLength(1);
  expect((await post(id,"clear_cart",{confirmed:true})).cart.lines).toEqual([]);
});

test("declining or attempting an invalid edit requires another complete review", async () => {
  const id = "fresh-review";
  await post(id,"add_item",examples.add_item);
  await review(id);
  expect((await post(id,"submit_order",{customer_confirmed:false})).error.code).toBe("CONFIRMATION_REQUIRED");
  expect((await confirmOrder(id)).error.code).toBe("SUMMARY_REQUIRED");
  await post(id,"get_order_summary",{});
  expect((await post(id,"update_line",{line_id:"L1",quantity:0})).ok).toBe(false);
  expect((await confirmOrder(id)).error.code).toBe("SUMMARY_REQUIRED");
  expect((await find(request(),session(id))).status).toBe(404);
  await post(id,"get_order_summary",{});
  expect((await confirmOrder(id)).status).toBe("pending_review");
});

test.each(["voice","text"])("%s replies keep caller text out of the model and preserve staff review", async mode => {
  const sessionId = "private-" + mode;
  const marker = "Demo phrase for staff";
  async function ask(name: string, args: object) {
    const req = request({ sessionId,args });
    req.headers.set("X-Order-Mode",mode);
    const response = await call(req,context({ name }));
    const data = await response.text();
    expect(data).not.toContain(marker);
    expect(data).not.toContain(examples.set_customer_info.callback_phone);
    return JSON.parse(data);
  }
  const invalid = await ask("add_item",{...examples.add_item,[marker]:true});
  expect(invalid.error.code).toBe("INVALID_INPUT");
  await ask("add_item",{...examples.add_item,notes:marker});
  await ask("flag_for_staff",{category:"allergy",details:marker});
  const info = await ask("set_customer_info",{...examples.set_customer_info,first_name:marker});
  expect(info.say).toContain("909, 555, 0101");
  const summary = await ask("get_order_summary",{});
  expect(summary.notices).toContain("allergy_general");
  expect(summary.missing).toEqual([]);
  const sent = await ask("submit_order",examples.submit_order);
  expect(sent.status).toBe("needs_attention");
  const saved = await (await find(request(),session(sessionId))).json();
  expect(saved.customer.first_name).toBe(marker);
  expect(saved.lines[0].notes).toBe(marker);
  expect(saved.staff_notes[0].details).toBe(marker);
  expect((await act(sent.order_id,"approve")).status).toBe(409);
});

test("malformed API bodies, unknown tools and invalid parameters are helpful errors", async () => {
  for (const req of [request(),request({args:{}}),request({sessionId:"x",args:[]})]) {
    const result = await call(req,context({name:"add_item"}));
    expect(result.status).toBe(400);
    expect((await result.json()).error.message).toBeTruthy();
  }
  for (const [name,args] of [
    ["add_pizza",{...examples.add_pizza,discount:50}],
    ["add_pizza",{...examples.add_pizza,add_toppings:"olives:sideways"}],
    ["set_customer_info",{...examples.set_customer_info,callback_phone:"not digits"}],
    ["set_customer_info",{...examples.set_customer_info,order_type:"delivery"}],
    ["submit_order",{customer_confirmed:"true"}],
    ["constructor",{}],["approve",{}],
  ] as const) {
    const result = await post("bad",name,args);
    expect(result.ok).toBe(false);
    expect(result.error.message).toBeTruthy();
  }
});

test("menu lookup supports tags, toppings, missing items and allergy mentions",async () => {
  const search = (query:string) => post("search","search_menu",{query});
  expect((await search("vegetarian")).matches.length).toBeGreaterThan(0);
  expect((await search("olives")).matches[0].kind).toBe("topping");
  expect((await search("calzone")).matches).toEqual([]);
  expect((await search("What's on the Crabby Bill's?")).matches[0].id).toBe("crabby_bills");
  expect((await search("tree nut allergy")).cart.allergy_flag).toBe(true);
});

test("a caller can choose every recipe option through the actual add tools", async () => {
  for (const item of menu.items) for (const group of item.choice_groups) {
    const simple = item.type === "simple";
    const tool = simple ? "add_item" : "add_pizza";
    const variant = simple ? {variant:item.variants[0].id} : {size:menu.sizes[0].id};
    const price = simple ? item.variants[0].price : item.prices[menu.sizes[0].id];
    const id = "choices-" + item.id;
    const ask = await post(id,tool,{ item:item.name, ...variant });
    if (group.required) {
      expect(ask.error.code).toBe("MISSING_REQUIRED");
      expect(ask.say).toContain(group.prompt);
      expect(ask.cart.lines).toEqual([]);
    } else expect(ask.ok).toBe(true);
    for (const option of group.options) {
      const label = group.labels?.[option] ?? menu.ingredients.find(i => i.id === option)!.name;
      const selection = item.name + " (" + label + ")";
      if (group.required) expect(ask.error.retry_items).toContain(selection);
      const sessionId = id + "-" + option;
      const result = await post(sessionId,tool,{item:selection, ...variant});
      expect(result.ok,selection).toBe(true);
      expect(result.line.choices[group.id]).toBe(option);
      expect(result.cart.subtotal_cents).toBe(price);
      const edit = await post(sessionId,"update_line",{line_id:result.line_id,quantity:2});
      expect(edit.line.choices).toEqual(result.line.choices);
      expect((await review(sessionId)).readback.toLowerCase()).toContain(label.toLowerCase());
      expect((await confirmOrder(sessionId)).ok).toBe(true);
      const saved = await (await find(request(),session(sessionId))).json();
      expect(saved.lines).toHaveLength(1);
      expect(kitchenTicket(saved,ticketLabels(menu)).join(" ")).toContain(label);
    }
  }
});

test("recipe answers are checked before adding a line or quoting a price", async () => {
  const id = "invalid-choice";
  const size = menu.sizes[0].id;
  const recipe = menu.items.find(i=>i.choice_groups.some(g=>g.id==="sauce"))!;
  const [first,second] = recipe.choice_groups[0].options;
  const plain = menu.items.find(i=>i.type==="specialty_pizza" && !i.choice_groups.length)!;
  for (const args of [
    {item:recipe.name+" (unknown option)"}, {item:plain.name+" (unknown option)"},
    {item:recipe.name+" ("+first+")",sauce:second},
    {item:"half "+recipe.name+" ("+first+") and half "+plain.name,sauce:second},
  ]) {
    const answer = await post(id,"add_pizza",{...args,size});
    expect(answer.ok).toBe(false);
    expect(answer.cart.lines).toEqual([]);
  }
});

test("menu questions find the requested category and check both named halves",async () => {
  const search = (query:string) => post("questions","search_menu",{query});
  for (const category of menu.categories) {
    const result = await search("What "+category.name+" do you have?");
    const expected = menu.items.filter(i=>i.category===category.id).map(i=>i.id);
    expect(result.matches.map((i:{id:string})=>i.id),category.name).toEqual(expected);
  }
  const specialties = menu.items.filter(i=>i.type==="specialty_pizza");
  const [left,right] = specialties;
  expect((await search("half "+left.name+" and half unlisted recipe")).matches).toEqual([]);
  const pair = await search("half "+left.name+" and half "+right.name);
  expect(pair.say).toContain(left.name);
  expect(pair.say).toContain(right.name);
  const vegetarian = await search("What vegetarian pizzas do you have?");
  expect(vegetarian.matches.map((i:{id:string})=>i.id)).toEqual(
    menu.items.filter(i=>i.tags.includes("vegetarian")).map(i=>i.id));
});

test("a malformed pizza request preserves its allergy note without adding a line",async () => {
  const response = await post("allergy-note","add_pizza",{item:"byo",notes:"celiac"});
  expect(response.ok).toBe(false);
  expect(response.cart.lines).toHaveLength(0);
  expect(response.cart.allergy_flag).toBe(true);
  expect(response.notices).toContain("allergy_general");
});

test("a failed ingredient edit still blocks approval if a caller mentions an allergy",async () => {
  const id = "allergy-edits";
  const first = await post(id,"add_pizza",examples.add_pizza);
  await review(id);
  const details = "unknown ingredient allergy";
  const edit = await post(id,"update_line",{line_id:first.line_id,remove_ingredients:[details]});
  expect(edit.ok).toBe(false);
  expect(edit.cart.lines).toEqual(first.cart.lines);
  expect(edit.cart.staff_notes).toContainEqual({category:"allergy",details});
  expect(edit.say).toContain(menu.policies.notices.allergy_general.say);
  expect((await confirmOrder(id)).error.code).toBe("SUMMARY_REQUIRED");
  await review(id);
  const sent = await confirmOrder(id);
  expect(sent.status).toBe("needs_attention");
  expect((await act(sent.order_id,"approve")).status).toBe(409);
});

test("simultaneous submissions for separate callers keep both tickets",async () => {
  const ids = ["parallel-a","parallel-b"];
  const results = await Promise.all(ids.map(async id => {
    await post(id,"add_item",examples.add_item);
    await review(id);
    return confirmOrder(id);
  }));
  expect(results[0].order_id).not.toBe(results[1].order_id);
  for (const id of ids) expect((await find(request(),session(id))).status).toBe(200);
});

test.each(["voice","text"])("Scenario 1 via %s client callbacks through staff approval", async mode => {
  const sessionId = "call-" + mode;
  const credential = mode === "voice" ? { conversationToken:"demo" } : { signedUrl:"wss://example.invalid" };
  const update = vi.fn();
  const { clientTools } = sessionOptions({sessionId,...credential},update,vi.fn());
  vi.stubGlobal("fetch", (url: string, init: RequestInit) =>
    call(new Request("http://localhost" + url,init),context({name:url.split("/").pop()!})));
  try {
    await clientTools.add_pizza(examples.add_pizza);
    const question = await clientTools.add_item({item:examples.add_item.item});
    expect(JSON.parse(question).error.code).toBe("MISSING_REQUIRED");
    await clientTools.add_item(examples.add_item);
    await clientTools.set_customer_info(examples.set_customer_info);
    await clientTools.get_order_summary({});
    const sent = JSON.parse(await clientTools.submit_order(examples.submit_order));
    expect(sent.ok).toBe(true);
    expect(update).toHaveBeenLastCalledWith(expect.objectContaining({
      order_id:sent.order_id, subtotal:"$28.87", status:"pending_review",
    }));
    expect((await act(sent.order_id,"approve")).status).toBe(200);
    expect((await (await find(request(),session(sessionId))).json()).status).toBe("approved");
  } finally {
    vi.unstubAllGlobals();
  }
});

test("corrupt storage stays intact and a failed read does not poison the queue",async () => {
  const before = readFileSync(temp.file,"utf8");
  writeFileSync(temp.file,"{");
  expect((await orders(new Request("http://localhost/"))).status).toBe(500);
  expect(readFileSync(temp.file,"utf8")).toBe("{");
  writeFileSync(temp.file,before);
  expect((await orders(new Request("http://localhost/"))).status).toBe(200);
});

test("menu questions resolve dough sizes, pending charges and the existing ham alias", async () => {
  const dough = menu.pizza_options.dough.find(d => d.customer_notice === "gf_not_allergen_safe")!;
  const result = await post("dough","search_menu",{query:"Do you have gluten-free pizzas?"});
  expect(result.matches[0].id).toBe(dough.id);
  expect(result.matches[0].sizes.map((s: {id:string}) => s.id)).toEqual(dough.allowed_sizes);
  expect(result.say).toContain(menu.policies.notices.gf_not_allergen_safe.say);
  expect(result.say).toContain(menu.policies.notices.price_pending.say);
  const food = menu.ingredients.find(i => i.aliases.includes("ham"))!;
  const alias = await post("alias","search_menu",{query:"ham"});
  expect(alias.matches[0].id).toBe(food.id);
  expect(alias.say).toContain(food.name);
});

test("brief additions keep the full read-back for review", async () => {
  const first = await post("brief","add_pizza",examples.add_pizza);
  const second = await post("brief","add_item",examples.add_item);
  expect(second.say).toContain(second.description);
  expect(second.say).not.toContain(first.description);
  expect((await post("brief","get_order_summary",{})).readback).toContain(first.description);
});

test("kitchen rejects invalid and cross-site updates", async () => {
  for (const input of [{action:"set",minutes:121},{action:"adjust",delta:3},{action:"pause",minutes:10}])
    expect((await updateKitchen(request(input))).status).toBe(400);
  const foreign = request({action:"pause"});
  foreign.headers.set("sec-fetch-site","cross-site");
  expect((await updateKitchen(foreign)).status).toBe(403);
  expect((await kitchen(foreign)).status).toBe(403);
});

test("pause blocks both starts and submission, resume keeps the reviewed cart and snapshots the wait", async () => {
  const id = "kitchen";
  await post(id,"add_item",examples.add_item);
  await review(id);
  await updateKitchen(request({action:"set",minutes:30}));
  await updateKitchen(request({action:"pause"}));
  for (const mode of ["voice","text"])
    expect((await start(new Request("http://localhost/api/session?mode="+mode))).status).toBe(409);
  expect((await confirmOrder(id)).error.code).toBe("ORDERING_PAUSED");
  expect((await find(request(),session(id))).status).toBe(404);
  await updateKitchen(request({action:"resume"}));
  const submitted = await confirmOrder(id);
  expect(submitted.say).toContain("We're looking at about thirty minutes for pickup right now.");
  expect((await createStore(temp.file).bySession(id))?.pickup_wait_minutes).toBe(30);
  await updateKitchen(request({action:"clear"}));
  expect((await confirmOrder(id)).say).toBe(submitted.say);
});

test("only an explicit dashboard reset clears saved tickets and drafts", async () => {
  await post("reset-test","add_item",examples.add_item);
  await review("reset-test");
  expect((await confirmOrder("reset-test")).say).not.toContain("minutes for pickup");
  expect(await (await find(request(),session("reset-test"))).json()).not.toHaveProperty("pickup_wait_minutes");
  await updateKitchen(request({action:"set",minutes:40}));
  await updateKitchen(request({action:"pause"}));
  await post("draft-test","add_item",examples.add_item);
  for (const confirmed of [false, undefined, "true"])
    expect((await reset(request({confirmed}))).status).toBe(400);
  expect((await find(request(),session("reset-test"))).status).toBe(200);
  expect((await reset(request({confirmed:true}))).ok).toBe(true);
  expect(await (await kitchen(request())).json()).toEqual(initialKitchen);
  expect(JSON.parse(readFileSync(temp.file,"utf8"))).toEqual([]);
  expect((await (await cart(request(),session("draft-test"))).json()).lines).toEqual([]);
});
