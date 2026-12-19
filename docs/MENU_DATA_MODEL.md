# Menu Data Model

The menu is stored in `data/restaurant/menu.json`. Policies are in `data/restaurant/policies.json`.
Codex implements a Zod schema (`src/lib/menu/schema.ts`) that matches this document exactly.

## 1. Big ideas

- **IDs, not names, inside the system.** Every size, item, ingredient, and option has a stable `id` (`14in`, `aloha`, `black_olives`). Humans and the AI use names; the resolver translates.
- **Aliases** let the resolver understand callers: `"large"` → `14in`, `"olives"` → `black_olives`.
- **Every fact has a `status` and a `source`.** If a record doesn't set them, it inherits from its parent / `meta.default_status`.
- **Unknown = `null`.** A `null` price means "staff must confirm." The pricing engine reports it; it never substitutes zero silently.
- **Prices are dollars in JSON** (easy for humans to edit), converted to integer cents when loaded.
- **Comments:** JSON has no comments, so any key starting with `_` (e.g. `_sizes_note`) or named `note` is a human note. The schema must allow and ignore these.

### Status values

| status | Meaning | Shown in UI as |
|---|---|---|
| `verified` | Manager confirmed | (no label) |
| `online_menu_unverified` | From the online ordering site, not yet confirmed | "Online menu – unverified" |
| `stale_2019_menu` | From the Jan 2019 printed menu, probably outdated | "2019 menu – verify" |
| `inferred_unverified` | Reasonable inference (e.g. a topping seen on a specialty pizza is probably available as a BYO topping) | "Inferred – verify" |
| `synthetic_demo` | Made up for the demo only, clearly fake | "DEMO VALUE" |

## 2. Top-level shape

```jsonc
{
  "meta": { ... },                 // version, currency, sources, default status
  "sizes": [ Size ],               // pizza sizes
  "ingredients": [ Ingredient ],   // every topping/sauce/cheese, with allergen hints
  "pizza_options": { ... },        // dough, sauce, cheese choices + rules for pizzas
  "pricing_rules": { ... },        // topping price per size, half & half, etc.
  "categories": [ Category ],
  "items": [ Item ]                // pizzas, appetizers, drinks
}
```

## 3. Types

### Size
```jsonc
{ "id": "14in", "label": "14-inch", "inches": 14, "slices": 10,
  "aliases": ["14", "fourteen inch", "large"], "status": "stale_2019_menu" }
```
Rule: only add an alias like "large" if a source says so. The 2019 menu calls 12" Medium, 14" Large, 16" X-Large. **7" and 10" have no named size**, so "small" is intentionally *not* an alias → the agent must ask.

### Ingredient
```jsonc
{ "id": "cashews", "name": "Cashews", "aliases": ["cashew"],
  "kind": "topping",                 // topping | sauce | cheese | dough | finish
  "topping_tier": "premium",         // regular | premium | null (not sold as a BYO topping)
  "byo_available": true,
  "allergen_hints": ["tree_nut"],    // for ESCALATION only — never to declare something safe
  "status": "stale_2019_menu", "source": "menu_print_2019_01" }
```
`allergen_hints` exist so the system can *flag* risky orders. Absence of a hint **does not** mean the ingredient is free of that allergen.

### pizza_options
```jsonc
"dough": [
  { "id": "regular", "name": "Regular", "upcharge": 0, "default": true },
  { "id": "gluten_free", "name": "Gluten-free dough", "upcharge": null,
    "allowed_sizes": ["7in","10in","12in","14in"],
    "customer_notice": "gf_not_allergen_safe" }
],
"sauce": [...], "cheese": [...]
```
- `upcharge` is a flat dollar amount, a per-size object `{ "7in": 1.0, ... }`, the string `"premium_topping_rate"` (charged like a premium topping), or `null` (unknown).
- `allowed_sizes` restricts an option. Missing = all sizes.
- `customer_notice` points at a notice in `policies.json` the agent must say when this option is chosen.

### pricing_rules
```jsonc
"topping_price": {
  "regular": { "7in": 1.06, "10in": 1.59, "12in": 2.12, "14in": 2.65, "16in": 3.18, "status": "stale_2019_menu" },
  "premium": { "7in": null, ..., "status": "..." }
},
"half_and_half": { "allowed_sizes": ["12in","14in","16in"], "surcharge": 2.00 },
"specialty_halves": { "pairing": "any_two", "sizes": "all", "price": "average_round_up_per_pizza", "status": "verified", "source": "staff_halves_20261214" },
"half_topping_charge": { "fraction": 1.0, "status": "synthetic_demo" },
"tax": { "rate": 0.0875, "status": "verified", "source": "staff_tax_20261214" },
"specialty_add_topping": { "rate": "regular_topping_price", "status": "synthetic_demo" },
"specialty_remove_ingredient": { "discount": 0, "status": "synthetic_demo" }
```

### Category
```jsonc
{ "id": "supremes", "name": "The Supremes", "kind": "pizza" }   // kind: pizza | appetizer | drink | salad | ...
```

### Item — pizza
```jsonc
{
  "id": "aloha", "name": "Aloha", "aliases": ["hawaiian aloha"],
  "category": "supremes", "type": "specialty_pizza",       // specialty_pizza | byo_pizza | simple
  "description": "…as written on the menu…",
  "prices": { "7in": 10.39, "10in": 16.64, "12in": 23.85, "14in": 30.74, "16in": 34.45 },
  "components": [ { "ingredient": "pizza_sauce" }, { "ingredient": "canadian_bacon" }, ... ],
  "choice_groups": [],                                     // e.g. Five Sisters sauce choice
  "tags": ["vegetarian", "shoppe_favorite", "spicy", "extra_prep_time"],
  "status": "stale_2019_menu", "source": "menu_print_2019_01"
}
```
- `components` are what comes on it. Each may have `"removable": false` (default `true`).
- `choice_groups`: `{ "id": "sauce", "prompt": "Which sauce?", "options": ["alfredo","pesto","cream_cheese","pizza_sauce"], "required": true }`.
- A choice group may include `labels` keyed by its option IDs. For example, `{"chicken":"Grilled chicken"}` distinguishes preparations for a single recipe. The label comes from that item's description or choice prompt and inherits the group's status. The cart keeps the ingredient ID. Other recipes retain the general ingredient name.
- `tags` are menu labels. For example, "(VEG)" maps to `vegetarian` and carries no dietary guarantee.

### Item — simple (appetizers, drinks)
```jsonc
{ "id": "garlic_bread_loaf", "name": "Garlic Bread Loaf", "category": "appetizers", "type": "simple",
  "variants": [ { "id": "half", "name": "1/2 order", "price": 3.00 }, { "id": "full", "name": "Full order", "price": 5.00 } ],
  "status": "stale_2019_menu" }
```
- `counts_as_pizza: true` (dessert pizzas) makes the item count toward the AI order's pizza limit.
- `option_groups` lists the questions a simple item asks, by id from the top-level `item_options`.
  `included` names the options that come with this item at no charge. If it names exactly one
  (a salad's listed dressing), that answer is filled in automatically.

### item_options (questions for simple items)
```jsonc
{ "id": "sandwich_side", "prompt": "Would you like the included potato chips or a different side?", "required": true,
  "options": [ { "id": "potato_chips", "name": "Potato Chips", "upcharge": 0 },
               { "id": "cup_of_soup", "name": "Cup of Soup", "upcharge": 1.49 } ] }
```
- `upcharge` is added to the item's price; `null` means unknown, so the line shows "price pending".
- `counts_as_pizza: true` on an option (the kid's meal personal pizza) counts toward the pizza limit.
- Callers answer with the item name and the answers in parentheses, separated by commas:
  "Kid's Meal (Chicken Strips, Apple Slices, Water)". Pizza `choice_groups` work the same way.

## 4. Cart line (runtime, not in menu.json)

```jsonc
{
  "line_id": "L2",
  "item_id": "byo",
  "size_id": "14in",
  "quantity": 1,
  "dough_id": "whole_wheat",
  "sauce_id": "pizza_sauce",
  "cheese_id": "mozzarella",
  "choices": { "sauce": "pesto" },                       // for choice_groups
  "add": [ { "ingredient": "mushrooms", "placement": "left" } ],   // placement: whole | left | right
  "remove": [ "red_onions" ],
  "notes": "well done",                                  // free text; shown to staff, never priced
  "price": { "unit_cents": 3067, "line_cents": 3067, "breakdown": [...], "unknown": [], "statuses": ["online_menu_unverified","stale_2019_menu","synthetic_demo"] }
}
```

## 5. Rules for editing data (for the owner)

1. Change values in `menu.json` with any text editor (VS Code recommended).
2. When the manager confirms a value, change its `status` to `"verified"`.
3. Run `npm run validate:data`. Fix anything it reports.
4. Run `npm test` — some demo totals may change; update `demo/CONVERSATIONS.md` expected totals if a price changed on purpose.

## 6. Future: uploading menus, PDFs, photos, manuals

```
data/sources/ (raw file) ──▶ extractor (AI reads PDF/photo) ──▶ data/restaurant/drafts/menu.draft.json
                                                                        │
                                          human review screen (diff vs current, per-field approve)
                                                                        ▼
                                                     data/restaurant/menu.json (new version)
```
- The extractor always writes a **draft** with `status` set from the source type; it never overwrites live data.
- Every extracted record keeps `source` (file id + page) so staff can check it against the original.
- Long policy text (employee manual, allergy procedures) is stored as Markdown in `data/restaurant/knowledge/` and searched by a `lookup_policy` tool. **Hard facts the system computes with (prices, sizes, hours) always stay structured in JSON.**
- Phase 1 does not build the extractor or review screen; it only keeps the data model ready for them.
