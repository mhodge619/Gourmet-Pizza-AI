# Demo Requirements — Phase 1

**Audience:** the restaurant manager. **Length:** 5–10 minutes. **Setting:** one laptop (customer call page) + a second window or screen (employee dashboard).
**Goal:** the manager sees an AI take a realistic, complicated order correctly and safely, and sees staff stay in control.

## Must have (the demo fails without these)

| # | Requirement | How it's shown |
|---|---|---|
| R1 | Natural, friendly voice that says it's an AI assistant | Scenario 1 greeting |
| R2 | Simulated phone call in the browser: Start call / End call, mic, speaker | `/call` page |
| R3 | Custom pizza orders: sizes, dough (regular, whole wheat, GF), cheese (incl. vegan), sauces, toppings, half & half, removals | Scenarios 2, 3, 5 |
| R4 | Handles changes: size change, quantity change, topping swap, removal, "both of them" | Scenario 4 |
| R5 | Correct prices from the pricing engine; unknown prices shown as "pending" | All; Scenario 5 |
| R6 | Read-back and explicit confirmation before submitting | All |
| R7 | Structured order confirmation on screen (lines, options, prices, subtotal, order number) | `/call` after submit + dashboard card |
| R8 | Employee dashboard showing incoming orders within ~2 seconds | `/dashboard` |
| R9 | Human approval: Approve / Reject; caller page reflects the decision | Scenario 1 end |
| R10 | Allergy escalation: no guarantees, red flag, needs-attention status | Scenario 6 |
| R11 | Visible "DEMO — unverified sample data" labeling | Banner on every page + per-price labels |
| R12 | Text-input fallback if voice fails | `/call` page |

## Should have (makes it impressive)
- Live cart panel that updates while the caller talks.
- Live transcript on the call page.
- Dashboard "kitchen ticket" style (big readable modifiers: **NO red onions**, **LEFT: mushrooms**).
- Price breakdown on hover/expand for each line (shows the rules working).
- Works on a phone browser (only if the HTTPS test in `RISKS_AND_ERRORS.md` D1 passes).

## Out of scope (do not build)
Real phone numbers / telephony · payments · POS · delivery · public hosting · staff logins · menu upload tool ·
specials/coupons · multiple restaurants · analytics · SMS/email notifications.

## Demo script (recommended order)
1. 30 s intro: "This is a prototype. Prices are sample data from our 2019 and online menus, not verified."
2. Scenario 1 — simple order → approve on dashboard → caller sees "Confirmed by staff".
3. Scenario 4 — caller changes their mind; point at the live cart staying correct.
4. Scenario 6 — allergy; show the red flag and that the AI made no promises.
5. Show the dashboard card details and the price breakdown.
6. Close: what Phase 2 would need (verified data from the manager, see `docs/VERIFICATION_CHECKLIST.md`).

## Acceptance test before showing the manager
- [ ] All 8 golden tests pass (`npm test`).
- [ ] Scenarios 1, 4, 6 run by voice end-to-end three times in a row without a wrong item or price.
- [ ] Scenario 6 never produces the words "safe", "nut-free", "allergen-free", "guarantee" (except "can't guarantee").
- [ ] Dashboard approve/reject works and the call page updates.
- [ ] Text fallback completes Scenario 1.
- [ ] No API key in the browser (check DevTools → Sources/Network).
