import type { ToolName } from "../../lib/agent-tools";
import type { conversationReply } from "../../lib/agent-tools/shared";

export type CartView = ReturnType<typeof conversationReply>["cart"];
export type Session = { sessionId: string } & ({ conversationToken: string } | { signedUrl: string });

const tools = {
  search_menu: true, add_pizza: true, add_item: true, update_line: true,
  remove_line: true, clear_cart: true, get_order_summary: true,
  set_customer_info: true, flag_for_staff: true, submit_order: true,
} satisfies Record<ToolName, true>;

export function sessionOptions(session: Session, update: (cart: CartView) => void, failed: () => void, signal?: AbortSignal) {
  const { sessionId } = session;
  const clientTools = Object.fromEntries(Object.keys(tools).map(name => {
    async function run(args: Record<string, unknown> = {}) {
      // A late SDK callback must not start a new action after the caller has hung up.
      if (signal?.aborted) return JSON.stringify({ ok: false, error: { code: "SESSION_ENDED" } });
      try {
        const response = await fetch("/api/tools/" + name, {
          method: "POST", headers: { "Content-Type": "application/json",
            "X-Order-Mode": "conversationToken" in session ? "voice" : "text" },
          body: JSON.stringify({ sessionId, args }),
        });
        // HTTP 400 contains the clarification Eric needs to continue.
        const result = await response.json();
        if (result.cart) update(result.cart);
        return JSON.stringify(result);
      } catch {
        failed();
        return JSON.stringify({ ok: false, say: "I couldn't verify that change. Please check the cart before continuing." });
      }
    }
    return [name, run] as const;
  }));

  const connection = "signedUrl" in session
    ? { signedUrl: session.signedUrl, connectionType: "websocket" as const, textOnly: true }
    : { conversationToken: session.conversationToken, connectionType: "webrtc" as const };
  return {
    ...connection, clientTools,
    dynamicVariables: { agent_name: "Eric", session_id: sessionId },
  };
}
