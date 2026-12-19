# Set up the Gourmet Pizza demo agent in ElevenLabs

**M4 · Windows · Official documentation checked December 12, 2026**

You’ll finish with a private agent that greets you in English, ten client tools attached to it, and two settings saved on your computer. You can test the greeting in ElevenLabs today. The browser connection to your local cart comes in M5.

Use a made-up name and a demo number such as `9095550101`. Voice tests send audio and conversation data to ElevenLabs and can use account credits. Keep real customer information, payment details and restaurant systems out of this demo. You do not need a phone number, a public website, a tunnel or a running local server for this guide.

## 1. Create the agent

1. Open [ElevenLabs](https://elevenlabs.io/) in Chrome or Edge. Choose **Sign up** or **Log in** and complete the account prompts. If you have multiple workspaces, choose the one you’ll use for this demo and its key.
2. Open [ElevenAgents → Agents](https://elevenlabs.io/app/agents). Choose **New agent** or **Create agent**, select **Blank template**, enter `Gourmet Pizza AI (Demo)` and create it. If you see a choice between voice and chat only, choose voice. Leave optional integrations and phone setup blank.
3. Open the agent’s **Security** tab. Turn **Enable authentication** on and save. Keep access private. Leave overrides off. If your workspace also requires a hostname allowlist, use `localhost:3000` for the future local page. Never add a public share link, widget or webhook.
4. Use the agent editor’s **Save** control after each section. If it uses drafts and **Publish**, keep authentication enabled and save the reviewed version to this private agent before testing the saved settings. Leave any website or phone deployment options alone.

See the [agent quickstart](https://elevenlabs.io/docs/eleven-agents/quickstart), [authentication settings](https://elevenlabs.io/docs/eleven-agents/customization/authentication) and [versioning guide](https://elevenlabs.io/docs/eleven-agents/operate/versioning). Button wording can vary by workspace.

## 2. Set privacy and the ten-minute limit before testing

Open **Advanced** on this agent. Save each change and reopen the section to check the values.

| Where to look | What to do |
|---|---|
| **Call limits → Max conversation duration** | Enter **600 seconds** (10 minutes). [Call limits](https://elevenlabs.io/docs/eleven-agents/customization/conversation-flow) |
| **Take turn after silence** | Enter **20 seconds**. Set the separate silence disconnect to **60 seconds**. Eric should check in once, then end on the next unanswered prompt. The longer timer is a fallback. [Conversation flow](https://elevenlabs.io/docs/eleven-agents/customization/conversation-flow) |
| **Privacy settings → Audio saving** | Turn off saving call audio. This is separate from saving conversation text. [Audio saving](https://elevenlabs.io/docs/eleven-agents/customization/privacy/audio-saving) |
| **Data Retention** | Check both transcripts and recordings. For new demo calls, select the shortest available period. If offered, `0` schedules deletion and `-1` keeps data indefinitely. Choose new conversations only if asked. Applying a shorter period to existing conversations can delete history. [Retention settings](https://elevenlabs.io/docs/eleven-agents/customization/privacy/retention) |
| **Privacy settings → Zero Retention Mode** | If available and compatible with your selected model, enable it for this demo. It can limit debugging. A zero-day deletion schedule is a different setting. Keep any workspace-enforced protection on. [Zero Retention Mode](https://elevenlabs.io/docs/eleven-agents/customization/privacy/zrm) |

These controls apply to ElevenLabs. Locally submitted demo orders stay in `data/runtime/orders.json`.

## 3. Give the agent its greeting, instructions and voice

> **Full setup** uses `npm.cmd run setup:agent -- --apply` once section 6 is complete. This updates the ten client tools, prompt, greeting, name placeholder, End conversation and call timers. You still pick the voice by hand.

For an existing **Gourmet Pizza AI (Demo)** agent, use these PowerShell commands from the project folder to review and sync only the system prompt, End conversation and timers. The first command reads the current agent. The second saves a backup in `data/runtime`, applies changes and checks them. Neither starts a call. Keep the separate phone agent out of this sync.

```powershell
npm.cmd run setup:agent -- --safety-only
npm.cmd run setup:agent -- --safety-only --apply
```

1. Return to **Agent**. Set the language to **English**. If you see **Voice mode**, use **Custom** to choose the model and voice separately. [Realtime mode](https://elevenlabs.io/docs/eleven-agents/customization/realtime-models) can hide these controls.
2. Open [agent/VOICE_AGENT_PROMPT.md](../agent/VOICE_AGENT_PROMPT.md) in your editor. In **System prompt**, replace the template with just the section beginning at `# Who you are` and ending with the last example reply ending in `Can I grab a name for the order?`. Include both lines. Leave out the settings table, divider lines and owner notes. Keep `{{agent_name}}` exactly as written.
3. In the separate **First message** box, paste this single line from that file. Leave the option to wait for the caller to speak first off.

```text
Gourmet Pizza, this is {{agent_name}}, the AI assistant. How can I help?
```

4. Open the **Dynamic variables** or **Variables** control by the prompt. Set test placeholders as below and save. The braces belong in the prompt and greeting. Enter the variable names without braces in the form. [Dynamic variables and test placeholders](https://elevenlabs.io/docs/eleven-agents/customization/personalization/dynamic-variables)

   | Name | Type | Test value | During M5 |
   |---|---|---|---|
   | `agent_name` | String | `Eric` or your chosen name | The page supplies the name the caller hears. |
   | `session_id` | String | `demo-m4-001` if the form accepts it | The page supplies a fresh local session ID per call. |

   Only `agent_name` appears in the supplied prompt. If the editor lists only detected variables, seeing just that one is expected. Leave `session_id` for M5. Never insert it into the greeting or any tool. Never enter an API key as a variable.

5. Open **LLM** and choose an available tool-capable Claude Sonnet or GPT model. Set temperature near **0.3** if supported. Under **Voice**, listen to three or four previews and choose a clear, warm English voice at a medium pace. Leave the knowledge base empty. Compare two models on the [demo conversations](../demo/CONVERSATIONS.md) once the tools can run in M5. Prefer the model that makes fewer ordering errors. See [models](https://elevenlabs.io/docs/eleven-agents/customization/llm) and [voice settings](https://elevenlabs.io/docs/eleven-agents/customization/voice).

## 4. Add ten client tools

In **Tools → System tools**, enable **End conversation**. This is ElevenLabs' built-in [End Call tool](https://elevenlabs.io/docs/eleven-agents/customization/tools/system-tools/end-call).
Use the description in [CALL_SETTINGS.json](../agent/CALL_SETTINGS.json). Keep it separate from the ten client tools below.

Keep [agent/TOOLS.md](../agent/TOOLS.md) open alongside the dashboard. It does not sync automatically. These instructions follow the [client tool walkthrough](https://elevenlabs.io/docs/eleven-agents/customization/tools/client-tools), [parameter types](https://elevenlabs.io/docs/eleven-agents/customization/agents-as-code/tools) and [tool configuration reference](https://elevenlabs.io/docs/eleven-agents/api-reference/tools/create).

### Paste one file at a time in JSON Mode

Open [the numbered files](elevenlabs-tools) in order. Edit an existing tool in place or choose **Add tool → Client → JSON Mode**. Replace the entire editor contents with one file. Click **Switch to Form** and check the identifiers against the table below before saving. For example, the first tool needs `query` as its identifier. A row number like `1` will fail validation. Each file allows ten seconds for the local app to respond.

Tools 2 and 4 use the supported text format for `add_toppings` described below. Check that the other lists still show **Array → Items → String**. If the editor rejects a list or changes its type, use the form instructions below for that tool. Reopen each saved tool and check **Wait for response**.

### Manual form instructions for each numbered tool

1. In the agent, open **Tools → Add tool**. Choose **Client** as the tool type. If offered existing tools, create a new client tool unless you already made this exact one. A client tool runs in the browser that starts the conversation. There is no URL, header, API key or server request body to enter here.
2. Paste the exact lowercase **Name** from the heading and the **Description** below it. Preserve underscores. Turn **Wait for response** on for **every** tool, including flags and submission. If you see execution mode, choose **Immediate**. In a configuration preview, expect `type` = `client` and `expects_response` = `true`. Async mode would let the conversation continue too early.
3. Under **Parameters**, click **Add parameter** once per table row. Use the first column as **Identifier**, select **Data type**, and check **Required** only for **Yes**. Use the right column as the parameter description. For values from the conversation, choose **LLM prompt** or the equivalent model-supplied value source. For a fixed list of permitted strings, enter the exact choices in the enum control if available and keep them in the description.
4. Click **Save** or **Add tool**. If the editor returns to a workspace library, select the saved tool in this agent’s **Tools** list and attach it. Reopen it to check **Wait for response**. Repeat until the agent lists all ten custom tools once each.

**Field rules.** String means text. Integer means a whole number. If a form only offers Number, use its integer setting or an integer schema where available. A general Number field alone does not enforce whole numbers. Boolean means true or false. Leave optional arguments out when unknown. Do not send `null`, blank placeholders or extra fields. Unless a different limit is shown, text inputs and string list entries are 1–200 characters after trimming. Notes may be empty to clear them.

**Enter only the listed fields.** The [handlers](../src/lib/agent-tools/) reject extra keys. Never add `session_id`, `sessionId`, `args`, prices or totals as tool parameters. In M5 the browser will add the session ID separately when it sends the request to localhost.

### 1. `search_menu`

**Description** — Find menu items, ingredients or menu tags. Use for menu questions. If matches are empty, say the item is not listed.

| Identifier | Type | Required | Description |
|---|---|---|---|
| `query` | String | Yes | Caller’s menu search, such as vegetarian or calzone. |

### 2. `add_pizza`

**Description** — Add one new pizza configuration to the cart. Ask for size first. For changes to an existing line use update_line.

| Identifier | Type | Required | Description |
|---|---|---|---|
| `item` | String | Yes | Specialty pizza name or build your own. |
| `size` | String | Yes | Spoken size, such as large or 14. Ask if missing. |
| `quantity` | Integer | No | Whole quantity from 1 to 10. Defaults to 1 on a new line. |
| `dough` | String | No | Requested dough or crust. |
| `style` | String | No | Requested pizza style. |
| `sauce` | String | No | Requested sauce or answer to a required sauce choice. |
| `cheese` | String | No | Requested cheese option. |
| `add_toppings` | Array of objects | No | Toppings to add. Use the nested fields below. |
| `remove_ingredients` | Array of strings | No | Default ingredients to leave off. |
| `notes` | String | No | Staff instructions only, up to 500 characters. Never use for priced toppings. |

**Build the two array types carefully.** An array is a list. An object is a group of named fields.

- For `remove_ingredients`, select **Array → Items → String**. Each entry is one ingredient name. Use this same setup for `remove_toppings` and `restore_ingredients` in tool 4.
- For `add_toppings`, choose **Array → Items → Object**. Under that object, add these three properties. The outer list is optional. Every entry in it needs both `name` and `placement`.

| Nested identifier | Type | Required | Description |
|---|---|---|---|
| `name` | String | Yes | Topping name. |
| `placement` | String | Yes | Exactly one of `whole`, `left`, `right`. |
| `amount` | String | No | Exactly `normal` or `double`. Omission means `normal`. |

Compare the saved field structure with this example of the arguments the agent could produce. Leave the actual values for the caller to choose.

```json
{
  "item": "build your own",
  "size": "large",
  "add_toppings": [
    { "name": "mushrooms", "placement": "left" },
    { "name": "sausage", "placement": "right", "amount": "double" }
  ]
}
```

**If the editor cannot nest objects**, both pizza handlers also accept `add_toppings` as **String**. Choose one format per tool. For the fallback, use the same optional identifier on both tools and enter this field description instead.

> Separate toppings with commas. Write each as name:placement or name:placement:amount. Placement is whole, left or right. Amount is normal or double. Example “mushrooms:left, sausage:right, olives:whole:double”. Keep the entire string within 200 characters.

This fallback is exclusive to `add_toppings`. Never use comma-separated text for the three string arrays. If a required type is unavailable, check for a schema editor or a workspace tool editor that supports it. Leave that tool marked incomplete until its saved type matches.

### 3. `add_item`

**Description** — Add a non-pizza item. If the tool asks for a portion, ask the caller and retry with the variant.

| Identifier | Type | Required | Description |
|---|---|---|---|
| `item` | String | Yes | Item name as requested. |
| `variant` | String | No | Requested portion, size or weight. Required by some items. |
| `quantity` | Integer | No | Whole quantity from 1 to 10. Defaults to 1 on a new line. |
| `notes` | String | No | Staff instructions only, up to 500 characters. Never use for priced toppings. |

There is no `dip` or `choices` parameter here. Use `notes` for a staff request that has no dedicated field.

### 4. `update_line`

**Description** — Change the specified cart line. Send only the requested changes. Leave all other fields out.

| Identifier | Type | Required | Description |
|---|---|---|---|
| `line_id` | String | Yes | Existing cart line ID from the tool result, such as `L1` or `L2`. Never guess. |
| `size` | String | No | Replacement pizza size. |
| `quantity` | Integer | No | New total quantity on this line, 1 to 10. |
| `dough` | String | No | Requested dough or crust. |
| `style` | String | No | Requested pizza style. |
| `sauce` | String | No | Requested sauce or answer to a required sauce choice. |
| `cheese` | String | No | Requested cheese option. |
| `add_toppings` | Array of objects | No | Append toppings using the same structure as add_pizza. |
| `remove_ingredients` | Array of strings | No | Default ingredients to leave off. |
| `notes` | String | No | Staff instructions only, up to 500 characters. Never use for priced toppings. |
| `remove_toppings` | Array of strings | No | Previously added toppings to take off. |
| `restore_ingredients` | Array of strings | No | Previously removed default ingredients to put back. |

`item` and `variant` cannot be changed with this tool. For a simple item, change only `quantity` or `notes`. To change the item itself, confirm which line to remove, then add the replacement.

### 5. `remove_line`

**Description** — Remove an entire cart line after identifying the right item with the caller.

| Identifier | Type | Required | Description |
|---|---|---|---|
| `line_id` | String | Yes | Existing cart line ID from the tool result, such as `L1` or `L2`. Never guess. |

### 6. `clear_cart`

**Description** — Clear the draft only after the caller explicitly agrees to start over.

| Identifier | Type | Required | Description |
|---|---|---|---|
| `confirmed` | Boolean | Yes | Send true only after the caller confirms. Never preset it. |

### 7. `get_order_summary`

**Description** — Get the latest cart and missing customer fields. Read the returned readback, ask for confirmation and repeat after any change.

Add **no parameters**. Leave the list empty. The local tool receives `{}`.

### 8. `set_customer_info`

**Description** — Save the pickup caller’s first name and callback number. Use the returned grouped number for verification.

| Identifier | Type | Required | Description |
|---|---|---|---|
| `first_name` | String | Yes | First name only, 1–60 characters. |
| `callback_phone` | String | Yes | Exactly ten digits, no spaces, punctuation or country code. Example `9095550101`. |
| `order_type` | String | No | Only `pickup` is allowed. Omission defaults to `pickup`. |

### 9. `flag_for_staff`

**Description** — Record the caller’s own words for a team member. Always flag an allergy, celiac or intolerance mention as allergy.

| Identifier | Type | Required | Description |
|---|---|---|---|
| `category` | String | Yes | Choose exactly one of `allergy`, `staff_request`, `special_request`, `price_question`, `other`. |
| `details` | String | Yes | Caller’s words, 1–500 characters. |

### 10. `submit_order`

**Description** — Send the reviewed order to staff only after an explicit yes to the latest read-back. Give the returned order number and order_sent notice. Only staff can accept it.

| Identifier | Type | Required | Description |
|---|---|---|---|
| `customer_confirmed` | Boolean | Yes | Send true only after a clear yes to the current summary. Never preset it. |

## 5. Test the voice in ElevenLabs

1. Save the agent. Open **Test AI agent** in the agent editor. If asked for variable values, use the placeholders from section 3.
2. Start the browser voice test. Allow microphone access for ElevenLabs. Listen for your chosen name and the AI disclosure. Say “Hi, I’m just testing. Can you hear me?” Listen for a short reply, then end the call.
3. If the name is missing, check the two pairs of braces and the `agent_name` test value. If you hear nothing, check the selected microphone, site permission, speaker output and remaining credits.
4. Reopen **Tools**. Count ten attached client tools. Check the spelling, required switches and **Wait for response** for each. Compare the top-level field counts below. The three nested topping properties are inside one field.

| Tool | Fields | Required identifiers |
|---|---:|---|
| `search_menu` | 1 | `query` |
| `add_pizza` | 10 | `item`, `size` |
| `add_item` | 4 | `item` |
| `update_line` | 12 | `line_id` |
| `remove_line` | 1 | `line_id` |
| `clear_cart` | 1 | `confirmed` |
| `get_order_summary` | 0 | None |
| `set_customer_info` | 3 | `first_name`, `callback_phone` |
| `flag_for_staff` | 2 | `category`, `details` |
| `submit_order` | 1 | `customer_confirmed` |

**What this test proves.** The ElevenLabs preview can demonstrate the greeting and conversation. It does not have this project’s browser handlers. A tool may be unavailable or simulated there. Do not expect a local ticket or trust a preview price. For a real local demo ticket today, use [the M2 console and M3 dashboard walkthrough](../README.md#try-scenario-1). Leave **Wait for response** on even if the preview cannot complete a tool call.

## 6. Save the Agent ID and API key privately

### Prepare the file first

Open PowerShell. Run these commands once. They preserve an existing `.env.local` and open it in Notepad. Use the same folder that contains `package.json`.

```powershell
Set-Location -LiteralPath 'C:\Users\hodge\OneDrive\Desktop\Gourmet-Pizza-AI'
if (-not (Test-Path -LiteralPath '.env.local')) {
    Copy-Item -LiteralPath '.env.example' -Destination '.env.local'
}
notepad.exe .env.local
```

The two blank entries look like this. If the file already has other settings, keep them. Add only missing entries and avoid duplicates.

```dotenv
ELEVENLABS_API_KEY=
ELEVENLABS_AGENT_ID=
```

### Copy the Agent ID

1. Return to [Agents](https://elevenlabs.io/app/agents) and open **Gourmet Pizza AI (Demo)**.
2. Look for **Agent ID** or **Copy agent ID** near the name or in the agent’s actions menu. Copy the full ID, typically beginning with `agent_`. Avoid the display name, whole page URL, tool ID or conversation ID. See [ElevenLabs’ ID instructions](https://elevenlabs.io/docs/eleven-agents/guides/integrations/live-avatar).
3. Paste it immediately after `ELEVENLABS_AGENT_ID=` in Notepad.

### Create the API key

1. In the same workspace, open [API Keys](https://elevenlabs.io/app/developers/api-keys) or **MCP and API → API Keys**. Select **Create API key** and name it `Gourmet Pizza local demo`. If key creation is unavailable, check your workspace role and seat. [API key management](https://elevenlabs.io/docs/overview/administration/workspaces/api-keys)
2. Keep **Restrict Key** enabled. Start with read access for **ElevenAgents** (also called **Conversational AI**) for session credentials. Leave unrelated access off. Set a credit limit and an expiry that covers rehearsal if available. The endpoint references do not specify a definitive permission label for every workspace. If M5 reports a permission error, check the requested scope and workspace access before granting anything broader.
3. Create the key and copy the secret immediately. Paste it only after `ELEVENLABS_API_KEY=` in Notepad. Press **Ctrl+S** and close Notepad. Clear the clipboard and any clipboard history entry containing the key. Keep the filename exactly `.env.local`.
4. Keep both settings server-side. Never add `NEXT_PUBLIC_`, paste the key into a prompt, a tool, chat, a screenshot or a PowerShell command, or commit the file. The project’s [ignore file](../.gitignore) already lists `.env.local`. If a key leaks, revoke it and create a replacement.

### Check the file without printing either value

Run this in the same PowerShell window from the project folder. It checks for nonempty entries only. ElevenLabs will validate the credentials when the local connection is implemented.

```powershell
node --env-file=.env.local -e "for (const name of ['ELEVENLABS_API_KEY','ELEVENLABS_AGENT_ID']) console.log(name, process.env[name]?.trim() ? 'present' : 'missing')"
```

Both lines should end in `present`. If a file is missing, check the folder and make sure Windows did not add `.txt`. Restart a running local dev server with **Ctrl+C** and `npm.cmd run dev` after changing the file.

**Stop here for M4.** Check off the following before moving on.

- [ ] The private agent introduces itself by the name I chose and discloses it is an AI.
- [ ] It responds to a microphone test. I checked 600 seconds, audio saving and retention.
- [ ] The ten attached tools match the checklist and wait for responses.
- [ ] The local check reports both settings present. No secret is in the prompt or any tool.

## Reference for M5 only

No SDK install or application changes are needed in M4. These notes distinguish the two connection methods in the [React SDK](https://elevenlabs.io/docs/eleven-agents/libraries/react).

| Transport | Request from the future Next.js server | Value passed to the browser SDK |
|---|---|---|
| WebRTC, preferred for voice | [Get conversation token](https://elevenlabs.io/docs/eleven-agents/api-reference/conversations/get-webrtc-token) · `GET https://api.elevenlabs.io/v1/convai/conversation/token?agent_id=<AGENT_ID>` | Response `token` → `conversationToken` |
| WebSocket alternative | [Get signed URL](https://elevenlabs.io/docs/eleven-agents/api-reference/conversations/get-signed-url) · `GET https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=<AGENT_ID>` | Response `signed_url` → `signedUrl` |

- **Private access.** The future local `GET /api/session` reads the ID and sends the key in the `xi-api-key` header from the server. Return one short-lived credential and a fresh local `sessionId`. Never return the API key. Fetch fresh credentials for each call. The [signed URL’s 15-minute start window](https://elevenlabs.io/docs/eleven-agents/customization/authentication) is separate from the 600-second call cap.
- **React.** Wrap the call area in `ConversationProvider` from `@elevenlabs/react`. Inside it use `useConversation` or the granular hooks. Register `clientTools` with exactly these ten names and listen for `onMessage`, `onError` and `onDisconnect`. Use `status`, `isSpeaking` and `isListening` for the display. Request microphone permission when starting voice. Pass the matching credential to `startSession` with [`dynamicVariables`](https://elevenlabs.io/docs/eleven-agents/guides/integrations/upstash-redis) containing `agent_name` and `session_id`. Use `sendUserMessage(text)` for typed turns in the conversation and `endSession()` to disconnect.
- **Tool results.** The browser supplies the local session ID outside the model arguments when it posts `{ sessionId, args }` to `/api/tools/<name>`. Keep this ID distinct from ElevenLabs’ conversation ID. Return the parsed tool response as one JSON string, including structured errors on HTTP 400, so the agent gets clarification questions and notices. This fits the [client SDK callback type](https://github.com/elevenlabs/packages/blob/main/packages/client/src/BaseConversation.ts). Never infer success or calculate a price. For speech use `say` and `readback`. Raw menu prices are **cents**, while `cart.subtotal` is formatted. A pending subtotal covers only known charges.
- **Acceptance check.** After any change, get a fresh summary and ask for a new explicit yes. Submission sends an order for staff review. There is no agent tool to approve it. Run [Scenario 1](../demo/CONVERSATIONS.md) through the local call page only after M5 connects the browser.
