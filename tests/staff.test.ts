import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeEach, expect, test, vi } from "vitest";
import { POST as auth } from "../src/app/api/staff/route";
import { GET as orders, DELETE as reset } from "../src/app/api/orders/route";
import { POST as decide } from "../src/app/api/orders/[id]/route";
import { GET as kitchen, POST as change } from "../src/app/api/kitchen/route";
import { GET as start } from "../src/app/api/session/route";
import { POST as browserTool } from "../src/app/api/tools/[name]/route";
import { GET as cart } from "../src/app/api/cart/[sessionId]/route";
import { GET as find } from "../src/app/api/orders/by-session/[sessionId]/route";
import { POST as phone } from "../src/app/api/phone/tools/[name]/route";
import { lifetime, sessionToken, validSession } from "../src/lib/staff/access";
import { createStore, store } from "../src/lib/orders/store";
import { runTool } from "../src/lib/agent-tools";
import examples from "../demo/tool-inputs.json";

const temp = vi.hoisted(() => ({ dir: "" }));
vi.mock("../src/lib/orders/store", async importOriginal => {
  const actual = await importOriginal<typeof import("../src/lib/orders/store")>();
  temp.dir = mkdtempSync(join(tmpdir(),"pizza-staff-"));
  return { ...actual, store: actual.createStore(join(temp.dir,"orders.json")) };
});
const code = randomBytes(16).toString("hex");
const host = "127.0.0.1:3109";
const origin = "http://" + host;
function request(cookie = "", body?: string, from = origin) {
  // In production Next can build an internal URL different from the Host header.
  return new Request("http://localhost:3109",{method:body ? "POST" : "GET",body,headers:{
    host,cookie,origin:from,"content-length":String(body?.length ?? 0),
    "content-type":body?.startsWith("{") ? "application/json" : "application/x-www-form-urlencoded",
  }});
}
async function login() {
  const response = await auth(request("", "code=" + code));
  expect(response.headers.get("location")).toBe("/dashboard");
  const cookie = response.headers.get("set-cookie")!;
  expect(cookie).toMatch(/HttpOnly/i);
  expect(cookie).toMatch(/SameSite=strict/i);
  expect(cookie).not.toContain(code);
  return cookie.split(";")[0];
}
beforeEach(() => {
  vi.stubEnv("PIZZA_MODE","pilot");
  vi.stubEnv("STAFF_ACCESS_CODE",code);
});
afterEach(() => { vi.unstubAllEnvs(); });
afterAll(() => { if (temp.dir) rmSync(temp.dir,{recursive:true,force:true}); });

test("anonymous, forged and cross-origin staff requests fail closed", async () => {
  expect((await orders(request())).status).toBe(401);
  expect((await kitchen(request("pizza_staff=fake"))).status).toBe(401);
  expect((await decide(request("","{}"),{params:Promise.resolve({id:"G-101"})})).status).toBe(401);
  expect((await auth(request("","code=wrong"))).headers.has("set-cookie")).toBe(false);
  expect((await auth(request("","code="+code,"https://example.org"))).status).toBe(403);
  const cookie = await login();
  expect((await change(request(cookie,'{"action":"pause"}',"https://example.org"))).status).toBe(403);
  vi.stubEnv("STAFF_ACCESS_CODE","");
  expect((await orders(request(cookie))).status).toBe(401);
});

test("staff can review and change settings, sessions expire and logout revokes access", async () => {
  const cookie = await login();
  expect((await orders(request(cookie))).status).toBe(200);
  expect((await change(request(cookie,'{"action":"set","minutes":30}'))).status).toBe(200);
  expect(validSession(sessionToken(request(cookie)),Date.now()+lifetime*1000)).toBe(false);
  await auth(request(cookie,"action=logout"));
  expect((await orders(request(cookie))).status).toBe(401);
});

test("pilot blocks local demo tools even for staff, demo blocks phone webhooks", async () => {
  const req = request(await login());
  const tool = { params:Promise.resolve({name:"add_item"}) };
  const caller = { params:Promise.resolve({sessionId:"demo"}) };
  for (const response of await Promise.all([start(req),reset(req),browserTool(req,tool),cart(req,caller),find(req,caller)]))
    expect(response.status).toBe(404);
  vi.stubEnv("PIZZA_MODE","demo");
  expect((await phone(req,tool)).status).toBe(503);
  expect((await orders(request())).status).toBe(200);
  expect((await kitchen(request())).status).toBe(200);
  expect((await kitchen(request("",undefined,"https://example.org"))).status).toBe(403);
});

test("repeated bad login attempts are throttled", async () => {
  for (let i = 0; i < 8; i++) await auth(request("","code=wrong"));
  expect((await auth(request("","code="+code))).headers.has("set-cookie")).toBe(false);
  vi.useFakeTimers();
  try {
    vi.setSystemTime(Date.now()+61_000);
    await login();
  } finally {
    vi.useRealTimers();
  }
});

test("a restarted store retains submitted tickets, decisions and kitchen settings", async () => {
  await store.updateKitchen({action:"set",minutes:40});
  for (const name of ["add_item","set_customer_info","get_order_summary","submit_order"] as const)
    await runTool("pilot_test",name,examples[name],store);
  const [ticket] = await store.list();
  const cookie = await login();
  expect((await decide(request(cookie,'{"action":"approve"}'),{params:Promise.resolve({id:ticket.id})})).status).toBe(200);
  const restarted = createStore(join(temp.dir,"orders.json"));
  expect(await restarted.bySession("pilot_test")).toMatchObject({status:"approved",pickup_wait_minutes:40});
  expect((await restarted.kitchen()).pickup_wait_minutes).toBe(40);
});
