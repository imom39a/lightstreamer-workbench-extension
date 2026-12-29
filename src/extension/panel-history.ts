import { isPanelHistoryRead, type PanelAgentStatus } from "../bridge/panel-history";
import { agentToolFailure, type agentToolResult } from "../agent/tool-result";
import { probeSite, type SiteTarget } from "./site-session";
import type { SiteControlsRequest } from "./site-controls";

type Reply = ReturnType<typeof agentToolResult>;
type Active = { target: SiteTarget; sessionId: string };
type Panel = {
  tabId: number;
  port: chrome.runtime.Port;
  status?: PanelAgentStatus;
  offer?: { sessionId: string; token: string };
  grant?: string;
  pending: Map<string, (reply: Reply) => void>;
};
const revoked = () => new Error("ACCESS_REVOKED: Panel history is not shared with this session.");
const cancelled = () => new Error("QUERY_CANCELLED: Panel read cancelled.");

/** A toolbar decision binds one mounted panel to one live website session.
 * The offer token stays inside the extension. Only the fresh, read-only
 * ID issued for this approval can route reads to the panel. */
export function createPanelHistory(
  authorized: (origin: string) => boolean,
  active: (tabId: number) => Active | undefined
) {
  const panels = new Set<Panel>();
  const revisions = new Map<number, symbol>();

  function revoke(panel: Panel) {
    panel.grant = undefined;
    panel.offer = undefined;
    for (const finish of panel.pending.values()) finish(agentToolFailure(revoked()));
  }

  function forget(panel: Panel) {
    panels.delete(panel);
    revoke(panel);
    if (![...panels].some(entry => entry.tabId === panel.tabId)) revisions.delete(panel.tabId);
  }

  function post(panel: Panel, message: object) {
    try { panel.port.postMessage(message); }
    catch { forget(panel); }
  }

  function current(doc: SiteTarget | null) {
    if (!doc || !authorized(doc.origin)) return;
    const owner = active(doc.tabId);
    if (owner && owner.target.documentKey === doc.documentKey && owner.target.origin === doc.origin) return owner;
  }

  function update(tabId: number, doc: SiteTarget | null) {
    const group = [...panels].filter(panel => panel.tabId === tabId);
    if (!group.length) return;
    revisions.delete(tabId);
    const owner = current(doc);
    for (const panel of group) {
      // Never silently select one investigation among several mounted panels.
      if (!owner || group.length !== 1 || panel.offer?.sessionId !== owner.sessionId) {
        revoke(panel);
        if (owner && group.length === 1) panel.offer = { sessionId: owner.sessionId, token: crypto.randomUUID() };
      }
      const status = panel.grant ? "shared" : owner ? "active" : doc && authorized(doc.origin) ? "allowed" : "off";
      if (status !== panel.status) {
        panel.status = status;
        post(panel, { type: "lsew:agent-status", status, grant: panel.grant });
      }
    }
    const panel = group[0];
    if (panel.offer) return { token: panel.offer.token, shared: !!panel.grant };
  }

  async function refresh(tabId: number) {
    if (![...panels].some(entry => entry.tabId === tabId)) return;
    const revision = Symbol();
    revisions.set(tabId, revision);
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    const doc = tab && !tab.incognito ? await probeSite(tabId) : null;
    if (revisions.get(tabId) === revision) update(tabId, doc);
  }

  function refreshOthers(except?: number) {
    for (const id of new Set([...panels].map(panel => panel.tabId))) if (id !== except) void refresh(id);
  }

  function attachPanel(port: chrome.runtime.Port, tabId: number) {
    const sender = port.sender;
    if (!sender || sender.id !== chrome.runtime.id || sender.url !== chrome.runtime.getURL("extension/panel/index.html")) return;
    const panel: Panel = { tabId, port, pending: new Map() };
    panels.add(panel);
    if ([...panels].some(other => other !== panel && other.tabId === tabId)) {
      update(tabId, active(tabId)?.target ?? null);
    }
    port.onMessage.addListener(message => {
      if (message?.type === "lsew:history-result" && panel.grant && panel.grant === message.grant) {
        panel.pending.get(message.id)?.(message.reply);
      }
    });
    port.onDisconnect.addListener(() => { forget(panel); void refresh(tabId); });
    void refresh(tabId);
  }

  function decide(request: SiteControlsRequest, doc: SiteTarget) {
    const group = [...panels].filter(panel => panel.tabId === doc.tabId);
    const panel = group[0];
    const owner = current(doc);
    if (!owner || group.length !== 1 || !panel.offer || owner.sessionId !== request.panelSessionId ||
        panel.offer.sessionId !== request.panelSessionId || panel.offer.token !== request.historyToken ||
        !!panel.grant !== (request.action === "unshare-history")) throw revoked();
    if (panel.grant) revoke(panel);
    else {
      panel.grant = crypto.randomUUID();
      panel.offer.token = crypto.randomUUID();
    }
    update(doc.tabId, doc);
  }

  function list() {
    return [...panels].flatMap(panel => {
      const owner = active(panel.tabId);
      if (!panel.grant || !owner || panel.offer?.sessionId !== owner.sessionId || !authorized(owner.target.origin)) return [];
      return [{ panelSessionId: panel.grant, connectionId: panel.grant, tabId: panel.tabId,
        permission: "read", origin: owner.target.origin, extensionOrigin: location.origin }];
    });
  }

  async function call(name: string, args: Record<string, unknown>, signal?: AbortSignal): Promise<Reply> {
    const grant = args.panelSessionId;
    const panel = [...panels].find(view => view.grant && view.grant === grant);
    if (!panel || !isPanelHistoryRead(name)) throw revoked();
    const owner = active(panel.tabId);
    if (!owner || owner.sessionId !== panel.offer?.sessionId) throw revoked();
    // A navigation can race a port disconnect or a provider finishing a read.
    const verify = (doc: SiteTarget | null) => {
      if (panel.grant !== grant || current(doc)?.sessionId !== owner.sessionId) {
        if (panel.grant === grant) update(panel.tabId, null);
        throw revoked();
      }
      if (signal?.aborted) throw cancelled();
    };
    verify(await probeSite(panel.tabId, owner.target.documentKey));
    if (panel.pending.size >= 64) throw new Error("REQUEST_CAPACITY: Too many pending panel reads.");
    const reply = await new Promise<Reply>(resolve => {
      const id = crypto.randomUUID();
      const finish = (value: Reply) => {
        if (!panel.pending.delete(id)) return;
        clearTimeout(timer);
        signal?.removeEventListener("abort", cancel);
        resolve(value);
      };
      const cancel = () => {
        finish(agentToolFailure(cancelled()));
        post(panel, { type: "lsew:history-cancel", id, grant });
      };
      const timer = setTimeout(cancel, 32000);
      panel.pending.set(id, finish);
      signal?.addEventListener("abort", cancel, { once: true });
      post(panel, { type: "lsew:history-read", id, grant, name, args });
    });
    if (panel.grant !== grant) throw revoked();
    verify(await probeSite(panel.tabId, owner.target.documentKey));
    return reply;
  }

  return { attachPanel, update, refresh, refreshOthers, decide, list, call };
}
