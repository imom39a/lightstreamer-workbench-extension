import { WEBSITE_INSTRUCTIONS } from "../agent/guidance";
import { websiteTools, websiteToolNames } from "../agent/website-tools";
import { globalListResult } from "../agent/router";
import { validateAgentCall } from "../agent/protocol";
import { agentToolFailure, agentToolResult } from "../agent/tool-result";
import { SITE_TOOL_CALL, SITE_TOOL_LIST } from "../bridge/site-agent";
import { copyArguments } from "../bridge/tool-arguments";
import { createPanelHistory } from "./panel-history";
import { nativeAgent } from "./native-agent";
import { browserDiscovery } from "./panel/browser-agent-tools";
import type { SiteControlsRequest, SiteControlsStatus } from "./site-controls";
import { openSiteSession, probeSite, reconnectSite, type SiteSession, type SiteTarget } from "./site-session";

// Earlier authorizations covered only the direct browser API.
const LEGACY_KEY = "lsew.agent.allowedOrigins";
const STORAGE_KEY = "lsew.agent.allowedOrigins.v2";
const unavailable = () => new Error("ACCESS_REVOKED: No authorized session for this document.");
type Owner = {
  target: SiteTarget;
  controller: AbortController;
  ready: Promise<SiteSession>;
  session?: SiteSession;
  connectionId: string;
};

// Content-script requests never supply their own authority. Chrome provides
// the top-level sender and we probe the active document again on each call.
function senderTarget(sender: chrome.runtime.MessageSender, documentKey: unknown): SiteTarget {
  const tabId = sender.tab?.id;
  const origin = sender.origin;
  if (sender.id !== chrome.runtime.id || !chrome.runtime.getURL("").startsWith("chrome-extension://") ||
      sender.frameId !== 0 || !sender.documentId || sender.documentLifecycle !== "active" ||
      sender.tab?.incognito !== false || tabId === undefined || !Number.isSafeInteger(tabId) || tabId < 0 ||
      !origin || !sender.url || !/^https?:\/\//.test(sender.url) || new URL(sender.url).origin !== origin ||
      typeof documentKey !== "string" || !documentKey) throw unavailable();
  return { tabId, origin, documentKey };
}

function ownsDocument(owner: Owner, target: SiteTarget) {
  return owner.target.tabId === target.tabId && owner.target.origin === target.origin &&
    owner.target.documentKey === target.documentKey;
}

const listTools = () => structuredClone(websiteTools);

export function registerSiteAgents() {
  const owners = new Map<number, Owner>();
  const allowed = new Set<string>();
  const revoking = new Set<string>();
  const canStart = (origin: string) => allowed.has(origin) && !revoking.has(origin);
  const history = createPanelHistory(canStart, tabId => {
    const owner = owners.get(tabId);
    return owner?.session ? { target: owner.target, sessionId: owner.session.panelSessionId } : undefined;
  });
  const companion = nativeAgent(callTool);
  const initialized = chrome.storage.local.get([STORAGE_KEY, LEGACY_KEY]).then(record => {
    if (LEGACY_KEY in record) void chrome.storage.local.remove(LEGACY_KEY).catch(() => {});
    const origins: unknown = record[STORAGE_KEY];
    if (Array.isArray(origins)) for (const origin of origins) if (typeof origin === "string") allowed.add(origin);
    companion.sync(allowed.size > 0);
    history.refreshOthers();
  });
  // Wake the worker on profile startup even before a tab or popup sends
  // its first message. Existing grants reconnect the host without Capture.
  chrome.runtime.onStartup.addListener(() => { void initialized.then(() => companion.sync(allowed.size > 0)); });
  // A background restart discards all live sessions. A tab badge can outlive it.
  void initialized.then(() => allowed.size ? chrome.tabs.query({}) : []).then(tabs => {
    for (const tab of tabs) if (tab.id !== undefined && !tab.incognito && !owners.has(tab.id)) badge(tab.id, "");
  }).catch(() => {});
  function badge(tabId: number, text: string) {
    void chrome.action.setBadgeText({ tabId, text }).catch(() => { /* Tab closed. */ });
  }
  function ownerOf(panelSessionId: unknown) {
    return typeof panelSessionId === "string"
      ? [...owners.values()].find(entry => entry.session?.panelSessionId === panelSessionId) : undefined;
  }
  function summary(owner: Owner) {
    return { panelSessionId: owner.session!.panelSessionId, tabId: owner.target.tabId, origin: owner.target.origin,
      connectionId: owner.connectionId, extensionOrigin: location.origin, permission: "local" };
  }
  async function stop(tabId: number, expected = owners.get(tabId)) {
    if (!expected || owners.get(tabId) !== expected) return;
    owners.delete(tabId);
    history.update(tabId, expected.target);
    void history.refresh(tabId);
    expected.controller.abort();
    badge(tabId, "");
    const session = expected.session ?? await expected.ready.catch(() => undefined);
    await session?.close();
  }
  async function start(tabId: number, origin: string, expectedKey?: string, signal?: AbortSignal) {
    if (!canStart(origin)) throw unavailable();
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!tab || tab.incognito) throw unavailable();
    const target = await probeSite(tabId, expectedKey);
    if (signal?.aborted) throw new Error("QUERY_CANCELLED: Cancelled.");
    if (!target || origin !== target.origin || !canStart(origin)) throw unavailable();
    let owner = owners.get(tabId);
    if (owner && owner.target.documentKey !== target.documentKey) {
      await stop(tabId, owner);
      throw new Error("TARGET_CHANGED: The document changed. Check authorized tabs again.");
    }
    if (!owner) {
      const controller = new AbortController();
      const ready = openSiteSession(target, controller.signal, () => { void stop(tabId, owner); });
      owner = { target, controller, ready, connectionId: crypto.randomUUID() };
      owners.set(tabId, owner);
    }
    try {
      const session = await owner.ready;
      if (owners.get(tabId) !== owner || !canStart(origin)) throw unavailable();
      owner.session = session;
      history.update(tabId, target);
      badge(tabId, "ON");
      return summary(owner);
    } catch (error) {
      await stop(tabId, owner);
      throw error;
    }
  }

  async function verifyDocument(scope: SiteTarget) {
    if (!canStart(scope.origin)) throw unavailable();
    const doc = await probeSite(scope.tabId, scope.documentKey);
    if (doc?.origin !== scope.origin || !canStart(scope.origin)) throw unavailable();
  }

  async function discover(name: string, args: Record<string, unknown>, scope?: SiteTarget) {
    validateAgentCall("list_panel_sessions", args);
    if (scope) {
      if (!canStart(scope.origin)) return [];
      await verifyDocument(scope);
      if (name === "list_authorized_tabs") return [{ tabId: scope.tabId, origin: scope.origin }];
      const owner = owners.get(scope.tabId);
      return owner?.session && ownsDocument(owner, scope) ? [summary(owner)] : [];
    }
    if (name !== "list_authorized_tabs") {
      const sites = [...owners.values()].filter(entry => entry.session && canStart(entry.target.origin)).map(summary);
      return name === "list_panel_sessions" ? [...sites, ...history.list()] : sites;
    }
    const tabs = allowed.size ? await chrome.tabs.query({}) : [];
    const documents = await Promise.all(tabs.filter(tab => !tab.incognito && tab.id !== undefined).map(tab => probeSite(tab.id!)));
    return documents.flatMap(doc => doc && canStart(doc.origin) ? [{ tabId: doc.tabId, origin: doc.origin }] : []);
  }

  async function callTool(name: string, input: Record<string, unknown> = {}, signal?: AbortSignal, scope?: SiteTarget) {
    try {
      if (signal !== undefined && !(signal instanceof AbortSignal)) throw new Error("INVALID_ARGUMENT: Expected an AbortSignal.");
      if (!websiteToolNames.has(name)) throw unavailable();
      const args = copyArguments(input);
      if (!args || typeof args !== "object" || Array.isArray(args)) throw new Error("INVALID_ARGUMENT: Expected JSON arguments.");
      await initialized;
      if (signal?.aborted) throw new Error("QUERY_CANCELLED: Cancelled.");
      if (name === "list_authorized_tabs" || name === "list_sessions" || name === "list_panel_sessions") {
        const version = name === "list_authorized_tabs" && (args.offset !== undefined || args.limit !== undefined)
          ? chrome.runtime.getManifest().version : undefined;
        return agentToolResult(globalListResult(name, await discover(name, args, scope), args, version));
      }
      if (name === "start_session") {
        if (scope && (args.tabId !== scope.tabId || args.origin !== scope.origin)) throw unavailable();
        if (!Number.isSafeInteger(args.tabId) || Number(args.tabId) < 0 || typeof args.origin !== "string" ||
            Object.keys(args).length !== 2) throw new Error("INVALID_ARGUMENT: Supply the exact tabId and origin.");
        return agentToolResult(await start(Number(args.tabId), args.origin, scope?.documentKey, signal));
      }
      if (scope) await verifyDocument(scope);
      const owner = scope ? owners.get(scope.tabId) : ownerOf(args.panelSessionId);
      if (!scope && !owner) return await history.call(name, args, signal);
      if (!owner?.session || owner.session.panelSessionId !== args.panelSessionId ||
          (scope && !ownsDocument(owner, scope))) throw unavailable();
      if (name === "stop_session") {
        if (Object.keys(args).length !== 1) throw new Error("INVALID_ARGUMENT: Supply only panelSessionId.");
        await stop(owner.target.tabId, owner);
        return agentToolResult({ stopped: true, panelSessionId: args.panelSessionId });
      }
      return await owner.session.call(name, args, signal);
    } catch (error) { return agentToolFailure(error, "INVALID_ARGUMENT"); }
  }

  async function tabRequest(request: { type: string; documentKey: unknown; name: string; args: Record<string, unknown> },
                            sender: chrome.runtime.MessageSender) {
    const scope = senderTarget(sender, request.documentKey);
    if (request.type === SITE_TOOL_LIST) {
      await initialized;
      if (!canStart(scope.origin)) return [];
      await verifyDocument(scope);
      return listTools();
    }
    if (typeof request.name !== "string") throw unavailable();
    return callTool(request.name, request.args, undefined, scope);
  }

  async function controls(request: SiteControlsRequest): Promise<SiteControlsStatus> {
    await initialized;
    const { tabId, action, origin } = request;
    if (action === "revoke" && origin && allowed.has(origin)) {
      // Block starts before awaiting any message or storage operation. Keep a
      // failed deletion visible so the user can retry it before a restart.
      revoking.add(origin);
      history.refreshOthers();
      const closing = [...owners.values()].filter(entry => entry.target.origin === origin).map(entry => stop(entry.target.tabId, entry));
      await chrome.storage.local.set({ [STORAGE_KEY]: [...allowed].filter(site => site !== origin) });
      allowed.delete(origin);
      revoking.delete(origin);
      companion.sync(allowed.size > 0);
      await Promise.all(closing);
    }
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    let current = tab?.active && !tab.incognito ? await probeSite(tabId) : null;
    if (action === "status" && request.reconnect === true) {
      companion.sync(allowed.size > 0);
      if (!current && tab) current = await reconnectSite(tab);
    }
    if (action !== "status" && action !== "revoke") {
      if (!current || current.origin !== origin) throw new Error("The active website changed. Reopen Workbench.");
      if (action === "allow") {
        await chrome.storage.local.set({ [STORAGE_KEY]: [...new Set([...allowed, origin])] });
        allowed.add(origin);
        companion.sync(true);
        history.refreshOthers(tabId);
      } else {
        const owner = ownerOf(request.panelSessionId);
        if (!owner?.session || owner.target.tabId !== tabId || owner.target.documentKey !== current.documentKey) throw unavailable();
        if (action === "stop") await stop(tabId, owner);
        else if (action === "share-history") history.decide(request, current);
        else if (action === "approve" || action === "discard") await owner.session.decide(request);
        else throw unavailable();
      }
    }
    const owner = owners.get(tabId);
    const session = owner && owner.target.documentKey === current?.documentKey ? owner.session : undefined;
    const share = current ? history.update(tabId, current) : undefined;
    return { origin: current?.origin ?? null, authorized: !!current && allowed.has(current.origin),
      ...(share ? { history: share } : {}),
      ...(revoking.size ? { error: "Could not save revocation. Access is blocked until restart. Retry revocation for " + [...revoking].join(", ") + "." } : {}),
      companion: companion.status(), sessionId: session?.panelSessionId, sites: [...allowed].sort(), review: session?.review() };
  }

  let writes = Promise.resolve();
  async function scheduleControl(request: SiteControlsRequest) {
    // Stop sharing immediately, even if a previous popup poll is stalled.
    // The stored session and offer identify the exact grant to remove.
    if (request.action === "unshare-history") {
      const owner = owners.get(request.tabId);
      if (!owner || owner.target.origin !== request.origin) throw unavailable();
      history.decide(request, owner.target);
      request = { type: request.type, action: "status", tabId: request.tabId };
    }
    const work = writes.then(() => controls(request));
    writes = work.then(() => {}, () => {});
    return work;
  }

  // The browser agent has no control for granting access or approving a send.
  // Only a message from the packaged toolbar popup can change those decisions.
  chrome.runtime.onMessage.addListener((request, sender, respond) => {
    if (request?.type === SITE_TOOL_CALL || request?.type === SITE_TOOL_LIST) {
      void tabRequest(request, sender).then(respond, () => {
        respond(request.type === SITE_TOOL_LIST ? [] : agentToolFailure(unavailable()));
      });
      return true;
    }
    if (request?.type !== "lsew:site-controls" || sender.id !== chrome.runtime.id ||
        sender.url !== chrome.runtime.getURL("extension/toolbar/index.html") || sender.tab) return false;
    void scheduleControl(request).then(respond, error => respond({ origin: null, authorized: false, sites: [],
      error: error instanceof Error ? error.message : "Unable to change website access." }));
    return true;
  });
  // The document port closes on pagehide or replacement. A tab's loading
  // status alone can also change during same-document navigation.
  chrome.tabs.onRemoved.addListener(tabId => { history.update(tabId, null); void stop(tabId); });
  chrome.tabs.onUpdated?.addListener((tabId, change) => {
    if (change.status || change.url) void history.refresh(tabId);
  });
  Object.defineProperty(globalThis, "lightstreamerWorkbench", { configurable: true, value: Object.freeze({
    ...browserDiscovery,
    instructions: WEBSITE_INSTRUCTIONS,
    listTools,
    callTool: (name: string, args?: Record<string, unknown>, signal?: AbortSignal) => callTool(name, args, signal)
  }) });
  return { attachPanel: history.attachPanel };
}
