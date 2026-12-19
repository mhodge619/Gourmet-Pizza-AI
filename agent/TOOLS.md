# Voice Agent Tools

These are **client tools**: they are defined in the ElevenLabs agent settings (name, description, parameters)
and implemented in our browser page (`clientTools` in `@elevenlabs/react`). Each browser function simply
`POST`s its arguments plus the `sessionId` to `/api/tools/<name>` and returns the JSON response to the agent.

> **Keep this file and the ElevenLabs dashboard in sync.** The dashboard does not read this file.
> In the dashboard, enable **"Wait for response"** on every tool so the agent waits for our answer.
> Codex: verify current ElevenLabs field names/limits for client-tool parameters (object/array support). If nested objects are awkward, use the string fallback noted below.

## Ending a conversation

ElevenLabs runs the built-in **End conversation** tool (`end_call`) separately from the ten ordering tools.
It has no restaurant API route, cart access or authority to submit an order. Follow the termination rules in
[the prompt](VOICE_AGENT_PROMPT.md). Give a short, generic reason without customer information.
Keep the optional message empty if the farewell has already been spoken.

Browser voice, text and phone tool replies omit free-text notes and customer names.
The callback number is read back in groups when setting contact information.
Use `cart.missing` to see what is still needed. Staff can see the original details on the submitted ticket.

## Shared response shape (every tool)

```jsonc
{
  "ok": true,                      // false if the request couldn't be done
  "error": null,                   // or { "code": "AMBIGUOUS_SIZE", "message": "...", "options": ["7-inch","10-inch"] }
  "say": "Okay, one 14-inch build your own with mushrooms on the left half…",  // suggested spoken sentence (agent may rephrase, must keep facts)
  "warnings": ["PRICE_PENDING: gluten-free dough charge"],
  "notices": ["gf_not_allergen_safe"],   // notice ids from policies.json the agent MUST say (text included in "say")
  "cart": { "lines": [ ... ], "subtotal": "$30.67", "price_pending": false, "flags": [] }
}
```
Numbers the agent speaks must come from `say` or `cart`. The `say` text already formats money for speech ("thirty dollars and sixty-seven cents").

## Sending recipe choices in the existing item field

For a caller's choice on a whole pizza or side, use the menu name with the answer in parentheses.
Examples include `add_pizza({item:"Parmesana Classico (Grilled chicken)",size:"medium"})` and
`add_item({item:"Buffalo Wings (Ranch)",variant:"two pounds"})`. A sauce choice can still use `sauce`.
For a split specialty, put each answer after its own half as described below.
When an item asks more than one question (a kid's meal's entrée, side and drink, or a pasta's sauce and extra),
put every answer in the same parentheses, separated by commas: `add_item({item:"Kid's Meal (Chicken Strips, Apple Slices, Water)"})`.
A salad's listed dressing is filled in automatically. A different dressing, and any side upgrade, is priced by the cart;
if the menu has no price for it, the line is marked price pending for staff.

For a whole item, `search_menu` returns the available `item_values` in each choice group.
If a required answer is missing, ask the question in `say`. Retry the failed add once the caller answers,
using the matching `error.retry_items` value as `item` and keeping the size or portion.
Never pick a default answer, charge an included choice again as a topping, or retry an add that succeeded.

## Tools

### 1. `search_menu`
Find items or toppings, or answer "what's on X?" / "what vegetarian pizzas do you have?"
| param | type | req | notes |
|---|---|---|---|
| `query` | string | yes | e.g. "crabby bills", "vegetarian", "calzone" |

Returns matches with name, description (as on menu), sizes & prices, tags, status label. Empty `matches` → agent says it's not on the menu.

### 2. `add_pizza`
| param | type | req | notes |
|---|---|---|---|
| `item` | string | yes | Pizza name, "build your own", or "half X and half Y" for one split specialty. Append a required recipe answer in parentheses to its half. |
| `size` | string | yes | as the caller said it ("large", "14", "ten inch") |
| `quantity` | integer | no | default 1 |
| `dough` | string | no | "whole wheat", "gluten free", "cauliflower" |
| `style` | string | no | "crustless", "pizza salad" |
| `sauce` | string | no | sauce name / choice-group answer |
| `cheese` | string | no | "vegan cheese", "goat cheese" |
| `add_toppings` | array of `{ name: string, placement: "whole"\|"left"\|"right", amount?: "normal"\|"double" }` | no | *String fallback:* `"mushrooms:left, sausage:right, olives:whole:double"` |
| `remove_ingredients` | array of string | no | e.g. ["red onions"] |
| `notes` | string | no | "well done" etc. |

Returns the new `line_id`, line description, line price, subtotal, plus errors (`MISSING_REQUIRED`, `AMBIGUOUS`, `NOT_FOUND`, …). **If `ok: false`, nothing was added.**

### 3. `add_item`
Use for appetizers, drinks, salads, sandwiches, grinders, pastas, the kid's meal and dessert pizzas.
Send a dessert pizza's listed inch size in `variant`.
| param | type | req |
|---|---|---|
| `item` | string | yes |
| `variant` | string | no — e.g. "full", "large", "2 pounds"; if required and missing → `MISSING_REQUIRED` |
| `quantity` | integer | no |
| `notes` | string | no |

### 4. `update_line`
| param | type | req | notes |
|---|---|---|---|
| `line_id` | string | yes | from earlier tool results ("L2") |
| `size`, `quantity`, `dough`, `style`, `sauce`, `cheese`, `notes` | string/int | no | replaces the value |
| `add_toppings` | array (as above) | no | adds to existing |
| `remove_toppings` | array of string | no | removes previously **added** toppings |
| `remove_ingredients` | array of string | no | removes default components |
| `restore_ingredients` | array of string | no | undo a removal |

### 5. `remove_line`
`{ line_id }` → removes the line, returns updated cart.

### 6. `clear_cart`
`{ confirmed: boolean }` — only after the caller confirms "start over".

### 7. `get_order_summary`
No params. Returns `readback` (spoken text built from cart), lines, subtotal, `price_pending`, flags, and `missing` (e.g. `["callback_phone"]`).

### 8. `set_customer_info`
| param | type | req |
|---|---|---|
| `first_name` | string | yes |
| `callback_phone` | string | yes — digits only; server validates 10 digits |
| `order_type` | string | no — only "pickup" accepted in demo |

### 9. `flag_for_staff`
| param | type | req | notes |
|---|---|---|---|
| `category` | "allergy" \| "staff_request" \| "special_request" \| "price_question" \| "other" | yes | |
| `details` | string | yes | caller's words, e.g. "daughter has tree nut allergy" |

Sets flags on the cart/order; `allergy` sets `allergy_flag: true` and forces status `needs_attention` on submit.

### 10. `submit_order`
| param | type | req |
|---|---|---|
| `customer_confirmed` | boolean | yes — must be `true`, set only after the caller explicitly said yes to the read-back |

The server requires a nonempty valid cart, customer info, a fresh summary and `customer_confirmed: true`.
A failed correction or declined confirmation requires another review. The server can check tool sequence
and the confirmation flag. Eric must still listen for the caller's actual yes after the complete readback.
Returns `order_id` (short, speakable e.g. "G-417") and the `order_sent` notice. Idempotent per session.
M7: if staff set a pickup wait on the dashboard, `say` also includes "about N minutes for pickup" (N in words), and the order stores `pickup_wait_minutes`. If staff paused ordering, it returns error `ORDERING_PAUSED` and saves nothing. No parameter changes.

## What the tools deliberately do NOT include
No discount, coupon, refund, payment, delivery, or "mark order accepted" tool. If a tool doesn't exist, the agent can't be talked into doing it.
