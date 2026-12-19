import { randomBytes, timingSafeEqual } from "node:crypto";

// A Railway container must never fall back to the unauthenticated demo.
export function hosted() {
  return process.env.PIZZA_MODE === "railway" || !!process.env.RAILWAY_PROJECT_ID;
}

export function pilot() {
  return hosted() || (process.env.PIZZA_MODE !== undefined && process.env.PIZZA_MODE !== "demo");
}

export function staffCookie() {
  return hosted() ? "__Host-pizza_staff" : "pizza_staff";
}
export const lifetime = 8 * 60 * 60;

function staffSite() {
  if (!hosted()) return "http://127.0.0.1:3109";
  const domain = process.env.RAILWAY_PUBLIC_DOMAIN;
  return domain && /^[a-z0-9-]+\.up\.railway\.app$/.test(domain) ? "https://" + domain : null;
}

// Next bundles pages and routes separately. Share only within this server process.
const runtime = globalThis as typeof globalThis & {
  pizzaStaff?: { sessions: Map<string, number>; attempts: number[] };
};
const state = runtime.pizzaStaff ??= { sessions: new Map<string, number>(), attempts: [] as number[] };

function code() {
  const value = process.env.STAFF_ACCESS_CODE;
  const enabled = hosted() ? process.env.PIZZA_MODE === "railway" && staffSite()
    : process.env.PIZZA_MODE === "pilot";
  return enabled && value && /^[a-f0-9]{32}$/.test(value) ? value : null;
}

export function signIn(input: string, now = Date.now()) {
  const expected = code();
  if (!expected) return null;
  state.attempts = state.attempts.filter(time => time > now - 60_000);
  if (state.attempts.length >= 8) return null;
  if (!/^[a-f0-9]{32}$/.test(input) || !timingSafeEqual(Buffer.from(expected), Buffer.from(input))) {
    state.attempts.push(now);
    return null;
  }
  for (const [id, expires] of state.sessions) if (expires <= now) state.sessions.delete(id);
  const token = randomBytes(32).toString("hex");
  state.sessions.set(token, now + lifetime * 1000);
  return token;
}

export function validSession(token?: string, now = Date.now()) {
  return !!code() && !!token && (state.sessions.get(token) ?? 0) > now;
}

export function signOut(token?: string) {
  if (token) state.sessions.delete(token);
}

export function staffOrigin(request: Request) {
  const origin = staffSite();
  if (!origin || (hosted() && request.headers.get("x-forwarded-proto") !== "https")) return false;
  const site = request.headers.get("sec-fetch-site");
  return request.headers.get("host") === new URL(origin).host &&
    (!site || site === "same-origin" || site === "none") &&
    (request.method === "GET" ? !request.headers.has("origin") || request.headers.get("origin") === origin
      : request.headers.get("origin") === origin);
}

export function sessionToken(request: Request) {
  const name = staffCookie();
  return request.headers.get("cookie")?.split(/;\s*/).find(part => part.startsWith(name + "="))?.slice(name.length + 1);
}

export function staffGuard(request: Request) {
  if (!pilot()) return;
  if (!staffOrigin(request)) return new Response(null, {status:403});
  if (!validSession(sessionToken(request))) return new Response(null, {status:401});
}
