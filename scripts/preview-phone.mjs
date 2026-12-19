// Offline M10 review. Never read credentials or send this preview to a provider.
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";

const folder = "docs/elevenlabs-tools";
const files = readdirSync(folder).filter(file => file.endsWith(".json")).sort();
const prompt = readFileSync("agent/VOICE_AGENT_PROMPT.md", "utf8");
const settings = JSON.parse(readFileSync("agent/CALL_SETTINGS.json", "utf8"));
const asEric = text => text.replaceAll("{{agent_name}}", "Eric");

function field(input) {
  const schema = { type: input.type, description: input.description };
  if (input.enum?.length) schema.enum = input.enum;
  if (input.type === "array") schema.items = field(input.items);
  return schema;
}

const tools = files.map(file => {
  const tool = JSON.parse(readFileSync(folder + "/" + file, "utf8"));
  assert.equal(tool.type, "client");
  assert.match(tool.name, /^[a-z_]+$/);
  const params = tool.parameters ?? [];
  const api = {
    method: "POST",
    url: "https://pizza-backend-production-56f20c1b.up.railway.app/api/phone/tools/" + tool.name,
    request_headers: {
      "X-Pizza-Key": { secret_id: "PLACEHOLDER_ONLY" },
      "X-Agent-Id": { variable_name: "system__agent_id" },
      "X-Conversation-Id": { variable_name: "system__conversation_id" },
    },
  };
  // ElevenLabs requires a body schema for POST even for the no-argument summary.
  api.request_body_schema = {
    type: "object",
    description: tool.description,
    properties: Object.fromEntries(params.map(p => [p.id, field(p)])),
    required: params.filter(p => p.required).map(p => p.id),
  };
  return { type: "webhook", name: tool.name, description: tool.description,
    api_schema: api, response_timeout_secs: 10, follow_redirects: false };
});

assert.equal(new Set(tools.map(t => t.name)).size, 10);
const greeting = prompt.split(/\r?\n/).find(line => line.startsWith("| First message")).split("`")[1];
const instructions = prompt.split(/^---\s*$/m)[2].trim();
assert(instructions.includes("{{agent_name}}"));
console.log(JSON.stringify({
  preview_only: true, first_message: asEric(greeting), prompt: asEric(instructions),
  ...settings, tools,
}, null, 2));
