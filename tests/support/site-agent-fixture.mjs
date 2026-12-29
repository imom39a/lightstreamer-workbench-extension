import assert from "node:assert/strict";

/** Use the repository's disposable server-injection page only. */
export async function proveOfficialClient({panelSessionId, page, tool, wait, approve, discard, browser}) {
  const url = new URL(await page("location.href"));
  assert.ok(url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname));
  assert.equal(url.pathname, "/mutate-reinject.html");
  assert.equal(url.searchParams.get("capture"), "listener");
  assert.equal(url.searchParams.get("server-injection"), "1");
  assert.equal(await page("document.title"), "Mutate and Reinject Lightstreamer Fixture");
  const item = "scenario.server-injection";
  const count = () => page("Number(document.getElementById('update-count').textContent)");
  const message = () => page("document.getElementById('message-text').textContent");
  await wait(async () => (await count()) >= 1, "the official client's initial Item Update");
  const {pageEpoch, capabilities, readContract} = await tool("get_status", {panelSessionId});
  assert.equal(readContract.commandReadVersion, 2, "Rebuild the extension and companion together for COMMAND verification.");
  for (const name of ["prepare_local_injection", "execute_local_injection", "prepare_server_injection", "execute_server_injection"]) {
    assert.ok(capabilities.includes(name), name);
  }
  // Subscribe again through the fixture client so a real snapshot arrives
  // after authorization, even when the initial snapshot predated this session.
  const initial = await count();
  const snapshots = () => tool("query_evidence", {panelSessionId, within: "page",
    where: {kind: ["ITEM-UPDATE"], provenance: ["SERVER"]}, limit: 1});
  const before = await snapshots();
  await page(`(() => {
    const {client, subscription} = window.LSEW_MUTATE_FIXTURE;
    client.unsubscribe(subscription);
    client.subscribe(subscription);
  })()`);
  await wait(async () => (await count()) === initial + 1, "a fresh server snapshot");
  // The page listener can render before the session commits the new snapshot.
  // Selecting the old subscription during this window leaves a retired Scope.
  await wait(async () => (await snapshots()).totals.matching > before.totals.matching,
    "the new server snapshot in Workbench");
  const scope = await wait(async () => {
    const {scopes} = await tool("search_scope", {panelSessionId, text: item, kind: "item"});
    return scopes.find(row => row.label === item + " · #1" && !row.retired && row.lifecycle === "active");
  }, "the active official-client item");
  const {localInjection: {anchor}} = await tool("get_scope", {panelSessionId, scopeId: scope.scopeId});
  const source = await wait(async () => {
    const {evidence} = await tool("query_evidence", {panelSessionId, scopeId: scope.scopeId,
      where: {kind: ["ITEM-UPDATE"], provenance: ["SERVER"]}, limit: 5, includePayload: true, maxBytes: 65536});
    return evidence.find(row => row.payload?.captureSource === "listener" && row.payload.listener?.id === anchor.listenerId);
  }, "listener-level Evidence");
  const baseline = await count();
  const prepared = await tool("prepare_local_injection", {panelSessionId, pageEpoch, evidence: source.identity});
  const {document} = prepared.local.draft;
  const text = `${browser} website Local Injection`;
  document.command = document.fields.command = "ADD";
  document.key = document.fields.key = "site-agent.TICKER";
  document.isSnapshot = false;
  document.fields.modelValues = {...document.fields.modelValues, messageId: "site-agent", messageText: text, messageType: "TICKER"};
  const draft = await tool("update_agent_document", {panelSessionId, document, token: prepared.token});
  assert.equal(draft.local.draft.ready, true);
  const requestId = "site-local";
  const localRequest = {panelSessionId, requestId, token: draft.token};
  await tool("execute_local_injection", localRequest);
  await tool("execute_local_injection", localRequest);
  const receipt = await tool("wait_for_operation", {panelSessionId, requestId, timeoutMs: 10000});
  assert.equal(receipt.status, "COMPLETE");
  await wait(async () => await message() === text && await count() === baseline + 1, "the Local Injection in the app");
  const local = await tool("query_evidence", {panelSessionId, scopeId: scope.scopeId,
    where: {provenance: ["LOCAL"], key: [document.key]}, limit: 1});
  assert.equal(local.totals.matching, 1);
  await tool("finish_agent_document", {panelSessionId, token: draft.token});
  console.log("Official-client listener, Local Injection, retained Local Evidence and app update passed.");

  const search = await tool("query_command_rows", {panelSessionId, pageEpoch, within: "page", projection: "local-effective",
    fieldPredicates: [{field: "modelValues", path: ["messageId"], op: "eq", value: "site-agent"}],
    fields: ["modelValues.messageText"], compact: true});
  assert.equal(search.total, 1);
  const [row] = search.rows;
  assert.equal(row.target.scopeId, scope.scopeId);
  assert.equal(row.target.key, document.key);
  assert.equal(row.fields[0].value, text);
  const selected = {panelSessionId, pageEpoch, subscription: row.target.subscriptionId, itemPosition: 1,
    projection: "local-effective", key: row.target.key, fields: ["modelValues.messageText"], compact: true};
  const old = await tool("query_command_state", {...selected, snapshot: true});
  const patchedText = `${browser} guarded update`;
  const patch = {panelSessionId, pageEpoch, scopeId: row.target.scopeId, key: row.target.key,
    patch: {modelValues: {messageText: patchedText}},
    ifRow: {intervalId: old.boundary.intervalId, sequence: old.presence.provenance.sequence}};
  const condition = {field: "modelValues", path: ["messageText"], op: "eq"};
  const blocked = await tool("prepare_local_injection", {...patch, ifMatches: [{...condition, value: "stale"}]}, true);
  assert.equal(blocked.error.code, "PRECONDITION_FAILED");
  assert.equal(blocked.error.recovery.thisCallDelivered, false);
  const ready = await tool("prepare_local_injection", {...patch, ifMatches: [{...condition, value: text}], maxBytes: 65536});
  // A scope-authored patch retains the Lightstreamer field's encoded text.
  assert.equal(JSON.parse(ready.local.draft.document.fields.modelValues).messageText, patchedText);
  assert.equal(ready.local.draft.ready, true);
  await tool("execute_local_injection", {panelSessionId, token: ready.token, requestId: "site-patch"});
  const checked = await tool("wait_for_operation", {panelSessionId, requestId: "site-patch", timeoutMs: 10000,
    expect: {field: "modelValues.messageText", equals: patchedText, stableForMs: 100}});
  assert.equal(checked.verification.status, "STABLE", JSON.stringify(checked.verification));
  const diff = await tool("query_command_state", {...selected, compareTo: old.snapshotId});
  assert.equal(diff.comparison.status, "CHANGED");
  assert.equal(diff.comparison.changes[0].before, text);
  assert.equal(diff.comparison.changes[0].after, patchedText);
  await wait(async () => await message() === patchedText && await count() === baseline + 2, "the guarded update in the app");
  await tool("finish_agent_document", {panelSessionId, token: ready.token});
  console.log("Current COMMAND search, guard rejection, patch, verification, comparison and app update passed.");

  const update = structuredClone(document);
  const scenarioText = `${browser} website Scenario Step`;
  update.command = update.fields.command = "UPDATE";
  update.fields.modelValues.messageText = scenarioText;
  const members = [
    {kind: "step", id: "update", evidence: source.identity, document: JSON.stringify(update)},
    {kind: "checkpoint", id: "check", name: "Update committed", assertions: [
      {id: "committed", kind: "correlated-local-evidence-exists", stepId: "update"}
    ]}
  ];
  const plan = await tool("prepare_scenario", {panelSessionId, pageEpoch, members});
  assert.equal(plan.scenario.phase, "review");
  const runId = plan.scenario.run.id;
  const step = {panelSessionId, runId, requestId: "site-step", action: "step"};
  await tool("control_scenario", step);
  await tool("control_scenario", step);
  const trace = (offset = 0) => tool("get_scenario_trace", {panelSessionId, offset, maxBytes: 65536});
  await wait(async () => (await trace()).phase === "paused", "the Scenario to pause after one Step");
  await wait(async () => await message() === scenarioText && await count() === baseline + 3, "one Scenario update in the app");
  await tool("control_scenario", {...step, requestId: "site-checkpoint"});
  await wait(async () => (await trace()).phase === "complete", "the Scenario Checkpoint");
  let progress = await trace();
  while (!progress.run.trace.some(row => row.kind === "checkpoint" && row.checkpointId === "check")) {
    assert.ok(progress.nextOffset > progress.offset, "Trace must contain the Evidence Checkpoint.");
    progress = await trace(progress.nextOffset);
  }
  await tool("finish_agent_document", {panelSessionId, token: plan.token});
  console.log("Scenario Step delivered once and the correlated Evidence Checkpoint passed.");

  const body = `${browser} reviewed website Client Message`;
  const draftMessage = {panelSessionId, pageEpoch, clientId: anchor.clientId, sessionId: anchor.sessionId,
    sequence: "site_agent_proof", delayTimeout: null, enqueueWhileDisconnected: false};
  const rejected = {panelSessionId, requestId: "site-discard"};
  const unused = await tool("prepare_server_injection", {...draftMessage, ...rejected, message: "Please discard"});
  await discard("Please discard");
  assert.equal((await tool("recover_server_injection", rejected)).state, "aborted");
  await tool("execute_server_injection", {...rejected, token: unused.token}, true);
  assert.equal(await count(), baseline + 3, "Discarding prevents delivery.");
  const server = await tool("prepare_server_injection", {...draftMessage, requestId: "site-send", message: body});
  assert.equal(server.approvalRequired, true);
  const request = {panelSessionId, requestId: "site-send", token: server.token};
  const denied = await tool("execute_server_injection", request, true);
  assert.equal(denied.error.code, "HUMAN_APPROVAL_REQUIRED");
  await approve(body);
  assert.equal(await count(), baseline + 3, "Approving a message does not send it.");
  const sent = await tool("execute_server_injection", request);
  assert.equal(sent.state, "complete");
  assert.equal(sent.outcome.status, "processed");
  assert.deepEqual(await tool("execute_server_injection", request), sent);
  await wait(async () => await message() === body && await count() === baseline + 4, "one reviewed Client Message in the app");
  const recovered = await tool("recover_server_injection", {panelSessionId, requestId: request.requestId});
  assert.deepEqual(recovered.outcome, sent.outcome);
  console.log("Reviewed Server Injection was blocked before approval and reached the fixture exactly once.");
}
