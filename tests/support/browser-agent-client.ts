import Ajv, { type ValidateFunction } from "ajv";
import type { BrowserChannel } from "../../src/agent/browser-channel";
import { createBrowserTools } from "../../src/extension/panel/browser-agent-tools";

const ajv = new Ajv({ strict: false });
const validators = new Map<string, ValidateFunction>();

/** Validate actual browser replies against the output schema discovered by a browser agent. */
export function checkedBrowserClient(channel: BrowserChannel) {
  const tools = createBrowserTools(channel);
  const catalog = tools.listTools();
  return {
    async callTool(name: string, args: Record<string, unknown>) {
      let validate = validators.get(name);
      if (!validate) {
        const tool = catalog.find(tool => tool.name === name);
        if (!tool) throw new Error(`Missing tool ${name}`);
        validate = ajv.compile(tool.outputSchema);
        validators.set(name, validate);
      }
      const reply = await tools.callTool(name, args);
      if (!validate(reply.structuredContent)) throw new Error(`${name} failed output validation. ${ajv.errorsText(validate.errors)}`);
      return reply;
    }
  };
}
