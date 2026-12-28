import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, GetPromptRequestSchema, ListPromptsRequestSchema, ListResourcesRequestSchema, ListToolsRequestSchema, ReadResourceRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import metadata from "../../../agent/package.json";
import { AGENT_READ_GUIDANCE, investigationPrompt, WEBSITE_INSTRUCTIONS } from "../guidance";
import { agentToolFailure } from "../tool-result";
import { websiteTools, websiteToolNames } from "../website-tools";
import { createTransport } from "./transport";

const contract = "workbench://guidance/agent-reads";

// Keep discovery available while the browser is closed. Only tool calls cross
// the native boundary and the extension validates each call against live state.
export async function runMcp(directory: string) {
  const channel = createTransport(directory);
  const server = new Server({ name: "lightstreamer-workbench", version: metadata.version }, {
    capabilities: { tools: {}, resources: {}, prompts: {} }, instructions: WEBSITE_INSTRUCTIONS
  });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: websiteTools }));
  server.setRequestHandler(ListResourcesRequestSchema, async () => ({ resources: [{
    uri: contract, name: "workbench-read-contract", title: "Workbench agent read contract",
    description: "Static, bounded guidance for scoped Evidence reads and safe Local Injection reproduction.", mimeType: "text/markdown"
  }] }));
  server.setRequestHandler(ReadResourceRequestSchema, async request => {
    if (request.params.uri !== contract) throw new Error("Unknown Workbench agent resource.");
    return { contents: [{ uri: contract, mimeType: "text/markdown", text: AGENT_READ_GUIDANCE }] };
  });
  server.setRequestHandler(ListPromptsRequestSchema, async () => ({ prompts: [{
    name: "investigate-lightstreamer", title: "Investigate Lightstreamer Evidence",
    description: "Guide a scoped Lightstreamer investigation and, when useful, a reviewed local reproduction.",
    arguments: [{ name: "question", description: "What behavior or Lightstreamer event sequence are you investigating?", required: false }]
  }] }));
  server.setRequestHandler(GetPromptRequestSchema, async request => {
    if (request.params.name !== "investigate-lightstreamer") throw new Error("Unknown Workbench agent prompt.");
    return { description: "Use bounded Workbench Evidence reads and keep application/server conclusions within the captured Evidence.", messages: [{ role: "user", content: { type: "text", text: investigationPrompt(request.params.arguments?.question) } }] };
  });
  server.setRequestHandler(CallToolRequestSchema, async (request, extra) => {
    const { name, arguments: args = {} } = request.params;
    if (!websiteToolNames.has(name)) return agentToolFailure(new Error("UNSUPPORTED_CAPABILITY: Unknown Workbench tool."));
    try { return await channel.call(name, args, extra.signal); }
    catch (error) { return agentToolFailure(error); }
  });
  server.onclose = channel.close;
  process.stdin.once("end", () => void server.close());
  await server.connect(new StdioServerTransport());
}
