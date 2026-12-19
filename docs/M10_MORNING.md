# Tuesday morning · December 15

## Rehearse the manager demo first

Open PowerShell and run

```powershell
Set-Location -LiteralPath 'C:\Users\hodge\OneDrive\Desktop\Gourmet-Pizza-AI'
Get-Content -Raw .\docs\PARTY_PROMPT.txt | Set-Clipboard
npm.cmd run dev
```

Paste the clipboard into a new ChatGPT chat. Open [local dashboard](http://localhost:3000/dashboard) and [local call](http://localhost:3000/call) side by side. Use the address PowerShell prints if the port changes. The Railway dashboard cannot see local tickets.

- Confirm orders are accepting and set a sample pickup wait. Walk through [Scenario 1](../demo/CONVERSATIONS.md) with a fictional name and number. Voice and text can both consume ElevenLabs credits. For a no-credit rehearsal use [local tools](http://localhost:3000/dev/tools) or the written script.
- Show pending, then approve. Preview the ticket and cancel printing. Show Pause and resume. No customer data, real tickets or live shop equipment.
- Ask for 15 minutes away from the party to discuss a staff-only test. See [equipment notes](SHOP_SETUP.md). Confirm actual costs and approvals before quoting.

## Resume M10 in Codex

The [private phone pilot](PHONE_PILOT.md) now has its own agent and ten tools. The owner approved sharing the dedicated webhook secret with ElevenLabs on December 15. Railway accepted a temporary authenticated cart and returned $41.04 for the sample 16-inch split order. The cart was cleared without submission. No phone call was made.

Preview Eric's proposed phone greeting and tools offline from a second PowerShell window in the project folder.

```powershell
$preview = node scripts/preview-phone.mjs | ConvertFrom-Json
$preview.first_message
$preview.tools.name
```

1. Check [Twilio](https://console.twilio.com) for the plan and an unused, voice-capable number under Active numbers. A verified personal caller ID cannot receive calls through [ElevenLabs native import](https://elevenlabs.io/docs/eleven-agents/phone-numbers/twilio-integration/native-integration/). Stop at any upgrade, deposit or purchase.
2. If you need a number, open Phone Numbers → Manage → Buy a number. Filter for United States, Local and Voice. Try 909 or 840. Stop before any payment. Check the monthly fee, inbound rate, possible streaming charges, taxes, initial funding and auto-recharge. See [Twilio US pricing](https://www.twilio.com/en-us/voice/pricing/us).
3. Only after separate approval, use a dedicated Twilio account or subaccount and an unused test number. In ElevenLabs open Phone Numbers → Import number → Twilio. Use the provider form privately. Never send tokens in chat. Label the number “Gourmet Pizza test” and leave it unassigned. Never replace an existing shop webhook. The Railway tool endpoints cannot receive raw Twilio calls.
4. Confirm the dedicated number, any charges and caller restrictions before import. Leave routing inactive until restrictions are tested. Complete M11 before live calls. Keep the shop line disconnected.

### Next session

Resume M10 from docs/M10_MORNING.md. Keep the private agent and browser demo separate. Review Twilio pricing with me before any purchase or billable action. Keep inbound calls disabled through M11.
