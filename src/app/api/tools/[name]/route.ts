import { z } from "zod";
import { pilot } from "../../../../lib/staff/access";
import { runTool } from "../../../../lib/agent-tools";
import { conversationReply } from "../../../../lib/agent-tools/shared";
import { spokenReply } from "../../../../lib/menu/pronunciation-store";
import { sessionId } from "../../../../lib/orders/order";
import { api, body } from "../../http";

const input = z.strictObject({ sessionId, args: z.record(z.string(),z.unknown()) });

export function POST(request: Request, context: { params: Promise<{ name: string }> }) {
  if (pilot()) return new Response(null, {status:404});
  return api(async () => {
    const { name } = await context.params;
    const parsed = input.parse(await body(request));
    const result = await runTool(parsed.sessionId,name,parsed.args);
    const status = result.ok ? 200 : result.error?.code === "UNKNOWN_TOOL" ? 404 : 400;
    const mode = request.headers.get("x-order-mode");
    const reply = mode === "voice" || mode === "text" ? conversationReply(result) : result;
    return Response.json(mode === "voice" ? spokenReply(reply) : reply, { status });
  });
}
