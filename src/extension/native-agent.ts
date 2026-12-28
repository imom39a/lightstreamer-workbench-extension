import { AGENT_MAX_BYTES, isReservedAgentCall } from "../agent/protocol";
import { agentToolFailure, type agentToolResult } from "../agent/tool-result";
import type { SiteControlsStatus } from "./site-controls";

type Reply = ReturnType<typeof agentToolResult>;
type Call = (name: string, args: Record<string, unknown>, signal: AbortSignal) => Promise<Reply>;

// This port is opened only by the extension. Native callers get the website
// tool dispatcher, never the popup's authorization or approval commands.
export function nativeAgent(call: Call) {
  let port: chrome.runtime.Port | undefined;
  let status: SiteControlsStatus["companion"] = "unavailable";
  let handshake: ReturnType<typeof setTimeout> | undefined;
  const pending = new Map<string, { controller: AbortController; reserved: boolean }>();

  function close() {
    clearTimeout(handshake);
    const previous = port;
    port = undefined;
    status = "unavailable";
    for (const { controller } of pending.values()) controller.abort();
    pending.clear();
    previous?.disconnect();
  }

  function connect() {
    // Edge can fall back to Chrome's host registry on Windows. A distinct
    // name prevents a Chrome registration from accepting the Edge profile.
    const edge = /\bEdg\//.test(navigator.userAgent);
    const current = chrome.runtime.connectNative(edge ? "com.lightstreamer.workbench.edge" : "com.lightstreamer.workbench");
    port = current;
    status = "connecting";
    handshake = setTimeout(close, 10_000);
    current.onDisconnect.addListener(() => {
      // A missing host is normal for developers using the panel alone.
      void chrome.runtime.lastError;
      if (port === current) close();
    });
    const result = (id: string, reply: Reply) => {
      if (port !== current) return;
      try { current.postMessage({ type: "result", id, reply }); }
      catch { close(); }
    };
    current.onMessage.addListener(message => {
      if (port !== current || !message) return;
      if (message.type === "ready") {
        clearTimeout(handshake);
        status = "connected";
        return;
      }
      const { type, id, name, args } = message;
      if (status !== "connected" || typeof id !== "string" || !id || id.length > 128) return;
      if (type === "cancel") {
        pending.get(id)?.controller.abort();
        return;
      }
      if (type !== "call" || pending.has(id)) return;
      if (typeof name !== "string" || !args || typeof args !== "object" || Array.isArray(args) ||
          new TextEncoder().encode(JSON.stringify(args)).length > AGENT_MAX_BYTES) {
        return result(id, agentToolFailure(new Error("INVALID_ARGUMENT: Expected bounded tool arguments.")));
      }
      const reserved = name === "stop_session" || isReservedAgentCall(name, args);
      if ([...pending.values()].filter(entry => entry.reserved === reserved).length >= (reserved ? 8 : 64)) {
        return result(id, agentToolFailure(new Error("REQUEST_CAPACITY: Too many pending Workbench calls.")));
      }
      const controller = new AbortController();
      pending.set(id, { controller, reserved });
      void call(name, args, controller.signal).then(reply => {
        if (port !== current) return;
        pending.delete(id);
        if (!controller.signal.aborted) result(id, reply);
      });
    });
  }

  return {
    status: () => status,
    sync(enabled: boolean) {
      if (!enabled) close();
      else if (!port) {
        try { connect(); }
        catch { close(); }
      }
    }
  };
}
