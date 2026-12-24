import { AGENT_PROTOCOL_VERSION, AGENT_RESPONSE_CONTRACT, isReservedAgentCall } from "../../agent/protocol";
import { agentToolResultBytes } from "../../agent/tool-result";
import type { BrowserChannel } from "../../agent/browser-channel";
import { createAgentService } from "./agent-service";
import type { WorkbenchRuntime } from "./workbench-runtime";
import { isFirefoxExtension } from "../firefox-data-consent";

export const AGENT_ACCESS_STATES = {
  off: { enabled: false, permission: "off", status: "off", detail: "Agent access is off for this Panel Session." },
  connecting: { enabled: true, permission: "off", status: "connecting", detail: "Enabling browser access in this panel…" },
  connected: { enabled: true, permission: "local", status: "connected", detail: "Agent access is on in this DevTools panel." },
  error: { enabled: false, permission: "off", status: "error", detail: "Browser access is unavailable. Check the panel and try again." },
  unavailable: { enabled: false, permission: "off", status: "off", detail: "Available in the installed DevTools panel only." }
} as const;

export type AgentConnectionState = typeof AGENT_ACCESS_STATES[keyof typeof AGENT_ACCESS_STATES];
export interface AgentConnection {
  getSnapshot(): AgentConnectionState;
  subscribe(listener: () => void): () => void;
  useBrowserAgent(): void;
  disconnect(): void;
  dispose(): void;
}
export const UNAVAILABLE_AGENT_CONNECTION: AgentConnection = {
  getSnapshot: () => AGENT_ACCESS_STATES.unavailable,
  subscribe: () => () => {},
  useBrowserAgent() {}, disconnect() {}, dispose() {}
};

// Slow or uncooperative providers retain their admission until actual settlement,
// even after cancellation/reconnection. Ordinary reads keep their normal limits;
// a separate bounded lane remains for status, receipts, recovery, pause and stop.
const PROVIDER_CAPACITY = 48;
const IMMEDIATE_CAPACITY = 16;
const AGENT_PROVIDER_CAPACITY = 16;
const RESERVED_CAPACITY = 8;
const AGENT_RESERVED_CAPACITY = 2;
const immediateReads = new Set(["get_status", "query_command_state", "get_operation"]);

/** A toolbar-authorized session supplies its own trusted tab and in-memory transport. */
export interface SiteAgentTarget {
  tabId: number;
  describe(): Promise<InspectedPageIdentity>;
  channel: BrowserChannel;
}

export function createAgentConnection(runtime: WorkbenchRuntime, panelSessionId: string, site?: SiteAgentTarget): AgentConnection {
  let state: AgentConnectionState = AGENT_ACCESS_STATES.off;
  let channel: BrowserChannel | null = null;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  let generation = 0;
  let disposed = false;
  const pendingReads = new Map<string, AbortController>();
  const outstanding = new Set<{ owner: string; immediate: boolean; reserved: boolean }>();
  const listeners = new Set<() => void>();
  const service = runtime.agent ? createAgentService(runtime.agent, panelSessionId, () => state.permission) : null;
  const unsubscribe = runtime.subscribe(() => service?.refreshOperations());
  function publish(next: AgentConnectionState) { state = Object.freeze(next); listeners.forEach(listener => listener()); }
  function release() {
    generation++; clearTimeout(deadline);
    for (const controller of pendingReads.values()) controller.abort();
    pendingReads.clear();
    service?.revoke();
    const current = channel; channel = null; current?.close();
  }
  function disconnect() {
    release();
    publish(AGENT_ACCESS_STATES.off);
  }
  function enableBrowserAccess() {
    if (disposed || state.enabled) return;
    if (!service || typeof chrome === "undefined" || (!site && !chrome.devtools)) {
      publish(AGENT_ACCESS_STATES.unavailable);
      return;
    }
    const epoch = ++generation;
    const fail = () => {
      if (epoch !== generation) return;
      release();
      publish(AGENT_ACCESS_STATES.error);
    };
    publish(AGENT_ACCESS_STATES.connecting);
    deadline = setTimeout(fail, 10000);
    const attach = (current: BrowserChannel) => {
      if (epoch !== generation) { current.close(); return; }
      channel = current;
      current.onClose(fail);
      const reply = (value: Record<string, unknown>) => { if (epoch === generation) { try { current.send(value); } catch { fail(); } } };
      current.onMessage(value => {
        if (epoch !== generation) return;
        if (value.type === "cancel" && typeof value.id === "string") {
          const controller = pendingReads.get(value.id);
          pendingReads.delete(value.id);
          controller?.abort();
          return;
        }
        if (value.type === "ready") {
          clearTimeout(deadline);
          publish(AGENT_ACCESS_STATES.connected);
          return;
        }
        if (state.status !== "connected" || typeof value.id !== "string" || typeof value.name !== "string") return;
        const requestId = value.id;
        const reserved = isReservedAgentCall(value.name, value.args);
        const immediate = !reserved && immediateReads.has(value.name);
        // The browser router supplies the connection identity independently of tool arguments.
        const owner = typeof value.agentConnectionId === "string" && value.agentConnectionId.length <= 128 ? value.agentConnectionId : `connection-${epoch}`;
        const admittedCalls = [...outstanding];
        const reservedCalls = admittedCalls.filter(entry => entry.reserved);
        const ordinaryCalls = admittedCalls.filter(entry => !entry.reserved);
        const providers = ordinaryCalls.filter(entry => !entry.immediate);
        const immediateCount = ordinaryCalls.length - providers.length;
        const ownedReserved = reservedCalls.filter(entry => entry.owner === owner).length;
        if (pendingReads.has(requestId) || pendingReads.size >= 72
          || (reserved ? reservedCalls.length >= RESERVED_CAPACITY || ownedReserved >= AGENT_RESERVED_CAPACITY
            : (immediate ? immediateCount >= IMMEDIATE_CAPACITY : providers.length >= PROVIDER_CAPACITY || providers.filter(entry => entry.owner === owner).length >= AGENT_PROVIDER_CAPACITY))) {
          reply({ id: requestId, error: "REQUEST_CAPACITY: Workbench request capacity reached. Cancelled provider work remains bounded until it settles; immediate inspection has reserved capacity." }); return;
        }
        const controller = new AbortController();
        pendingReads.set(requestId, controller);
        const admitted = { owner, immediate, reserved };
        outstanding.add(admitted);
        const response = service.call(value.name, value.args, { signal: controller.signal }).then(async result => {
          if (value.name !== "get_status") return result;
          const inspectedPage = await (site ? site.describe() : describeInspectedPage(controller.signal));
          if ((result as { pageEpoch: string }).pageEpoch !== (runtime.agent!.status() as { pageEpoch: string }).pageEpoch) throw new Error("TARGET_CHANGED: The inspected page changed while resolving its identity. Query status again.");
          return appendInspectedPageStatus(result as object, inspectedPage);
        });
        const callCurrent = () => !controller.signal.aborted && pendingReads.get(requestId) === controller;
        void response.then(result => { if (callCurrent()) reply({ id: requestId, result }); }, error => { if (callCurrent()) reply({ id: requestId, error: error instanceof Error ? error.message : "Workbench operation failed." }); }).finally(() => {
          outstanding.delete(admitted);
          if (pendingReads.get(requestId) === controller) pendingReads.delete(requestId);
        });
      });
      reply({ type: "hello", role: "panel", protocolVersion: AGENT_PROTOCOL_VERSION, panelSessionId, tabId: site?.tabId ?? chrome.devtools.inspectedWindow.tabId, permission: "local" });
    };
    if (site) {
      try { attach(site.channel); } catch { fail(); }
    } else {
      void import("./browser-agent-channel").then(({ createBrowserAgentChannel }) => {
        if (epoch === generation) attach(createBrowserAgentChannel());
      }).catch(fail);
    }
  }
  // A site connection is already authorized and explicitly started. A new
  // DevTools panel waits for the operator to grant access for this session.
  if (site) enableBrowserAccess();
  return {
    getSnapshot: () => state,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    useBrowserAgent: enableBrowserAccess,
    disconnect,
    dispose() {
      if (disposed) return;
      disposed = true;
      disconnect();
      unsubscribe();
      listeners.clear();
    }
  };
}

type InspectedPageIdentity = ({ chromeTabId: number } | { browser: "firefox"; browserTabId: number }) & { urlWithoutQuery: string | null };
export function appendInspectedPageStatus(status: object, inspectedPage: InspectedPageIdentity) {
  const full = { ...status, inspectedPage };
  if (agentToolResultBytes(full) <= AGENT_RESPONSE_CONTRACT.defaultMaxBytes) return full;
  if (inspectedPage.urlWithoutQuery === null) throw new Error("RESULT_BUDGET_EXCEEDED: Operational status exceeds the response budget.");
  let origin: string | null = null;
  try { origin = new URL(inspectedPage.urlWithoutQuery).origin; } catch { /* Opaque and extension URLs may have no parseable origin. */ }
  const fields = "chromeTabId" in inspectedPage ? { chromeTabId: inspectedPage.chromeTabId } : { browser: inspectedPage.browser, browserTabId: inspectedPage.browserTabId };
  const omitted = "chromeTabId" in inspectedPage ? "The inspected path exceeded the status response budget. Identify this tab by chromeTabId or inspect its URL in Chrome." : "The inspected path exceeded the status response budget. Identify this Firefox tab by browserTabId and Panel Session, or inspect its URL in Firefox.";
  const compact = { ...status, inspectedPage: { ...fields, origin, urlWithoutQuery: null, urlOmitted: omitted } };
  if (agentToolResultBytes(compact) <= AGENT_RESPONSE_CONTRACT.defaultMaxBytes) return compact;
  const minimal = { ...status, inspectedPage: { ...fields, urlWithoutQuery: null, urlOmitted: omitted } };
  if (agentToolResultBytes(minimal) <= AGENT_RESPONSE_CONTRACT.defaultMaxBytes) return minimal;
  throw new Error("RESULT_BUDGET_EXCEEDED: Operational status exceeds the response budget even after omitting the inspected URL.");
}

function describeInspectedPage(signal?: AbortSignal): Promise<InspectedPageIdentity> {
  // Fixed read-only expression, never code supplied by the agent. Query/hash are not shared.
  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => { clearTimeout(timer); signal?.removeEventListener("abort", aborted); };
    const complete = (url: string | null) => { if (settled) return; settled = true; cleanup(); resolve({ ...(isFirefoxExtension() ? { browser: "firefox" as const, browserTabId: chrome.devtools.inspectedWindow.tabId } : { chromeTabId: chrome.devtools.inspectedWindow.tabId }), urlWithoutQuery: url }); };
    const aborted = () => { if (settled) return; settled = true; cleanup(); reject(new Error("QUERY_CANCELLED: Status identity read was cancelled.")); };
    const timer = setTimeout(() => complete(null), 1500);
    signal?.addEventListener("abort", aborted, { once: true });
    if (signal?.aborted) { aborted(); return; }
    chrome.devtools.inspectedWindow.eval("location.origin + location.pathname", (value, exception) => {
      complete(!exception && typeof value === "string" ? value : null);
    });
  });
}
