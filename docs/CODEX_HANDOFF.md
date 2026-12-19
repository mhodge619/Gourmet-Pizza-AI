# Codex Handoff

Copy the block below into Codex, opened in this project folder. Start with **one milestone per session**.

---

```
You are implementing Phase 1 of Gourmet Pizza AI, a LOCAL demo of an AI voice ordering assistant
for a pizza restaurant. The owner is a beginner programmer on Windows (PowerShell).

Read first, in this order:
  1. AGENTS.md            (rules — non-negotiable, especially §2)
  2. IMPLEMENTATION_PLAN.md
  3. docs/ARCHITECTURE.md
  4. docs/MENU_DATA_MODEL.md and data/restaurant/menu.json, policies.json
  5. docs/ORDERING_RULES.md
  6. agent/TOOLS.md
  7. demo/CONVERSATIONS.md (expected totals = golden tests)

Your task now: implement milestone M0 and then M1 only. Stop after M1 and report.

Key constraints:
- Next.js App Router + TypeScript strict + Tailwind + Zod + Vitest, code under src/.
- Pricing, cart, validation and resolver are PURE functions with tests. Money in integer cents.
- Never hard-code a restaurant price or ingredient in code or tests' logic — read menu.json.
  (Golden tests may assert expected totals from demo/CONVERSATIONS.md.)
- null prices mean "unknown": mark price_pending, never treat as 0.
- No telephony, payments, POS, deployment, tunnels, or extra network calls.
- Ask before adding any dependency not listed in AGENTS.md §3.

When finished:
- Run npm test, npm run lint, npm run validate:data and show results.
- If a rule in the docs is ambiguous, choose the safest interpretation, note it in docs/DECISIONS.md,
  and list it in your summary.
- Write a short plain-English summary for the owner: what you built, how to try it
  (exact PowerShell commands), and what M2 will do.
```

---

## Notes for later milestones
- **M2–M3:** paste the same block, replacing "M0 and then M1" with the milestone name.
- **M4:** ask Codex to write `docs/ELEVENLABS_SETUP.md` and to check the *current* ElevenLabs docs (client tools, conversation token/signed URL, `@elevenlabs/react`). The owner then does the dashboard steps.
- **M5:** needs `.env.local` filled in by the owner first.
- If Codex and the docs disagree, the docs win unless Codex explains why in `docs/DECISIONS.md`.

## Concise handoff summary
- **What:** local Next.js app: `/call` (ElevenLabs voice via client tools + live cart), `/dashboard` (approve/reject), `/dev/tools` (test without voice).
- **Core:** menu JSON → Zod-validated → name resolver → validation rules → deterministic pricing engine → cart → orders JSON file.
- **AI role:** conversation only; 10 tools (`agent/TOOLS.md`); every fact/price comes from tool results.
- **Safety:** allergy → flag + needs_attention + no guarantees; human approval required; unknown prices = pending; all data labeled unverified.
- **Order of work:** M0 setup → M1 engine + tests → M2 tool API → M3 dashboard → M4 ElevenLabs setup → M5 call page → M6 rehearsal.
- **Proof of correctness:** 8 scenarios in `demo/CONVERSATIONS.md` become golden tests.
