import { afterEach, describe, expect, it, vi } from "vitest";
import { agentToolResult } from "../src/agent/tool-result";
import { SITE_TOOL_CALL, SITE_TOOL_LIST } from "../src/bridge/site-agent";
import { registerSiteAgents } from "../src/extension/site-agent";
import type { SiteControlsRequest, SiteControlsStatus } from "../src/extension/site-controls";
import { openSiteSession, probeSite } from "../src/extension/site-session";
import type { BrowserTools } from "../src/extension/panel/browser-agent-channel";

vi.mock("../src/extension/site-session", async importOriginal => ({
  ...await importOriginal<typeof import("../src/extension/site-session")>(),
  openSiteSession: vi.fn()
}));

const origin = "https://quotes.example:8181";
const other = "https://quotes.example";
const getURL = (path: string) => "chrome-extension://workbench/" + path;
const popup = { id: "workbench", url: getURL("extension/toolbar/index.html") };
const storageKey = "lsew.agent.allowedOrigins.v2";
const first = { tabId: 1, origin };
const denied = { isError: true, structuredContent: { error: { code: "ACCESS_REVOKED" } } };

function fixture(initial: string[] = []) {
  const documents = [origin, origin, other, origin].map((site, index) =>
    ({ origin: site, documentKey: "document-" + index, urlWithoutQuery: site + "/private" }));
  const tabs = documents.map((_, index) => ({ id: index + 1, active: index === 0, incognito: index === 3 }));
  const storage = { [storageKey]: initial };
  const set = vi.fn(async (next: typeof storage) => { Object.assign(storage, next); });
  const sendMessage = vi.fn(async (tabId: number) => documents[tabId - 1]);
  const badge = vi.fn(async () => {});
  const listeners: Array<(message: unknown, sender: chrome.runtime.MessageSender, respond: (value: unknown) => void) => boolean> = [];
  let remove!: (id: number) => void;
  let receive!: (message: object) => void;
  let lost!: () => void;
  const postMessage = vi.fn();
  const disconnect = vi.fn();
  const connectNative = vi.fn(() => ({
    postMessage, disconnect,
    onMessage: { addListener(listener: typeof receive) { receive = listener; } },
    onDisconnect: { addListener(listener: typeof lost) { lost = listener; } }
  }));
  const native = { connectNative, postMessage, disconnect, send: (packet: object) => receive(packet), lost: () => lost() };
  const removeLegacy = vi.fn(async () => {});
  vi.stubGlobal("chrome", {
    runtime: { onStartup: { addListener: vi.fn() }, connectNative, id: popup.id, getURL, onMessage: { addListener(listener: typeof listeners[number]) { listeners.push(listener); } } },
    tabs: { get: async (id: number) => tabs[id - 1], query: async () => tabs, sendMessage,
      onRemoved: { addListener(listener: typeof remove) { remove = listener; } } },
    storage: { local: { get: async () => storage, set, remove: removeLegacy } },
    action: { setBadgeText: badge }
  });
  const close = vi.fn(async () => {});
  const decide = vi.fn(async () => {});
  const call = vi.fn(async () => agentToolResult({ ok: true }));
  vi.mocked(openSiteSession).mockImplementation(async () => ({
    panelSessionId: crypto.randomUUID(), close, call, decide, review: () => undefined
  }));
  registerSiteAgents();
  const api = (globalThis as typeof globalThis & { lightstreamerWorkbench: BrowserTools }).lightstreamerWorkbench;
  function send<T>(message: unknown, sender: chrome.runtime.MessageSender) {
    return new Promise<T | undefined>(resolve => {
      if (!listeners.some(listener => listener(message, sender, value => resolve(value as T)))) resolve(undefined);
    });
  }
  function control(action: SiteControlsRequest["action"], overrides: Partial<SiteControlsRequest> = {}, sender: chrome.runtime.MessageSender = popup) {
    return send<SiteControlsStatus>({ type: "lsew:site-controls", ...first, action, ...overrides }, sender);
  }
  const sender: chrome.runtime.MessageSender = { id: chrome.runtime.id, tab: tabs[0] as chrome.tabs.Tab,
    frameId: 0, documentId: "chrome-document", documentLifecycle: "active", origin, url: origin + "/app" };
  const documentKey = documents[0].documentKey;
  function tabTool(name: string, args: Record<string, unknown> = {}, overrides: chrome.runtime.MessageSender = {}) {
    return send<Awaited<ReturnType<BrowserTools["callTool"]>>>({ type: SITE_TOOL_CALL, documentKey, name, args }, { ...sender, ...overrides });
  }
  const tabCatalog = (source = sender) => send<unknown[]>({ type: SITE_TOOL_LIST, documentKey }, source);
  return { native, removeLegacy, api, tool: api.callTool, tabTool, tabCatalog, sender, control, storage, set, sendMessage, documents, tabs, badge, remove, close, call, decide };
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, "lightstreamerWorkbench");
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("toolbar-authorized browser sessions", () => {
  it("requires fresh consent for the companion and rejects all native approval and grant commands", async () => {
    const { native, removeLegacy, control, storage, call, decide, close } = fixture();
    Object.assign(storage, { "lsew.agent.allowedOrigins": [origin] });
    expect(await control("status", { reconnect: true })).toMatchObject({ authorized: false });
    expect(removeLegacy).toHaveBeenCalledWith("lsew.agent.allowedOrigins");
    expect(native.connectNative).not.toHaveBeenCalled();
    expect(await control("allow")).toMatchObject({ companion: "connecting" });
    expect(native.connectNative).toHaveBeenCalledWith("com.lightstreamer.workbench");
    native.send({ type: "ready" });
    expect(await control("status", { reconnect: true })).toMatchObject({ companion: "connected" });
    expect(native.connectNative).toHaveBeenCalledOnce();
    expect(openSiteSession).not.toHaveBeenCalled();
    const invoke = async (name: string, args: object) => {
      const id = crypto.randomUUID();
      const response = new Promise<{ reply: ReturnType<typeof agentToolResult> }>(resolve => native.postMessage.mockImplementationOnce(resolve));
      native.send({ type: "call", id, name, args });
      const result = await response;
      expect(result).toMatchObject({ type: "result", id });
      return result.reply;
    };
    expect(await invoke("list_authorized_tabs", {})).toEqual(agentToolResult([first, { tabId: 2, origin }]));
    const { panelSessionId } = (await invoke("start_session", first)).structuredContent;
    expect(panelSessionId).toBeTruthy();
    for (const name of ["allow", "approve", "discard", "revoke", "eval"]) {
      expect(await invoke(name, { panelSessionId })).toMatchObject(denied);
    }
    expect(call).not.toHaveBeenCalled();
    expect(decide).not.toHaveBeenCalled();
    expect(await invoke("get_status", { panelSessionId })).toEqual(agentToolResult({ ok: true }));
    expect(await control("revoke")).toMatchObject({ authorized: false });
    expect(native.disconnect).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
    native.send({ type: "call", id: "late", name: "start_session", args: first });
    expect(openSiteSession).toHaveBeenCalledOnce();
  });

  it("uses a distinct Edge host even when both browsers have the same extension ID", async () => {
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0" });
    const { control, native } = fixture();
    await control("allow");
    expect(native.connectNative).toHaveBeenCalledWith("com.lightstreamer.workbench.edge");
  });

  it("cancels native requests and retries a missing host only on explicit popup reopen", async () => {
    const { native, control, tool } = fixture([origin]);
    const { panelSessionId } = (await tool("start_session", first)).structuredContent as { panelSessionId: string };
    native.send({ type: "ready" });
    native.send({ type: "call", id: "1", name: "get_status", args: { panelSessionId } });
    native.send({ type: "cancel", id: "1" });
    native.send({ type: "call", id: "2", name: "get_status", args: { panelSessionId } });
    native.lost();
    expect(await control("status")).toMatchObject({ companion: "unavailable", sessionId: panelSessionId });
    expect(native.postMessage).not.toHaveBeenCalled();
    expect(native.connectNative).toHaveBeenCalledOnce();
    await control("status", { reconnect: true });
    expect(native.connectNative).toHaveBeenCalledTimes(2);
    native.send({ type: "ready" });
    expect(await control("status")).toMatchObject({ companion: "connected" });
  });

  it("repairs only on an explicit toolbar open and pins recovery to that top-level document", async () => {
    const { tabs, control, sendMessage, tool, documents, set } = fixture([origin]);
    Object.assign(tabs[0], { url: origin + "/app" });
    const executeScript = vi.fn().mockResolvedValueOnce([{ frameId: 0, documentId: "current", result: origin }])
      .mockResolvedValue([]);
    vi.stubGlobal("chrome", { ...chrome, scripting: { executeScript } });
    sendMessage.mockRejectedValue(new Error("Missing content script"));
    expect(await control("status")).toMatchObject({ origin: null });
    await tool("list_authorized_tabs");
    await tool("start_session", first);
    expect(executeScript).not.toHaveBeenCalled();
    sendMessage.mockRejectedValueOnce(new Error("Invalidated")).mockResolvedValueOnce(documents[0]);
    expect(await control("status", { reconnect: true })).toMatchObject({ origin, authorized: true });
    expect(executeScript).toHaveBeenCalledTimes(3);
    expect(executeScript.mock.calls[0][0]).toMatchObject({ target: { tabId: 1, frameIds: [0] }, world: "ISOLATED" });
    for (const [injection] of executeScript.mock.calls.slice(1)) {
      expect(injection.target).toEqual({ tabId: 1, documentIds: ["current"] });
    }
    expect(sendMessage).toHaveBeenLastCalledWith(1, expect.anything(), { documentId: "current" });
    expect(openSiteSession).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });

  it("does not replace a healthy bridge or repair a restricted, inactive or changed document", async () => {
    const { tabs, control, sendMessage } = fixture();
    Object.assign(tabs[0], { url: origin + "/app" });
    const executeScript = vi.fn();
    vi.stubGlobal("chrome", { ...chrome, scripting: { executeScript } });
    const open = () => control("status", { reconnect: true });
    expect(await open()).toMatchObject({ origin, authorized: false });
    sendMessage.mockRejectedValue(new Error("Detached"));
    for (const changes of [{ active: false }, { incognito: true }, { url: "chrome://extensions" }]) {
      Object.assign(tabs[0], { active: true, incognito: false, url: origin }, changes);
      expect(await open()).toMatchObject({ origin: null, authorized: false });
    }
    expect(executeScript).not.toHaveBeenCalled();
    Object.assign(tabs[0], { url: origin + "/app" });
    for (const frame of [{ frameId: 1, documentId: "child", result: origin },
      { frameId: 0, result: origin }, { frameId: 0, documentId: "new", result: other }]) {
      executeScript.mockResolvedValueOnce([frame]);
      expect(await open()).toMatchObject({ origin: null, authorized: false });
    }
    expect(executeScript).toHaveBeenCalledTimes(3);
  });


  it("accepts tool requests only from the extension's live, regular top-level document", async () => {
    const { api, tabTool, tabCatalog, sender, documents } = fixture([origin, other]);
    const invalid: chrome.runtime.MessageSender[] = [
      { id: "another-extension" }, { tab: undefined }, { tab: { ...sender.tab!, incognito: true } },
      { frameId: 1 }, { documentId: "" }, { documentLifecycle: "cached" },
      { origin: other }, { url: other + "/app" }, { origin: other, url: other + "/app" }
    ];
    for (const overrides of invalid) {
      expect(await tabTool("list_authorized_tabs", {}, overrides)).toMatchObject(denied);
      expect(await tabCatalog({ ...sender, ...overrides })).toEqual([]);
    }
    expect(await tabCatalog()).toEqual(api.listTools());
    documents[0].documentKey = "replacement";
    expect(await tabCatalog()).toEqual([]);
    expect(await tabTool("start_session", first)).toMatchObject(denied);
    expect(openSiteSession).not.toHaveBeenCalled();
  });

  it("limits discovery, start, reads and stop to the granted calling tab, even across same-origin sessions", async () => {
    const { tabTool, tool, sender, control, call, close, decide } = fixture([other]);
    const lists = ["list_authorized_tabs", "list_sessions", "list_panel_sessions"];
    for (const name of lists) expect(await tabTool(name)).toEqual(agentToolResult([]));
    expect(await tabTool("start_session", first)).toMatchObject(denied);
    expect(await control("allow")).toMatchObject({ authorized: true });
    const sibling = { tabId: 2, origin };
    const foreign = (await tool("start_session", sibling)).structuredContent;
    const foreignId = { panelSessionId: (foreign as { panelSessionId: string }).panelSessionId };
    expect(await tabTool("list_authorized_tabs")).toEqual(agentToolResult([first]));
    expect(await tabTool("start_session", sibling)).toMatchObject(denied);
    expect(await tabTool("start_session", { ...first, origin: other })).toMatchObject(denied);
    for (const name of ["get_status", "stop_session"]) expect(await tabTool(name, foreignId)).toMatchObject(denied);
    expect(call).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
    const session = (await tabTool("start_session", first))!.structuredContent;
    expect(session).toMatchObject({ ...first, panelSessionId: expect.any(String) });
    for (const name of lists.slice(1)) expect(await tabTool(name)).toEqual(agentToolResult([session]));
    const own = { panelSessionId: (session as { panelSessionId: string }).panelSessionId };
    expect(await tabTool("get_status", own)).toEqual(agentToolResult({ ok: true }));
    expect(await control("approve", own, sender)).toBeUndefined();
    expect(decide).not.toHaveBeenCalled();
    expect(await tabTool("stop_session", own)).toMatchObject({ structuredContent: { ...own, stopped: true } });
    expect(close).toHaveBeenCalledOnce();
    expect(await tabTool("get_status", own)).toMatchObject(denied);
    expect((await tool("list_sessions")).structuredContent).toEqual({ items: [foreign] });
    await control("revoke");
    expect(await tabTool("list_authorized_tabs")).toEqual(agentToolResult([]));
    expect(await tabTool("start_session", first)).toMatchObject(denied);
  });

  it("requires the packaged toolbar in the active regular tab, never an agent, website or extension tab", async () => {
    const { tool, api, control, storage } = fixture();
    const catalog = api.listTools();
    expect(catalog).toHaveLength(39);
    expect(new TextEncoder().encode(JSON.stringify(catalog)).byteLength).toBeLessThanOrEqual(160 * 1024);
    expect(catalog.map(item => item.name).filter(name => /approve|pairing/.test(name))).toEqual([]);
    for (const sender of [{ ...popup, id: "other" }, { ...popup, url: origin }, { ...popup, tab: {} as chrome.tabs.Tab }]) {
      expect(await control("allow", {}, sender)).toBeUndefined();
    }
    expect(await control("allow", { tabId: 2 })).toHaveProperty("error");
    expect(await control("allow", { origin: other })).toHaveProperty("error");
    expect(await tool("allow", first)).toMatchObject(denied);
    expect(await tool("start_session", first)).toMatchObject(denied);
    expect(storage[storageKey]).toEqual([]);
    expect(await control("allow")).toMatchObject({ authorized: true });
    expect(storage[storageKey]).toEqual([origin]);
    expect(openSiteSession).not.toHaveBeenCalled();
    expect((await tool("list_authorized_tabs")).structuredContent).toStrictEqual({ items: [first, { tabId: 2, origin }] });
    expect(await tool("start_session", { tabId: 3, origin })).toMatchObject(denied);
    expect(await tool("start_session", { tabId: 4, origin })).toMatchObject(denied);
  });

  it("shares concurrent starts and revokes all matching sessions while keeping other origins independent", async () => {
    const { control, tool, storage, close, badge, call } = fixture([origin, other]);
    const [a, b] = await Promise.all([tool("start_session", first), tool("start_session", first)]);
    expect(a).toEqual(b);
    expect(openSiteSession).toHaveBeenCalledOnce();
    expect(badge).toHaveBeenCalledWith({ tabId: 1, text: "ON" });
    const id = (a.structuredContent as { panelSessionId: string }).panelSessionId;
    await tool("start_session", { tabId: 2, origin });
    await tool("start_session", { tabId: 3, origin: other });
    expect((await tool("list_sessions", { limit: 1 })).structuredContent).toMatchObject({ total: 3, nextOffset: 1 });
    expect(await control("revoke")).toMatchObject({ authorized: false });
    expect(storage[storageKey]).toEqual([other]);
    expect(close).toHaveBeenCalledTimes(2);
    expect(badge).toHaveBeenCalledWith({ tabId: 1, text: "" });
    expect((await tool("list_sessions")).structuredContent).toMatchObject({ items: [{ origin: other }] });
    expect(await tool("get_status", { panelSessionId: id })).toMatchObject(denied);
    expect(call).not.toHaveBeenCalled();
  });

  it("blocks starts after a storage failure and leaves the stored permission visible for retry", async () => {
    const { control, tool, set, storage } = fixture([origin]);
    set.mockRejectedValueOnce(new Error("unavailable"));
    expect(await control("revoke")).toHaveProperty("error");
    expect(await control("status")).toMatchObject({ sites: [origin], error: expect.stringContaining("Retry revocation") });
    expect(await tool("start_session", first)).toMatchObject(denied);
    expect(await control("revoke")).toMatchObject({ sites: [] });
    expect(storage[storageKey]).toEqual([]);
  });

  it("rejects stale toolbar decisions, document replacements, closed tabs and delayed disconnects", async () => {
    const { control, tool, documents, remove, close, decide } = fixture([origin]);
    const initial = await tool("start_session", first);
    const { panelSessionId } = initial.structuredContent as { panelSessionId: string };
    const [, signal, lost] = vi.mocked(openSiteSession).mock.calls[0];
    documents[0].documentKey = "next";
    expect(await control("approve", { panelSessionId })).toHaveProperty("error");
    expect(decide).not.toHaveBeenCalled();
    expect(await tool("start_session", first)).toMatchObject({ isError: true });
    expect(signal.aborted).toBe(true);
    expect((await tool("start_session", first)).isError).toBeUndefined();
    lost();
    expect(close).toHaveBeenCalledOnce();
    remove(1);
    expect(close).toHaveBeenCalledTimes(2);
    expect((await tool("list_sessions")).structuredContent).toEqual({ items: [] });
  });

  it("disconnects an unresponsive native host without polling it again", async () => {
    vi.useFakeTimers();
    const { control, native } = fixture([origin]);
    expect(await control("status")).toMatchObject({ companion: "connecting" });
    await vi.advanceTimersByTimeAsync(10000);
    expect(await control("status")).toMatchObject({ authorized: true, companion: "unavailable" });
    expect(native.disconnect).toHaveBeenCalledOnce();
    expect(native.connectNative).toHaveBeenCalledOnce();
  });

  it("bounds a suspended tab and validates discovery arguments before probing", async () => {
    vi.useFakeTimers();
    const { sendMessage, tool, native } = fixture([origin]);
    expect(await tool("list_authorized_tabs", { extra: true })).toMatchObject({ isError: true });
    expect(sendMessage).not.toHaveBeenCalled();
    native.send({ type: "ready" });
    sendMessage.mockImplementationOnce(() => new Promise(() => {}));
    const stalled = probeSite(1);
    await vi.advanceTimersByTimeAsync(1500);
    expect(await stalled).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
});
