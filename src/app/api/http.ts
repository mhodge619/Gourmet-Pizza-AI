import { z } from "zod";
import { failure, invalid } from "../../lib/agent-tools/shared";

export function problem(code: string, message: string, status: number) {
  return Response.json({ ok: false, ...failure(code,message), warnings: [], notices: [], cart: null }, { status });
}

export async function api(run: () => Promise<Response>) {
  try {
    return await run();
  } catch (error) {
    if (error instanceof z.ZodError) return problem("INVALID_INPUT",invalid(error).say,400);
    return problem("STORE_ERROR","Could not read or save the order. Check data/runtime/orders.json and retry.",500);
  }
}

export async function body(request: Request) {
  try {
    return await request.json();
  } catch {
    throw new z.ZodError([{ code: "custom", path: [], message: "Enter valid JSON." }]);
  }
}

export function orderResponse(order: unknown) {
  return order ? Response.json(order) : problem("NOT_FOUND","No order found.",404);
}
