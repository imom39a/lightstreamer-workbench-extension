import { afterEach, describe, expect, it, vi } from "vitest";
import { AGENT_PROTOCOL_VERSION, type Message } from "../src/agent/protocol";
import { createBrowserAgentChannel } from "../src/extension/panel/browser-agent-channel";
import type { createBrowserTools } from "../src/extension/panel/browser-agent-tools";

const hello = { type: "hello", role: "panel", protocolVersion: AGENT_PROTOCOL_VERSION, panelSessionId: "panel-1", tabId: 3, permission: "read" };
const api = () => (window as Window & { lightstreamerWorkbench?: ReturnType<typeof createBrowserTools> }).lightstreamerWorkbench;

function fixture() {
  let tools: ReturnType<typeof createBrowserTools> | undefined;
  const channel = createBrowserAgentChannel(value => { tools = value; return () => { tools = undefined; }; });
  const receive = vi.fn<(message: Message) => void>();
  const closed = vi.fn();
  channel.onMessage(receive);
  channel.onClose(closed);
  expect(api()).toBeUndefined();
  channel.send(hello);
  expect(receive).toHaveBeenCalledWith({ type: "ready" });
  expect(api()).toBeUndefined();
  return { channel, receive, closed, tools: tools! };
}

afterEach(() => { Reflect.deleteProperty(window, "lightstreamerWorkbench"); });

describe("private browser tools for one session", () => {
  it("routes only this Panel Session with the panel's grant and isolates replies from the caller", async () => {
    const { channel, receive, tools } = fixture();
    try {
      const { structuredContent } = await tools.callTool("list_panel_sessions");
      expect(structuredContent).toEqual({ items: [expect.objectContaining({
        panelSessionId: "panel-1", tabId: 3, permission: "read", extensionOrigin: location.origin
      })] });
      const other = await tools.callTool("get_status", { panelSessionId: "elsewhere" });
      expect(other).toMatchObject({ isError: true, structuredContent: { error: { code: "ACCESS_REVOKED" } } });
      expect(receive).toHaveBeenCalledTimes(1);
      const reply = tools.callTool("get_status", { panelSessionId: "panel-1" });
      const request = receive.mock.lastCall![0];
      expect(request).toMatchObject({ name: "get_status", agentConnectionId: expect.any(String) });
      const panelData = { permission: "read", omitted: undefined, nested: { value: 1 } };
      channel.send({ id: request.id, result: panelData });
      const output = (await reply).structuredContent;
      expect(output).toStrictEqual({ permission: "read", nested: { value: 1 } });
      expect(output).not.toBe(panelData);
    } finally { channel.close(); }
  });

  it("cancels pending reads on Off and revokes retained handles across reconnection", async () => {
    const { channel, receive, tools, closed } = fixture();
    const reply = tools.callTool("get_status", { panelSessionId: "panel-1" });
    const id = receive.mock.lastCall![0].id;
    channel.close();
    channel.close();
    expect(closed).toHaveBeenCalledOnce();
    expect(receive).toHaveBeenLastCalledWith({ type: "cancel", id });
    expect(await reply).toMatchObject({ isError: true });
    expect(api()).toBeUndefined();
    const next = fixture();
    try {
      expect(await tools.callTool("list_panel_sessions")).toMatchObject({ isError: true });
      expect((await next.tools.callTool("list_panel_sessions")).isError).toBeUndefined();
    } finally { next.channel.close(); }
  });
});
