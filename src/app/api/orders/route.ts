import { store } from "../../../lib/orders/store";
import { z } from "zod";
import { pilot, staffGuard } from "../../../lib/staff/access";
import { api, body, problem } from "../http";

export function GET(request: Request) {
  const denied = staffGuard(request);
  if (denied) return denied;
  return api(async () => Response.json(await store.list(), {headers:{"Cache-Control":"private, no-store"}}));
}

export function DELETE(request: Request) {
  if (pilot()) return new Response(null, {status:404});
  return api(async () => {
    if (request.headers.get("sec-fetch-site") === "cross-site")
      return problem("FORBIDDEN", "Reset from the local dashboard.", 403);
    z.strictObject({ confirmed: z.literal(true) }).parse(await body(request));
    await store.reset();
    return Response.json({ ok: true });
  });
}
