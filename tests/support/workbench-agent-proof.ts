import assert from "node:assert/strict";
import { type CdpRequestClient, evaluateRequestByValue as evaluateByValue, waitForCondition } from "./chrome-extension-cdp";
import { websiteTools } from "../../src/agent/website-tools";

function assertAgentReplyBudget(name: string, args: Record<string, unknown>, reply: unknown) {
  // A continuation's chosen budget belongs to its panel-owned cursor. Every
  // other reply, including discovery, status, mutations and failures, is small
  // by default after text/structured serialization.
  const budget = args.cursor ? 65536 : Number(args.maxBytes ?? 8192);
  assert.ok(Buffer.byteLength(JSON.stringify(reply)) <= budget, `${name} respects its serialized browser agent budget`);
}

type Tool = (name: string, args?: Record<string, unknown>, error?: string) => Promise<any>;
type AgentProof = {
  panel: CdpRequestClient;
  page: CdpRequestClient;
  background: CdpRequestClient;
  fixtureUrl: string;
  official: boolean;
  firefox?: boolean;
  isolated?: <T>(expression: string) => Promise<T>;
  toolbar(visit: (popup: CdpRequestClient, press: (label: string) => Promise<void>) => Promise<void>): Promise<void>;
};

function readReply(name: string, args: Record<string, unknown>, reply: any, error?: string) {
  assertAgentReplyBudget(name, args, reply);
  assert.equal(reply.content[0]?.type, "text");
  const value = JSON.parse(reply.content[0].text);
  assert.deepEqual(reply.structuredContent, Array.isArray(value) ? { items: value } : value);
  if (error) {
    assert.equal(reply.isError, true, name);
    assert.equal(value.error.code, error, name);
    assert.equal(value.error.automaticRetry, false);
  } else assert.ok(!reply.isError, `${name}: ${reply.content[0].text}`);
  return value;
}

async function header(panel: CdpRequestClient, label: string | null) {
  await waitForCondition(panel, `(() => {
    const root = document.querySelector(".workbench-react__operating");
    if (!root) return false;
    const badge = root.querySelector("[data-agent-status]");
    return ${label === null ? '!badge && !/agent|panel history/i.test(root.innerText)' :
      `badge?.textContent.trim() === ${JSON.stringify(label)} && badge.matches('span[role="status"]') && badge.getClientRects().length`};
  })()`, label ?? "a header without agent controls");
  assert.equal(await evaluateByValue(panel, "typeof window.lightstreamerWorkbench"), "undefined",
    "The human panel never publishes an agent API.");
}

const shareLabel = "Share panel history…";
const visibleButton = (text: string) => `[...document.querySelectorAll('button')].some(button =>
  button.textContent.trim() === ${JSON.stringify(text)} && !button.disabled && button.getClientRects().length)`;

async function requestFixtureSnapshot(page: CdpRequestClient) {
  const count = await evaluateByValue<number>(page, "Number(document.querySelector('#update-count').textContent)");
  await evaluateByValue(page, `(() => {
    const { client, subscription } = window.LSEW_MUTATE_FIXTURE;
    client.unsubscribe(subscription);
    client.subscribe(subscription);
  })()`);
  await waitForCondition(page, `Number(document.querySelector('#update-count').textContent) === ${count + 1}`, "a fresh server snapshot");
}

/** Use the installed background tools and real toolbar. Only the human panel owns the old rows. */
export async function proveBrowserAgent(proof: AgentProof) {
  const { panel, page, background, fixtureUrl, firefox, isolated, toolbar, official } = proof;
  const url = new URL(fixtureUrl);
  assert.ok(url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname));
  assert.equal(await evaluateByValue(page, "location.href"), url.href);
  assert.equal(await evaluateByValue(page, "typeof window.lightstreamerWorkbench"), "undefined");
  const tabId = await evaluateByValue<number>(panel, "chrome.devtools.inspectedWindow.tabId");
  const target = { tabId, origin: url.origin };
  const tabs = () => evaluateByValue(background,
    "chrome.tabs.query({}).then(tabs => tabs.map(({id, active}) => ({id, active})))");
  const before = await tabs();
  const catalog = await evaluateByValue<Array<{ name: string }>>(background, "self.lightstreamerWorkbench.listTools()");
  assert.deepEqual(catalog.map(tool => tool.name), websiteTools.map(tool => tool.name));
  assert.ok(Buffer.byteLength(JSON.stringify(catalog)) <= 160 * 1024, "Browser tool schemas fit the catalog budget.");
  const rawCall = (name: string, args: Record<string, unknown>) => evaluateByValue<any>(background,
    `self.lightstreamerWorkbench.callTool(${JSON.stringify(name)}, ${JSON.stringify(args)})`);
  const call: Tool = async (name, args = {}, error) => readReply(name, args, await rawCall(name, args), error);
  await header(panel, null);
  await waitForCondition(panel, "document.body.innerText.includes('Capture RUNNING')", "the independent DevTools Capture");
  if (official) {
    assert.equal(url.pathname, "/mutate-reinject.html");
    assert.equal(url.searchParams.get("capture"), "listener");
    assert.equal(await evaluateByValue(page, "document.title"), "Mutate and Reinject Lightstreamer Fixture");
    await waitForCondition(page, "Number(document.querySelector('#update-count').textContent) >= 1", "the initial official-client snapshot");
    // Firefox opens DevTools after navigating. The first snapshot may have
    // preceded attachment, so establish an explicit pre-grant read boundary.
    if (firefox) await requestFixtureSnapshot(page);
  }
  assert.deepEqual(await call("list_authorized_tabs"), []);
  assert.deepEqual(await call("list_panel_sessions"), []);
  await toolbar(async (popup, press) => {
    await press("Allow on this website");
    await waitForCondition(popup, "document.querySelector('#status').textContent === 'Allowed'", "the website grant");
    assert.equal(await evaluateByValue(popup, visibleButton(shareLabel)), false, "Sharing requires an active website session.");
  });
  await header(panel, "Agent access allowed");
  assert.deepEqual(await call("list_authorized_tabs"), [target]);
  assert.deepEqual(await call("list_panel_sessions"), [], "A website grant alone shares nothing.");
  const websiteStart = await evaluateByValue<number>(page, "Date.now()");
  const website = await call("start_session", target);
  assert.equal(website.permission, "local");
  const websiteId = website.panelSessionId;
  await header(panel, "Agent session active");
  assert.deepEqual(await call("list_panel_sessions"), [website]);
  const serverInjection = url.searchParams.has("server-injection");
  const fixtureItem = serverInjection ? "scenario.server-injection" : "scenario.mutate-reinject";
  const oldRows = { within: "page", text: official ? fixtureItem : "cdp-same-tab-four", where: { kind: ["ITEM-UPDATE"] }, order: "OLDEST_FIRST", limit: 1 };
  // On attachment, MAIN can emit the current COMMAND row as a *new*
  // snapshot. Distinguish that fresh event from the earlier panel record.
  const earlierRecord = async (id: string) => {
    const { evidence } = await call("query_evidence", { panelSessionId: id, ...oldRows });
    return evidence[0]?.timestamp < websiteStart;
  };
  assert.equal(await earlierRecord(websiteId), false, "The agent session cannot inherit pre-grant panel Evidence.");

  const share = async () => {
    await toolbar(async (popup, press) => {
      await press(shareLabel);
      await waitForCondition(popup, visibleButton("Share history"), "explicit panel sharing confirmation");
      assert.deepEqual(await call("list_panel_sessions"), [website], "Opening the confirmation grants nothing.");
      await press("Share history");
      await waitForCondition(popup, visibleButton("Stop sharing"), "the toolbar to acknowledge sharing");
    });
    await header(panel, "Panel history shared");
    const sessions = await call("list_panel_sessions");
    assert.equal(sessions.length, 2);
    assert.deepEqual(sessions.find((entry: any) => entry.permission === "local"), website);
    assert.deepEqual(await call("list_sessions"), [website]);
    const history = sessions.find((entry: any) => entry.permission === "read");
    assert.equal(history.tabId, tabId);
    assert.equal(history.origin, url.origin);
    assert.equal(history.extensionOrigin, await evaluateByValue(panel, "location.origin"));
    assert.ok(history.panelSessionId && history.panelSessionId !== websiteId);
    return history.panelSessionId as string;
  };
  const panelSessionId = await share();
  const status = await call("get_status", { panelSessionId });
  assert.deepEqual(status.inspectedPage, { ...(firefox ? { browser: "firefox", browserTabId: tabId } : { chromeTabId: tabId }), urlWithoutQuery: url.origin + url.pathname });
  assert.equal(status.permission, "read");
  assert.equal(status.readContract.version, 2);
  assert.ok(status.capabilities.includes("query_evidence"));
  for (const name of ["stop_session", "prepare_local_injection", "execute_local_injection", "execute_server_injection", "control_scenario"]) {
    assert.ok(!status.capabilities.includes(name));
    await call(name, { panelSessionId }, "ACCESS_REVOKED");
  }
  await call("get_status", { panelSessionId, extra: true }, "INVALID_ARGUMENT");
  await call("get_status", { panelSessionId: "different-session" }, "ACCESS_REVOKED");
  assert.equal(status.history.lastCoherentQuery, undefined, "Status never exposes the panel's cached Evidence query.");
  if (isolated) {
    const discovery = await isolated<any>('globalThis.lightstreamerWorkbench.callTool("list_panel_sessions", {})');
    assert.deepEqual(discovery.structuredContent.items, [website], "The content script has no panel discovery.");
    const denied = await isolated<any>(`globalThis.lightstreamerWorkbench.callTool("get_status", ${JSON.stringify({ panelSessionId })})`);
    assert.equal(denied.structuredContent.error.code, "ACCESS_REVOKED");
  }
  if (official) {
    await settle(() => earlierRecord(panelSessionId), observed => observed);
  } else await verifyRetainedEvidence(call, panelSessionId, status);
  assert.equal(await earlierRecord(websiteId), false, "Reading a shared history does not copy Evidence into the website session.");
  await toolbar(async (popup, press) => {
    await press("Stop sharing");
    await waitForCondition(popup, visibleButton(shareLabel), "the toolbar to revoke panel sharing");
  });
  await header(panel, "Agent session active");
  assert.deepEqual(await call("list_panel_sessions"), [website]);
  await call("get_status", { panelSessionId }, "ACCESS_REVOKED");
  assert.equal((await call("get_status", { panelSessionId: websiteId })).permission, "local");
  if (official) await proveAgentFixture(proof, websiteId, fixtureItem, serverInjection, call, rawCall);

  const fresh = await share();
  assert.notEqual(fresh, panelSessionId, "A new share cannot restore an old handle.");
  await call("get_status", { panelSessionId }, "ACCESS_REVOKED");
  assert.ok(await earlierRecord(fresh), "Re-sharing restores read access to the earlier panel record.");
  await call("stop_session", { panelSessionId: websiteId });
  await header(panel, "Agent access allowed");
  assert.deepEqual(await call("list_panel_sessions"), []);
  await call("get_status", { panelSessionId: fresh }, "ACCESS_REVOKED");
  await toolbar(async (popup, press) => {
    await press("Revoke access");
    await press("Confirm revocation");
    await waitForCondition(popup, "document.querySelector('#status').textContent === 'Not allowed'", "website permission revocation");
  });
  await header(panel, null);
  assert.deepEqual(await call("list_authorized_tabs"), []);
  assert.deepEqual(await tabs(), before, "Sharing keeps the same inspected tab active without opening a tab.");
  assert.equal(await evaluateByValue(page, "typeof window.lightstreamerWorkbench"), "undefined");
  console.log("Toolbar sharing passed. Verified separate histories, read-only panel access, fresh grants and revocation.");
}

/** The dedicated website session owns every agent Draft, Run and reviewed send. */
async function proveAgentFixture(
  { panel, background, page, toolbar, firefox }: AgentProof, panelSessionId: string,
  fixtureItem: string, serverInjection: boolean, call: Tool, rawCall: (name: string, args: Record<string, unknown>) => Promise<any>
) {
  // Re-subscribe only in this owned official-client fixture. Its first
  // snapshot belongs to the earlier panel, not the new website session.
  await requestFixtureSnapshot(page);
  await settle(() => call("query_evidence", { panelSessionId, within: "page", where: { kind: ["ITEM-UPDATE"], provenance: ["SERVER"] }, limit: 1 }),
    result => result.totals.matching > 0);
  const status = await call("get_status", { panelSessionId });
  assert.equal(status.history.lastCoherentQuery, undefined, "Status never exposes the panel's cached Evidence query.");
  const pageUrl = await evaluateByValue<string>(page, "location.origin + location.pathname");
  assert.equal(status.inspectedPage.urlWithoutQuery, pageUrl);
  assert.equal(status.permission, "local", "Website sessions support Local Injection independently of the human panel.");
  assert.ok(status.capabilities.includes("search_evidence") && status.capabilities.includes("search_scope"));
  assert.ok(status.capabilities.includes("query_command_state") && status.capabilities.includes("wait_for_operation"));
  if (firefox) {
    assert.equal(status.inspectedPage.browser, "firefox");
    assert.equal(typeof status.inspectedPage.browserTabId, "number");
    assert.equal(status.inspectedPage.chromeTabId, undefined);
  }
  const scopeSearch = await call("search_scope", { panelSessionId, text: fixtureItem.toUpperCase(), limit: 100 });
  assert.ok(scopeSearch.scopes.some((entry: any) => entry.kind === "item" && entry.label === `${fixtureItem} · #1`), `browser agent Scope search finds the exact named, positional item regardless of tree expansion: ${JSON.stringify(scopeSearch)}`);
  const evidenceSearch = await call("search_evidence", { panelSessionId, within: "page", text: fixtureItem.toUpperCase(), limit: 1, includePayload: true, maxBytes: 65536 });
  assert.ok(evidenceSearch.total > 0 && evidenceSearch.evidence.length === 1, "browser agent Evidence search uses case-insensitive canonical matching.");
  if (evidenceSearch.nextCursor) {
    const next = await call("search_evidence", { panelSessionId, cursor: evidenceSearch.nextCursor });
    assert.deepEqual(next.readPoint, evidenceSearch.readPoint);
    assert.notEqual(next.evidence[0].identity.eventId, evidenceSearch.evidence[0].identity.eventId);
  }
  const liveItem = scopeSearch.scopes.find((entry: any) => entry.kind === "item" && entry.label === `${fixtureItem} · #1` && !entry.retired && entry.lifecycle === "active");
  assert.ok(liveItem, "Scope discovery identifies the exact active, positional item.");
  const liveScope = await call("get_scope", { panelSessionId, scopeId: liveItem.scopeId });
  assert.equal(liveScope.node.retired, false);
  assert.equal(liveScope.readContext.source.mode, "COMMAND");
  assert.deepEqual([...liveScope.readContext.schema.fields].sort(), ["command", "key", "modelId", "modelValues"]);
  assert.deepEqual(liveScope.readContext.item, { name: fixtureItem, position: 1 });
  const anchor = liveScope.localInjection.anchor;
  assert.equal(anchor.itemName, fixtureItem);
  assert.equal(anchor.itemPosition, 1);
  assert.equal(anchor.captureSource, "listener");
  const serverListenerFilter = { criteria: [
    { facet: "kind", polarity: "include", type: "enum", value: "ITEM-UPDATE" },
    { facet: "provenance", polarity: "include", type: "enum", value: "SERVER" },
    { facet: "observationPath", polarity: "include", type: "enum", value: "LISTENER" }
  ] };
  const boundary = await call("query_evidence", { panelSessionId, scopeId: liveItem.scopeId, filter: serverListenerFilter, limit: 100, order: "NEWEST_FIRST" });
  const profileArgs = { panelSessionId, scopeId: liveItem.scopeId, filter: serverListenerFilter, at: boundary.readPoint, limit: 100, order: "NEWEST_FIRST" };
  const profileReply = await rawCall("describe_stream", profileArgs);
  assertAgentReplyBudget("describe_stream", profileArgs, profileReply);
  let profile: any;
  if (profileReply.isError) {
    assert.equal((profileReply.structuredContent as any)?.error?.code, "RESULT_BUDGET_EXCEEDED");
    const recovery = /Retry describe_stream with maxBytes:(\d+)/.exec((profileReply.structuredContent as any).error.message);
    assert.ok(recovery, "Profile budget failures give a measured retry budget.");
    // Follow the measured budget at the same boundary, leaving other reads small.
    profile = await call("describe_stream", { ...profileArgs, maxBytes: Number(recovery[1]) });
  } else profile = profileReply.structuredContent;
  assert.ok(profile.streams.length > 0, "Stream description profiles the exact live item at a stable read point.");
  let source: any = null;
  for (const example of profile.streams.flatMap((stream: any) => stream.examples)) {
    const hydrated = await call("get_evidence", { panelSessionId, evidence: example.identity, includePayload: true, maxBytes: 65536 });
    assert.equal(hydrated.lookup.state, "RETAINED");
    const candidate = hydrated.lookup.evidence;
    if (candidate.payload?.kind === "item-update"
      && candidate.payload?.source === "server"
      && candidate.payload?.captureSource === "listener"
      && candidate.payload?.listener?.id === anchor.listenerId
      && candidate.payload?.item?.name === anchor.itemName
      && candidate.payload?.item?.position === anchor.itemPosition) {
      source = candidate;
      break;
    }
  }
  assert.ok(source, "A profiled example hydrates to the current listener-based server update for the exact item and position.");
  const modelField = liveScope.readContext.schema.fields.find((name: string) => name === "modelId");
  assert.ok(modelField, "The actual source declares the model field before a predicate is formed.");
  const modelQuery = { panelSessionId, scopeId: liveItem.scopeId, at: boundary.readPoint,
    filter: serverListenerFilter, fieldPredicates: [{ field: modelField, op: "eq", value: source.payload.update.fields[modelField] }] };
  const matchingModels = await call("query_evidence", { ...modelQuery, fields: [modelField], limit: 1 });
  assert.ok(matchingModels.totals.matching > 0, "A typed predicate based on discovered fields matches real official-client Evidence.");
  const modelCount = await call("aggregate_evidence", { ...modelQuery, aggregate: { unit: "evidence-records" } });
  assert.equal(modelCount.aggregate.count, matchingModels.totals.matching);
  assert.deepEqual(modelCount.readPoint, matchingModels.readPoint, "Model counts and examples use the same retained boundary.");
  const document = (command: string, messageText: string) => JSON.stringify({ command, key: "agent-browser.TICKER", isSnapshot: false, fields: { command, key: "agent-browser.TICKER", modelId: "MESSENGER", modelValues: { messageId: "agent-browser", messageText, messageType: "TICKER" } } });
  const baselineCount = await evaluateByValue<number>(page, "Number(document.querySelector('#update-count').textContent)");
  const validation = await call("validate_agent_candidate", { panelSessionId, pageEpoch: status.pageEpoch, draft: { evidence: source.identity, document: document("ADD", "Agent Local Injection") } });
  assert.equal(validation.valid, true, JSON.stringify(validation));
  const template = await call("prepare_local_injection", { panelSessionId, evidence: source.identity, pageEpoch: status.pageEpoch });
  assert.deepEqual([...template.local.draft.documentContract.requiredFields].sort(), ["command", "key", "modelId", "modelValues"]);
  assert.deepEqual(template.local.draft.documentContract.jsonStringFields, ["modelValues"]);
  assert.equal(typeof template.local.draft.document.fields.modelValues, "object", "Captured encoded JSON is expanded for editing");
  const edited = structuredClone(template.local.draft.document);
  edited.command = edited.fields.command = "ADD";
  edited.key = edited.fields.key = "agent-browser.TICKER";
  edited.isSnapshot = false;
  edited.fields.modelId = "MESSENGER";
  edited.fields.modelValues = { ...edited.fields.modelValues, messageId: "agent-browser", messageText: "Agent Local Injection", messageType: "TICKER" };
  const draft = await call("update_agent_document", { panelSessionId, token: template.token, document: edited });
  assert.ok(draft.local.draft.ready, JSON.stringify(draft));
  const request = { panelSessionId, token: draft.token, requestId: "browser-local-1" };
  const before = await call("query_evidence", { panelSessionId, scopeId: liveItem.scopeId, limit: 1 });
  const observationArgs = { panelSessionId, pageEpoch: status.pageEpoch, after: before.readPoint, timeoutMs: 10000, filter: { criteria: [
    { facet: "provenance", polarity: "include", type: "enum", value: "LOCAL" },
    { facet: "key", polarity: "include", type: "string", value: "agent-browser.TICKER" }
  ] } };
  // Marionette serializes commands. Start the wait on the browser background
  // before the mutation and collect its result separately.
  await evaluateByValue(background, `(self.__workbenchObservation = self.lightstreamerWorkbench.callTool("wait_for_evidence", ${JSON.stringify(observationArgs)}), true)`);
  await call("execute_local_injection", request); await call("execute_local_injection", request);
  const receipt = await call("wait_for_operation", { panelSessionId, requestId: request.requestId, timeoutMs: 10000 });
  const observation = readReply("wait_for_evidence", observationArgs, await evaluateByValue(background, "self.__workbenchObservation"));
  await evaluateByValue(background, "delete self.__workbenchObservation");
  assert.equal(observation.status, "MATCHED", "Observation sees the correlated Local Evidence without blocking execution.");
  await waitForCondition(page, `document.querySelector('#message-text').textContent === 'Agent Local Injection' && Number(document.querySelector('#update-count').textContent) === ${baselineCount + 1}`, "one browser agent injection reaches the official-client app exactly once");
  assert.deepEqual(receipt, {
    status: "COMPLETE", requestId: request.requestId, completionBoundary: "LOCAL_INJECTION_RECEIPT",
    operation: await call("get_operation", { panelSessionId, requestId: request.requestId })
  });
  const localState = await call("query_command_state", {
    panelSessionId, scopeId: liveItem.scopeId, pageEpoch: status.pageEpoch,
    projection: "local-effective", item: { name: anchor.itemName, position: anchor.itemPosition },
    key: "agent-browser.TICKER", fields: ["modelValues"]
  });
  assert.equal(localState.status, "ok", JSON.stringify(localState));
  assert.equal(localState.presence.state, "present");
  assert.equal(localState.fields[0].state, "concrete");
  assert.equal(localState.fields[0].certainty, "projected");
  assert.ok(JSON.stringify(localState.fields[0].value).includes("Agent Local Injection"));
  assert.equal(localState.fields[0].provenance.evidenceRetained, true);
  const stateBasis = await call("get_evidence", { panelSessionId, evidence: localState.fields[0].provenance.evidence, fields: ["modelValues"] });
  assert.deepEqual(stateBasis.lookup.evidence.fields.modelValues.value, localState.fields[0].value);
  const stateEvidence = await call("query_evidence", { panelSessionId, scopeId: liveItem.scopeId, at: localState.readPoint, where: { key: ["agent-browser.TICKER"], provenance: ["LOCAL"] }, limit: 1 });
  assert.equal(stateEvidence.totals.matching, 1, "The COMMAND read point is reusable through the agent interface.");
  await call("finish_agent_document", { panelSessionId, token: draft.token });
  const members = [
    { kind: "step", id: "first-update", evidence: source.identity, document: document("UPDATE", "Agent Scenario first") },
    { kind: "step", id: "second-update", evidence: source.identity, document: document("UPDATE", "Agent Scenario second") },
    { kind: "checkpoint", id: "evidence-check", name: "Both updates committed", assertions: [
      { id: "first-committed", kind: "correlated-local-evidence-exists", stepId: "first-update" },
      { id: "second-committed", kind: "correlated-local-evidence-exists", stepId: "second-update" }
    ] }
  ];
  assert.equal((await call("validate_agent_candidate", { panelSessionId, pageEpoch: status.pageEpoch, members })).valid, true);
  const scenario = await call("prepare_scenario", { panelSessionId, pageEpoch: status.pageEpoch, members });
  assert.equal(scenario.scenario.phase, "review", JSON.stringify(scenario));
  const humanInvestigation = () => evaluateByValue<{editor: boolean}>(panel, `({
    selected: [...document.querySelectorAll('[aria-selected="true"]')].map(node => node.id),
    editor: Boolean(document.querySelector('[aria-label="Ordered Scenario Steps"],[aria-label="Focused Scenario member"]')),
    find: document.querySelector('input[type="search"]')?.value
  })`);
  const projectionBefore = await humanInvestigation();
  assert.equal(projectionBefore.editor, false, "The website Scenario never enters the human panel.");
  await call("get_scenario_trace", { panelSessionId, limit: 1 });
  const independentRead = await call("query_evidence", { panelSessionId, scopeId: liveItem.scopeId, limit: 1 });
  if (independentRead.nextCursor) await call("query_evidence", { panelSessionId, cursor: independentRead.nextCursor });
  await call("search_evidence", { panelSessionId, scopeId: liveItem.scopeId, text: "scenario", limit: 1 });
  assert.deepEqual(await humanInvestigation(), projectionBefore, "Agent reads preserve the independent human investigation.");
  for (const [ordinal, message] of [[1, "Agent Scenario first"], [2, "Agent Scenario second"]] as const) {
    const command = { panelSessionId, runId: scenario.scenario.run.id, requestId: `browser-step-${ordinal}`, action: "step" };
    await call("control_scenario", command); await call("control_scenario", command);
    await settle(() => call("get_scenario_trace", { panelSessionId }), result => result.phase === "paused");
    await waitForCondition(page, `document.querySelector('#message-text').textContent === ${JSON.stringify(message)} && Number(document.querySelector('#update-count').textContent) === ${baselineCount + 1 + ordinal}`, "Scenario Step changes the inspected app exactly once");
  }
  await call("control_scenario", { panelSessionId, runId: scenario.scenario.run.id, requestId: "browser-checkpoint", action: "step" });
  let trace = await settle(() => call("get_scenario_trace", { panelSessionId }), result => result.phase === "complete");
  let checkpointFound = trace.run.trace.some((entry: any) => entry.kind === "checkpoint" && entry.checkpointId === "evidence-check");
  while (!checkpointFound && trace.nextOffset !== null) {
    trace = await call("get_scenario_trace", { panelSessionId, offset: trace.nextOffset });
    checkpointFound = trace.run.trace.some((entry: any) => entry.kind === "checkpoint" && entry.checkpointId === "evidence-check");
  }
  assert.ok(checkpointFound, "The paged trace retains the final Checkpoint.");
  await call("finish_agent_document", { panelSessionId, token: scenario.token });
  const after = await call("query_evidence", { panelSessionId, scopeId: liveItem.scopeId, where: { provenance: ["LOCAL"] }, limit: 10, includePayload: true, maxBytes: 65536 });
  assert.ok(after.evidence.some((row: any) => row.payload?.synthetic), "Agent can read marked Local Evidence after commit.");
  if (serverInjection) {
    // This is a disposable fixture's approval UI, never a production panel.
    const message = "Reviewed agent Client Message";
    const requestId = "agent-server-proof";
    const beforeSend = await evaluateByValue<number>(page,"Number(document.querySelector('#update-count').textContent)");
    const prepared = await call("prepare_server_injection",{panelSessionId,pageEpoch:status.pageEpoch,clientId:anchor.clientId,sessionId:anchor.sessionId,message,sequence:"agent_release_proof",delayTimeout:null,enqueueWhileDisconnected:false,requestId});
    assert.equal(prepared.approvalRequired,true);
    const args = {panelSessionId,token:prepared.token,requestId};
    const denied = await rawCall("execute_server_injection", args);
    assert.equal((denied.structuredContent as any)?.error?.code,"HUMAN_APPROVAL_REQUIRED");
    assert.equal(await evaluateByValue(page,"Number(document.querySelector('#update-count').textContent)"),beforeSend);
    await toolbar(async (popup, press) => {
      await waitForCondition(popup, `document.querySelector("#message")?.textContent === ${JSON.stringify(message)}`, "the exact reviewed Client Message");
      await press("Approve Client Message");
      await waitForCondition(popup, "document.querySelector('#review-title')?.textContent === 'Client Message approved'", "the approved Client Message");
    });
    assert.equal(await evaluateByValue(page,"Number(document.querySelector('#update-count').textContent)"),beforeSend,"Approval itself does not send.");
    const sent = await call("execute_server_injection",args);
    assert.equal(sent.state,"complete"); assert.equal(sent.outcome.status,"processed");
    assert.deepEqual(await call("execute_server_injection",args),sent);
    await waitForCondition(page,`document.querySelector('#message-text').textContent === ${JSON.stringify(message)} && Number(document.querySelector('#update-count').textContent) === ${beforeSend+1}`,"one reviewed Client Message reaches the fixture through Lightstreamer Server");
    const recovered = await call("recover_server_injection",{panelSessionId,requestId});
    assert.deepEqual(recovered.outcome,sent.outcome);
    console.log("Reviewed Server Injection passed: blocked before approval, one send, retained receipt and independently observed fixture update.");
  }
}

async function verifyRetainedEvidence(call: Tool, panelSessionId: string, status: any) {
  const query = await call("query_evidence", { panelSessionId, within: "page", text: "cdp-same-tab-four", limit: 10, includePayload: true, maxBytes: 65536 });
  assert.ok(query.evidence.some((entry: any) => entry.payload?.item?.name === "cdp-same-tab-four"));
  const statusAfterPayloadRead = await call("get_status", { panelSessionId });
  assert.equal(statusAfterPayloadRead.history.lastCoherentQuery, undefined, "Even a hydrated IndexedDB query cannot expand later status output.");
  assert.ok(!JSON.stringify(statusAfterPayloadRead).includes("cdp-live-four"), "Status omits captured field values.");
  const summary = await call("summarize_evidence", { panelSessionId, within: "page", text: "cdp-same-tab-four", where: { kind: ["ITEM-UPDATE"], mode: ["MERGE"] }, facet: "kind" });
  assert.equal(summary.totals.matching, query.totals.matching);
  assert.equal(summary.distinctTotal, 1);
  assert.equal(summary.values[0].value.value, "ITEM-UPDATE");
  assert.equal(summary.evidence, undefined, "Indexed summaries do not send source events.");
  const sample = { within: "page", text: "cdp-same-tab-four", where: { kind: ["ITEM-UPDATE"], mode: ["MERGE"] }, fields: ["value"], limit: 1 };
  const projected = await call("query_evidence", { panelSessionId, ...sample, at: summary.readPoint });
  const combined = await call("query_evidence", { panelSessionId, ...sample, where: { mode: ["MERGE"] },
    at: summary.readPoint, discover: [{ facet: "kind", limit: 40 }] });
  assert.deepEqual(combined.evidence, projected.evidence);
  assert.equal(combined.discoveries.kind.nextCursor, null);
  assert.equal(combined.discoveries.kind.values[0].count, summary.values[0].count);
  const bundle = await call("read_bundle", { panelSessionId, pageEpoch: status.pageEpoch, at: summary.readPoint,
    maxBytes: 16384, operations: [
      { id: "kinds", kind: "summary", args: { within: sample.within, text: sample.text, where: sample.where, facet: "kind" } },
      { id: "row", kind: "evidence", args: sample }
    ] });
  assert.equal(bundle.status, "COMPLETE");
  for (const entry of bundle.results) assert.deepEqual(entry.result.readPoint, summary.readPoint);
  assert.deepEqual(bundle.results[0].result.values, summary.values);
  assert.deepEqual(bundle.results[1].result.evidence, projected.evidence);
  assert.deepEqual(projected.evidence[0].fields, { value: { state: "concrete", value: "cdp-live-four" } });
  assert.equal(projected.evidence[0].payload, undefined);
  const exact = await call("get_evidence", { panelSessionId, evidence: projected.evidence[0].identity, fields: ["value"] });
  assert.deepEqual(exact.lookup.evidence.fields, projected.evidence[0].fields);
  assert.ok(status.capabilities.includes("search_evidence") && status.capabilities.includes("search_scope"));
  const scopes = await call("search_scope", { panelSessionId, text: "CDP-SAME-TAB-CLIENT", limit: 100 });
  assert.ok(scopes.scopes.some((entry: any) => entry.kind === "client" && entry.label === "cdp-same-tab-client"), JSON.stringify(scopes));
  const found = await call("search_evidence", { panelSessionId, within: "page", text: "CDP-SAME-TAB", limit: 1, includePayload: true, maxBytes: 65536 });
  assert.ok(found.total > 1 && found.nextCursor, "The panel can paginate retained Evidence search.");
  const continued = await call("search_evidence", { panelSessionId, cursor: found.nextCursor });
  assert.deepEqual(continued.readPoint, found.readPoint);
  assert.ok(continued.evidence[0].identity.sequence > found.evidence[0].identity.sequence);
  assert.equal(continued.search.within, "page");
  const current = await call("search_evidence", { panelSessionId, text: "CDP-SAME-TAB", within: "current-investigation", limit: 1 });
  assert.equal(current.search.within, "current-investigation");
  const profile = await call("describe_stream", { panelSessionId, limit: 100 });
  assert.ok(profile.sampled > 0 && profile.streams.length > 0, "The browser agent exposes bounded stream discovery.");
  const kinds = await call("query_evidence", { panelSessionId, within: "page", limit: 1, discover: [{ facet: "kind", limit: 10 }] });
  assert.equal(kinds.discoveries.kind.state, "AVAILABLE");
  const observation = await call("wait_for_evidence", { panelSessionId, pageEpoch: status.pageEpoch, after: kinds.readPoint, timeoutMs: 0, filter: { criteria: [{ facet: "key", polarity: "include", type: "string", value: "unobserved-agent-proof-key" }] } });
  assert.equal(observation.status, "TIMED_OUT", JSON.stringify(observation));
}

async function settle(read: () => Promise<any>, done: (value: any) => boolean) {
  for (let attempt = 0; attempt < 400; attempt++) { const result = await read(); if (done(result)) return result; await new Promise(resolve => setTimeout(resolve, 50)); }
  throw new Error("Agent operation did not settle.");
}
