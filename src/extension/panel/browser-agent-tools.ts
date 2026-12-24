import { copyArguments } from "../../bridge/tool-arguments";
import { AGENT_INSTRUCTIONS, AGENT_READ_GUIDANCE, investigationPrompt } from "../../agent/guidance";
import type { BrowserChannel } from "../../agent/browser-channel";
import { AGENT_TOOLS } from "../../agent/protocol";
import { createAgentToolClient } from "../../agent/tool-client";
import { agentToolFailure } from "../../agent/tool-result";

const browserTools = AGENT_TOOLS.map(({ mutation: _mutation, ...tool }) => tool);

export const browserDiscovery = Object.freeze({
  listTools: () => structuredClone(browserTools),
  instructions: AGENT_INSTRUCTIONS,
  readContract: AGENT_READ_GUIDANCE,
  investigationPrompt
});

export function createBrowserTools(channel: BrowserChannel) {
  const client = createAgentToolClient(channel);
  return Object.freeze({
    ...browserDiscovery,
    async callTool(name: string, args: Record<string, unknown> = {}, signal?: AbortSignal) {
      if (!browserTools.some(tool => tool.name === name)) return agentToolFailure(new Error("UNSUPPORTED_CAPABILITY: Unknown browser tool."));
      if (signal !== undefined && !(signal instanceof AbortSignal)) return agentToolFailure(new Error("INVALID_ARGUMENT: Expected an AbortSignal."));
      // Keep caller-owned objects separate from validated arguments and receipts.
      let input: Record<string, unknown>;
      try { input = copyArguments(args); }
      catch { return agentToolFailure(new Error("INVALID_ARGUMENT: Expected JSON arguments.")); }
      return client.callTool(name, input, signal);
    }
  });
}
