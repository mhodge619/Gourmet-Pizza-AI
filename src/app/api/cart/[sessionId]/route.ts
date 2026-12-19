import { cartView } from "../../../../lib/agent-tools/shared";
import { sessionId } from "../../../../lib/orders/order";
import { store } from "../../../../lib/orders/store";
import { api } from "../../http";
import { pilot } from "../../../../lib/staff/access";

export function GET(_: Request, context: { params: Promise<{ sessionId: string }> }) {
  if (pilot()) return new Response(null, {status:404});
  return api(async () => {
    const id = sessionId.parse((await context.params).sessionId);
    return Response.json(await store.session(id,cartView));
  });
}
