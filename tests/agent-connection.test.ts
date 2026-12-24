import { afterEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { createAgentConnection } from "../src/extension/panel/agent-connection";
import type { WorkbenchRuntime } from "../src/extension/panel/workbench-runtime";
import type { AgentRuntime } from "../src/extension/panel/agent-runtime";
import type { BrowserChannel } from "../src/agent/browser-channel";
import * as channels from "../src/extension/panel/browser-agent-channel";
import { AgentAccess, AgentAccessStatus } from "../src/extension/panel/react/agent-access";

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); vi.restoreAllMocks(); });

function fixture() {
  const agent = { status: () => ({ pageEpoch: "page-1", visible: true }), local: () => ({ draft: null }), scenario: () => null } as unknown as AgentRuntime;
  const unsubscribe = vi.fn();
  const runtime = { agent, subscribe: () => unsubscribe } as unknown as WorkbenchRuntime;
  const inspectedWindow = { tabId: 7, eval: vi.fn((_expression: string, callback: (value: string) => void) => callback("https://fixture.test/app")) };
  vi.stubGlobal("chrome", { devtools: { inspectedWindow } });
  const connection = createAgentConnection(runtime, "panel-1");
  return { connection, agent, inspectedWindow, unsubscribe };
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
  it("starts Off, grants one session on request and invalidates retained handles on Off and disposal", async () => {
    const f = fixture();
    const exposed = () => Reflect.get(window, "lightstreamerWorkbench");
    try {
      expect(f.connection.getSnapshot()).toMatchObject({ enabled: false, permission: "off", status: "off" });
      expect(exposed()).toBeUndefined();
      f.connection.useBrowserAgent();
      expect(f.connection.getSnapshot()).toMatchObject({ enabled: true, permission: "off", status: "connecting" });
      await vi.waitFor(() => expect(exposed()).toBeDefined());
      const original = exposed();
      f.connection.useBrowserAgent();
      expect(exposed()).toBe(original);
      expect(f.connection.getSnapshot()).toMatchObject({ permission: "local", status: "connected" });
      const sessions = await original.callTool("list_panel_sessions");
      expect(sessions.structuredContent.items).toMatchObject([{ permission: "local", panelSessionId: "panel-1" }]);
      const status = await original.callTool("get_status", {panelSessionId: "panel-1"});
      expect(status.structuredContent.inspectedPage).toEqual({chromeTabId: 7, urlWithoutQuery: "https://fixture.test/app"});
      expect(f.inspectedWindow.eval).toHaveBeenCalledWith("location.origin + location.pathname", expect.any(Function));
      f.connection.disconnect();
      expect(exposed()).toBeUndefined();
      f.connection.useBrowserAgent();
      await vi.waitFor(() => expect(exposed()).toBeDefined());
      expect(await original.callTool("list_panel_sessions")).toMatchObject({isError: true});
      expect(exposed()).not.toBe(original);
    } finally { f.connection.dispose(); }
    f.connection.useBrowserAgent();
    await vi.dynamicImportSettled();
    expect(exposed()).toBeUndefined();
    expect(f.unsubscribe).toHaveBeenCalledOnce();
  });

  it.each(["disconnect", "dispose"] as const)("prevents lazy initialization after immediate %s", async action => {
    const f = fixture();
    try {
      f.connection.useBrowserAgent();
      f.connection[action]();
      await vi.dynamicImportSettled();
      expect(Reflect.has(window, "lightstreamerWorkbench")).toBe(false);
      expect(f.connection.getSnapshot()).toMatchObject({ status: "off", permission: "off" });
    } finally { f.connection.dispose(); }
  });

  it("keeps the header a shortcut and revokes a lost grant until the user explicitly retries", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const first = pendingChannel(), next = pendingChannel();
    const factory = vi.spyOn(channels, "createBrowserAgentChannel").mockReturnValueOnce(first).mockReturnValueOnce(next);
    const f = fixture();
    const mount = document.body.appendChild(document.createElement("div"));
    const root = createRoot(mount);
    const onOpen = vi.fn();
    try {
      await act(async () => root.render(createElement("div", null,
        createElement(AgentAccessStatus, { connection: f.connection, onOpen }),
        createElement(AgentAccess, { connection: f.connection }))));
      const header = mount.querySelector("button")!;
      const control = mount.querySelector<HTMLButtonElement>("details button")!;
      expect(header.textContent).toBe("Agent access Off");
      await act(async () => header.click());
      expect(onOpen).toHaveBeenCalledWith(header);
      expect(factory).not.toHaveBeenCalled();
      await act(async () => { control.click(); await vi.dynamicImportSettled(); });
      expect(header.textContent).toBe("Agent access Waiting");
      expect(f.connection.getSnapshot().permission).toBe("off");
      await act(async () => first.receive({ type: "ready" }));
      expect(header.textContent).toBe("Agent access On");
      header.focus();
      await act(async () => first.lost());
      expect(header.textContent).toBe("Agent access Off");
      expect(document.activeElement).toBe(header);
      expect(control.textContent).toBe("Use browser agent");
      expect(mount.querySelector('[role="status"]')?.textContent).toContain("unavailable");
      expect(factory).toHaveBeenCalledOnce();
      await act(async () => { control.click(); await vi.dynamicImportSettled(); });
      await act(async () => first.receive({ type: "ready" }));
      expect(header.textContent).toBe("Agent access Waiting");
      await act(async () => next.receive({ type: "ready" }));
      expect(header.textContent).toBe("Agent access On");
      await act(async () => control.click());
      expect(header.textContent).toBe("Agent access Off");
      expect(next.close).toHaveBeenCalledOnce();
    } finally { await act(async () => root.unmount()); mount.remove(); f.connection.dispose(); }
  });

  it("times out without granting late access or attempting automatic recovery", async () => {
    vi.useFakeTimers();
    const channel = pendingChannel();
    const factory = vi.spyOn(channels, "createBrowserAgentChannel").mockReturnValue(channel);
    const f = fixture();
    try {
      f.connection.useBrowserAgent();
      await vi.dynamicImportSettled();
      await vi.advanceTimersByTimeAsync(10000);
      expect(f.connection.getSnapshot()).toMatchObject({ enabled: false, status: "error", permission: "off" });
      channel.receive({ type: "ready" });
      await vi.advanceTimersByTimeAsync(60000);
      expect(channel.close).toHaveBeenCalledOnce();
      expect(factory).toHaveBeenCalledOnce();
      expect(f.connection.getSnapshot().permission).toBe("off");
    } finally { f.connection.dispose(); }
  });

  it("drops delayed replies on loss without forwarding them to the next grant", async () => {
    const first = pendingChannel(), next = pendingChannel();
    vi.spyOn(channels, "createBrowserAgentChannel").mockReturnValueOnce(first).mockReturnValueOnce(next);
    const f = fixture();
    try {
      f.connection.useBrowserAgent();
      await vi.dynamicImportSettled();
      first.receive({ type: "ready" });
      let release!: (value: unknown) => void;
      f.agent.diagnostics = () => new Promise(resolve => { release = resolve as (value: unknown) => void; });
      first.receive({ id: "old-read", name: "query_diagnostics", args: { panelSessionId: "panel-1" } });
      first.lost();
      f.connection.useBrowserAgent();
      await vi.dynamicImportSettled();
      next.receive({ type: "ready" });
      release({ observations: [] });
      await new Promise(resolve => setTimeout(resolve, 0));
      for (const channel of [first, next]) expect(channel.send).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
        panelSessionId: "panel-1", permission: "local", tabId: 7, type: "hello"
      }));
    } finally { f.connection.dispose(); }
  });
});
