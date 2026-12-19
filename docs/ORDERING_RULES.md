# Ordering & Customization Rules

These rules are enforced **in code** (`src/lib/cart/validate.ts`, `src/lib/pricing/price.ts`).
The voice prompt repeats the important ones so the agent asks the right questions, but code is the final judge.
Values marked *(demo assumption)* are not from the restaurant and must be confirmed (see `VERIFICATION_CHECKLIST.md`).

## 1. What every pizza line needs

| Field | Required? | Default | Notes |
|---|---|---|---|
| item | yes | — | A specialty pizza or `byo` |
| size | yes | **none — always ask** | Never assume a size |
| quantity | yes | 1 | 1–10 per line |
| dough | no | regular | |
| style | no | standard | crustless / pizza salad only 7" |
| sauce | no | item's sauce | Required if the item has a required `choice_group` (e.g. Five Sisters) |
| cheese | no | mozzarella | |
| add / remove | no | — | Each add has placement `whole` / `left` / `right` |
| notes | no | — | Free text for staff ("well done", "cut in squares"). Never priced, never used to sneak in toppings. |

If a required field is missing, the tool returns `MISSING_REQUIRED` with the question to ask.

For a recipe with a choice group, the caller's answer can follow the item name in parentheses.
This also works for the optional wing dip and for each side of a split specialty.
Only listed options qualify. A missing required answer, conflicting answers or an ambiguous preparation
leave the cart lines unchanged. Keep the chosen ingredient ID when resizing or changing quantity.
Use the recipe's own label for the read-back and ticket. See [tool examples](../agent/TOOLS.md).

## 2. Price formula (per pizza)

```
unit price = item base price for size
           + Σ added toppings            (regular or premium rate for that size; half toppings × half_topping_charge [demo: 1.0])
           + double toppings              (charged as 2 toppings — demo assumption)
           + dough upcharge               (whole wheat $0.50 flat; GF / cauliflower = unknown)
           + cheese upcharge              (vegan / goat = premium topping rate = unknown)
           + sauce swap upcharge          (unknown except default)
           + split topping surcharge     (only for single-recipe pizzas with side toppings)
           − removed ingredients          ($0 — demo assumption: no discount)
line total = unit price × quantity
order subtotal = Σ line totals
sales tax = round half up to cents once on the complete subtotal × pricing_rules.tax.rate
total = subtotal + sales tax (no tip). If any price or rate is unknown, tax and total are pending.
```

- If **any** component price is `null`, the line is marked `price_pending: true`, the known part is still totaled, and the agent says the `price_pending` notice. The order shows "PRICE PENDING" on the dashboard.
- All math in integer cents. Round only for display.
- Every line keeps a `breakdown` list so staff can see exactly how a price was built.

## 3. Validation rules

| # | Rule | Error code | What the agent says (via tool `say` field) |
|---|---|---|---|
| V1 | Size must exist | `INVALID_SIZE` | "We have 7, 10, 12, 14 and 16 inch. Which would you like?" |
| V2 | "small" (or any size word not in aliases) → ask | `AMBIGUOUS_SIZE` | "Would that be our 7-inch or 10-inch?" |
| V3 | Gluten-free dough only 7"–14" | `OPTION_NOT_AVAILABLE_FOR_SIZE` | "Gluten-free is available up to 14 inches. Would you like a 14-inch?" |
| V4 | Cauliflower crust only 7"/10"; crustless & pizza salad only 7" | same | |
| V5 | Single-recipe split toppings follow half_and_half.allowed_sizes. Specialty pairs use all sizes. | `HALF_NOT_ALLOWED_FOR_SIZE` | |
| V6 | Item / topping not on menu | `NOT_FOUND` | "I don't see that on our menu." (+ nearest matches if any) — **never pretend it exists** |
| V7 | Name matches more than one thing | `AMBIGUOUS` | "Did you mean X or Y?" |
| V8 | Topping not sold as a BYO add-on (`byo_available: false`) | `NOT_ADDABLE` | "I can't confirm we offer that as an add-on. I can leave a note for the team." |
| V9 | Removing a non-removable component (e.g. peanut butter on Wild Mayan) | `NOT_REMOVABLE` | "That's the base of that pizza, so it can't come off." |
| V10 | Adding a topping already on the pizza | → treat as **double** of it; confirm with caller | "It already has mushrooms — want extra mushrooms?" |
| V11 | Removing something not on the pizza | `NOT_ON_ITEM` | |
| V12 | Required choice missing (Five Sisters sauce) | `MISSING_REQUIRED` | the choice group's `prompt` |
| V13 | Quantity 1–10 per line; total pizzas > 10 → staff callback | `QUANTITY_LIMIT` | `max_pizzas_per_ai_order.say` |
| V14 | Same topping both left and right → convert to whole | (auto-fix, reported in `warnings`) | |
| V15 | Conflicting cheese (vegan mozzarella + mozzarella) → vegan replaces default mozzarella | auto-fix + warning | |

## 4. Interpreting what callers say (resolver rules)

1. **"A [topping] pizza"** (e.g. "large pepperoni") → Build Your Own + that topping. If a specialty pizza has a similar name ("Peter Pepperoni"), the agent may *mention* it once, but defaults to BYO.
2. **"Cheese pizza" / "plain"** → BYO with no added toppings.
3. **"Half X half Y"** → For toppings use BYO with left/right placement. For two specialties send one item `half X and half Y`. Any two specialties may share any size, subject to the usual crust restrictions. Average both same-size prices in cents and round up once per pizza before quantity. No split surcharge. If either price is unknown, mark the base pending. Keep both recipes and their required choices on one line.
4. **"Extra / double [topping]"** → double (V10).
5. **"Light / easy [topping]", "well done", "cut in squares"** → notes only (no price change).
6. **"No [x]"** on a specialty → `remove`. On BYO, removing sauce/cheese is allowed ("no sauce") as a remove.
7. Sizes: numbers win over words. "Large" = 14". "Medium" = 12". "Extra large" = 16". **"Small" is always clarified.**
8. Speech-to-text slips: "fourteen" vs "forty", "a ten" vs "two" → the agent confirms size and quantity in the read-back of each line.

## 5. Handling changes

All changes go through tools that reference a **line id** (`L1`, `L2`…). The agent never re-adds a pizza to "change" it.

| Caller says | Action |
|---|---|
| "Make that a large" (one pizza in cart, or clearly the last one discussed) | `update_line(last line, size=14in)` |
| "Make **both** of them large" | `update_line` on each pizza line |
| "Change the pizza" with 2+ pizzas and unclear target | Ask: "The Aloha or the build-your-own?" |
| "Take off the olives" | `update_line(remove …)` on the line that has olives; if more than one has them, ask |
| "Actually, cancel the second one" | `remove_line` — confirm which by description, not by number alone |
| "Start over" | confirm, then `clear_cart` |
| "Add another one of those" | `update_line(quantity+1)` (same config) |

After every change, the tool returns the updated line + new subtotal; the agent briefly confirms ("Okay, that's now a 14-inch. Your total so far is …").

## 6. Confirmation & submission

1. Collect first name and callback phone (demo only, fake numbers). Read the ten digits back in groups of three, three and four, such as "909, 555, 0101".
2. Call `get_order_summary`. Read the `readback` text **from the tool**, not from memory.
3. Ask: "Is everything correct?" Only an explicit yes ("yes", "that's right", "sounds good") counts.
4. Call `submit_order({ customer_confirmed: true })`. Never submit without step 3.
5. Say the `order_sent` notice. Never say "your order is confirmed/accepted" — staff does that.
6. `submit_order` twice in one session returns the same order (no duplicates). Changes after submit → agent says it will add a note for staff (`flag_for_staff`), it does not edit a submitted order.

## 7. Allergy & dietary rules (safety-critical)

| Situation | Behavior |
|---|---|
| Any allergy keyword (`policies.json → escalation_triggers.allergy_keywords`) | Agent says `allergy_general` notice; calls `flag_for_staff(category: "allergy", details)`. Order gets `allergy_flag: true`, status `needs_attention`. Agent may still take the order but must say staff will review it before it's accepted. |
| "Is X safe for my allergy?" / "Is it nut-free/gluten-free?" | Never answer yes. Give the allergy notice. May state *what's listed on the menu* for that item ("The menu lists peanut butter, bacon…") but must add the menu doesn't list every ingredient. |
| Gluten-free dough chosen | Say `gf_not_allergen_safe`; ask preference vs allergy/celiac. If allergy/celiac → allergy flow. Dashboard badge "GF" regardless. |
| Vegan request | Offer vegan mozzarella; say `vegan_partial_only`. Badge "VEGAN REQ". |
| Vegetarian request | May list items **labeled (VEG) on the menu**, phrased "marked vegetarian on our menu". |
| Pizza contains an ingredient with `allergen_hints` matching what the caller mentioned | Tool adds a warning; agent mentions it plainly ("Just so you know, the Tuscan has cashews."). |

**Never say:** "allergen-free", "safe for you", "no cross-contamination", "100% gluten-free", "it doesn't contain X" (unless reading the menu's listed ingredients with the disclaimer).

## 8. Other menu items

Use `add_item` for salads, sandwiches, grinders, pasta, appetizers, drinks, the kid's meal and
dessert pizzas. Send the listed portion or dessert size as `variant`. Keep all answers together in
parentheses after the name. Use the next question and retry values from the tool. A single included
dressing is automatic. Unknown charges keep the final total pending for staff.

## 9. Out of scope for the AI (Phase 1)

Payments, delivery, pickup-time promises, specials/coupons/discounts, catering/party orders and refunds/complaints.
For each, the agent uses the matching `policies.json` line or `flag_for_staff`, never improvises.
