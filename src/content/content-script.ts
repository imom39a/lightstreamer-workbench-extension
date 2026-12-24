import {
  CAPTURE_NAMESPACE,
  CONTENT_REINJECT_RESULT,
  CONTENT_BRIDGE_READY,
  PAGE_CAPTURE_SYNC_REQUEST,
  PAGE_REINJECT_REQUEST,
  RUNTIME_CAPTURE_MESSAGE,
  RUNTIME_PANEL_ATTACHMENT_QUERY,
  RUNTIME_TOPOLOGY_SYNC_FRAME,
  type ContentPanelAttachmentMessage,
  type ReinjectionDraftPayload,
  type ReinjectionResult,
  isCaptureMessage,
  isContentCaptureSyncRequestMessage,
  isContentPanelAttachmentMessage,
  isContentReinjectRequestMessage,
  isRuntimeReinjectResultMessage,
  isTopologySyncFrame
} from "../bridge/messages";
import { SITE_PORT, SITE_PROBE, SITE_TOOL_CALL, SITE_TOOL_LIST } from "../bridge/site-agent";
import { copyArguments } from "../bridge/tool-arguments";

const PAGE_REINJECT_TIMEOUT_MS = 5000;
const runtime = typeof chrome === "undefined" ? undefined : chrome.runtime;
const pendingPageRequests = new Set<() => void>();
let active = false;
// Until the service worker answers, behave as before gating existed and
// forward everything: an early page Capture must not be lost to a slow reply.
let panelAttachment: "unknown" | "attached" | "detached" = "unknown";
let panelAttachmentRevision = Number.NEGATIVE_INFINITY;
let site: { port: chrome.runtime.Port; id: string } | undefined;
let documentKey: string | undefined;
let removeTabTools: (() => void) | undefined;

// A toolbar repair can race the manifest script. Keep the live owner in
// this extension's isolated world so a second evaluation preserves its port.
const bridgeKey = Symbol.for("lightstreamer-workbench.content-bridge");
const world = globalThis as typeof globalThis & {
  [bridgeKey]?: { runtime: typeof chrome.runtime; retire(): void };
};
if (runtime?.sendMessage && runtime.onMessage && world[bridgeKey]?.runtime !== runtime) {
  world[bridgeKey]?.retire();
  active = true;
  world[bridgeKey] = { runtime, retire: retireBridge };
  try {
    runtime.onMessage.addListener(onRuntimeMessage);
    runtime.onConnect?.addListener(acceptSitePort);
    window.addEventListener("message", onPageMessage);
    window.addEventListener("pageshow", onPageShow);
    // Transient readiness signal for browser tests; production does not read it
    // and, unlike a DOM attribute, it leaves no state in the page document.
    window.postMessage({ type: CONTENT_BRIDGE_READY }, "*");
    queryPanelAttachment();
    if (active && window === window.top && /^https?:$/.test(location.protocol) &&
        runtime.getURL?.("").startsWith("chrome-extension://")) {
      removeTabTools = installTabTools(runtime);
    }
  } catch (error) {
    retireBridge();
    if (!isInvalidatedContext(error)) throw error;
  }
}

function currentDocumentKey() {
  return documentKey ??= Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
}

// Only the extension's isolated world gets this handle. Never listen for tool
// calls on the shared DOM or forward tool results through the page bridge.
function installTabTools(extension: typeof chrome.runtime) {
  async function request(message: object) {
    if (!active) throw new Error("Workbench disconnected from this document.");
    try {
      return await extension.sendMessage({ ...message, documentKey: currentDocumentKey() });
    } catch (error) {
      retireIfInvalidated(error);
      throw error; // A lost response is not permission to retry a mutation.
    }
  }
  Object.defineProperty(globalThis, "lightstreamerWorkbench", {
    configurable: true,
    value: Object.freeze({
      listTools: () => request({ type: SITE_TOOL_LIST }),
      async callTool(name: string, args: Record<string, unknown> = {}) {
        if (typeof name !== "string") throw new TypeError("Expected a tool name.");
        return request({ type: SITE_TOOL_CALL, name, args: copyArguments(args) });
      }
    })
  });
  return () => { Reflect.deleteProperty(globalThis, "lightstreamerWorkbench"); };
}

// A direct port is bound to this top-level document, not just a reusable
// tab id. The website never gets the port, authorization or tool interface.
function acceptSitePort(port: chrome.runtime.Port) {
  if (!active || !runtime || port.name !== SITE_PORT || port.sender?.id !== runtime.id) return;
  function detach() {
    if (site?.port === port) site = undefined;
    window.removeEventListener("pagehide", leave);
  }
  function leave() {
    detach();
    port.disconnect();
  }
  function send(value: unknown) {
    if (site?.port !== port) return;
    try { port.postMessage(value); } catch { detach(); }
  }
  window.addEventListener("pagehide", leave, { once: true });
  port.onDisconnect.addListener(detach);
  port.onMessage.addListener(message => {
    if (message?.type === "attach") {
      if (!active || !documentKey || message.documentKey !== documentKey || message.origin !== location.origin ||
          typeof message.panelSessionId !== "string" || window !== window.top) { leave(); return; }
      site?.port.disconnect();
      site = { port, id: message.panelSessionId };
      send({ type: "ready" });
      window.postMessage({ type: PAGE_CAPTURE_SYNC_REQUEST, panelSessionId: site.id }, "*");
      return;
    }
    if (!active || site?.port !== port) return;
    if (message?.type === "check") { send({ type: "alive" }); return; }
    if (isContentReinjectRequestMessage(message) && message.panelSessionId === site.id) {
      void forwardReinjectionToPage(message.requestId, site.id, message.draft)
        .then(result => send({ type: CONTENT_REINJECT_RESULT, panelSessionId: message.panelSessionId, result }));
    }
  });
}

function onPageMessage(event: MessageEvent) {
  if (!active || event.source !== window) {
    return;
  }

  if (!site && panelAttachment === "detached" && isUnscopedCaptureCandidate(event.data)) {
    // No panel can receive live Capture for this tab. Skip validation and the
    // runtime hop; a later panel learns current topology through sync.
    return;
  }

  if (isCaptureMessage(event.data)) {
    const panelSessionId = event.data.panelSessionId;
    if (site && (!panelSessionId || site.id === panelSessionId)) {
      try { site.port.postMessage(event.data); } catch { site = undefined; }
      if (panelSessionId || panelAttachment === "detached") return;
    }
    sendRuntimeMessage({
      type: RUNTIME_CAPTURE_MESSAGE,
      ...(panelSessionId ? { panelSessionId } : {}),
      message: event.data
    });
    return;
  }

  if (isTopologySyncFrame(event.data)) {
    const panelSessionId = event.data.panelSessionId;
    if (site?.id === panelSessionId) {
      try { site.port.postMessage(event.data); } catch { site = undefined; }
      return;
    }
    sendRuntimeMessage({
      type: RUNTIME_TOPOLOGY_SYNC_FRAME,
      panelSessionId,
      frame: event.data
    });
  }
}

function onRuntimeMessage(message: unknown, _sender?: chrome.runtime.MessageSender, respond?: (value: unknown) => void): false {
  if (!active) {
    return false;
  }
  if (message && typeof message === "object" && "type" in message && message.type === SITE_PROBE) {
    if (window === window.top && /^https?:$/.test(location.protocol)) {
      respond?.({ origin: location.origin, documentKey: currentDocumentKey(),
        ...("documentKey" in message && message.documentKey === documentKey
          ? { urlWithoutQuery: location.origin + location.pathname } : {}) });
    }
    return false;
  }

  if (isContentPanelAttachmentMessage(message)) {
    applyPanelAttachment(message);
    return false;
  }

  if (isContentCaptureSyncRequestMessage(message)) {
    // A sync request proves a panel is registered for this tab.
    panelAttachment = "attached";
    window.postMessage({
      type: PAGE_CAPTURE_SYNC_REQUEST,
      panelSessionId: message.panelSessionId
    }, "*");
    return false;
  }

  if (!isContentReinjectRequestMessage(message)) {
    return false;
  }

  void forwardReinjectionToPage(message.requestId, message.panelSessionId, message.draft).then((result) => {
    // Publish independently of the original request channel so page delivery
    // remains correlated even when the sender is already detached.
    sendRuntimeMessage({
      type: CONTENT_REINJECT_RESULT,
      panelSessionId: message.panelSessionId,
      result
    });
  });

  return false;
}

function isUnscopedCaptureCandidate(value: unknown): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { namespace?: unknown }).namespace === CAPTURE_NAMESPACE &&
    (value as { panelSessionId?: unknown }).panelSessionId === undefined
  );
}

function applyPanelAttachment(message: ContentPanelAttachmentMessage): void {
  if (message.revision < panelAttachmentRevision) {
    return;
  }
  panelAttachmentRevision = message.revision;
  panelAttachment = message.attached ? "attached" : "detached";
}

function queryPanelAttachment(): void {
  if (!active || !runtime) {
    return;
  }
  try {
    runtime.sendMessage({ type: RUNTIME_PANEL_ATTACHMENT_QUERY }, (response: unknown) => {
      try {
        const error = runtime.lastError;
        if (isInvalidatedContext(error)) {
          retireBridge();
          return;
        }
        if (isContentPanelAttachmentMessage(response)) {
          applyPanelAttachment(response);
        }
      } catch (error) {
        retireIfInvalidated(error);
      }
    });
  } catch (error) {
    retireIfInvalidated(error);
  }
}

// The attachment query is an optimization: any failure other than context
// invalidation leaves the bridge forwarding as if a panel were attached.
function retireIfInvalidated(error: unknown): void {
  if (isInvalidatedContext(error)) {
    retireBridge();
  }
}

function onPageShow(event: PageTransitionEvent): void {
  if (!active || !event.persisted) {
    return;
  }
  // A page restored from the back/forward cache missed attachment changes.
  panelAttachment = "unknown";
  queryPanelAttachment();
}

function sendRuntimeMessage(message: unknown): void {
  if (!active || !runtime) {
    return;
  }
  try {
    // The API function survives extension reload, but calling it can throw.
    // Callback form also consumes transient delivery errors instead of leaving
    // an unhandled rejected Promise when the background receiver is unavailable.
    runtime.sendMessage(message, () => {
      try {
        const error = runtime.lastError;
        if (isInvalidatedContext(error)) {
          retireBridge();
        }
      } catch (error) {
        handleRuntimeError(error);
      }
    });
  } catch (error) {
    handleRuntimeError(error);
  }
}

function isInvalidatedContext(error: unknown): boolean {
  return typeof error === "object" && error !== null && "message" in error &&
    typeof error.message === "string" && error.message.includes("Extension context invalidated");
}

function handleRuntimeError(error: unknown): void {
  if (!isInvalidatedContext(error)) {
    throw error;
  }
  retireBridge();
}

function retireBridge(): void {
  if (!active) {
    return;
  }
  active = false;
  if (world[bridgeKey]?.retire === retireBridge) {
    delete world[bridgeKey];
    removeTabTools?.();
  }
  try { site?.port.disconnect(); } catch { /* Already invalidated. */ }
  site = undefined;
  window.removeEventListener("message", onPageMessage);
  window.removeEventListener("pageshow", onPageShow);
  try {
    runtime?.onMessage.removeListener?.(onRuntimeMessage);
    runtime?.onConnect?.removeListener(acceptSitePort);
  } catch {
    // Chrome can also reject listener removal after invalidating the context.
  }
  for (const cancel of pendingPageRequests) {
    cancel();
  }
}

function forwardReinjectionToPage(
  requestId: string,
  panelSessionId: string,
  draft: ReinjectionDraftPayload
): Promise<ReinjectionResult> {
  return new Promise((resolve) => {
    let settled = false;
    let responsePort: MessagePort | null = null;
    const timeout = setTimeout(() => {
      finish(
        createAcknowledgementUnknownResult(
          requestId,
          panelSessionId,
          "Timed out waiting for page reinjection result."
        )
      );
    }, PAGE_REINJECT_TIMEOUT_MS);

    function finish(result: ReinjectionResult) {
      if (settled) {
        return;
      }
      settled = true;
      pendingPageRequests.delete(cancel);
      clearTimeout(timeout);
      window.removeEventListener("message", onPageMessage);
      responsePort?.removeEventListener("message", onPortMessage);
      responsePort?.close();
      resolve(result);
    }

    function acceptPageResult(value: unknown) {
      if (
        !isRuntimeReinjectResultMessage(value) ||
        value.panelSessionId !== panelSessionId ||
        value.result.requestId !== requestId
      ) {
        return;
      }
      finish(value.result);
    }

    function onPageMessage(event: MessageEvent) {
      if (event.source !== window) {
        return;
      }
      acceptPageResult(event.data);
    }

    function onPortMessage(event: MessageEvent) {
      acceptPageResult(event.data);
    }

    // Losing the bridge cannot prove whether the page already delivered the
    // Injection. Stop waiting without retrying or claiming a failed delivery.
    const cancel = () => finish(createAcknowledgementUnknownResult(
      requestId,
      panelSessionId,
      "Extension context invalidated while waiting for page reinjection result."
    ));
    pendingPageRequests.add(cancel);
    window.addEventListener("message", onPageMessage);
    const pageRequest = {
      type: PAGE_REINJECT_REQUEST,
      requestId,
      panelSessionId,
      draft
    };

    if (typeof MessageChannel === "function") {
      try {
        const channel = new MessageChannel();
        responsePort = channel.port1;
        responsePort.addEventListener("message", onPortMessage);
        responsePort.start();
        window.postMessage(pageRequest, "*", [channel.port2]);
        return;
      } catch {
        responsePort?.removeEventListener("message", onPortMessage);
        responsePort?.close();
        responsePort = null;
      }
    }

    window.postMessage(pageRequest, "*");
  });
}

function createAcknowledgementUnknownResult(
  requestId: string,
  panelSessionId: string,
  error: string
): ReinjectionResult {
  return {
    requestId,
    panelSessionId,
    ok: false,
    status: "acknowledgement-unknown",
    timestamp: Date.now(),
    error
  };
}
