import { AGENT_PROTOCOL_VERSION, AGENT_RESPONSE_CONTRACT, isReservedAgentCall } from "../../agent/protocol";
import { agentToolResultBytes, isAgentPreconditionFailure } from "../../agent/tool-result";
import { isPanelHistoryRead } from "../../bridge/panel-history";
import type { BrowserChannel } from "../../agent/browser-channel";
import { createAgentService } from "./agent-service";
import type { WorkbenchRuntime } from "./workbench-runtime";
import { isFirefoxExtension } from "../firefox-data-consent";

type AgentConnectionState = {
  enabled: boolean;
  permission: "off" | "read" | "local";
  status: "off" | "connecting" | "connected" | "error";
};
const off = { enabled: false, permission: "off", status: "off" } as const;

// Slow or uncooperative providers retain their admission until actual settlement,
// even after cancellation/reconnection. Ordinary reads keep their normal limits;
// a separate bounded lane remains for status, receipts, recovery, pause and stop.
const PROVIDER_CAPACITY = 48;
const IMMEDIATE_CAPACITY = 16;
const AGENT_PROVIDER_CAPACITY = 16;
const RESERVED_CAPACITY = 8;
const AGENT_RESERVED_CAPACITY = 2;
const immediateReads = new Set(["get_status", "query_command_state", "get_operation"]);

/** Both transports are private. Only the website runtime can mutate. */
interface AgentTarget {
  permission: "read" | "local";
  tabId: number;
  describe?(): Promise<InspectedPageIdentity>;
  channel(): BrowserChannel;
}

export function createAgentConnection(runtime: WorkbenchRuntime, panelSessionId: string, target: AgentTarget) {
  let state: AgentConnectionState = off;
  let channel: BrowserChannel | null = null;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  let generation = 0;
  let disposed = false;
  const pendingReads = new Map<string, AbortController>();
  const outstanding = new Set<{ owner: string; immediate: boolean; reserved: boolean }>();
  const service = runtime.agent ? createAgentService(runtime.agent, panelSessionId, () => state.permission) : null;
  const unsubscribe = runtime.subscribe(() => service?.refreshOperations());
  function publish(next: AgentConnectionState) { state = Object.freeze(next); }
  function release() {
    generation++; clearTimeout(deadline);
    for (const controller of pendingReads.values()) controller.abort();
    pendingReads.clear();
    service?.revoke();
    const current = channel; channel = null; current?.close();
  }
  function disconnect() {
    release();
    publish(off);
  }
  function enableBrowserAccess() {
    if (disposed || state.enabled) return;
    if (!service) {
      publish({ ...off, status: "error" });
      return;
    }
    const epoch = ++generation;
    const fail = () => {
      if (epoch !== generation) return;
      release();
      publish({ ...off, status: "error" });
    };
    publish({ ...off, enabled: true, status: "connecting" });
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
          publish({ enabled: true, status: "connected", permission: target.permission });
          return;
        }
        if (state.status !== "connected" || typeof value.id !== "string" || typeof value.name !== "string") return;
        const requestId = value.id;
        if (target.permission === "read" && !isPanelHistoryRead(value.name)) {
          reply({ id: requestId, error: "ACCESS_REVOKED: Only panel history inspection is shared." });
          return;
        }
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
          const inspectedPage = await (target.describe ? target.describe() : describeInspectedPage(controller.signal));
          if ((result as { pageEpoch: string }).pageEpoch !== (runtime.agent!.status() as { pageEpoch: string }).pageEpoch) throw new Error("TARGET_CHANGED: The inspected page changed while resolving its identity. Query status again.");
          const status = result as { capabilities: string[] };
          return appendInspectedPageStatus(target.permission === "read"
            ? { ...status, capabilities: status.capabilities.filter(isPanelHistoryRead) }
            : status, inspectedPage);
        });
        const callCurrent = () => !controller.signal.aborted && pendingReads.get(requestId) === controller;
        void response.then(result => { if (callCurrent()) reply({ id: requestId, result }); }, error => {
          if (!callCurrent()) return;
          const failure = isAgentPreconditionFailure(error) ? error : error instanceof Error ? error.message : "Workbench operation failed.";
          reply({ id: requestId, error: failure });
        }).finally(() => {
          outstanding.delete(admitted);
          if (pendingReads.get(requestId) === controller) pendingReads.delete(requestId);
        });
      });
      reply({ type: "hello", role: "panel", protocolVersion: AGENT_PROTOCOL_VERSION, panelSessionId, tabId: target.tabId, permission: target.permission });
    };
    try { attach(target.channel()); } catch { fail(); }
  }
  enableBrowserAccess();
  return {
    getSnapshot: () => state,
    connect: enableBrowserAccess,
    disconnect,
    dispose() {
      if (disposed) return;
      disposed = true;
      disconnect();
      unsubscribe();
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
