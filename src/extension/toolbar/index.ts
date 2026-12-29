import type { SiteControlsRequest, SiteControlsStatus } from "../site-controls";
import "./style.css";

type Command = Omit<SiteControlsRequest, "type" | "tabId">;

const element = (id: string) => document.getElementById(id)!;
const button = (id: string) => element(id) as HTMLButtonElement;
const clone = (id: string) => (element(id) as HTMLTemplateElement).content.cloneNode(true) as DocumentFragment;
const status = element("status");
const review = element("review");
const sites = element("sites");
const actions = element("actions");
const historyAccess = element("history-access");
const summary = sites.querySelector("summary")!;
let tabId: number;
let displayed: SiteControlsStatus | undefined;
let confirmation: HTMLElement | undefined;
let pending = false;
let revision = 0;
let refresh: number | undefined;
let actionError = "";

function confirmAction(trigger: HTMLButtonElement, command: Command) {
  if (!trigger.isConnected) return;
  confirmation?.remove();
  const fragment = clone("confirmation-template");
  const prompt = fragment.querySelector<HTMLElement>(".confirmation")!;
  confirmation = prompt;
  if (sites.contains(trigger) || historyAccess.contains(trigger)) trigger.after(prompt);
  else actions.after(prompt);
  const stop = command.action === "stop";
  const share = command.action === "share-history";
  element("consequence").textContent = share
    ? "Share this DevTools panel’s retained and incoming Evidence, including earlier pages and websites? " +
      "Agents and local programs using the Node companion under your account get read-only access. Requested data may reach the model provider. " +
      "Sharing ends when you stop sharing, close the panel, navigate this tab or end the website session."
    : stop ? "Stop this tab’s session and clear its temporary Evidence? Website access will stay allowed."
    : `Revoke access for ${command.origin}? This ends all agent sessions on this website and clears their temporary Evidence.`;
  const confirm = button("confirm");
  confirm.textContent = share ? "Share history" : stop ? "Confirm stop" : "Confirm revocation";
  confirm.onclick = event => {
    if (visibleClick(event, confirm)) void request(command);
  };
  const cancel = button("cancel");
  cancel.onclick = () => {
    prompt.remove();
    trigger.focus();
  };
  prompt.onkeydown = event => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    cancel.click();
  };
  cancel.focus();
}

function visibleClick(event: MouseEvent, control: HTMLButtonElement) {
  return event.isTrusted && !document.hidden && control.isConnected && control.getClientRects().length > 0;
}

function showAccess({ origin, authorized, sessionId }: SiteControlsStatus) {
  const restore = actions.contains(document.activeElement);
  status.textContent = !origin ? "Unavailable" : !authorized ? "Not allowed" : sessionId ? "Session active" : "Allowed";
  element("origin").textContent = origin ?? "";
  actions.replaceChildren(clone("actions-template"));
  actions.hidden = !origin;
  if (origin) {
    button("allow").hidden = authorized;
    button("stop").hidden = !sessionId;
    button("revoke").hidden = !authorized;
    const allow = button("allow");
    allow.onclick = event => {
      if (visibleClick(event, allow)) void request({ action: "allow", origin });
    };
    button("revoke").onclick = () => confirmAction(button("revoke"), { action: "revoke", origin });
    button("stop").onclick = () => confirmAction(button("stop"), { action: "stop", origin, panelSessionId: sessionId });
  }
  if (restore) status.focus();
}

function showHistory({ origin, authorized, sessionId, history }: SiteControlsStatus) {
  const restore = historyAccess.contains(document.activeElement);
  // The confirmation lives inside this row. Replacing the panel also
  // discards its pending confirmation and any in-progress activation.
  historyAccess.replaceChildren();
  historyAccess.hidden = true;
  if (origin && authorized && sessionId && history?.token && typeof history.token === "string" && typeof history.shared === "boolean") {
    const target = { origin, panelSessionId: sessionId, historyToken: history.token };
    const trigger = document.createElement("button");
    trigger.type = "button";
    if (history.shared) {
      const label = document.createElement("span");
      label.textContent = "Panel history shared (read-only)";
      label.tabIndex = -1;
      historyAccess.append(label);
      trigger.textContent = "Stop sharing";
      trigger.onclick = event => {
        if (visibleClick(event, trigger)) void request({ action: "unshare-history", ...target });
      };
    } else {
      trigger.textContent = "Share panel history…";
      trigger.onclick = () => confirmAction(trigger, { action: "share-history", ...target });
    }
    historyAccess.append(trigger);
    historyAccess.hidden = false;
  }
  if (restore) (historyAccess.querySelector("span") ?? status).focus();
}

function showSites({ sites: origins, origin }: SiteControlsStatus) {
  const list = sites.querySelector("ul")!;
  const restore = list.contains(document.activeElement);
  list.replaceChildren();
  element("count").textContent = `(${origins.length})`;
  element("empty").hidden = origins.length > 0;
  for (const site of origins) {
    const row = document.createElement("li");
    const name = document.createElement("code");
    name.textContent = site;
    row.append(name);
    if (site === origin) {
      const current = document.createElement("span");
      current.textContent = "This website";
      row.append(current);
    } else {
      const revoke = document.createElement("button");
      revoke.type = "button";
      revoke.textContent = "Revoke access";
      revoke.setAttribute("aria-label", `Revoke access for ${site}`);
      revoke.onclick = () => confirmAction(revoke, { action: "revoke", origin: site });
      row.append(revoke);
    }
    list.append(row);
  }
  if (restore) summary.focus();
}

function showReview({ review: draft, origin, sessionId, authorized }: SiteControlsStatus) {
  const restore = review.contains(document.activeElement);
  review.replaceChildren();
  review.hidden = true;
  if (!draft || !authorized || !origin || !sessionId) {
    if (restore) status.focus();
    return;
  }

  // New controls bind to the exact displayed request. Replacing the review
  // never transfers keyboard focus or an in-progress click to a new approval.
  review.append(clone("review-template"));
  element("client").textContent = draft.clientId;
  element("session").textContent = draft.sessionId;
  element("sequence").textContent = draft.sequence === null ? "None" : JSON.stringify(draft.sequence);
  element("timeout").textContent = draft.delayTimeout === null ? "Server default" : `${draft.delayTimeout} ms`;
  element("enqueue").textContent = draft.enqueueWhileDisconnected ? "Yes" : "No";
  element("message").textContent = draft.message;
  const target = { origin, panelSessionId: sessionId, requestId: draft.requestId, fingerprint: draft.fingerprint };
  const approve = button("approve");
  if (draft.approved) {
    element("review-title").textContent = "Client Message approved";
    element("boundary").textContent = "The agent may now send this message once. Approval does not confirm delivery.";
    approve.remove();
  } else {
    approve.onclick = event => {
      if (visibleClick(event, approve)) {
        void request({ action: "approve", ...target });
      }
    };
  }
  button("discard").onclick = () => void request({ action: "discard", ...target });
  review.hidden = false;
  if (restore) element("review-title").focus();
}

function render(next: SiteControlsStatus) {
  const { origin, authorized, sessionId, review: draft } = next;
  const change = origin !== displayed?.origin || authorized !== displayed?.authorized || sessionId !== displayed?.sessionId;
  const sitesChanged = change || JSON.stringify(next.sites) !== JSON.stringify(displayed?.sites);
  if (sitesChanged) {
    const restore = confirmation?.contains(document.activeElement);
    const target = confirmation && sites.contains(confirmation) ? summary : status;
    confirmation?.remove();
    showSites(next);
    if (restore) target.focus();
  }
  if (change) showAccess(next);
  if (change || next.history?.token !== displayed?.history?.token || next.history?.shared !== displayed?.history?.shared) {
    showHistory(next);
  }
  const reviewChanged = change || draft?.requestId !== displayed?.review?.requestId ||
    draft?.fingerprint !== displayed?.review?.fingerprint || draft?.approved !== displayed?.review?.approved;
  if (reviewChanged) {
    showReview(next);
    element("privacy").hidden = !origin || !review.hidden;
  }
  if (reviewChanged || next.companion !== displayed?.companion) {
    const connection = next.companion === "connected" ? "Node companion connected."
      : next.companion === "connecting" ? "Connecting to Node companion…"
      : "Node companion unavailable. Check setup and reopen this popup.";
    element("guidance").textContent = !origin ? "Open a regular HTTP or HTTPS website. If you just installed Workbench, reload the website."
      : !authorized ? "Allowing access does not start Capture. Until you revoke access, an agent can start Capture in any regular tab on this origin."
      : !sessionId ? connection + " Capture starts only when an agent requests it."
      : draft && !draft.approved ? "An agent has requested approval to send a Client Message."
      : connection + " An agent session is active in this tab.";
  }
  sites.hidden = false;
  displayed = next;
}

async function request(command: Command) {
  if (pending) return;
  window.clearTimeout(refresh);
  const current = ++revision;
  pending = command.action !== "status";
  try {
    const message: SiteControlsRequest = { type: "lsew:site-controls", tabId, ...command };
    const response: SiteControlsStatus = await chrome.runtime.sendMessage(message);
    // An action can overtake a poll. Never repaint with the old grant or review.
    if (current !== revision) return;
    if (pending) actionError = response.error ?? "";
    const error = response.error ?? actionError;
    if (element("error").textContent !== error) element("error").textContent = error;
    render(response);
  } catch {
    if (current !== revision) return;
    element("error").textContent = "Could not check website access. Reopen Workbench to check the current state.";
    render({ origin: null, authorized: false, sites: [] });
  } finally {
    if (current === revision) {
      pending = false;
      refresh = window.setTimeout(() => void request({ action: "status" }), 1000);
    }
  }
}

async function openPopup() {
  try {
    const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (active?.id === undefined) throw new Error();
    tabId = active.id;
    await request({ action: "status", reconnect: true });
  } catch {
    status.textContent = "Unavailable";
    element("error").textContent = "Could not identify this tab. Open the website and try again.";
  }
}

void openPopup();
