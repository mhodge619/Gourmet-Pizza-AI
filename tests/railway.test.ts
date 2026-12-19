import { randomBytes } from "node:crypto";
import { afterEach, expect, test, vi } from "vitest";
import { POST } from "../src/app/api/staff/route";
import { pilot, staffGuard } from "../src/lib/staff/access";

const host = "pizza-test.up.railway.app";
const code = randomBytes(16).toString("hex");
function request(overrides: Record<string,string> = {}) {
  const body = "code=" + code;
  return new Request("http://localhost/api/staff", { method:"POST", body, headers:{
    host, origin:"https://" + host, "x-forwarded-proto":"https",
    "content-type":"application/x-www-form-urlencoded", "content-length":String(body.length),
    ...overrides,
  }});
}
afterEach(() => { vi.unstubAllEnvs(); });

test("Railway never defaults to demo, requires HTTPS and issues a host-only session", async () => {
  vi.stubEnv("RAILWAY_PROJECT_ID","test");
  vi.stubEnv("PIZZA_MODE","demo");
  expect(pilot()).toBe(true);
  vi.stubEnv("PIZZA_MODE","railway");
  vi.stubEnv("STAFF_ACCESS_CODE",code);
  vi.stubEnv("RAILWAY_PUBLIC_DOMAIN","");
  expect((await POST(request())).status).toBe(403);
  vi.stubEnv("RAILWAY_PUBLIC_DOMAIN",host);
  expect((await POST(request({host:"other.up.railway.app"}))).status).toBe(403);
  expect((await POST(request({"x-forwarded-proto":"http"}))).status).toBe(403);
  expect((await POST(request({origin:"https://other.up.railway.app"}))).status).toBe(403);
  const signed = await POST(request());
  const cookie = signed.headers.get("set-cookie")!;
  expect(cookie).toMatch(/^__Host-pizza_staff=/);
  expect(cookie).toMatch(/; Secure/i);
  expect(cookie).toMatch(/; HttpOnly/i);
  expect(cookie).not.toMatch(/Domain=/i);
  expect(staffGuard(request({cookie:cookie.split(";")[0]}))).toBeUndefined();
});
