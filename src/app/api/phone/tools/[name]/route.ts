import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { pilot } from "../../../../../lib/staff/access";
import { isToolName, runTool } from "../../../../../lib/agent-tools";
import { conversationReply } from "../../../../../lib/agent-tools/shared";

const inputs = z.record(z.string(), z.unknown());
const conversation = z.string().regex(/^conv_[A-Za-z0-9_-]{1,128}$/);
const maxBytes = 16 * 1024;

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

async function readArgs(request: Request) {
  // Check actual bytes even if the sender did not include Content-Length.
  const reader = request.body?.getReader();
  if (!reader) return {};
  const parts: Uint8Array[] = [];
  let bytes = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    bytes += part.value.length;
    if (bytes > maxBytes) {
      await reader.cancel();
      return null;
    }
    parts.push(part.value);
  }
  if (!bytes) return {};
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return null;
  return inputs.parse(JSON.parse(Buffer.concat(parts).toString("utf8")));
}

export async function POST(request: Request, context: { params: Promise<{ name: string }> }) {
  if (!pilot()) return reply({ error: "Phone pilot disabled" }, 503);
  const secret = process.env.PHONE_WEBHOOK_SECRET?.trim();
  const agent = process.env.PHONE_AGENT_ID?.trim();
  if (!secret || secret.length < 32 || !agent || agent === process.env.ELEVENLABS_AGENT_ID ||
      secret === process.env.ELEVENLABS_API_KEY)
    return reply({ error: "Phone pilot disabled" }, 503);

  const supplied = Buffer.from(request.headers.get("x-pizza-key") ?? "");
  const expected = Buffer.from(secret);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected) ||
      request.headers.get("x-agent-id") !== agent)
    return reply({ error: "Unauthorized" }, 401);

  const { name } = await context.params;
  if (!isToolName(name)) return reply({ error: "Unknown tool" }, 404);
  const id = conversation.safeParse(request.headers.get("x-conversation-id"));
  if (!id.success) return reply({ error: "Missing or invalid conversation ID" }, 400);

  const args = await readArgs(request).catch(() => null);
  if (!args) return reply({ error: "Expected a JSON object up to 16 KiB" }, 400);
  // Session identity comes from the provider's headers, never the caller's words.
  const sessionId = "phone_" + createHmac("sha256", secret).update(agent + ":" + id.data).digest("hex");
  try {
    const result = await runTool(sessionId, name, args);
    // A clarification is a successful webhook delivery. Preserve ok:false and say.
    return reply(conversationReply(result));
  } catch {
    return reply({ error: "Unable to verify the order. Check with staff before retrying." }, 503);
  }
}
