// Syncs the agent with this project: uploads the ten client tools in docs/elevenlabs-tools/,
// attaches them, and copies the system prompt, first message and agent name test value
// from agent/VOICE_AGENT_PROMPT.md.
//
//   npm run setup:agent            -> preview only: reads your agent and tools, changes nothing
//   npm run setup:agent -- --apply -> makes the changes shown in the preview
//   Add --safety-only to sync the prompt, end_call and timers without rewriting client tools.
//
// Reads ELEVENLABS_API_KEY and ELEVENLABS_AGENT_ID from .env.local. Never prints the key.
// Only talks to api.elevenlabs.io. Before changing the agent it saves a backup of the agent's
// settings in data/runtime/ (git-ignored) so a change can be undone by hand.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";

const API = "https://api.elevenlabs.io/v1/convai";
const root = process.cwd();
const apply = process.argv.includes("--apply");
const safetyOnly = process.argv.includes("--safety-only");
const settings = JSON.parse(readFileSync(join(root,"agent","CALL_SETTINGS.json"),"utf8"));

function loadEnv() {
  let text;
  try { text = readFileSync(join(root, ".env.local"), "utf8"); }
  catch { fail("No .env.local file found in this folder. See docs/ELEVENLABS_SETUP.md section 6."); }
  const env = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  if (!env.ELEVENLABS_API_KEY) fail("ELEVENLABS_API_KEY is empty in .env.local.");
  if (!/^agent_/.test(env.ELEVENLABS_AGENT_ID ?? "")) fail("ELEVENLABS_AGENT_ID in .env.local should start with agent_.");
  return env;
}

function fail(message) {
  console.error("\n✖ " + message + "\n");
  process.exit(1);
}

const env = loadEnv();

async function call(method, path, body) {
  const response = await fetch(API + path, {
    method, redirect: "error", signal: AbortSignal.timeout(20000),
    headers: { "xi-api-key": env.ELEVENLABS_API_KEY, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let data;
  try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text.slice(0, 300) }; }
  if (response.ok) return data;
  if (response.status === 401) fail("ElevenLabs rejected the API key (401). Check ELEVENLABS_API_KEY in .env.local.");
  if (response.status === 403) fail("The API key isn't allowed to do this (403). Check ElevenAgents access.");
  if (response.status === 404 && path.startsWith("/agents/")) fail("No agent found with that ELEVENLABS_AGENT_ID (404).");
  fail(`ElevenLabs ${method} failed with HTTP ${response.status}. Check the settings before retrying.`);
}

async function findToolsByName(name) {
  const found = [];
  let cursor;
  do {
    const query = new URLSearchParams({ search: name, page_size: "100" });
    if (cursor) query.set("cursor", cursor);
    const page = await call("GET", "/tools?" + query);
    found.push(...(page.tools ?? []).filter(t => t.tool_config?.name === name && t.tool_config?.type === "client"));
    cursor = page.has_more ? page.next_cursor : undefined;
  } while (cursor);
  return found;
}

// 1. Read the ten tool definitions.
const folder = join(root, "docs", "elevenlabs-tools");
const files = readdirSync(folder).filter(f => f.endsWith(".json")).sort();
if (files.length !== 10) fail(`Expected 10 tool files in docs/elevenlabs-tools, found ${files.length}.`);
const configs = files.map(file => {
  const config = JSON.parse(readFileSync(join(folder, file), "utf8"));
  if (config.type !== "client" || !config.name) fail(`${file} is not a client tool with a name.`);
  if (config.expects_response !== true) fail(`${file} must have "expects_response": true.`);
  return { file, config: toApiFormat(config) };
});

// The files use the dashboard's "JSON Mode" layout (parameters as a list). The API wants
// parameters as one object schema: { type: "object", properties: {...}, required: [...] }.
function toApiFormat(config) {
  // response_mocks belongs outside tool_config, so it is left out here.
  const { parameters = [], ...rest } = config;
  delete rest.response_mocks;
  if (!Array.isArray(parameters)) return config;
  const property = p => {
    const out = { type: p.type, description: p.description ?? "" };
    if (Array.isArray(p.enum) && p.enum.length) out.enum = p.enum;
    if (p.type === "array" && p.items) out.items = property(p.items);
    return out;
  };
  return {
    ...rest,
    parameters: {
      type: "object",
      description: "",
      properties: Object.fromEntries(parameters.map(p => [p.id, property(p)])),
      required: parameters.filter(p => p.required).map(p => p.id),
    },
  };
}

// The prompt file is the source of truth: the system prompt sits between the two "---" lines
// under "## System prompt", and the first message is in the settings table.
function readPromptFile() {
  const text = readFileSync(join(root, "agent", "VOICE_AGENT_PROMPT.md"), "utf8").replace(/\r\n/g, "\n");
  const section = text.split(/^## System prompt.*$/m)[1];
  const body = section?.match(/^---\n([\s\S]*?)\n---$/m)?.[1]?.trim();
  if (!body) fail("Couldn't find the system prompt between the --- lines in agent/VOICE_AGENT_PROMPT.md.");
  const firstMessage = text.match(/^\| First message \| `(.+)` \|$/m)?.[1];
  if (!firstMessage) fail("Couldn't find the First message row in agent/VOICE_AGENT_PROMPT.md.");
  const agentName = text.match(/^\| Dynamic variables \| `agent_name` = "([^"]+)"/m)?.[1];
  if (!agentName) fail('Couldn\'t find `agent_name` = "..." in the Dynamic variables row of agent/VOICE_AGENT_PROMPT.md.');
  return { body, firstMessage, agentName };
}
const wanted = readPromptFile();

// 2. Read the agent.
const agentPath = "/agents/" + encodeURIComponent(env.ELEVENLABS_AGENT_ID);
const agent = await call("GET", agentPath);
const prompt = agent.conversation_config?.agent?.prompt ?? {};
const attached = new Set(prompt.tool_ids ?? []);
console.log(`\nAgent: ${agent.name ?? "(no name)"}`);
console.log(`Currently attached tool IDs: ${attached.size}`);
// ElevenLabs also echoes attached tools in the older inline "tools" field; only mention extra ones.
const ourFileNames = new Set(configs.map(c => c.config.name));
const otherInline = (prompt.tools ?? []).filter(t => !ourFileNames.has(t.name));
if (otherInline.length)
  console.log(`Note: the agent also has ${otherInline.length} other older inline tool(s); they are left as they are.`);
const agentConfig = agent.conversation_config?.agent ?? {};
const placeholders = agentConfig.dynamic_variables?.dynamic_variable_placeholders ?? {};
if (safetyOnly && (agent.name !== "Gourmet Pizza AI (Demo)" || agent.agent_id !== env.ELEVENLABS_AGENT_ID ||
    agent.branch_id !== agent.main_branch_id || agentConfig.first_message !== wanted.firstMessage ||
    placeholders.agent_name !== wanted.agentName || attached.size !== configs.length ||
    !configs.every(({config}) => prompt.tools?.some(t => t.type === "client" && t.name === config.name))))
  fail("Expected the main demo agent, current greeting, name and ten client tools. Nothing changed.");

function safetyDifferences(config) {
  const result = [];
  const end = config.agent.prompt.built_in_tools?.end_call;
  if (end?.params?.system_tool_type !== "end_call" || end.description !== settings.built_in_tools.end_call.description)
    result.push("End conversation");
  for (const [key,value] of Object.entries(settings.turn))
    if (config.turn?.[key] !== value) result.push(key + " = " + value);
  if (config.conversation?.max_duration_seconds !== settings.max_duration_seconds)
    result.push("maximum duration = " + settings.max_duration_seconds);
  return result;
}
const safetyChanges = safetyDifferences(agent.conversation_config);
const promptChanges = {
  "system prompt": prompt.prompt !== wanted.body,
  "first message": agentConfig.first_message !== wanted.firstMessage,
  "agent_name test value": placeholders.agent_name !== wanted.agentName,
};
console.log("\nFrom agent/VOICE_AGENT_PROMPT.md:");
for (const [label, differs] of Object.entries(promptChanges))
  console.log(`  ${label.padEnd(22)} → ${differs ? "will be updated" : "already up to date"}`);
console.log(`  (greeting: "${wanted.firstMessage.replace("{{agent_name}}", wanted.agentName)}")`);
console.log("Call settings:", safetyChanges.join(", ") || "already up to date");
console.log(safetyOnly ? "Client tools and greeting will stay unchanged." : "\nTools:");

// 3. Match each definition to an existing tool, preferring one already attached.
const plan = [];
for (const { file, config } of safetyOnly ? [] : configs) {
  const matches = await findToolsByName(config.name);
  const existing = matches.find(t => attached.has(t.id)) ?? matches[0];
  plan.push({ file, config, existing, matchIds: matches.map(t => t.id), duplicates: matches.length - (existing ? 1 : 0) });
  const action = existing ? "update existing tool" : "create new tool";
  const extra = matches.length > 1 ? ` (warning: ${matches.length} tools share this name)` : "";
  console.log(`  ${config.name.padEnd(18)} → ${action}${existing && attached.has(existing.id) ? ", already attached" : ""}${extra}`);
}

if (!apply) {
  console.log("\nPreview only. Nothing was changed.");
  console.log("To apply, run npm.cmd run setup:agent -- " + (safetyOnly ? "--safety-only " : "") + "--apply\n");
  process.exit(0);
}

if (safetyOnly && !safetyChanges.length && prompt.prompt === wanted.body) {
  console.log("The demo already has these settings. Nothing changed.");
  process.exit(0);
}

// 4. Back up the agent settings before changing anything.
mkdirSync(join(root, "data", "runtime"), { recursive: true });
const backup = join("data", "runtime", `agent-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
const snapshot = safetyOnly ? { prompt: prompt.prompt, end_call: prompt.built_in_tools?.end_call ?? null,
  turn_timeout: agent.conversation_config.turn.turn_timeout,
  silence_end_call_timeout: agent.conversation_config.turn.silence_end_call_timeout,
  max_duration_seconds: agent.conversation_config.conversation.max_duration_seconds } : agent;
writeFileSync(join(root, backup), JSON.stringify(snapshot, null, 2), { flag: "wx" });
console.log(`\nSaved a backup of the agent settings to ${backup}`);

// 5. Create or update each tool.
const ourIds = [];
for (const item of plan) {
  const result = item.existing
    ? await call("PATCH", "/tools/" + encodeURIComponent(item.existing.id), { tool_config: item.config })
    : await call("POST", "/tools", { tool_config: item.config });
  ourIds.push(result.id ?? item.existing.id);
  console.log(`  ✓ ${item.config.name} ${item.existing ? "updated" : "created"}`);
}

// 6. Attach: keep any other tools the agent uses; drop older copies that share one of our names.
const sameName = new Set(plan.flatMap(p => p.matchIds));
const keep = [...attached].filter(id => !sameName.has(id));
const toolIds = [...new Set([...keep, ...ourIds])];
const changes = { prompt: { prompt: wanted.body, built_in_tools: settings.built_in_tools } };
if (!safetyOnly) {
  changes.first_message = wanted.firstMessage;
  changes.dynamic_variables = { dynamic_variable_placeholders: { ...placeholders, agent_name: wanted.agentName } };
  changes.prompt.tool_ids = toolIds;
}
await call("PATCH", agentPath, { conversation_config: {
  agent: changes, turn: settings.turn, conversation: { max_duration_seconds: settings.max_duration_seconds },
} });

// 7. Verify the new text landed, and make sure the model settings did not change.
const after = await call("GET", agentPath);
const afterPrompt = after.conversation_config?.agent?.prompt ?? {};
const missing = ourIds.filter(id => !(afterPrompt.tool_ids ?? []).includes(id));
const changed = ["llm", "temperature"].filter(k => JSON.stringify(prompt[k]) !== JSON.stringify(afterPrompt[k]));
const afterAgent = after.conversation_config?.agent ?? {};
const notSaved = safetyDifferences(after.conversation_config);
if (safetyOnly) {
  const clients = p => p.tools.filter(t => t.type === "client").sort((a,b) => a.name.localeCompare(b.name));
  if (!isDeepStrictEqual(clients(prompt), clients(afterPrompt)) ||
      !isDeepStrictEqual(attached, new Set(afterPrompt.tool_ids))) changed.push("client tools");
  if (!isDeepStrictEqual(agent.conversation_config.tts, after.conversation_config.tts)) changed.push("voice");
  if (!isDeepStrictEqual(agentConfig.dynamic_variables, afterAgent.dynamic_variables)) changed.push("variables");
}
if (afterPrompt.prompt !== wanted.body) notSaved.push("system prompt");
if (afterAgent.first_message !== wanted.firstMessage) notSaved.push("first message");
if (afterAgent.dynamic_variables?.dynamic_variable_placeholders?.agent_name !== wanted.agentName) notSaved.push("agent_name test value");

if (missing.length) fail(`${missing.length} tool(s) did not attach. Backup: ${backup}`);
if (notSaved.length) fail(`ElevenLabs did not save: ${notSaved.join(", ")}. Backup: ${backup}`);
if (changed.length) fail(`These agent settings changed unexpectedly: ${changed.join(", ")}. Restore them from ${backup}.`);
console.log(`\n✓ All ${toolIds.length} tools are attached to "${after.name ?? "the agent"}".`);
console.log("✓ End conversation and call limits match agent/CALL_SETTINGS.json.");
console.log(`✓ System prompt, first message and agent name now match agent/VOICE_AGENT_PROMPT.md. Model settings unchanged.`);
const dupes = plan.filter(p => p.duplicates > 0).map(p => p.config.name);
if (dupes.length) console.log(`Note: older copies of ${dupes.join(", ")} exist in your tool library. They are not attached and can be deleted in ElevenLabs if you like.`);
console.log("");
