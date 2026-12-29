import {
  CONTENT_REINJECT_REQUEST, PAGE_SERVER_INJECTION_BRIDGE_GLOBAL, PAGE_SERVER_INJECTION_BRIDGE_VERSION,
  createPanelSessionId, isCaptureMessage, isContentReinjectResultMessage, isTopologySyncFrame,
  type ReinjectionResult
} from "../bridge/messages";
import { SITE_PORT, SITE_PROBE, type SiteDocument } from "../bridge/site-agent";
import { createIndexedDbEventHistory } from "../core/event-history-indexeddb";
import { createInMemoryEventHistory } from "../core/event-history-authoritative";
import { createAgentConnection } from "./panel/agent-connection";
import { createBrowserAgentChannel, type BrowserTools } from "./panel/browser-agent-channel";
import { createServerDelivery, PendingRequests, serializeDraft } from "./panel/bridge-client";
import { createWorkbenchRuntime } from "./panel/workbench-runtime";
import { isFirefoxExtension } from "./firefox-data-consent";
import type { SiteControlsRequest, SiteReview } from "./site-controls";

export type SiteTarget = SiteDocument & { tabId: number };
export type SiteSession = Awaited<ReturnType<typeof openSiteSession>>;

export async function probeSite(tabId: number, documentKey?: string, documentId?: string) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    // A suspended tab must not block discovery or toolbar controls in other tabs.
    const value = await Promise.race([
      chrome.tabs.sendMessage(tabId, { type: SITE_PROBE, documentKey }, documentId ? { documentId } : { frameId: 0 }),
      new Promise<null>(resolve => { timeout = setTimeout(() => resolve(null), 1500); })
    ]);
    if (!value || !/^https?:\/\//.test(value.origin) || new URL(value.origin).origin !== value.origin ||
        typeof value.documentKey !== "string" || (documentKey && value.documentKey !== documentKey)) return null;
    return { tabId, origin: value.origin as string, documentKey: value.documentKey as string,
      urlWithoutQuery: typeof value.urlWithoutQuery === "string" ? value.urlWithoutQuery : null };
  } catch { return null; } // No Workbench content script on restricted or closed tabs.
  finally { clearTimeout(timeout); }
}

// Chrome invalidates old isolated bindings when an extension updates, but
// leaves the application running. Only a real toolbar open confers activeTab.
// Never run this from an agent call, a background search or a status poll.
export async function reconnectSite(tab: chrome.tabs.Tab) {
  const tabId = tab.id;
  if (!tab.active || tab.incognito || tabId === undefined || !tab.url ||
      !/^https?:\/\//.test(tab.url) || !chrome.runtime.getURL("").startsWith("chrome-extension://")) return null;
  try {
    const origin = new URL(tab.url).origin;
    const [frame] = await chrome.scripting.executeScript({
      target: { tabId, frameIds: [0] }, world: "ISOLATED", func: () => location.origin
    });
    if (frame?.frameId !== 0 || !frame.documentId || frame.result !== origin) return null;
    const target = { tabId, documentIds: [frame.documentId] };
    // The packaged MAIN script leaves an existing installation (including
    // live client references) intact. A first install can observe future clients.
    await chrome.scripting.executeScript({ target, world: "MAIN", files: ["injected/lightstreamer-instrumentation.js"] });
    await chrome.scripting.executeScript({ target, world: "ISOLATED", files: ["content/content-script.js"] });
    const restored = await probeSite(tabId, undefined, frame.documentId);
    return restored?.origin === origin ? restored : null;
  } catch {
    // Navigation, restricted URLs or a lost activeTab grant invalidate repair.
    return null;
  }
}

/** A grant starts one temporary history for one live top-level document.
 * A closed port is terminal. Never reconnect or replay on a replacement page. */
export async function openSiteSession(target: SiteTarget, signal: AbortSignal, lost: () => void) {
  const { tabId, origin, documentKey } = target;
  const panelSessionId = createPanelSessionId();
  const history = await createIndexedDbEventHistory({ panelSessionId }).catch(() =>
    createInMemoryEventHistory({ panelSessionId, fallback: "PRIMARY_JOURNAL_UNAVAILABLE" }));
  let port: chrome.runtime.Port;
  try {
    signal.throwIfAborted();
    port = chrome.tabs.connect(tabId, { frameId: 0, name: SITE_PORT });
  } catch (error) { await history.close(); throw error; }

  const pending = new PendingRequests<ReinjectionResult>((requestId, error) => ({
    requestId, panelSessionId, ok: false, timestamp: Date.now(), status: "acknowledgement-unknown", error
  }));
  const server = createServerDelivery(panelSessionId, (requestId, draft, respond) => {
    signal.throwIfAborted();
    // Only a confirmed, unchanged request reaches this call. Opening the
    // toolbar for review grants activeTab. No permanent scripting hosts.
    void chrome.scripting.executeScript({
      target: { tabId, frameIds: [0] }, world: "MAIN",
      func: (expectedOrigin: string, name: string, version: number, id: string, session: string, value: string) => {
        if (location.origin !== expectedOrigin) return { bridgeState: "unavailable" };
        const bridge = Reflect.get(globalThis, name);
        if (bridge?.version !== version || typeof bridge.send !== "function") return { bridgeState: "unavailable" };
        return { bridgeState: "result", result: bridge.send(id, session, JSON.parse(value)) };
      },
      // Chrome drops null object fields in scripting arguments. Preserve the reviewed Draft exactly.
      args: [origin, PAGE_SERVER_INJECTION_BRIDGE_GLOBAL, PAGE_SERVER_INJECTION_BRIDGE_VERSION, requestId, panelSessionId, JSON.stringify(draft)]
    }).then(results => respond(results[0]?.result), () => respond(undefined, { isError: true }));
  });

  const runtime = createWorkbenchRuntime({
    history, storage: history.storage, captureStatus: "bridge connected",
    // This session has no render loop. Its active lifetime is the explicit
    // agent grant, independent of visibility events from a human panel.
    scheduler: {
      requestFrame: callback => setTimeout(callback, 16),
      cancelFrame: handle => clearTimeout(handle as ReturnType<typeof setTimeout>),
      setTimeout: (callback, delay) => setTimeout(callback, delay),
      clearTimeout: handle => clearTimeout(handle as ReturnType<typeof setTimeout>)
    },
    localInjectionExecutor: {
      async execute(request) {
        const requestId = request.executionId;
        const draft = serializeDraft(request.draft, request.executionTarget ?? "captured-listener");
        if (!draft || signal.aborted) return { requestId, panelSessionId, ok: false, timestamp: Date.now(), status: "bridge-error", error: "The agent session or draft is unavailable." };
        return new Promise<ReinjectionResult>(resolve => {
          pending.add(requestId, resolve, 8000, () => ({ requestId, panelSessionId, ok: false,
            timestamp: Date.now(), status: "acknowledgement-unknown", error: "No Local Injection receipt. Do not retry automatically." }));
          try { port.postMessage({ type: CONTENT_REINJECT_REQUEST, requestId, panelSessionId, draft }); }
          catch { lost(); }
        });
      }
    },
    serverInjectionExecutor: { execute: (draft, id) => server.send(id ?? crypto.randomUUID(), draft) }
  });
  let tools: BrowserTools | undefined;
  const connection = createAgentConnection(runtime, panelSessionId, {
    tabId,
    permission: "local",
    channel: () => createBrowserAgentChannel(value => { tools = value; return () => { tools = undefined; }; }),
    async describe() {
      const doc = await probeSite(tabId, documentKey);
      if (!doc || doc.origin !== origin) { lost(); throw new Error("TARGET_CHANGED: The authorized document closed."); }
      return { ...(isFirefoxExtension() ? { browser: "firefox" as const, browserTabId: tabId } : { chromeTabId: tabId }),
        urlWithoutQuery: doc.urlWithoutQuery };
    }
  });
  let cleanup: Promise<void> | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;
  function close() {
    if (!cleanup) {
      clearInterval(timer);
      connection.dispose();
      pending.settleAll("The authorized document closed before delivery was acknowledged.");
      server.close();
      port.disconnect();
      cleanup = runtime.disposeAndWait();
    }
    return cleanup;
  }

  try {
    await new Promise<void>((resolve, reject) => {
      const failed = () => {
        settle();
        reject(new Error("TARGET_CHANGED: The authorized document disconnected."));
      };
      const timeout = setTimeout(failed, 8000);
      const settle = () => { clearTimeout(timeout); signal.removeEventListener("abort", failed); };
      signal.addEventListener("abort", failed, { once: true });
      port.onDisconnect.addListener(() => { void chrome.runtime.lastError; failed(); lost(); });
      let awaiting = false;
      port.onMessage.addListener(packet => {
        if (signal.aborted) return;
        if (packet?.type === "ready" && timer === undefined) {
          settle();
          // A round trip checks that the selected document remains responsive
          // during idle Capture. Losing it invalidates all grants and receipts.
          timer = setInterval(() => {
            if (awaiting) { lost(); return; }
            awaiting = true;
            try { port.postMessage({ type: "check" }); } catch { lost(); }
          }, 15000);
          resolve();
        } else if (packet?.type === "alive") awaiting = false;
        else if (isCaptureMessage(packet) && (!packet.panelSessionId || packet.panelSessionId === panelSessionId)) {
          server.observe(packet);
          runtime.dispatch({ type: "ingest-capture-message", message: packet });
        } else if (isTopologySyncFrame(packet) && packet.panelSessionId === panelSessionId) {
          runtime.dispatch({ type: "apply-topology-sync-frame", frame: packet });
        } else if (isContentReinjectResultMessage(packet) && packet.panelSessionId === panelSessionId) {
          pending.settle(packet.result.requestId, packet.result);
        }
      });
      try { port.postMessage({ type: "attach", origin, documentKey, panelSessionId }); }
      catch { failed(); }
    });
    signal.throwIfAborted();
    if (!tools) throw new Error("ACCESS_REVOKED: Browser agent access unavailable.");
  } catch (error) { await close(); throw error; }

  function review(): SiteReview | undefined {
    const draft = runtime.agent?.serverInjection?.().draft;
    if (!draft?.agentRequestId || !draft.reviewedFingerprint || draft.phase !== "review") return;
    const { target, message, sequence, delayTimeout, enqueueWhileDisconnected } = draft.value;
    return { requestId: draft.agentRequestId, fingerprint: draft.reviewedFingerprint, clientId: target.clientId,
      sessionId: target.sessionId, message, sequence, delayTimeout, enqueueWhileDisconnected, approved: draft.agentApproved };
  }
  return {
    panelSessionId, close, review,
    async call(name: string, args: Record<string, unknown>, abort?: AbortSignal) {
      if (!tools || signal.aborted) throw new Error("ACCESS_REVOKED: Session ended.");
      const reply = await tools.callTool(name, args, abort);
      if (!signal.aborted && !reply.isError) {
        if (name === "prepare_server_injection" && runtime.agent?.serverInjection?.().draft?.agentRequestId === args.requestId) {
          runtime.dispatch({ type: "review-server-injection" });
        }
        if (name === "execute_server_injection" && runtime.agent?.serverInjection?.().draft?.phase === "outcome") {
          runtime.dispatch({ type: "finish-server-injection" });
        }
      }
      return reply;
    },
    async decide(request: SiteControlsRequest) {
      const current = review();
      if (signal.aborted || !current || current.requestId !== request.requestId || current.fingerprint !== request.fingerprint ||
          panelSessionId !== request.panelSessionId) throw new Error("The Client Message changed. Review it again.");
      if (request.action === "discard" && tools) {
        // Use the same cancellation path so recovery also records the human decision.
        const receipt = await tools.callTool("recover_server_injection", { panelSessionId, requestId: current.requestId });
        if (receipt.isError) throw new Error(receipt.structuredContent.error.message);
        if (!("token" in receipt.structuredContent)) throw new Error("The Client Message is no longer available.");
        const result = await tools.callTool("abort_server_injection", { panelSessionId, token: receipt.structuredContent.token });
        if (result.isError) throw new Error(result.structuredContent.error.message);
      } else if (request.action === "approve") {
        runtime.dispatch({ type: "approve-server-injection-for-agent" });
        if (!review()?.approved) throw new Error("The Client Message could not be approved. Check the current Session.");
      }
    }
  };
}
