import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeEach, expect, test, vi } from "vitest";
import { POST } from "../src/app/api/phone/tools/[name]/route";
import { store } from "../src/lib/orders/store";
import examples from "../demo/tool-inputs.json";
import { kitchenTicket } from "../src/app/dashboard/print";
import { ticketLabels } from "../src/app/dashboard/labels";
import { menu } from "../src/lib/menu/load";

const temp = vi.hoisted(() => ({ dir: "" }));
vi.mock("../src/lib/orders/store", async importOriginal => {
  const actual = await importOriginal<typeof import("../src/lib/orders/store")>();
  temp.dir = mkdtempSync(join(tmpdir(), "pizza-phone-"));
  return { ...actual, store: actual.createStore(join(temp.dir, "orders.json")) };
});

const key = randomBytes(32).toString("hex");
const agent = "agent_test_phone";
beforeEach(async () => {
  vi.stubEnv("PIZZA_MODE", "pilot");
  vi.stubEnv("PHONE_AGENT_ID", agent);
  vi.stubEnv("PHONE_WEBHOOK_SECRET", key);
  await store.reset();
});
afterEach(() => { vi.unstubAllEnvs(); });
afterAll(() => { if (temp.dir) rmSync(temp.dir, { recursive:true, force:true }); });

function send(name: string, data: unknown, id = "conv_one", headers: Record<string,string> = {}) {
  const request = new Request("http://localhost/api/phone/tools/" + name, {
    method:"POST", body: JSON.stringify(data),
    headers: { "content-type":"application/json", "x-pizza-key":key,
      "x-agent-id":agent, "x-conversation-id":id, ...headers },
  });
  return POST(request,{ params:Promise.resolve({ name }) });
}

test("a split specialty reaches staff and print as one pizza", async () => {
  const item = "half Ay Chihuahua and half Balboa Island";
  const added = await (await send("add_pizza",{item,size:"large"})).json();
  expect(added.ok).toBe(true);
  expect(added.say).toContain(item);
  await send("set_customer_info",examples.set_customer_info);
  const summary = await (await send("get_order_summary",{})).json();
  expect(summary.readback).toContain(item);
  expect((await (await send("submit_order",examples.submit_order)).json()).ok).toBe(true);
  const [saved] = await store.list();
  expect(saved.lines).toHaveLength(1);
  expect(saved.subtotal).toBe(added.cart.subtotal_cents);
  expect(kitchenTicket(saved,ticketLabels(menu)).join("\n")).toContain("Left: Ay Chihuahua / Right: Balboa Island");
});

test("M10 offline rehearsal keeps the screenshot total through phone tools, storage and printing", async () => {
  const item = "half Ay Chihuahua and half Baja";
  const added = await (await send("add_pizza",{item,size:"16"})).json();
  expect(added.cart).toMatchObject({subtotal:"$37.74",tax:"$3.30",total:"$41.04"});
  await send("set_customer_info",examples.set_customer_info);
  const review = await (await send("get_order_summary",{})).json();
  expect(review.readback).toContain("forty-one dollars and four cents");
  expect((await (await send("submit_order",examples.submit_order)).json()).ok).toBe(true);
  const [saved] = await store.list();
  expect(saved).toMatchObject({subtotal:3774,tax:330,total:4104,status:"pending_review"});
  expect(kitchenTicket(saved,ticketLabels(menu))).toContain("Total with tax $41.04");
});

test("phone requests fail closed and cannot access staff actions", async () => {
  for (const bad of ["",randomBytes(32).toString("hex")])
    expect((await send("add_item",examples.add_item,"conv_one",{"x-pizza-key":bad})).status).toBe(401);
  expect((await send("add_item",examples.add_item,"conv_one",{"x-agent-id":"wrong"})).status).toBe(401);
  expect((await send("add_item",examples.add_item,"")).status).toBe(400);
  expect((await send("approve",{})).status).toBe(404);
  expect((await send("constructor",{})).status).toBe(404);
  expect((await send("add_item",{item:"x".repeat(17000)})).status).toBe(400);
  expect((await (await send("add_item",{...examples.add_item,sessionId:"other"})).json()).ok).toBe(false);
  expect((await (await send("get_order_summary",undefined)).json()).cart.lines).toEqual([]);
  vi.stubEnv("PHONE_WEBHOOK_SECRET","");
  expect((await send("add_item",examples.add_item)).status).toBe(503);
});

test("Scenario 1 keeps callers separate, preserves clarifications and saves one pending ticket", async () => {
  await send("add_pizza", examples.add_pizza);
  const ask = await send("add_item",{item:examples.add_item.item});
  expect(ask.status).toBe(200);
  expect(await ask.json()).toMatchObject({ok:false,error:{code:"MISSING_REQUIRED"},say:expect.any(String)});
  await send("add_item", examples.add_item);
  await send("set_customer_info", examples.set_customer_info);
  const other = await (await send("get_order_summary", {}, "conv_two")).json();
  expect(other.cart.lines).toEqual([]);
  expect(other.cart.customer).toBeNull();
  expect((await (await send("submit_order",examples.submit_order)).json()).ok).toBe(false);
  await send("get_order_summary", {});
  await store.updateKitchen({action:"pause"});
  expect((await (await send("submit_order",examples.submit_order)).json()).error.code).toBe("ORDERING_PAUSED");
  expect(await store.list()).toEqual([]);
  await store.updateKitchen({action:"resume"});
  await store.updateKitchen({action:"set",minutes:30});
  const ticket = await (await send("submit_order", examples.submit_order)).json();
  expect(ticket.say).toContain("about thirty minutes");
  await send("submit_order", examples.submit_order);
  expect(await store.list()).toMatchObject([{id:ticket.order_id,status:"pending_review",subtotal:2887}]);
});

test("phone tools keep private notes on the ticket and out of tool responses", async () => {
  const marker = "Demo instructions for the kitchen";
  const item = await send("add_item",{...examples.add_item,notes:marker});
  expect(await item.text()).not.toContain(marker);
  await send("flag_for_staff",{category:"staff_request",details:marker});
  await send("set_customer_info",examples.set_customer_info);
  const summary = await (await send("get_order_summary",{})).text();
  expect(summary).not.toContain(marker);
  expect(summary).not.toContain(examples.set_customer_info.first_name);
  expect(summary).not.toContain(examples.set_customer_info.callback_phone);
  expect(await store.list()).toEqual([]);
  await send("submit_order",examples.submit_order);
  const [saved] = await store.list();
  expect(saved.lines[0].notes).toBe(marker);
  expect(saved.staff_notes[0].details).toBe(marker);
  expect(saved.status).toBe("needs_attention");
});

test("phone tools preserve allergy review and callback restrictions", async () => {
  for (const name of ["search_menu","add_pizza","update_line","remove_line","clear_cart",
    "add_item","flag_for_staff","set_customer_info","get_order_summary","submit_order"] as const) {
    const result = await send(name,examples[name]);
    expect(result.status).toBe(200);
    expect((await result.json()).ok).toBe(name !== "clear_cart");
  }
  const [order] = await store.list();
  expect(order.status).toBe("needs_attention");
  expect(await store.decision(order.id,{action:"approve"})).toMatch(/callback/i);
});
