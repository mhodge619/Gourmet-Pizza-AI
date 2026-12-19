# Phase 2 phone pilot

## M8 · Local rehearsal

The existing browser agent still uses its ten client tools. A separate private phone
agent has ten webhooks for the same ordering logic. The hosted endpoint requires
authentication. You can test locally without credentials, a microphone or a Twilio purchase.

```powershell
Set-Location -LiteralPath 'C:\Users\hodge\OneDrive\Desktop\Gourmet-Pizza-AI'
npm.cmd test -- tests/phone.test.ts
```

The tests use temporary files and a temporary secret. They exercise the route
directly without placing calls. Scenario 1 should create one pending ticket at
the sample subtotal. The second conversation must see an empty cart.

## M10 · Private backend connected, number pending

On December 15, 2026 the owner authorized sharing only the dedicated webhook
key with ElevenLabs. Railway has the separate agent ID. The hosted route returns
401 for an anonymous POST. Removing PHONE_AGENT_ID and redeploying disables
the tools (503). This alone does not stop provider calls or billing.
No number is assigned. Keep inbound and outbound calls off.
Deploying a new build signs staff out. Reopen /staff with the existing code.

From the project folder in PowerShell, run the following offline checks.

```powershell
$preview = node scripts/preview-phone.mjs | ConvertFrom-Json
$preview.tools.name
npm.cmd test -- tests/phone.test.ts tests/phone-preview.test.ts
```

The preview has a placeholder for the key. The tests use temporary credentials
and files, including the split specialty tax example in demo/CONVERSATIONS.md.
No calls, hosted orders or provider changes occur.

To research a number, open Twilio Console, then Phone Numbers → Manage →
Buy a number. Filter for US local numbers with Voice. Stop before any
purchase, upgrade or deposit. Review recurring fees, usage rates and any
additional charges with the owner. Keep inbound routing disabled until M11.

## Phone agent configuration

Select **Gourmet Pizza - Eric Phone Pilot**. Authentication is on, voice recording
is off, retention is one day with transcript deletion requested. Temporary limits
are one conversation at a time, three daily, ten minutes each, bursting off.
These limits do not guarantee a spending cap. The browser agent and hosted
phone agent have independent prompts. Local pronunciation preferences stay local.

Leave both new settings blank for the browser demo. Use a separate agent ID in
`PHONE_AGENT_ID` and an independent random secret (32 random bytes encoded as hex)
in `PHONE_WEBHOOK_SECRET`. Use private server settings and an ElevenLabs secret.
Keep secrets out of prompts, tool arguments, URLs and screenshots.

For each name in [TOOLS.md](../agent/TOOLS.md) use a separate ElevenLabs
[webhook tool](https://elevenlabs.io/docs/eleven-agents/customization/tools/webhook-tools)
with POST to `/api/phone/tools/<name>` on the Railway HTTPS backend. Send the
existing tool arguments directly as JSON. The summary tool accepts an empty body
or an empty object. ElevenLabs requires an object body schema even for the
no-argument summary. Keep the names, required fields and types unchanged.

| Header | Value source |
|---|---|
| X-Pizza-Key | Private webhook secret |
| X-Agent-Id | ElevenLabs system variable `system__agent_id` |
| X-Conversation-Id | ElevenLabs system variable `system__conversation_id` |

Use [system variables](https://elevenlabs.io/docs/eleven-agents/customization/personalization/dynamic-variables)
for the last two headers. Only the secret authenticates the request. An opaque
local session ID is derived from the agent and conversation IDs. Rotating the
secret changes that mapping, so finish active calls before rotation.

Wait for the JSON result. HTTP 200 can include `ok: false` and a clarification in
`say`. Treat transport failures as unconfirmed. Never automatically repeat a cart
edit after a timeout. Repeated submissions return the original ticket.

## M9 · Local staff sign-in

This rehearsal runs only on your computer. No hosting account, phone number or
new ElevenLabs settings are needed. Close any production desktop demo before
rebuilding. In PowerShell, run

```powershell
Set-Location -LiteralPath 'C:\Users\hodge\OneDrive\Desktop\Gourmet-Pizza-AI'
npm.cmd run build
npm.cmd run pilot
```

1. Keep PowerShell open. Copy the private staff code it prints. Keep the code and window out of screenshots.
2. Open [the pilot dashboard](http://127.0.0.1:3109/dashboard). Use this exact address.
3. Paste the code and select **Open dashboard**. An empty ticket list is expected.
4. Change the pickup wait and sign out. Open the dashboard in a private window
   to confirm that it asks for the code again.
5. Stop the pilot with Ctrl+C and run `npm.cmd run pilot` again. The code changes
   and the pickup wait stays. Rebuild only after changing code or restaurant data.

This single-operator rehearsal uses one randomly generated staff code per server
run. Sign-out revokes the current browser session. Sessions expire after eight
hours or a restart. Eight failed attempts within a minute temporarily block new
sign-ins on this pilot. If the code is lost, restart the pilot.

| Feature | Original demo | Staff pilot |
|---|---|---|
| Start | `npm.cmd run dev` | `npm.cmd run pilot` after building |
| Address | localhost:3000 | 127.0.0.1:3109 |
| Dashboard | Local access | Staff code |
| Browser calls, tool console, demo reset | Available | Blocked |
| Phone tools | Blocked | Separate agent ID and secret required |
| Saved tickets and kitchen | data/runtime | data/runtime/pilot |

The two folders are ignored by Git. Submitted orders, decisions and kitchen
settings survive a restart on this computer. In-progress carts and staff sessions
are in memory. Only run one pilot process per storage folder. The test suite uses
temporary folders and will not add tickets to your dashboard.

## Railway Free · Separate hosted staff pilot

1. In [Railway](https://railway.com/dashboard), open **gourmet-pizza-pilot → pizza-backend → Variables**.
2. Copy only the **value** of `STAFF_ACCESS_CODE` using the copy button. Leave the variable unchanged. Keep the code out of chat, screenshots and source control.
3. Open the service's generated HTTPS domain followed by `/staff`. Paste the code into **Staff sign-in** and select **Open dashboard**. If a submission fails, reopen `/staff` instead of refreshing `/api/staff`.
4. Try a pickup wait and sign out. The original browser demo still runs on localhost and has separate orders.
5. Monitor **Usage**. Stay on Free or Trial. Stop if asked for a payment method, plan upgrade or paid storage.

The pilot has one shared operator code. It uses a Secure, HttpOnly, SameSite Strict
session cookie. Sessions and unfinished carts are in memory. A service restart
signs everyone out. The single instance stores submitted tickets and kitchen
settings on the Railway volume under `/data/pilot`. Never detach the volume or
run multiple replicas. A volume is not a tested backup. Use only fictional data.

The original browser app, development console and reset are unavailable online.
Leave Twilio routing disabled until caller restrictions are verified.
Never upload the local ElevenLabs key. Do not expose the demo via a tunnel.

### If Railway says “Application failed to respond”

Open **pizza-backend → Deployments → latest deployment → Deploy Logs**.
If you see `Set a private 32-character lowercase hex STAFF_ACCESS_CODE`,
the server stopped before it could check your sign-in. A password of your
choice can cause this error. Use a randomly generated code of exactly 32
characters using only digits and lowercase a through f. After replacing the
variable, wait for the deployment to succeed and copy the new value privately.

### Updating this pilot later

Check the plan and remaining credits first. Run tests and the production build
locally. Use a new staging folder for each authorized deployment. Never run
`railway up` from the project root. The staging script copies only the app source,
build files, restaurant JSON and demo tool inputs. It excludes local credentials,
order files, backups and desktop tools.

```powershell
$stage = node scripts/stage-railway.mjs
Push-Location -LiteralPath $stage
npx.cmd --yes @railway/cli@5.81.1 link
# Choose gourmet-pizza-pilot, production, pizza-backend. Check before uploading.
npx.cmd --yes @railway/cli@5.81.1 status
# Only after verifying the target and cost
npx.cmd --yes @railway/cli@5.81.1 up --service pizza-backend
Pop-Location
```

The hosted start command requires a volume mounted at `/data`, a generated
Railway domain, the assigned port and a private 32-character lowercase hex
staff code. If the code is exposed, replace it with a freshly generated random
value in Railway and restart the service. Before real customers, add individual
staff access, test backups and review call privacy and cost controls.
