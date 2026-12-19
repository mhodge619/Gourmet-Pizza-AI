# AGENTS.md — Gourmet Pizza AI

Shared instructions for **every AI coding agent** on this project (OpenAI Codex, Claude Code, and others).
Claude Code reads this file through `CLAUDE.md`. Keep one source of truth: edit rules **here**.

---

## 1. What this project is

**Gourmet Pizza AI** is a *local demonstration* of an AI phone-ordering assistant for The Gourmet Pizza Shoppe (Redlands, CA).
A customer "calls" from a web browser, talks to a friendly voice agent (ElevenLabs), builds a pizza order,
and the order appears on an **employee dashboard**, where a human must **approve** it before it counts.

Phase 1 goal: an impressive, reliable demo for the restaurant manager. **Not** a commercial product.

The project owner is a restaurant employee who knows the restaurant well but is a **beginner programmer**.

## 2. Non-negotiable rules

1. **No real-world connections.** Do not connect to the restaurant's real phone number, payment system, POS, delivery apps, or website. No Twilio/telephony in Phase 1.
2. **No public deployment.** Everything runs on `localhost`. Do not add hosting, tunnels (ngrok etc.), or CI deploys.
3. **Never invent restaurant facts.** Prices, ingredients, toppings, availability, hours, and policies come **only** from `data/restaurant/*.json`. If a value is unknown, it is `null` in the data and the app/agent says "a team member will confirm that." Never fill a gap with a guess.
4. **Every restaurant fact carries a `status`.** (`verified`, `online_menu_unverified`, `stale_2019_menu`, `inferred_unverified`, `synthetic_demo`.) The UI must visibly label anything that is not `verified`.
5. **The AI never does math.** All prices and totals come from the deterministic pricing engine in `src/lib/pricing/`. The voice agent may only *read out* numbers returned by a tool.
6. **The order lives in code, not in the AI's memory.** The cart is server-side state changed only through tool calls. The final read-back is generated from the cart, not from the conversation.
7. **Allergy safety.** The system never says food is "allergen-free", "safe", or "gluten-free safe". Any allergy mention flags the order `allergy_flag: true` and requires an employee to review/call back. See `docs/ORDERING_RULES.md` §7.
8. **Human approval.** An order is never "accepted" until an employee clicks Approve on the dashboard. The agent says the order was *sent to the team for confirmation*.
9. **Secrets.** The ElevenLabs API key lives only in `.env.local` (git-ignored). Never put keys in source, prompts, docs, or the browser bundle.
10. **No fake customer data that looks real.** Use obviously fake demo names/phones (e.g. `555-0100`).

## 3. Tech stack (decided — see `docs/DECISIONS.md` before changing)

| Piece | Choice |
|---|---|
| App framework | Next.js (App Router) + TypeScript (strict) |
| Styling | Tailwind CSS |
| Validation | Zod (menu data, tool inputs, API bodies) |
| Voice | ElevenLabs Agents Platform via `@elevenlabs/react`, using **client tools** (run in the browser, call our local API) |
| Storage | JSON file at `data/runtime/orders.json` (git-ignored). No database in Phase 1. |
| Tests | Vitest |
| Package manager | npm |
| Node | LTS (22.x or newer) |

Do **not** add new dependencies without saying why in your summary. Prefer fewer, well-known packages.

## 4. Folder map

```
AGENTS.md / CLAUDE.md        Agent instructions (this file)
README.md                    Beginner overview and how to run
IMPLEMENTATION_PLAN.md       Milestones + acceptance criteria (work in this order)
DEMO_REQUIREMENTS.md         What the manager demo must show
docs/                        Architecture, data model, rules, risks, decisions, Codex handoff
agent/                       Voice agent system prompt + tool definitions (source of truth for ElevenLabs config)
demo/                        Scripted demo conversations (also used as test cases)
data/restaurant/             Structured, editable restaurant data (menu.json, policies.json)
data/sources/                Raw uploaded material (menus, PDFs, photos) — never read directly by the app
data/runtime/                Orders written at runtime (git-ignored)
src/                         Application code (created by Codex — see IMPLEMENTATION_PLAN.md)
  app/                       Next.js pages and API routes
  lib/menu/                  Load + validate menu data, name→id resolver
  lib/pricing/               Pure pricing engine
  lib/cart/                  Cart operations (add/update/remove), validation
  lib/orders/                Order store + status transitions
  lib/agent-tools/           Handlers behind each voice-agent tool
tests/                       Vitest tests (unit + demo-script "golden" tests)
```

## 5. Commands (once the app exists)

```
npm install            # install
npm run dev            # start at http://localhost:3000
npm test               # run all tests
npm run validate:data  # check data/restaurant/*.json against the schema
npm run lint
```

## 6. How to work

- Work **milestone by milestone** from `IMPLEMENTATION_PLAN.md`. Finish acceptance criteria before moving on.
- Business logic (pricing, cart, validation) must be **pure TypeScript functions with tests**, independent of React and ElevenLabs.
- Every demo conversation in `demo/CONVERSATIONS.md` has expected totals. Those become tests in `tests/golden/`. Tests must pass before a milestone is done.
- When changing menu data shape, update `docs/MENU_DATA_MODEL.md`, the Zod schema, and `data/restaurant/menu.json` together.
- When changing a tool's name or parameters, update `agent/TOOLS.md` **and** tell the owner to update the ElevenLabs dashboard (the dashboard does not sync automatically).
- Record any significant technical decision in `docs/DECISIONS.md` (one short entry: decision, why, date).
- Keep code readable for a beginner: clear names, short functions, a one-line comment explaining *why* for anything non-obvious.

## 7. Communicating with the owner

- Explain what you did in plain language, in a short summary: what changed, how to try it, what's next.
- Give exact commands to run. Assume Windows + PowerShell.
- If a choice belongs to the owner or the restaurant (a price, a policy, wording customers hear), **ask** rather than decide. Add open questions to `docs/VERIFICATION_CHECKLIST.md`.

## 8. Definition of done (any task)

- `npm test`, `npm run lint`, and `npm run validate:data` pass.
- No secrets in the diff. No new network destinations other than ElevenLabs.
- Docs updated if behavior, data shape, or tools changed.
- A plain-language summary for the owner.
