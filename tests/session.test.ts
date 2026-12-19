import { afterEach, expect, test, vi } from "vitest";
import { GET } from "../src/app/api/session/route";
import { sessionOptions } from "../src/app/call/session";
import examples from "../demo/tool-inputs.json";
import { initialKitchen } from "../src/lib/kitchen/state";

vi.mock("../src/lib/orders/store", () => ({ store: { kitchen: async () => initialKitchen } }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const request = (mode = "voice") => new Request("http://localhost/api/session?mode=" + mode);

test("late tool calls after a disconnect never reach the order API", async () => {
  const post = vi.fn();
  vi.stubGlobal("fetch", post);
  const controller = new AbortController();
  const { clientTools } = sessionOptions({sessionId:"ended",conversationToken:"temporary"},
    vi.fn(), vi.fn(), controller.signal);
  controller.abort();
  const result = JSON.parse(await clientTools.submit_order(examples.submit_order));
  expect(result).toMatchObject({ok:false,error:{code:"SESSION_ENDED"}});
  expect(post).not.toHaveBeenCalled();
});

test("fresh credentials use the server header and expose only one transport and a local ID", async () => {
  vi.stubEnv("ELEVENLABS_API_KEY", "test-only");
  vi.stubEnv("ELEVENLABS_AGENT_ID", "fake-agent");
  const upstream = vi.fn(async () => Response.json({
    token: "temporary", signed_url: "wss://example.invalid/demo", extra: "test-only",
  }));
  vi.stubGlobal("fetch", upstream);
  const voice = await GET(request());
  const text = await GET(request("text"));
  expect(voice.headers.get("cache-control")).toContain("no-store");
  expect(upstream).toHaveBeenCalledWith(new URL("https://api.elevenlabs.io/v1/convai/conversation/token?agent_id=fake-agent"),
    expect.objectContaining({ headers: { "xi-api-key": "test-only" }, cache: "no-store" }));
  expect(upstream).toHaveBeenCalledWith(new URL("https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=fake-agent"),expect.anything());
  const a = await voice.json();
  const b = await text.json();
  expect(a).toEqual({ conversationToken: "temporary", sessionId: expect.any(String) });
  expect(b).toEqual({ signedUrl: "wss://example.invalid/demo", sessionId: expect.any(String) });
  expect(a.sessionId).not.toBe(b.sessionId);
});

test("missing settings, cross-site requests and provider failures stay private", async () => {
  const fetcher = vi.fn(async () => Response.json({ detail: "sensitive" }, { status: 401 }));
  vi.stubGlobal("fetch", fetcher);
  vi.stubEnv("ELEVENLABS_API_KEY", "");
  vi.stubEnv("ELEVENLABS_AGENT_ID", "demo");
  expect((await GET(request())).status).toBe(503);
  vi.stubEnv("ELEVENLABS_API_KEY", "sensitive");
  expect((await GET(new Request(request(), { headers: { "sec-fetch-site": "cross-site" } }))).status).toBe(403);
  expect(fetcher).not.toHaveBeenCalled();
  const response = await GET(request());
  expect(response.status).toBe(502);
  expect(await response.text()).not.toContain("sensitive");
});

test("both modes register all tools and preserve structured 400 responses", async () => {
  const result = { ok: false, error: { code: "MISSING_REQUIRED" }, say: "Which portion?", cart: { lines: [] } };
  const post = vi.fn(async () => Response.json(result, { status: 400 }));
  vi.stubGlobal("fetch", post);
  const update = vi.fn();
  for (const session of [{sessionId:"a", conversationToken:"temporary"}, {sessionId:"b", signedUrl:"wss://example.invalid"}]) {
    const options = sessionOptions(session, update, vi.fn());
    expect(options.dynamicVariables).toEqual({ agent_name:"Eric", session_id:session.sessionId });
    expect(options.textOnly ?? false).toBe("signedUrl" in session);
    expect(Object.keys(options.clientTools).sort()).toEqual(Object.keys(examples).sort());
    for (const [name, args] of Object.entries(examples)) {
      expect(await options.clientTools[name](args)).toBe(JSON.stringify(result));
      expect(post).toHaveBeenLastCalledWith("/api/tools/" + name, expect.objectContaining({
        headers:expect.objectContaining({"X-Order-Mode":"conversationToken" in session ? "voice" : "text"}),
        method:"POST", body:JSON.stringify({sessionId:session.sessionId,args}),
      }));
      expect(update).toHaveBeenLastCalledWith(result.cart);
    }
  }
});
