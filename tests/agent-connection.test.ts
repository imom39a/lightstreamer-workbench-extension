import { afterEach, describe, expect, it, vi } from "vitest";
import { createAgentConnection } from "../src/extension/panel/agent-connection";
import type { WorkbenchRuntime } from "../src/extension/panel/workbench-runtime";
import type { AgentRuntime } from "../src/extension/panel/agent-runtime";
import type { BrowserChannel } from "../src/agent/browser-channel";
import * as channels from "../src/extension/panel/browser-agent-channel";
import { createPanelAgentStatus } from "../src/extension/panel/agent-status";

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); vi.restoreAllMocks(); });

function fixture() {
  const agent = { status: () => ({ pageEpoch: "page-1", visible: true }), local: () => ({ draft: null }), scenario: () => null } as unknown as AgentRuntime;
  const unsubscribe = vi.fn();
  const runtime = { agent, subscribe: () => unsubscribe } as unknown as WorkbenchRuntime;
  const inspectedWindow = { tabId: 7, eval: vi.fn((_expression: string, callback: (value: string) => void) => callback("https://fixture.test/app")) };
  vi.stubGlobal("chrome", { devtools: { inspectedWindow } });
  const connect = () => createAgentConnection(runtime, "panel-1", {
    tabId: 7, permission: "read", channel: () => channels.createBrowserAgentChannel(() => () => {})
  });
  return { connect, runtime, agent, inspectedWindow, unsubscribe };
}

function pendingChannel() {
  let read!: (message: Record<string, unknown>) => void;
  let closed!: () => void;
  const channel: BrowserChannel = {
    send: vi.fn(), close: vi.fn(),
    onMessage(callback) { read = callback; },
    onClose(callback) { closed = callback; }
  };
  return { ...channel, receive: (message: Record<string, unknown>) => read(message), lost: () => closed() };
}

describe("per-panel agent grants", () => {
  it("only serves approved history through the private port and never publishes a panel API", async () => {
    const f = fixture();
    const store = createPanelAgentStatus(f.runtime);
    const subscribed = vi.fn();
    const unsubscribe = store.subscribe(subscribed);
    let send!: (packet: object) => void;
    let close!: () => void;
    const postMessage = vi.fn();
    store.attach({ postMessage,
      onMessage: { addListener(listener: typeof send) { send = listener; } },
      onDisconnect: { addListener(listener: typeof close) { close = listener; } }
    } as unknown as chrome.runtime.Port);
    const read = { type: "lsew:history-read", id: "read", grant: "first", name: "get_status", args: { panelSessionId: "first" } };
    const status = (value: string, grant?: string) => send({ type: "lsew:agent-status", status: value, grant });
    try {
      expect(store.getSnapshot()).toBe("off");
      for (const value of ["allowed", "active"]) {
        status(value);
        expect(store.getSnapshot()).toBe(value);
        send(read);
        expect(postMessage).not.toHaveBeenCalled();
      }
      status("shared", "first");
      expect(store.getSnapshot()).toBe("shared");
      expect(Reflect.has(window, "lightstreamerWorkbench")).toBe(false);
      send(read);
      await vi.waitFor(() => expect(postMessage).toHaveBeenCalledOnce());
      const reply = postMessage.mock.calls[0][0];
      expect(reply).toMatchObject({ type: "lsew:history-result", grant: "first", id: "read",
        reply: { structuredContent: { permission: "read", panelSessionId: "first",
          inspectedPage: { chromeTabId: 7, urlWithoutQuery: "https://fixture.test/app" } } } });
      const capabilities = reply.reply.structuredContent.capabilities;
      expect(capabilities).toContain("query_evidence");
      for (const name of ["execute_local_injection", "get_scenario_trace", "get_operation"]) {
        expect(capabilities).not.toContain(name);
      }
      status("active");
      status("shared", "second");
      send(read);
      close();
      expect(store.getSnapshot()).toBe("off");
      expect(subscribed).toHaveBeenCalledTimes(6);
      expect(postMessage).toHaveBeenCalledOnce();
      expect(f.unsubscribe).toHaveBeenCalledTimes(2);
    } finally {
      unsubscribe();
      store.dispose();
    }
  });

  it("times out without granting late access or attempting automatic recovery", async () => {
    vi.useFakeTimers();
    const channel = pendingChannel();
    const factory = vi.spyOn(channels, "createBrowserAgentChannel").mockReturnValue(channel);
    const f = fixture();
    const connection = f.connect();
    try {
      await vi.dynamicImportSettled();
      await vi.advanceTimersByTimeAsync(10000);
      expect(connection.getSnapshot()).toMatchObject({ enabled: false, status: "error", permission: "off" });
      channel.receive({ type: "ready" });
      await vi.advanceTimersByTimeAsync(60000);
      expect(channel.close).toHaveBeenCalledOnce();
      expect(factory).toHaveBeenCalledOnce();
      expect(connection.getSnapshot().permission).toBe("off");
    } finally { connection.dispose(); }
  });

  it("drops delayed replies on loss without forwarding them to the next grant", async () => {
    const first = pendingChannel(), next = pendingChannel();
    vi.spyOn(channels, "createBrowserAgentChannel").mockReturnValueOnce(first).mockReturnValueOnce(next);
    const f = fixture();
    const connection = f.connect();
    try {
      await vi.dynamicImportSettled();
      first.receive({ type: "ready" });
      let release!: (value: unknown) => void;
      f.agent.diagnostics = () => new Promise(resolve => { release = resolve as (value: unknown) => void; });
      first.receive({ id: "old-read", name: "query_diagnostics", args: { panelSessionId: "panel-1" } });
      first.lost();
      connection.connect();
      await vi.dynamicImportSettled();
      next.receive({ type: "ready" });
      release({ observations: [] });
      await new Promise(resolve => setTimeout(resolve, 0));
      for (const channel of [first, next]) expect(channel.send).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
        panelSessionId: "panel-1", permission: "read", tabId: 7, type: "hello"
      }));
    } finally { connection.dispose(); }
  });
});
