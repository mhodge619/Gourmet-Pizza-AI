# Verification Checklist — Questions for the Manager

The demo works without these answers (unknowns show as "team will confirm"), but each answer makes it more accurate.
When an answer comes in: update `data/restaurant/*.json`, set `status: "verified"`, tick the box.

## Prices
- [ ] Current price list for all pizzas, all sizes (the online site and the 2019 menu disagree)
- [ ] Regular topping price per size (2019: $1.06 / $1.59 / $2.12 / $2.65 / $3.18)
- [ ] Premium topping price per size (artichoke hearts, cashews, avocado, pine nuts, seafood — what else counts as premium?)
- [ ] Gluten-free dough charge per size
- [ ] Cauliflower crust charge (and confirm 7"/10" only)
- [ ] Vegan cheese and goat cheese charge (menu says "premium topping")
- [ ] Whole wheat dough: still $0.50 flat for every size?
- [ ] For split toppings on a single recipe, confirm the surcharge, size restrictions and half topping rate.
- [ ] Adding a topping to a specialty pizza: same as BYO topping price?
- [ ] Removing an ingredient from a specialty pizza: any discount? (we assume none)
- [ ] Double/extra topping: charged as two toppings?
- [ ] For extra on a pizza that already includes the topping, how many additional portions should be charged?
- [ ] Does one topping on just one side trigger the split surcharge? How should partial cents be rounded?
- [ ] Are required sauce choices and optional wing dip choices included in the item price?
- [ ] Sauce swap on a pizza (e.g. alfredo instead of pizza sauce): charge?
- [ ] Extra cheese / light cheese / no cheese: options and charges?
- [ ] Appetizer and drink prices
- [x] Owner confirmed 8.75% sales tax for the pickup demo.
- [ ] Verify item exemptions and order-level tax rounding with SpeedLine before live use.
- [ ] **Friday, new menu sections (added 2026-12-15 from the saved website).** Salads, sandwiches, pastas,
      kid's meal, desserts and drinks now have website base prices. The demo marks these missing or
      conflicting charges as pending.
  - [ ] Switching a salad to a different dressing than the one it lists (any charge?)
  - [ ] Marinara or ranch with the garlic cheese flatbread; ketchup with the potato wedges
  - [ ] Meatball grinder "substitute with eggplant"
  - [ ] Chicken Alfredo: the description includes Alfredo, but the website lists a $2.00 sauce charge. Which is right, and what does marinara cost?
  - [ ] Adding jalapeños to the adult mac 'n' cheese
  - [ ] Does Take n' Bake change the price for any available size?

## Menu
- [ ] Full list of build-your-own toppings (we inferred it from specialty pizzas)
- [ ] All 75 website pizzas are now on the demo menu. Their ingredient lists were mapped by Claude from the website descriptions (each pizza has a note saying so). Please spot-check them, especially: which bases can't come off (mashed potatoes, refried beans, mac and cheese are marked not removable), "double" toppings (California Surfer, All American Burger), and the Parmesana Classico protein choice.
- [ ] 49 new ingredients (ground beef, jack, cheddar, gouda, black beans, etc.) are on pizzas only. Which of them can a customer add to a build-your-own pizza, and at what price? (Eric currently says he can't confirm them as add-ons.)
- [ ] Allergen hints for the new ingredients (egg, wheat, soy, sesame, milk, coconut) are Claude's guesses for flagging only. Please confirm with the kitchen.
- [ ] What do staff/customers call each size? Is 7" "personal" and 10" "small"? (We currently refuse to guess "small".)
- [ ] Crustless and pizza-salad style: still offered, any charge?
- [x] [Specialty halves](SPECIALTY_HALVES.html) · Owner confirmed any two specialties in any size, average rounded up per pizza with no split surcharge, Dec 14, 2026.
- [ ] Confirm mixed BYO/specialty and half-specific recipe substitutions.
- [ ] Any items discontinued or new since 2019?
- [ ] The demo now uses the shop website's item prices (saved 2026-12-13), which were higher than the 2019 menu for 15 of our 19 items. Are the website prices current? See `data/sources/online-menu-2026-12-13/COMPARISON.md`.
- [ ] Topping and option prices are still from the 2019 menu. What are they today? (The "Download Menu (PDF)" link on the ordering site goes to a Google Drive file that no longer exists. Does the manager have a current printed menu?)
- [ ] Review the 136 items in **Try a menu item** on the local tool console. The 496 base prices match the saved December 13 menu. Confirm which prices and portions are current for pickup.

## Policies & wording
- [ ] Approve the exact allergy wording in `policies.json → notices.allergy_general`
- [ ] Approve the gluten-free and vegan wording
- [ ] Current hours (online says 11–8:30)
- [ ] Confirm staff should set the current pickup estimate. The demo quotes it only after submission and only when set.
- [ ] How should specials (2-fer, Family Dinner, etc.) be handled by phone?
- [ ] Largest order the AI should take before a staff callback (demo: 10 pizzas)
- [ ] Who approves orders on the dashboard, and how fast?
- [ ] Does the manager approve the demo greeting “Gourmet Pizza, this is Eric, the AI assistant. How can I help?”
- [ ] Is the manager OK with menu data and the restaurant name being used in this internal demo?
- [ ] Closing time: the website top bar says 11 AM–8:30 PM, but the homepage banner says 11AM–9PM. Which is right? (policies.json uses 8:30)
- [ ] OK to use the shop logo and food/restaurant photos from the website in the demo app? (see docs/BRAND_NOTES.md)

## Shop equipment (later phases only, see docs/SHOP_SETUP.md)
- [x] The project owner reports that the shop uses Chowly in the background (December 17, 2026).
- [ ] Who manages the Chowly account and can request a written [pay-at-pickup feasibility check and quote](CHOWLY_RESEARCH.md) from Chowly and the SpeedLine dealer? Confirm the full balance stays due, the ticket prints once and the costs reflect the existing agreement.
- [x] Epson TM-U220B kitchen printer is on a network cable (owner, 2026-12-13).
- [ ] Does SpeedLine print to the Epson directly, and what is its network address?
- [ ] SpeedLine POS: which version, and who is the support dealer? (Owner doesn't know yet.)
- [x] AT&T account is run by the company owners, whom the owner of this project knows.
- [ ] Which AT&T voice service and phone system does the shop use? When a second call comes in, which lines ring before voicemail picks up?
- [ ] Can the owners use [busy or unanswered call forwarding](https://www.att.com/support/smallbusiness/article/smb-local-long-distance/KM1181691/) to send calls to a separate number only after all available staff lines have had a chance to answer? Check ring time and after-hours rules.
- [ ] Are there setup, monthly, or usage fees? Get the owners’ approval before any change or extra cost.
- [ ] Where should calls go if Eric is busy, unavailable, or paused? Confirm a direct staff line or voicemail that cannot forward back to Eric. Who can restore the original phone settings, and how will they test that before launch?
