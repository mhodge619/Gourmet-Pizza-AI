# Implementation Plan — Phase 1

Build in this order. Each milestone ends with something the owner can **see or run**, and a checklist that must pass.
The hardest, most important part (menu + pricing + cart) is built and tested **before** any AI or voice,
so problems are found cheaply.

Estimated effort for an AI-assisted beginner: M0–M2 a few sessions; M3–M6 a few more. Don't rush M1.

---

## M0 — Project setup
**Build**
- Next.js (App Router) + TypeScript strict + Tailwind + ESLint, in the repo root, code under `src/`.
- Vitest configured; `npm test` runs `tests/**/*.test.ts`.
- Zod installed.
- Scripts: `dev`, `build`, `test`, `lint`, `validate:data`.
- `.env.example` with `ELEVENLABS_API_KEY=` and `ELEVENLABS_AGENT_ID=` (no values).
- Home page `/` with links to `/call`, `/dashboard`, `/dev/tools`, and a yellow "DEMO — unverified sample data" banner component used on every page.

**Done when**
- [ ] `npm run dev` shows the home page at http://localhost:3000
- [ ] `npm test` runs (one trivial test passes)
- [ ] `git status` shows no `.env.local`, `node_modules`, or `data/runtime/orders.json`

## M1 — Menu data, resolver, pricing engine, cart (no UI, no AI)
**Build**
- `src/lib/menu/schema.ts` — Zod schema matching `docs/MENU_DATA_MODEL.md`; policies schema too.
- `src/lib/menu/load.ts` — load + validate once; convert dollars → integer cents; resolve inherited `status`/`source`.
- `npm run validate:data` — prints clear errors (file, path, problem) or "Data OK".
- `src/lib/menu/resolve.ts` — names/aliases → ids for items, sizes, ingredients, dough, sauce, cheese, variants. Case-insensitive, punctuation-insensitive, simple plural handling, light fuzzy match (e.g. small edit distance) for STT typos. Returns `{kind:"match"}`, `{kind:"ambiguous", options}`, or `{kind:"not_found", suggestions}`.
- `src/lib/pricing/price.ts` — implements `docs/ORDERING_RULES.md` §2 exactly; returns `breakdown`, `unknown`, `statuses`.
- `src/lib/cart/validate.ts` — rules V1–V15.
- `src/lib/cart/cart.ts` — `addPizza`, `addItem`, `updateLine`, `removeLine`, `clearCart`, `summarize`. Pure: `(cart, input, menu) → { cart, result }`. Line ids `L1, L2…` never reused within a cart.
- `src/lib/cart/readback.ts` — spoken-style text ("one fourteen-inch build your own on whole wheat and honey dough, with mushrooms and black olives on one half and sausage on the other") and money-for-speech formatter ("twenty-two eighty-seven").

**Tests** (`tests/unit/`, `tests/golden/`)
- Resolver: "large"→14in, "small"→ambiguous, "olives"→black_olives, "calzone"→not_found, "crabby bills"→crabby_bills.
- Pricing: every expected total in `demo/CONVERSATIONS.md`; price_pending in Scenario 5; breakdown sums equal total.
- Validation: GF 16" rejected; half & half 10" rejected; Wild Mayan peanut butter not removable; Five Sisters needs sauce.
- Golden: each scenario's tool sequence applied to the cart produces the expected cart (Scenario 4 asserts only one pizza line).
- Forbidden phrases: no `say` text or notice contains "allergen-free", "nut-free", "safe for", "guaranteed".

**Done when**
- [ ] `npm run validate:data` → Data OK
- [ ] All unit + golden tests pass
- [ ] Owner can read a plain-English summary of what each module does

## M2 — Tool API + order store + dev tool console
**Build**
- `src/lib/orders/store.ts` — JSON file at `data/runtime/orders.json`; create if missing; serialize writes (simple in-process queue); carts kept in memory keyed by `sessionId` (also persisted for crash recovery is optional).
- `src/lib/agent-tools/<tool>.ts` — one handler per tool in `agent/TOOLS.md`; Zod input parsing; shared response shape; `say` strings built from data (never hard-coded prices).
- `POST /api/tools/[name]` (body `{ sessionId, args }`), `GET /api/cart/[sessionId]`, `GET /api/orders`, `POST /api/orders/[id]` (`{action:"approve"|"reject"|"called_back", reason?}`), `GET /api/orders/by-session/[sessionId]`.
- Order record: id (`G-` + 3 digits), sessionId, createdAt, status, customer, lines (with breakdown), subtotal, price_pending, flags (allergy, staff_request, special_request, gf, vegan_req), staff notes, decision history.
- `/dev/tools` page — pick a tool, edit JSON args, run, see response + cart. (Lets the owner test without voice.)

**Done when**
- [ ] Scenario 1 can be completed entirely from `/dev/tools`
- [ ] Submitting twice in one session returns the same order id
- [ ] Allergy flag → status `needs_attention`
- [ ] API rejects bad input with a helpful message (not a crash)

## M3 — Employee dashboard
**Build**
- `/dashboard`, polling `/api/orders` every 2 s.
- Columns or tabs: **New** (pending_review), **Needs attention**, **Approved**, **Rejected**.
- Order card = kitchen ticket: order #, time, name, phone, each pizza with size/dough/cheese/sauce, **LEFT/RIGHT/WHOLE** adds, **NO …** removals, notes, line price, subtotal, badges (ALLERGY red, PRICE PENDING amber, GF, VEGAN REQ, STAFF REQUEST, data-status labels), flag details in caller's words.
- Buttons: Approve, Reject (requires reason), Mark called back. Allergy orders: Approve is disabled until "Mark called back" is clicked.
- Expandable price breakdown per line.
- New-order sound/highlight (optional).

**Done when**
- [ ] Order from `/dev/tools` appears within ~2 s
- [ ] Approve/Reject change status and persist after page refresh
- [ ] Allergy order can't be approved before "called back"

## M4 — ElevenLabs agent configuration (owner does this, Codex writes the guide)
**Build**
- `docs/ELEVENLABS_SETUP.md` — click-by-click: create account, create agent, paste prompt from `agent/VOICE_AGENT_PROMPT.md`, set first message + dynamic variables, choose LLM/voice, add each client tool from `agent/TOOLS.md` (names, descriptions, parameters, "wait for response"), set max duration, check data-retention settings, copy Agent ID, create API key, put both in `.env.local`.
- Codex must check the **current** ElevenLabs docs for: client tool parameter types, the signed URL / conversation token endpoint, and the `@elevenlabs/react` API. Record anything different from these docs in `docs/DECISIONS.md`.

**Done when**
- [ ] Owner has an agent that talks in the ElevenLabs dashboard test call
- [ ] Tool list in dashboard matches `agent/TOOLS.md` exactly

## M5 — Call page (voice + live cart)
**Build**
- `GET /api/session` — server uses `ELEVENLABS_API_KEY` to get a short-lived token/signed URL for `ELEVENLABS_AGENT_ID`; returns it plus a new `sessionId`. Key never sent to browser.
- `/call` page with `@elevenlabs/react` `useConversation`: Start / End call buttons, status ("Connecting…", "Listening", "Speaking"), mic permission handling with friendly errors.
- `clientTools`: one function per tool → `POST /api/tools/<name>` with `sessionId` → return JSON (stringified if the SDK requires).
- Pass `session_id` and `agent_name` as dynamic variables.
- Live transcript (from SDK message events) + live cart panel (poll `/api/cart/[sessionId]` every 1 s or refresh after each tool call).
- After submit: confirmation card (order #, lines, subtotal, "Waiting for staff…") → polls order status → "Confirmed by staff ✅" / "Not accepted: reason".
- Text fallback box: sends typed text into the same conversation (SDK text/user-message feature) — verify the current SDK method name.
- Mobile-friendly layout.

**Done when**
- [ ] Scenario 1 works end-to-end by voice, including approval
- [ ] Scenario 1 works using only the text box
- [ ] DevTools shows no API key in browser code or network responses

## M6 — Demo hardening & rehearsal
**Build / do**
- Run all 8 scenarios by voice; log every mistake in `docs/DEMO_LOG.md` (what was said, what happened, fix).
- Fix by improving tool `say`/error messages and resolver aliases first; change the prompt only if needed.
- "Reset demo" button on dashboard (clears runtime orders after confirmation).
- Loading/error states: ElevenLabs connection failure shows "Voice unavailable — use text".
- Optional: `next dev --experimental-https` script for phone testing (`npm run dev:https`).

**Done when**
- [ ] Every item in `DEMO_REQUIREMENTS.md` → "Acceptance test" is ticked

## M7 — Pickup wait time (Phase 1.5: restaurant realism)
Staff set the current pickup wait on the dashboard. Eric quotes it **only** when a tool returns it. With no time set, he quotes no time, as before.

**Build / do**
- `src/lib/kitchen/` (pure, tested): kitchen state `{ pickup_wait_minutes: number | null, accepting_orders: boolean, updated_at }`. Wait is a whole number from 5 to 120. Start: `null` minutes, accepting `true`.
- Save it in `data/runtime/kitchen.json` (git-ignored, like orders). Use the same safe write approach as the order store.
- API: `GET /api/kitchen` and `POST /api/kitchen` with `{ action: "set", minutes }`, `{ action: "adjust", delta: 5 | -5 }`, `{ action: "clear" }`, `{ action: "pause" }`, `{ action: "resume" }`. Validate with Zod. Same-site check like the other staff routes.
- Dashboard panel at the top, "Pickup wait":
  - Big current value ("30 min", or "Not set: Eric won't quote a time").
  - −5 / +5 buttons, presets 25 / 30 / 40, and Clear.
  - An "Accepting orders" / "Temporarily paused" toggle, with a clear red banner while paused.
  - "Last updated" time.
- `submit_order` (response only, **no parameter change**):
  - Accepting and minutes set: the order saves `pickup_wait_minutes` (shown on the ticket), and `say` adds "We're looking at about thirty minutes for pickup right now." Minutes must be spoken as words.
  - Accepting and minutes `null`: no time, same as today.
  - Paused: do **not** save the order. Return error `ORDERING_PAUSED` with `say`: "I'm sorry, we're not taking new orders for just a few minutes. Please try calling back a little later." The cart stays.
- Call page: if paused when the caller clicks Start call or Text only, show "We're temporarily not taking orders" instead of connecting.
- "Reset demo" also resets the kitchen state to the start values.
- Tests: wait bounds and adjust clamping, submit with time, without time, and while paused, and the dashboard panel.

**Done when**
- [ ] Setting 30 min on the dashboard makes Eric say "about thirty minutes" after submitting, and the ticket shows 30 min
- [ ] With no time set, no time is spoken or stored
- [ ] While paused, submit returns `ORDERING_PAUSED`, no order is created, and the call page refuses to start
- [ ] Tool names and parameters unchanged (no ElevenLabs dashboard edits needed)

---

## Phase 2 — Dedicated telephone pilot

Authorized December 14, 2026. Preserve the localhost demo. Use a separate test number
and agent. Keep the shop's phone, POS, payments and printer disconnected. Ask before
any purchase or new charge. See [pilot setup](docs/PHONE_PILOT.md).

- **M8 — Local phone tools.** Authenticate server requests, isolate conversations,
  reuse the ten handlers and test with temporary files. No external activation.
- **M9 — Private backend and staff access.** Protect staff pages and APIs, isolate
  browser and phone routes, and verify durable storage before hosting.
  Owner authorized the Railway Free trial pilot on December 14, 2026. Keep
  the original demo local. Stop before any paid change. See [pilot access](docs/PHONE_PILOT.md).
- **M10 — Dedicated number.** Configure a separate agent, webhook tools and Twilio
  routing. Keep inbound service restricted until the M11 checks pass.
- **M11 — Guardrails.** Test caller restrictions, spending limits, failure recovery,
  duplicate tool deliveries, retention and a way to stop calls immediately.
- **M12 — Rehearsal.** Verify the real call, edits, employee approval, rejection,
  allergy handling, wait estimates and paused orders using only demo data.

## Working agreement for each milestone
1. Codex reads `AGENTS.md`, this file, and the docs listed for the milestone.
2. Codex implements, runs `npm test`, `npm run lint`, `npm run validate:data`.
3. Codex writes a plain-English summary for the owner + exact commands to try it.
4. (Optional) Claude Code reviews the milestone against this plan and `AGENTS.md` §2.
5. Owner tries it, then commits (`git add -A` then `git commit -m "M1: pricing engine"`).
