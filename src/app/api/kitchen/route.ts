import { command } from "../../../lib/kitchen/state";
import { store } from "../../../lib/orders/store";
import { api, body, problem } from "../http";
import { pilot, staffGuard } from "../../../lib/staff/access";

function blocked(request: Request) {
  // The staff guard already checked the pilot's exact browser origin. Next may
  // rewrite the internal URL to localhost even when the browser used 127.0.0.1.
  if (pilot()) return false;
  const origin = request.headers.get("origin");
  if (request.headers.get("sec-fetch-site") === "cross-site") return true;
  if (!origin) return false;
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  return !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
    origin !== url.protocol + "//" + host;
}

export function GET(request: Request) {
  const denied = staffGuard(request);
  if (denied) return denied;
  if (blocked(request)) return problem("FORBIDDEN","Use the local demo.",403);
  return api(async () => Response.json(await store.kitchen(), { headers: { "Cache-Control": "no-store" } }));
}

export function POST(request: Request) {
  const denied = staffGuard(request);
  if (denied) return denied;
  if (blocked(request)) return problem("FORBIDDEN","Use the local dashboard.",403);
  return api(async () => {
    const input = command.parse(await body(request));
    return Response.json(await store.updateKitchen(input));
  });
}
