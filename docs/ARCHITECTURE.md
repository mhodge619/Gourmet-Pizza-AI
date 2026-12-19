# Architecture — Gourmet Pizza AI (Phase 1)

## 1. Design principles (the "why")

| Principle | Plain-language meaning |
|---|---|
| **AI talks, code decides** | The AI handles conversation. Code handles menu facts, rules, prices, and the order itself. AI language models are great at understanding "uh, can I get half that with olives" but unreliable at arithmetic and at remembering exact details. |
| **Data, not a giant prompt** | The menu lives in an editable JSON file, not pasted into the AI's instructions. Change a price once; everything updates. The prompt stays short and stable. |
| **Unknown means unknown** | Missing info is `null`. The system says "a team member will confirm," never guesses. |
| **A human approves** | The AI prepares orders; staff accept them. |
| **Local and cheap** | Runs on one laptop. The only paid cloud service is ElevenLabs. |

## 2. Components

```
┌───────────────────────────── Browser (customer) ─────────────────────────────┐
│  /call page                                                                  │
│   • "Start call" button → @elevenlabs/react useConversation()                │
│   • clientTools: { add_pizza, get_order_summary, ... }  ──fetch──┐            │
│   • Live transcript + live cart panel (reads /api/cart/:sessionId)│           │
│   • After submit: shows "Waiting for staff…" → "Confirmed ✅"     │           │
└───────────────────────▲──────────────────────────────────────────┼───────────┘
            voice (WebRTC)│                                         │ HTTP (localhost)
┌───────────────────────┴─────────┐          ┌─────────────────────▼────────────────────┐
│ ElevenLabs Agents Platform      │          │ Next.js server (localhost:3000)          │
│  • speech-to-text               │          │  /api/session        → signed token       │
│  • LLM (with our system prompt) │          │  /api/tools/[name]   → tool handlers      │
│  • text-to-speech (chosen voice)│          │  /api/cart/[id]      → current cart       │
│  • decides when to call a tool  │          │  /api/orders         → list (dashboard)   │
└─────────────────────────────────┘          │  /api/orders/[id]    → approve/reject     │
                                             │                                           │
                                             │  src/lib/menu      load+validate+resolve  │
                                             │  src/lib/pricing   pure price math        │
                                             │  src/lib/cart      add/update/remove      │
                                             │  src/lib/orders    store + status         │
                                             │  data/restaurant/*.json  (read)           │
                                             │  data/runtime/orders.json (read/write)    │
                                             └─────────────────────▲────────────────────┘
                                                                   │ polls every 2s
┌──────────────────────────── Browser (employee) ───────────────────┴──────────┐
│  /dashboard page: New ▸ Needs attention ▸ Approved ▸ Rejected                 │
│  Order card: kitchen-style lines, flags (ALLERGY, GF, PRICE PENDING), total   │
│  Buttons: Approve · Reject (reason) · Mark called back                        │
└───────────────────────────────────────────────────────────────────────────────┘
```

### Why "client tools"?
ElevenLabs can call tools two ways:
- **Server (webhook) tools** — ElevenLabs' cloud calls *your* URL. That needs a public internet address → deployment. ❌ Not allowed in Phase 1.
- **Client tools** — the tool runs *inside the customer's browser tab*, which can reach `localhost`. ✅ No deployment needed.

So each client tool is a tiny browser function that forwards the arguments to our local API and returns the API's answer to the agent. All real logic stays on the server side of our app, so switching to webhook tools in a later phase is a small change.

### Why a signed session token?
The ElevenLabs API key must never reach the browser. The browser asks our server (`/api/session`), the server uses the key to request a short-lived conversation token/signed URL from ElevenLabs, and hands only that to the browser. (Codex: confirm the current endpoint names in the ElevenLabs docs — they have changed over time.)

## 3. Data flow of one order

1. Customer clicks **Start call**. Browser gets a token from `/api/session`, creates a `sessionId`, starts the ElevenLabs conversation, and passes `sessionId` as a dynamic variable.
2. Agent greets. Customer: "A large half mushroom half sausage."
3. Agent calls `add_pizza({ item: "build your own", size: "large", toppings: [{name:"mushrooms", placement:"left"}, {name:"sausage", placement:"right"}] })`.
4. Browser forwards to `POST /api/tools/add_pizza` with `sessionId`.
5. Server: **resolve** names → ids ("large" → `14in`), **validate** rules, **price** the line, **save** to the cart, return `{ ok, line, line_total, order_subtotal, warnings, say }`.
6. Agent speaks the result naturally. The cart panel on the page updates.
7. Repeat for changes (`update_line`, `remove_line`).
8. Agent calls `get_order_summary` → reads back the order (from the cart) → customer says "yes".
9. Agent calls `submit_order({ customer_confirmed: true })` → order saved with status `pending_review`.
10. Dashboard shows it within ~2 s. Employee clicks **Approve**. Customer page shows "Confirmed by staff".

## 4. Order status lifecycle

```
draft ──submit──▶ pending_review ──approve──▶ approved
   │                    │  └────reject─────▶ rejected (reason)
   │                    └─flagged (allergy / price pending / staff request)
   │                         → needs_attention ──(staff calls back)──▶ approve / reject
   └─ call ended without submit → abandoned (kept for review, not shown as new)
```

Rules: only employees move an order out of `pending_review`/`needs_attention`. `submit_order` is idempotent per session (a second call returns the same order id, never a duplicate).

## 5. Key modules (contracts for Codex)

| Module | Responsibility | Pure? |
|---|---|---|
| `lib/menu/schema.ts` | Zod schema matching `docs/MENU_DATA_MODEL.md` | yes |
| `lib/menu/load.ts` | Read + validate JSON once at startup; fail loudly on errors | — |
| `lib/menu/resolve.ts` | Natural names/aliases → ids. Returns `match`, `ambiguous{options}`, or `not_found` | yes |
| `lib/pricing/price.ts` | `priceLine(line, menu) → { total, breakdown[], unknownComponents[], statuses[] }` | yes |
| `lib/cart/cart.ts` | `addLine`, `updateLine`, `removeLine`, `summarize` — returns new cart + validation errors | yes |
| `lib/cart/validate.ts` | Business rules from `docs/ORDERING_RULES.md` | yes |
| `lib/cart/readback.ts` | Spoken-style summary text generated from the cart | yes |
| `lib/orders/store.ts` | Read/write `data/runtime/orders.json` with a simple write lock | — |
| `lib/agent-tools/*.ts` | One handler per tool: parse input (Zod) → call lib → shape response for the agent | mostly |

Money is stored as **integer cents** everywhere in code (`2022` = $20.22) to avoid rounding bugs. Convert only for display.

## 6. Future phases (not now — shown so today's design doesn't block them)

| Later feature | How today's design prepares for it |
|---|---|
| Real phone calls | ElevenLabs supports phone numbers (e.g. via Twilio). Tools become webhook tools pointing at a deployed copy of the same `/api/tools` handlers. |
| Menu uploads (PDF/photos) | `data/sources/` + an AI-assisted extractor that writes a *draft* JSON for human review → see `docs/MENU_DATA_MODEL.md` §6. |
| Policies & employee manual Q&A | Structured facts stay in `policies.json`; long text goes into a searchable knowledge folder the agent queries via a `lookup_policy` tool. |
| POS integration | The approved-order JSON is already a clean, structured format to map to a POS API. The shop uses SpeedLine on Elo touchscreens, an Epson TM-U220B kitchen printer and AT&T phone service: see `docs/SHOP_SETUP.md`. |
| Payments | Out of scope until a compliant provider and policy exist. The agent never collects card numbers. |
| Real database, logins | Replace the JSON order store with SQLite/Postgres behind the same `store.ts` interface; add staff authentication. |
