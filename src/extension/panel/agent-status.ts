import { createAgentConnection } from "./agent-connection";
import { createBrowserAgentChannel, type BrowserTools } from "./browser-agent-channel";
import type { WorkbenchRuntime } from "./workbench-runtime";
import type { PanelAgentStatus } from "../../bridge/panel-history";

export interface PanelAgentStatusStore {
  getSnapshot(): PanelAgentStatus;
  subscribe(listener: () => void): () => void;
}

/** The header only observes status. History reads arrive over the existing
 * extension port after the toolbar has authorized this exact investigation. */
export function createPanelAgentStatus(runtime: WorkbenchRuntime) {
  let status: PanelAgentStatus = "off";
  let current: chrome.runtime.Port | undefined;
  let grant: string | undefined;
  let connection: ReturnType<typeof createAgentConnection> | undefined;
  let tools: BrowserTools | undefined;
  let disposed = false;
  const listeners = new Set<() => void>();
  const pending = new Map<string, AbortController>();

  function publish(next: PanelAgentStatus) {
    if (status === next) return;
    status = next;
    listeners.forEach(listener => listener());
  }

  function release() {
    grant = undefined;
    for (const controller of pending.values()) controller.abort();
    pending.clear();
    connection?.dispose();
    connection = undefined;
    tools = undefined;
  }

  function reset() {
    current = undefined;
    release();
    publish("off");
  }

  function attach(port: chrome.runtime.Port) {
    if (disposed) return;
    reset();
    current = port;
    port.onDisconnect.addListener(() => { if (current === port) reset(); });
    port.onMessage.addListener(message => {
      if (current !== port || !message) return;
      if (message.type === "lsew:agent-status") {
        const next = message.status;
        if (next !== "shared" || typeof message.grant !== "string" || !message.grant) {
          release();
          publish(next === "allowed" || next === "active" ? next : "off");
          return;
        }
        if (grant === message.grant) return;
        release();
        grant = message.grant;
        connection = createAgentConnection(runtime, message.grant, {
          permission: "read", tabId: chrome.devtools.inspectedWindow.tabId,
          channel: () => createBrowserAgentChannel(value => { tools = value; return () => { tools = undefined; }; })
        });
        publish("shared");
        return;
      }
      if (!tools || !grant || grant !== message.grant || typeof message.id !== "string") return;
      const { id } = message;
      if (message.type === "lsew:history-cancel") {
        pending.get(id)?.abort();
        return;
      }
      if (message.type !== "lsew:history-read" || message.args?.panelSessionId !== grant || pending.has(id)) return;
      const controller = new AbortController();
      pending.set(id, controller);
      void tools.callTool(message.name, message.args, controller.signal).then(reply => {
        if (pending.get(id) !== controller || current !== port) return;
        pending.delete(id);
        try { port.postMessage({ type: "lsew:history-result", grant, id, reply }); }
        catch { reset(); }
      });
    });
  }
  return {
    getSnapshot: () => status,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    attach,
    dispose() { disposed = true; listeners.clear(); reset(); }
  };
}
