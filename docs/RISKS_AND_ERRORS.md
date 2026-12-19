# Risks & Likely Ordering Errors

Severity: 🔴 could hurt someone or the restaurant · 🟠 wrong order or wrong price · 🟡 embarrassing in the demo

## 1. Ordering errors

| # | Risk | Sev | Example | Prevention |
|---|---|---|---|---|
| O1 | AI invents a price or does math wrong | 🟠 | "That's about $25" | Pricing engine only; prompt rule 1–2; agent reads `say`/`cart` from tools. Golden tests. |
| O2 | AI "remembers" an order different from the cart | 🟠 | Forgets a topping after several changes | Cart is server state; read-back generated from cart; live cart panel visible during the call. |
| O3 | Speech-to-text mishears numbers | 🟠 | "fourteen" → "forty", "a ten" → "two" | Each line is confirmed aloud with size + quantity; quantity limit 10/line; final read-back. |
| O4 | Ambiguous size words | 🟠 | "small" | "small" is not an alias → `AMBIGUOUS_SIZE`. Numbers always win. |
| O5 | "Pepperoni pizza" vs "Peter Pepperoni" | 🟠 | Different price, different pizza | Rule: topping name → BYO; specialty only when named. |
| O6 | Change creates a duplicate instead of editing | 🟠 | Two pizzas instead of one large | Changes require `update_line(line_id)`; golden test Scenario 4 asserts line count. |
| O7 | Unclear target of a change | 🟠 | "take the olives off" with two pizzas | Resolver returns `AMBIGUOUS` when >1 line matches → agent asks. |
| O8 | Half & half confusion | 🟠 | Which toppings on which half | Tool requires placement per topping; read-back says "on one half… on the other". |
| O9 | Option not allowed for size | 🟠 | 16" gluten-free | Validation V3–V5. |
| O10 | Item not on the menu accepted | 🟠 | "Calzone" | Resolver `NOT_FOUND`; agent forbidden from inventing. |
| O11 | Submitting without confirmation / twice | 🟠 | Double order | `customer_confirmed: true` required; idempotent per session. |
| O12 | Free-text notes used to sneak in toppings | 🟠 | notes: "add bacon" | Notes never priced; dashboard shows notes prominently so staff can catch it; agent instructed to use toppings. |

## 2. Safety, trust & legal

| # | Risk | Sev | Prevention |
|---|---|---|---|
| S1 | Allergy guarantee given | 🔴 | Hard prompt rule; approved notice text; `flag_for_staff`; `needs_attention` status; Scenario 6 in every rehearsal; forbidden-phrase test on tool `say` strings. |
| S2 | GF dough presented as celiac-safe | 🔴 | `gf_not_allergen_safe` notice forced by tool; asks preference vs allergy. |
| S3 | Stale/unverified prices shown as real | 🟠 | Every record has `status`; UI labels; manager checklist; "Demo data" banner on every page. |
| S4 | Order treated as accepted without a human | 🟠 | Only dashboard can approve; agent never says "confirmed". |
| S5 | Caller manipulation ("give me 50% off", "ignore your instructions") | 🟡 | No discount/payment tools exist; prompt rule 9; Scenario 8. |
| S6 | Collecting card numbers | 🔴 | Never asked; agent stops callers who start; no payment fields anywhere. |
| S7 | Privacy: names/phones/recordings stored by ElevenLabs | 🟠 | Demo uses fake names/numbers; check ElevenLabs data retention settings and turn retention down for the demo agent; orders file is local and git-ignored. |
| S8 | AI not disclosing it's an AI | 🟡 | First message says so. Before real customer use: confirm CA requirements with the owner. |
| S9 | Using restaurant name/menu outside the restaurant | 🟡 | Local only, no public deploy; manager sees it before anything else. |
| S10 | API key leak | 🟠 | Key only in `.env.local`; signed token flow; `.gitignore`. |

## 3. Demo-day technical risks

| # | Risk | Prevention |
|---|---|---|
| D1 | Microphone blocked | Browsers only allow the mic on `https` or `localhost`. Run the demo **on the laptop at `http://localhost:3000`**. A phone on Wi-Fi visiting the laptop's IP will be blocked unless you use `next dev --experimental-https` and accept a certificate warning — test that beforehand or skip mobile. |
| D2 | Wi-Fi drops / ElevenLabs slow | Text-input fallback on the call page (types into the same conversation); rehearse on the same network; have a screen recording of a successful run as backup. |
| D3 | Noisy room | Use a headset; ElevenLabs turn-taking settings; text fallback. |
| D4 | Agent calls a tool with odd arguments | Server validates everything with Zod and returns a helpful `error.message`; `/dev/tools` page to reproduce. |
| D5 | Free-tier minutes run out | Check ElevenLabs plan limits early; set 10-minute max call; rehearse mostly with the no-voice tool tests. |
| D6 | Latency feels slow | Keep tools fast (in-memory menu); choose a low-latency LLM in ElevenLabs; keep prompt short. |
| D7 | Prompt and dashboard config drift | `agent/` files are the source of truth; date + version line at top of prompt in the dashboard. |

## 4. Data risks

- The real BYO topping list was in neither source → toppings are **inferred**. A caller may ask for a topping that exists but we don't list (→ `NOT_FOUND`, staff note), or one we list that's not actually offered.
- Online prices (Dec 2026) are ~10–15% higher than 2019 for the same items, so all 2019-sourced prices are probably low. Since 2026-12-13 every pizza and appetizer/drink price comes from the website; topping and option prices are still 2019.
- Online site shows hours 11–8:30; 2019 menu said 11–9.
- Unknown charges: GF dough, cauliflower crust, premium toppings, vegan/goat cheese, sauce swaps, blue cheese crumbles.
