# Gourmet Pizza AI — Phase 1 Demo

The [Phase 2 telephone pilot](docs/PHONE_PILOT.md) has separate local and Railway staff sign-ins.
Run `npm.cmd run build` then `npm.cmd run pilot` for the protected dashboard.
Use `npm.cmd run dev` for the original browser demo. No phone number is connected.

An AI assistant that answers a (simulated) phone call, takes a detailed pizza order by voice,
and sends it to an employee dashboard where a person approves it.

> **M6 rehearsal** — [Practice with Eric](http://localhost:3000/call) by voice or text.
> Review submitted demo orders on the [employee dashboard](http://localhost:3000/dashboard).

## Teach Eric pizza names

With the local demo running, open [Pizza pronunciations](http://localhost:3000/dev/pronunciations).
Search for a pizza or pick a category. Type syllables in **Sounds like** and use capitals for stress.
**Listen** uses a local English device voice if available. The preview is free and can sound different from Eric.
Select **Save changes** before leaving. Clear a field and save to restore its original name.

The next voice tool response uses your spelling in spoken text. Eric receives these spellings during
voice practice. Text-only orders, printed tickets, prices and menu names stay unchanged.
The file `data/runtime/pronunciations.json` stays on this computer across demo resets.
This editor is unavailable in the hosted pilot.

## Try it on Windows

Use a current Node.js LTS release (22.13 or newer). In PowerShell, run these commands.
Skip `npm.cmd ci` if dependencies are already installed.

```powershell
Set-Location -LiteralPath 'C:\Users\hodge\OneDrive\Desktop\Gourmet-Pizza-AI'
npm.cmd ci
npm.cmd test
npm.cmd run lint
npm.cmd run validate:data
npm.cmd run dev
```

Open [the home page](http://localhost:3000). If another program uses that port,
stop this server with Ctrl+C and run `npm.cmd run dev -- --port 3102`.
Use [the console on port 3102](http://localhost:3102/dev/tools) in that case.
The tool console works without a key or microphone. To see the eight scenario names and individual results,
run `npm.cmd test -- tests/golden --reporter=verbose`.

## Try Scenario 1 with Eric

Both modes use ElevenLabs credits. Follow [ElevenLabs setup](docs/ELEVENLABS_SETUP.md)
if the agent or the two settings in `.env.local` are missing. Use only demo information.

1. Open [Practice call](http://localhost:3000/call) and click **Staff dashboard** to open a second tab.
2. Choose **Start call** and allow microphone access, or **Text only** to skip the microphone.
   You can also type during a voice call. Press Enter or **Send** after each message.
3. Wait for Eric. Ask for a large pepperoni pizza, then garlic bread. Choose a full order.
4. Give the demo name Marcus and 909-555-0101 for pickup. Verify the callback number.
5. Listen to or read the summary. The sample subtotal is $28.87. Sales tax adds $2.53 for a $31.40 total.
   Say or type “Yes” only when the order is correct.
6. Wait for the order number. End the conversation and leave the page open.
   In **New** on the dashboard, approve the matching demo ticket. The call page should
   show **Confirmed by staff**. A rejection shows the reason instead.

Starting another session replaces the visible transcript and cart. Submitted tickets stay on the dashboard.

## Rehearse and reset

Use **Mute mic** between turns in a busy room. **Unmute mic** before speaking.
Scroll up to review earlier messages and back down to follow new turns.
If voice fails, **Text only** starts a fresh session. Check for a submitted order first.

End all calls before using **Reset demo** on the dashboard. Cancel keeps everything.
Confirming permanently clears all local tickets and draft carts. Start a fresh session
in each open call or console tab. See the [rehearsal log](docs/DEMO_LOG.md).

## Check the menu without spending credits

Open the [local tool console](http://localhost:3000/dev/tools) and expand **Try a menu item**.
Search all 136 items by name, alias or category. The demo includes 75 savory pizzas, 13 appetizers,
14 salads, 7 sandwiches and grinders, 8 pastas, 10 dessert pizzas, 8 drinks and a kid's meal.
The picker shows the listed base price for each size or portion. The cart calculates tax and flags unknown charges.

1. Search for **Parmesana Classico**, choose a size and leave **Ask for a choice** selected.
2. Click **Check the follow-up question**. The cart stays empty until you choose a preparation.
3. Select **Grilled chicken** and click **Add to demo cart**.
4. Search for **Buffalo Wings**. Choose a portion and a dip, then add it to the cart.
5. Select **Read back draft**. Check both choices and the total with tax.

The picker uses the same local order tools as Eric. It never starts a call or submits a ticket.
Click **New session** to start Scenario 1 from the beginning.

## Try Scenario 1 in the tool console

Open the [employee dashboard](http://localhost:3000/dashboard) and select **Tool console**
to open [the console](http://localhost:3000/dev/tools) in a second tab. Keep the dashboard
on **New**. Leave the sample JSON as supplied. Use demo names and 555 numbers only.

| Step | Click | Check |
|---|---|---|
| 1 | Run tool | One large pepperoni pizza appears in the cart. |
| 2 | Run tool | The expected `MISSING_REQUIRED` question asks for a garlic bread portion. |
| 3 | Run tool | A full order of garlic bread appears. The sample subtotal is $28.87 before tax. |
| 4 | Run tool | The tool reads the demo number as “909, 555, 0101”. |
| 5 | Run tool | Check that the pickup read-back matches the two items. |
| 6 | Confirm & submit demo order | The order number appears with `pending_review`. A person still needs to review it. |

Click **Run tool** again to retry submission. You should see the same order number.
**New session** starts the walkthrough again. Selecting a different tool or editing JSON switches
to manual mode. Open **Full JSON response** to inspect the server's answer.

### Review the ticket

Return to the dashboard and look for the same order number under **New**. The dashboard
checks every two seconds. The newest ticket appears first. Expand **Price breakdown** under
an item to see the charges, including any pending amounts and unverified data labels.

Choose **Approve** to move the ticket to **Approved**, or **Reject** and enter a reason
before selecting **Confirm rejection**. The saved decision survives a page refresh.

For a simulated allergy check, start a new console session and run the first five steps.
Before submitting, choose **flag_for_staff** and click **Run tool** with the sample allergy note.
Choose **get_order_summary** and run it again, then choose **submit_order** and confirm
the demo order. Look under **Needs attention** for the red allergy notice. **Approve** stays
disabled until you select **Mark called back**. This records the simulated callback without
placing a phone call. Staff requests and pending prices also appear under **Needs attention**.

### Where orders go

Draft carts live in server memory. Refreshing the page starts a new session, and restarting
the server discards drafts. The store creates `data/runtime/orders.json` on first use.
Submitted tickets survive restarts. The file is ignored by Git and includes demo contact
information. Run one local server at a time.

To check the saved tickets, open another PowerShell window while the server is running.

```powershell
Invoke-RestMethod -Uri 'http://localhost:3000/api/orders' | ForEach-Object { $_ } | Select-Object id, status, subtotal
```

The order API stores amounts in cents. The console displays dollars. A pending amount
includes only the known charges. A team member must confirm the rest.

## How M1 works

| File under `src/lib` | What it does |
|---|---|
| `menu/schema.ts` | Checks the two restaurant files, including price precision, references, and required fields. |
| `menu/load.ts` | Reads the files once per process, applies inherited labels and converts dollar amounts to cents through the schema. Restart after editing data. |
| `menu/resolve.ts` | Finds menu IDs from names, aliases and small spelling mistakes. It asks for clarification when needed. |
| `pricing/price.ts` | Lists each charge for the whole line, keeps unknown charges blank and adds up the known cents before tax. |
| `cart/types.ts` | Describes the information in an order and its lines. |
| `cart/validate.ts` | Checks size, choices, toppings and quantities before a change takes effect. |
| `cart/cart.ts` | Creates a new cart for each change and keeps track of staff and allergy flags. |
| `cart/readback.ts` | Turns the current items and prices into words for the caller. |

The eight scenario tests check cart behavior. The M2 tests in `tests/tools.test.ts`
exercise tool and order routes with temporary files, separate from the console's orders.
The diagram below shows the complete Phase 1 plan.

## The idea in one picture

```
 Customer's browser                 Your laptop (localhost)                 Employee's browser
 ┌──────────────────┐   tools    ┌──────────────────────────────┐  polls  ┌──────────────────┐
 │ "Call" page       │──────────▶│ Next.js app                   │◀────────│ Dashboard page    │
 │ mic + speaker     │◀──────────│  • menu data (JSON)           │         │ Approve / Reject  │
 │ live cart panel   │  results  │  • pricing engine (math)      │────────▶│                   │
 └────────┬─────────┘            │  • cart + orders (JSON file)  │         └──────────────────┘
          │ voice (WebRTC)        └──────────────────────────────┘
          ▼
 ┌──────────────────┐
 │ ElevenLabs agent  │  listens, thinks, speaks — but asks OUR code for
 │ (cloud)           │  every menu fact and every price.
 └──────────────────┘
```

**Key idea for beginners:** the AI is the *friendly voice*, not the *cash register*.
It understands what the customer wants and calls "tools" (small functions in our app) like
`add_pizza` or `get_order_summary`. Our code checks the menu, does the math, and keeps the order.
That way the AI can't make up a price or forget a topping.

## Where to start reading

1. `DEMO_REQUIREMENTS.md` — what the manager demo must show.
2. `docs/ARCHITECTURE.md` — how the pieces fit together, explained simply.
3. `IMPLEMENTATION_PLAN.md` — the build order for Codex.
4. `docs/VERIFICATION_CHECKLIST.md` — **questions to ask your manager** (prices and policies we must not guess).
5. `docs/CODEX_HANDOFF.md` — the message to give Codex to start building.

## All documents

| File | What it's for |
|---|---|
| `AGENTS.md` | Rules every AI coding agent must follow (Codex reads it automatically) |
| `CLAUDE.md` | Points Claude Code at `AGENTS.md` |
| `IMPLEMENTATION_PLAN.md` | Milestones with "done when…" checklists |
| `DEMO_REQUIREMENTS.md` | Demo scope, must-haves, and what's out of scope |
| `docs/ARCHITECTURE.md` | Technical design |
| `docs/MENU_DATA_MODEL.md` | How menu data is structured; how to add/upload more |
| `docs/ORDERING_RULES.md` | Ordering, customization, change, and allergy rules |
| `docs/RISKS_AND_ERRORS.md` | What can go wrong and how we prevent it |
| `docs/VERIFICATION_CHECKLIST.md` | Facts to confirm with the manager |
| `docs/DECISIONS.md` | Log of technical decisions and why |
| `docs/CODEX_HANDOFF.md` | Instructions to hand to Codex |
| `agent/VOICE_AGENT_PROMPT.md` | Eric's personality, ordering and call safety rules. [Review the demo sync steps](docs/ELEVENLABS_SETUP.md#3-give-the-agent-its-greeting-instructions-and-voice). |
| `agent/CALL_SETTINGS.json` | Built-in hang-up tool, silence timers and maximum call duration |
| `agent/TOOLS.md` | The tools the agent can call, with exact parameters |
| `demo/CONVERSATIONS.md` | 8 rehearsal scripts with expected results |
| `data/restaurant/menu.json` | Structured menu (sample subset) |
| `data/restaurant/policies.json` | Hours, allergy notice, ordering policies |
| `data/sources/` | Raw menus, PDFs, photos you upload |

## About the data

The menu data is a **sample subset** from the January 2019 printed menu and online menu snapshots
from December 2026. Management still needs to check the item prices, toppings and options.
Older data is labeled `stale_2019_menu`. Values the sources don't give
(like the gluten-free dough charge) are left blank (`null`) — the agent tells the caller a team member
will confirm them. Every unverified value shows a label on screen.

## What you'll need

- Node.js LTS installed (https://nodejs.org)
- A free or low-cost ElevenLabs account (check their current pricing page for included minutes)
- Codex (and optionally Claude Code) in this folder
- A laptop with a microphone and Chrome or Edge

Nothing here connects to the real restaurant phone, POS, payments, or website.

## Desktop app

Double-click **Pizza Dashboard** or **Call Eric** on your desktop to open the app in its own window. It starts the app for you. See `desktop/README.md`.
