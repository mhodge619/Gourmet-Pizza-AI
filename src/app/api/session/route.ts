import { z } from "zod";
import { pilot } from "../../../lib/staff/access";
import { store } from "../../../lib/orders/store";

const headers = { "Cache-Control": "private, no-store" };

function error(message: string, status: number) {
  return Response.json({ error: message }, { status, headers });
}

export async function GET(request: Request) {
  if (pilot()) return new Response(null, {status:404});
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none")
    return error("Start from the local call page.", 403);

  try {
    if (!(await store.kitchen()).accepting_orders)
      return error("We're temporarily not taking orders", 409);
  } catch {
    return error("Could not check kitchen availability. Please try again.", 503);
  }
  const key = process.env.ELEVENLABS_API_KEY?.trim();
  const agent = process.env.ELEVENLABS_AGENT_ID?.trim();
  if (!key || !agent) return error("Check both ElevenLabs settings in .env.local and restart the server.", 503);

  const textOnly = new URL(request.url).searchParams.get("mode") === "text";
  const endpoint = textOnly ? "get-signed-url" : "token";
  const url = new URL("https://api.elevenlabs.io/v1/convai/conversation/" + endpoint);
  url.searchParams.set("agent_id", agent);
  try {
    const response = await fetch(url, {
      headers: { "xi-api-key": key }, cache: "no-store", redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) return error("ElevenLabs could not start this session. Check agent access and credits.", 502);

    // Only forward the short-lived credential for this transport.
    const data = await response.json();
    const credential = textOnly
      ? { signedUrl: z.url({ protocol: /^wss$/ }).parse(data.signed_url) }
      : { conversationToken: z.string().min(1).parse(data.token) };
    return Response.json({ sessionId: crypto.randomUUID(), ...credential }, { headers });
  } catch {
    return error("Could not connect to ElevenLabs. Check your connection and try again.", 502);
  }
}
