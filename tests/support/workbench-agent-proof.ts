import assert from "node:assert/strict";
import { click, type CdpRequestClient, evaluateRequestByValue as evaluateByValue, waitForCondition } from "./chrome-extension-cdp";
import { AGENT_TOOLS } from "../../src/agent/protocol";

function assertAgentReplyBudget(name: string, args: Record<string, unknown>, reply: unknown) {
  // A continuation's chosen budget belongs to its panel-owned cursor. Every
  // other reply, including discovery, status, mutations and failures, is small
  // by default after text/structured serialization.
  const budget = args.cursor ? 65536 : Number(args.maxBytes ?? 8192);
  assert.ok(Buffer.byteLength(JSON.stringify(reply)) <= budget, `${name} respects its serialized browser agent budget`);
}

export async function enableBrowserAgent(panel: CdpRequestClient, page: CdpRequestClient) {
  assert.equal(await evaluateByValue(panel, "typeof window.lightstreamerWorkbench"), "undefined");
  await headerState(panel, "Off");
  const label = await evaluateByValue<string>(panel, "document.querySelector('.workbench-react__agent-access').textContent.trim()");
  await click(panel, "button", label);
  await click(panel, "button", "Use browser agent");
  await headerState(panel, "On");
  await waitForCondition(panel, "typeof window.lightstreamerWorkbench?.callTool === 'function'", "private panel agent API");
  assert.equal(await evaluateByValue(page, "typeof window.lightstreamerWorkbench"), "undefined");
}

function callBrowserTool(panel: CdpRequestClient, name: string, args: Record<string, unknown>) {
  return evaluateByValue<any>(panel, `window.lightstreamerWorkbench.callTool(${JSON.stringify(name)}, ${JSON.stringify(args)})`);
}

/** Verify the shipped panel against an official Lightstreamer application. */
export async function proveAgentFixture(panel: CdpRequestClient, page: CdpRequestClient, options: { browser?: "chrome" | "firefox"; fixtureItem?: string; serverInjection?: boolean } = {}) {
  const firefox = options.browser === "firefox";
  const rawCall = (name: string, args: Record<string, unknown>) => callBrowserTool(panel, name, args);
  const readReply = (name: string, args: Record<string, unknown>, reply: any) => {
    assertAgentReplyBudget(name, args, reply);
    const text = (reply.content as Array<{ type: string; text: string }>).filter(part => part.type === "text").map(part => part.text).join("\n");
    assert.ok(!reply.isError, `${name}: ${text}`);
    assert.ok(reply.structuredContent, `${name} provides structured browser agent output`);
    return JSON.parse(text);
  };
  const call = async (name: string, args: Record<string, unknown> = {}) => readReply(name, args, await rawCall(name, args));
  const sessions = await settle(() => call("list_panel_sessions"), sessions => sessions.length === 1);
  await headerState(panel, "On");
  assert.equal(sessions.length, 1);
  const panelSessionId = sessions[0].panelSessionId;
  const status = await call("get_status", { panelSessionId });
  assert.equal(status.history.lastCoherentQuery, undefined, "Status never exposes the panel's cached Evidence query.");
  const pageUrl = await evaluateByValue<string>(page, "location.origin + location.pathname");
  assert.equal(status.inspectedPage.urlWithoutQuery, pageUrl);
  assert.equal(status.permission, "local", "A normal connection grants inspection and Local Injection without settings.");
  assert.ok(status.capabilities.includes("search_evidence") && status.capabilities.includes("search_scope"));
  assert.ok(status.capabilities.includes("query_command_state") && status.capabilities.includes("wait_for_operation"));
  if (firefox) {
    assert.equal(status.inspectedPage.browser, "firefox");
    assert.equal(typeof status.inspectedPage.browserTabId, "number");
    assert.equal(status.inspectedPage.chromeTabId, undefined);
  }
  const fixtureItem = options.fixtureItem ?? "scenario.mutate-reinject";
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
  // Marionette serializes commands. Start the wait in the private panel frame
  // before the mutation, then await it separately to avoid blocking delivery.
  await evaluateByValue(panel, `(window.__workbenchObservation = window.lightstreamerWorkbench.callTool("wait_for_evidence", ${JSON.stringify(observationArgs)}), true)`);
  await call("execute_local_injection", request); await call("execute_local_injection", request);
  const receipt = call("wait_for_operation", { panelSessionId, requestId: request.requestId, timeoutMs: 10000 });
  const observation = readReply("wait_for_evidence", observationArgs, await evaluateByValue(panel, "window.__workbenchObservation"));
  await evaluateByValue(panel, "delete window.__workbenchObservation");
  assert.equal(observation.status, "MATCHED", "Observation sees the correlated Local Evidence without blocking execution.");
  await waitForCondition(page, `document.querySelector('#message-text').textContent === 'Agent Local Injection' && Number(document.querySelector('#update-count').textContent) === ${baselineCount + 1}`, "one browser agent injection reaches the official-client app exactly once");
  assert.deepEqual(await receipt, {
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
  await waitForCondition(panel, `document.querySelectorAll('[aria-label="Ordered Scenario Steps"] ol li').length === 3 && document.querySelector('[aria-label="Step 1 reviewed JSON"]')?.textContent.includes('Agent Scenario first')`, "agent-prepared Scenario projects the explicit queue and one focused reviewed document");
  assert.equal(await evaluateByValue(panel, `document.querySelectorAll('[aria-label="Focused Scenario member"] article').length`), 1, "Only one focused Step document is mounted for a multi-member browser agent Scenario.");
  assert.ok(await evaluateByValue(panel, `document.querySelector('[aria-label="Focused Scenario member"]').textContent.includes(${JSON.stringify(source.identity.eventId)})`), "Focused Step retains the captured Source identity separately from its amended Draft.");
  // Human focus is presentation state, so opening the second Step must retain
  // the reviewed execution plan/token and must not alter the next Run ordinal.
  const queueToggleVisible = await evaluateByValue<boolean>(panel, `[...document.querySelectorAll("button")].some(button => button.textContent.trim() === "Scenario queue" && button.getBoundingClientRect().width > 0)`);
  if (queueToggleVisible) await click(panel, "button", "Scenario queue");
  const secondStepLabel = await evaluateByValue<string>(panel, `document.querySelector('[aria-label="Ordered Scenario Steps"] ol li:nth-child(2) button').textContent.trim()`);
  await click(panel, '[aria-label="Ordered Scenario Steps"] ol li:nth-child(2) button', secondStepLabel);
  await waitForCondition(panel, `document.querySelector('[aria-label="Step 2 reviewed JSON"]')?.textContent.includes('Agent Scenario second')`, "human opens the second agent-prepared reviewed Step");
  const projection = () => evaluateByValue<string>(panel, `JSON.stringify({
    focused: document.querySelector('[aria-label="Ordered Scenario Steps"] button[aria-pressed="true"]')?.textContent,
    document: document.querySelector('[aria-label="Step 2 reviewed JSON"]')?.textContent,
    captureSearch: document.querySelector('[aria-label="Search captured updates"]')?.value,
    captureOperation: document.querySelector('[aria-label="Captured operation"]')?.value,
    captureSelection: [...document.querySelectorAll('[aria-label="Scenario captured updates"] input[type="checkbox"]')].map(input => [input.getAttribute('aria-label'), input.checked]),
    queueScroll: document.querySelector('[aria-label="Ordered Scenario Steps"] ol')?.scrollTop
  })`);
  const projectionBefore = await projection();
  await call("get_scenario_trace", { panelSessionId, limit: 1 });
  const independentRead = await call("query_evidence", { panelSessionId, scopeId: liveItem.scopeId, limit: 1 });
  if (independentRead.nextCursor) await call("query_evidence", { panelSessionId, cursor: independentRead.nextCursor });
  await call("search_evidence", { panelSessionId, scopeId: liveItem.scopeId, text: "scenario", limit: 1 });
  assert.equal(await projection(), projectionBefore, "Agent reads preserve human capture controls, focused queue member and reviewed Draft.");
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
  if (options.serverInjection) {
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
    await click(panel,"button","Review Client Message");
    await waitForCondition(panel,`document.querySelector('[aria-label="Reviewed Server Injection"] pre')?.textContent === ${JSON.stringify(message)}`,"exact reviewed Server message");
    await click(panel,"button","Approve exact Client Message for agent send");
    assert.equal(await evaluateByValue(page,"Number(document.querySelector('#update-count').textContent)"),beforeSend,"Approval itself does not send.");
    const sent = await call("execute_server_injection",args);
    assert.equal(sent.state,"complete"); assert.equal(sent.outcome.status,"processed");
    assert.deepEqual(await call("execute_server_injection",args),sent);
    await waitForCondition(page,`document.querySelector('#message-text').textContent === ${JSON.stringify(message)} && Number(document.querySelector('#update-count').textContent) === ${beforeSend+1}`,"one reviewed Client Message reaches the fixture through Lightstreamer Server");
    const recovered = await call("recover_server_injection",{panelSessionId,requestId});
    assert.deepEqual(recovered.outcome,sent.outcome);
    await click(panel,"button","Finish");
    console.log("Reviewed Server Injection passed: blocked before approval, one send, retained receipt and independently observed fixture update.");
  }
  await disableBrowserAgent(panel);
  await waitForCondition(panel, "!window.lightstreamerWorkbench", "direct access revocation");
  console.log(`Agent browser proof passed: direct panel API → ${firefox ? "Firefox" : "Chrome"} panel → official Lightstreamer listener → verified app DOM, duplicate suppression, ordered Scenario and revocation.`);
}

/** Direct access is confined to the owning Panel Session. */
export async function verifyBrowserTools(panel: CdpRequestClient, expectedUrl: string, firefox = false) {
  await headerState(panel, "On");
  await waitForCondition(panel, "typeof window.lightstreamerWorkbench?.callTool === 'function'", "private browser agent API");
  const catalog = await evaluateByValue<Array<{ name: string }>>(panel, "window.lightstreamerWorkbench.listTools()");
  assert.deepEqual(catalog.map(tool => tool.name), AGENT_TOOLS.map(tool => tool.name));
  assert.ok(Buffer.byteLength(JSON.stringify(catalog)) <= 160 * 1024, "Explicit browser tool schemas fit the catalog budget.");
  const call = async (name: string, args: Record<string, unknown> = {}, error?: string) => {
    const reply = await callBrowserTool(panel, name, args);
    assertAgentReplyBudget(name, args, reply);
    const value = JSON.parse(reply.content[0].text);
    assert.deepEqual(reply.structuredContent, Array.isArray(value) ? { items: value } : value);
    if (error) {
      assert.equal(reply.isError, true);
      assert.equal(value.error.code, error);
      assert.equal(value.error.automaticRetry, false);
    } else assert.ok(!reply.isError, `${name}: ${reply.content[0].text}`);
    return value;
  };
  const sessions = await call("list_panel_sessions");
  assert.equal(sessions.length, 1);
  const [{ panelSessionId, tabId, extensionOrigin }] = sessions;
  assert.equal(extensionOrigin, await evaluateByValue(panel, "location.origin"));
  assert.equal(tabId, await evaluateByValue(panel, "chrome.devtools.inspectedWindow.tabId"));
  const status = await call("get_status", { panelSessionId });
  assert.deepEqual(status.inspectedPage, { ...(firefox ? { browser: "firefox", browserTabId: tabId } : { chromeTabId: tabId }), urlWithoutQuery: expectedUrl });
  assert.equal(status.permission, "local");
  assert.equal(status.readContract.version, 2);
  assert.ok(status.capabilities.includes("query_evidence") && status.capabilities.includes("execute_local_injection"));
  await call("get_status", { panelSessionId, extra: true }, "INVALID_ARGUMENT");
  await call("get_status", { panelSessionId: "different-session" }, "ACCESS_REVOKED");
  assert.equal(status.history.lastCoherentQuery, undefined, "Status never exposes the panel's cached Evidence query.");
  assert.ok(status.capabilities.includes("query_command_state") && status.capabilities.includes("wait_for_operation"));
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

async function headerState(panel: CdpRequestClient, state: "Waiting" | "On" | "Off") {
  await waitForCondition(panel, `document.querySelector('.workbench-react__agent-access')?.textContent.trim() === ${JSON.stringify("Agent access " + state)}`, `Agent access ${state}`, 20000);
}

async function disableBrowserAgent(panel: CdpRequestClient) {
  const before = await evaluateByValue<string>(panel, "document.querySelector('.workbench-react__agent-access').textContent.trim()");
  await click(panel, "button", before);
  assert.equal(await evaluateByValue(panel, "document.querySelector('.workbench-react__agent-access').textContent.trim()"), before, "The header opens More without changing access.");
  await click(panel, "button", "Turn agent access off");
  await click(panel, "button", "Back to prior investigation");
}

async function settle(read: () => Promise<any>, done: (value: any) => boolean) {
  for (let attempt = 0; attempt < 400; attempt++) { const result = await read(); if (done(result)) return result; await new Promise(resolve => setTimeout(resolve, 50)); }
  throw new Error("Agent operation did not settle.");
}
export { click };
