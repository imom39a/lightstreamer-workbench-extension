// @vitest-environment node
import { describe, expect, it } from "vitest";
import { checkedBrowserClient } from "./support/browser-agent-client";
import { createAgentRouter, type AgentPeer } from "../src/agent/router";
import type { BrowserChannel } from "../src/agent/browser-channel";

const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).byteLength;

function fixture() {
  const router = createAgentRouter();
  const panelIds = Array.from({ length: 100 }, (_, index) => `panel-${index}-${"s".repeat(96)}`);
  for (const [index, panelSessionId] of panelIds.entries()) {
    const peer: AgentPeer = { send() {}, close() { throw new Error("Panel unexpectedly closed."); } };
    router.join(peer, { role: "panel", protocolVersion: 1, panelSessionId, tabId: index + 1, permission: "read", extensionOrigin: "chrome-extension://fixture" });
  }
  let incoming: (message: Record<string, unknown>) => void = () => {};
  const agentPeer: AgentPeer = { send(message) { if (message.type !== "ready") incoming(message); }, close() { throw new Error("Agent unexpectedly closed."); } };
  const route = router.join(agentPeer, { role: "agent" });
  const channel: BrowserChannel = {
    send(message) { if (message.role !== "agent") route.receive(message); },
    onMessage(callback) { incoming = callback; }, onClose() {}, close() {}
  };
  const client = checkedBrowserClient(channel);
  return { client, router, panelIds };
}

describe("global Workbench list pagination", () => {
  it("pages a large live session list within the response budget", async () => {
    const { client, router, panelIds } = fixture();
    try {
      const name = "list_panel_sessions";
      const legacy = await client.callTool(name, {});
      expect(legacy.isError).toBe(true);
      expect(legacy.structuredContent).toMatchObject({ error: { code: "RESULT_BUDGET_EXCEEDED" } });
      expect(JSON.stringify(legacy)).toContain("offset:0");
      const seen: string[] = [];
      let offset: number | null = 0;
      let pages = 0;
      while (offset !== null) {
        const response = await client.callTool(name, { offset, limit: 100 });
        expect(response.isError).not.toBe(true);
        expect(bytes(response)).toBeLessThanOrEqual(8192);
        const page = response.structuredContent as { items: Record<string, string>[]; total: number; offset: number; nextOffset: number | null };
        expect(page.total).toBe(panelIds.length);
        expect(page.offset).toBe(offset);
        expect(page.items.length).toBeGreaterThan(0);
        seen.push(...page.items.map(item => item.panelSessionId));
        expect(page.nextOffset).toBe(seen.length < panelIds.length ? seen.length : null);
        offset = page.nextOffset;
        expect(++pages).toBeLessThan(panelIds.length + 1);
      }
      expect(pages).toBeGreaterThan(1);
      expect(seen).toEqual(panelIds);
    } finally { router.dispose(); }
  });

  it("keeps the legacy array shape when a global list is small", async () => {
    const router = createAgentRouter();
    let reply: Record<string, unknown> | null = null;
    const peer: AgentPeer = { send(value) { if (value.type !== "ready") reply = value; }, close() {} };
    const route = router.join(peer, { role: "agent" });
    route.receive({ id: "empty", name: "list_panel_sessions", args: {} });
    expect(reply).toMatchObject({ id: "empty", result: [] });
    route.receive({ id: "paged", name: "list_panel_sessions", args: { offset: 0, limit: 10 } });
    expect(reply).toMatchObject({ id: "paged", result: { items: [], total: 0, offset: 0, nextOffset: null } });
    router.dispose();
  });
});
