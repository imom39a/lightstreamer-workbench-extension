import Ajv from "ajv";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AGENT_TOOLS, type Message } from "../src/agent/protocol";
import type { BrowserChannel } from "../src/agent/browser-channel";
import { createBrowserTools } from "../src/extension/panel/browser-agent-tools";

function fixture() {
  let receive!: (message: Message) => void;
  let disconnect!: () => void;
  const sent: Message[] = [];
  const channel: BrowserChannel = {
    onMessage(callback) { receive = callback; },
    onClose(callback) { disconnect = callback; },
    send(message) { sent.push(message); },
    close() { disconnect(); }
  };
  const tools = createBrowserTools(channel);
  return { tools, sent, channel, receive };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("direct browser tool client", () => {
  it("publishes the full browser catalog and rejects retired pairing tools", async () => {
    const { tools, sent, receive } = fixture();
    const expected = AGENT_TOOLS.map(({ mutation: _mutation, ...tool }) => tool);
    const catalog = tools.listTools();
    expect(catalog).toEqual(expected);
    expect(catalog).toHaveLength(35);
    catalog[0]!.annotations.readOnlyHint = false;
    expect(tools.listTools()[0]!.annotations.readOnlyHint).toBe(true);
    expect(tools.instructions).toContain("list_panel_sessions");
    expect(tools.readContract).toContain("query_evidence");
    expect(tools.investigationPrompt("A new row")).toContain("A new row");
    for (const name of ["confirm_pairing", "get_pairing_requests", "not_a_tool"]) {
      expect(await tools.callTool(name)).toMatchObject({ isError: true });
    }
    expect(await tools.callTool("query_evidence", { panelSessionId: "panel" }))
      .toMatchObject({ isError: true, structuredContent: { error: { code: "SCOPE_REQUIRED" } } });
    expect(await tools.callTool("list_panel_sessions", {}, {} as AbortSignal))
      .toMatchObject({ isError: true, structuredContent: { error: { code: "INVALID_ARGUMENT" } } });
    expect(sent).toEqual([{ role: "agent" }]);
    const pending = tools.callTool("list_panel_sessions");
    const sessions = [{ panelSessionId: "panel" }];
    receive({ id: sent.at(-1)!.id, result: sessions });
    const result = await pending;
    expect(result).toEqual({ content: [{ type: "text", text: JSON.stringify(sessions) }], structuredContent: { items: sessions } });
  });

  it("compiles every browser input with strict draft-07 validation", () => {
    const { tools } = fixture();
    const ajv = new Ajv({ strict: true, strictTypes: false, validateFormats: false });
    for (const tool of tools.listTools()) {
      expect(() => ajv.compile(tool.inputSchema), tool.name).not.toThrow();
    }
  });

  it("rejects non-JSON Draft values before a browser can omit or transform them", async () => {
    const { tools, sent } = fixture();
    const cycle: Record<string, unknown> = {};
    cycle.nested = cycle;
    for (const value of [undefined, NaN, Infinity, new Map(), new ArrayBuffer(128), new Date(), cycle]) {
      const document = { command: "ADD", key: "k", isSnapshot: false, fields: { metadata: { value } } };
      const result = tools.callTool("prepare_local_injection", { panelSessionId: "p", pageEpoch: "e", document });
      expect(sent).toEqual([{ role: "agent" }]);
      expect(await result).toMatchObject({ isError: true, structuredContent: { error: { code: "INVALID_ARGUMENT" } } });
    }
  });

  it("holds arguments stable and reports uncertain delivery for interrupted execution", async () => {
    const { tools, sent, channel } = fixture();
    const args = { panelSessionId: "panel", runId: "run", requestId: "request", action: "step" };
    const controller = new AbortController();
    const pending = tools.callTool("control_scenario", args, controller.signal);
    args.action = "pause";
    controller.abort();
    expect(sent[1]).toMatchObject({ name: "control_scenario", args: { action: "step" } });
    expect(sent[2]).toEqual({ type: "cancel", id: sent[1]!.id });
    expect(await pending).toMatchObject({ isError: true, structuredContent: { error: { code: "DELIVERY_UNKNOWN", automaticRetry: false } } });
    const lost = tools.callTool("get_status", { panelSessionId: "panel" });
    channel.close();
    for (const result of [await lost, await tools.callTool("list_panel_sessions")]) {
      expect(result).toMatchObject({ isError: true, structuredContent: { error: { code: "ACCESS_REVOKED" } } });
    }
    expect(sent).toHaveLength(4);
  });

  it("reserves status capacity, cancels timed-out reads and rejects oversized responses", async () => {
    vi.useFakeTimers();
    const { tools, sent, receive } = fixture();
    const args = { panelSessionId: "panel" };
    const reads = Array.from({ length: 64 }, () => tools.callTool("list_scope", args));
    expect(await tools.callTool("list_scope", args)).toMatchObject({ structuredContent: { error: { code: "REQUEST_CAPACITY" } } });
    const status = tools.callTool("get_status", args);
    receive({ id: sent.at(-1)!.id, result: { value: "x".repeat(4096) } });
    expect(await status).toMatchObject({ structuredContent: { error: { code: "RESULT_BUDGET_EXCEEDED" } } });
    await vi.advanceTimersByTimeAsync(35000);
    expect(sent.filter(message => message.type === "cancel")).toHaveLength(64);
    expect(await Promise.all(reads)).toEqual(Array(64).fill(expect.objectContaining({ isError: true })));
  });
});
