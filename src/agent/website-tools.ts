import { AGENT_TOOLS } from "./protocol";

export const panelTools = AGENT_TOOLS.map(({ mutation: _mutation, ...tool }) => tool);

const listOptions = {
  offset: { type: "integer", minimum: 0, maximum: 100000 },
  limit: { type: "integer", minimum: 1, maximum: 100 },
  maxBytes: { type: "integer", minimum: 4096, maximum: 65536 }
};
function lifecycleTool(name: string, description: string, properties: object, required: string[] = []) {
  const readOnlyHint = name.startsWith("list_");
  return { name, description, inputSchema: { type: "object", properties, required, additionalProperties: false },
    annotations: { readOnlyHint, destructiveHint: name === "stop_session", idempotentHint: readOnlyHint, openWorldHint: false } };
}
const lifecycle = [
  lifecycleTool("list_authorized_tabs", "List open website tabs authorized through the Workbench toolbar.", listOptions),
  lifecycleTool("start_session", "Start Capture in one authorized tab or return its existing session.",
    { tabId: { type: "integer", minimum: 0 }, origin: { type: "string" } }, ["tabId", "origin"]),
  lifecycleTool("list_sessions", "List running website sessions in this browser.", listOptions),
  lifecycleTool("stop_session", "End one session and release its temporary Evidence. Website authorization stays in effect.",
    { panelSessionId: { type: "string" } }, ["panelSessionId"])
];

// Both the worker and the standalone stdio server advertise this exact catalog.
export const websiteTools = [...lifecycle, ...panelTools];
export const websiteToolNames = new Set(websiteTools.map(tool => tool.name));
