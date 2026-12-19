import { execFileSync } from "node:child_process";
import { expect, test } from "vitest";
import examples from "../demo/tool-inputs.json";

test("the offline phone preview is self-contained and every POST has a body schema", () => {
  const preview = JSON.parse(execFileSync(process.execPath, ["scripts/preview-phone.mjs"], { encoding:"utf8" }));
  expect(preview.preview_only).toBe(true);
  expect(preview.first_message).toContain("Eric");
  expect(preview.first_message).toContain("Gourmet Pizza");
  expect(preview.first_message).toMatch(/\bAI\b/);
  expect(preview.first_message).not.toContain("!");
  expect(preview.prompt + preview.first_message).not.toContain("{{");
  expect(preview.max_duration_seconds).toBe(600);
  expect(preview.turn).toEqual({ turn_timeout:20, silence_end_call_timeout:60 });
  expect(Object.keys(preview.built_in_tools)).toEqual(["end_call"]);
  expect(preview.built_in_tools.end_call).toMatchObject({
    type:"system", name:"end_call", params:{ system_tool_type:"end_call" },
  });
  const lines = [
    "I'm here to help with Gourmet Pizza orders and menu questions. What can I help you with today?",
    "If you're looking to place an order, I'm happy to help. Otherwise, I'll need to let you go.",
    "Thanks for calling Gourmet Pizza. Have a good day.",
    "Hey, are you still there?",
    "Feel free to call back whenever you're ready. Thank you!",
  ];
  for (const line of lines) expect(preview.prompt.split(line)).toHaveLength(2);
  expect(preview.prompt).toContain("Never submit a draft because of silence");
  expect(preview.prompt).toContain("Immediately invoke end_call");
  expect(preview.tools.map((tool: {name:string}) => tool.name).sort()).toEqual(Object.keys(examples).sort());
  for (const tool of preview.tools) {
    expect(tool.type).toBe("webhook");
    expect(tool.follow_redirects).toBe(false);
    expect(tool.api_schema).toMatchObject({
      method:"POST",
      url:"https://pizza-backend-production-56f20c1b.up.railway.app/api/phone/tools/" + tool.name,
      request_headers:{
        "X-Pizza-Key":{secret_id:"PLACEHOLDER_ONLY"},
        "X-Agent-Id":{variable_name:"system__agent_id"},
        "X-Conversation-Id":{variable_name:"system__conversation_id"},
      },
      request_body_schema:{type:"object"},
    });
    if (tool.name === "get_order_summary") {
      expect(tool.api_schema.request_body_schema.properties).toEqual({});
      expect(tool.api_schema.request_body_schema.required).toEqual([]);
    }
  }
});
