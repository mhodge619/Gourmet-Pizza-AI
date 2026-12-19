import { z } from "zod";
import { decisionSchema } from "../../../../lib/orders/order";
import { store } from "../../../../lib/orders/store";
import { api, body, orderResponse, problem } from "../../http";
import { staffGuard } from "../../../../lib/staff/access";

export function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const denied = staffGuard(request);
  if (denied) return denied;
  return api(async () => {
    const id = z.string().regex(/^G-\d{3}$/, "Use an order ID such as G-101.").parse((await context.params).id);
    const input = decisionSchema.parse(await body(request));
    const order = await store.decision(id,input);
    return typeof order === "string" ? problem("INVALID_TRANSITION",order,409) : orderResponse(order);
  });
}
