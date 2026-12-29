import { afterEach, describe, expect, it, vi } from "vitest";
import Ajv from "ajv";
import { AGENT_TOOLS } from "../src/agent/protocol";
import { agentToolFailure } from "../src/agent/tool-result";
import { createAgentService } from "../src/extension/panel/agent-service";
import { createWorkbenchRuntime, type WorkbenchRuntime } from "../src/extension/panel/workbench-runtime";
import type { LightstreamerEventEnvelope } from "../src/core/event-envelope";
import { createAuthoritativeHistory } from "./support/authoritative-history";

const runtimes: WorkbenchRuntime[] = [];
afterEach(async () => { vi.restoreAllMocks(); await Promise.all(runtimes.splice(0).map(runtime => runtime.disposeAndWait())); });
function event(id: number, kind: LightstreamerEventEnvelope["kind"]): LightstreamerEventEnvelope {
  return { id: `recovery-${id}`, timestamp: id, direction: "inbound", source: "server", captureSource: "listener", synthetic: false, kind,
    client: { id: "client", sessionId: "session", status: "CONNECTED:WS-STREAMING" },
    subscription: { id: "sub", mode: "COMMAND", items: ["rows"], fields: ["command", "key", "qty"], active: true, subscribed: true },
    listener: { id: "listener", callbacks: ["onItemUpdate"] }, item: { name: "rows", position: 1 },
    topology: { version: 1, kind: "item-observed", pageEpoch: "epoch", captureSequence: id, provenance: { instrumentationSource: "official-public-api" }, coverage: { status: "complete", getters: {} } },
    ...(kind === "item-update" ? { update: { command: "ADD", key: "row", isSnapshot: false, fields: { command: "ADD", key: "row", qty: 1 }, changedFields: { command: "ADD", key: "row", qty: 1 } } } : {}) };
}
async function fixture() {
  const history = createAuthoritativeHistory({ precommitted: [event(1, "client-created"), event(2, "client-status"), event(3, "subscription-created"), event(4, "subscription-started"), event(5, "listener-added"), event(6, "item-update")] });
  const execute = vi.fn(async () => ({ requestId: "wire", ok: true, status: "success" as const, timestamp: 10, attemptedCount: 1, deliveredCount: 1, failedCount: 0 }));
  const runtime = createWorkbenchRuntime({ history, captureStatus: "capturing", localInjectionExecutor: { execute } }); runtimes.push(runtime);
  await vi.waitFor(() => expect(runtime.getSnapshot().evidence.loading).toBe(false));
  let permission: "local" | "read" | "off" = "local";
  const service = createAgentService(runtime.agent!, "panel", () => permission);
  const call = (name: string, args: Record<string, unknown> = {}, signal?: AbortSignal) => service.call(name, { panelSessionId: "panel", ...args }, { signal }) as Promise<any>;
  const evidence = (await call("query_evidence", { within: "page" })).evidence.find((row: any) => row.identity.eventId === "recovery-6").identity;
  const pageEpoch = (await call("get_status")).pageEpoch;
  return { runtime, history, service, execute, evidence, pageEpoch, call, grant(value: typeof permission) { permission = value; } };
}
const document = (qty = 1) => ({ command: "ADD", key: "row", isSnapshot: false, fields: { command: "ADD", key: "row", qty } });

describe("recoverable agent document publication", () => {
  it.each(["prepare_local_injection", "prepare_scenario"])("cancels %s before final publication", async name => {
    const { runtime, call, evidence, pageEpoch, execute } = await fixture();
    let release!: () => void;
    const original = runtime.agent!.query;
    vi.spyOn(runtime.agent!, "query").mockImplementationOnce(async input => { await new Promise<void>(resolve => { release = resolve; }); return original(input); });
    const controller = new AbortController();
    const args = name === "prepare_scenario" ? { members: [{ kind: "step", id: "one", evidence }] } : { evidence };
    const pending = call(name, { pageEpoch, requestId: "cancelled", ...args }, controller.signal);
    const rejected = expect(pending).rejects.toThrow("QUERY_CANCELLED");
    await vi.waitFor(() => expect(release).toBeTypeOf("function")); controller.abort(); release(); await rejected;
    expect(runtime.agent!.local().draft).toBeNull(); expect(runtime.agent!.scenario()).toBeNull(); expect(execute).not.toHaveBeenCalled();
    expect((await call(name, { pageEpoch, requestId: "replacement", ...args })).token).toBeTruthy();
  });

  it("recovers and reuses a lost prepare reply without another publication", async () => {
    const { runtime, call, evidence, pageEpoch } = await fixture();
    const prepare = vi.spyOn(runtime.agent!, "prepare");
    const args = { requestId: "prepare", evidence, pageEpoch, document: document() };
    const first = await call("prepare_local_injection", args);
    const recovered = await call("recover_agent_document", { requestId: "prepare" });
    expect(recovered.token).toBe(first.token);
    expect((await call("prepare_local_injection", args)).token).toBe(first.token); expect(prepare).toHaveBeenCalledTimes(1);
    await expect(call("prepare_local_injection", { ...args, document: document(2) })).rejects.toThrow("REQUEST_ID_CONFLICT");
  });

  it("recovers a rotated edit token and rejects a superseded receipt", async () => {
    const { runtime, call, evidence, pageEpoch } = await fixture();
    const prepared = await call("prepare_local_injection", { requestId: "prepare", evidence, pageEpoch });
    const edit = vi.spyOn(runtime.agent!, "edit");
    const args = { requestId: "edit", token: prepared.token, document: document(2) };
    const updated = await call("update_agent_document", args);
    expect(updated.token).not.toBe(prepared.token);
    expect((await call("recover_agent_document", { requestId: "edit" })).token).toBe(updated.token);
    expect((await call("update_agent_document", args)).token).toBe(updated.token); expect(edit).toHaveBeenCalledTimes(1);
    await expect(call("recover_agent_document", { requestId: "prepare" })).rejects.toThrow("TARGET_CHANGED");
    expect((await call("recover_agent_document")).token).toBe(updated.token);
  });

  it("protects human edits and denies token recovery to an inspection-only grant", async () => {
    const { runtime, call, evidence, pageEpoch, grant } = await fixture();
    const prepared = await call("prepare_local_injection", { requestId: "prepare", evidence, pageEpoch });
    grant("read"); await expect(call("recover_agent_document", { requestId: "prepare" })).rejects.toThrow("ACCESS_REVOKED"); grant("local");
    runtime.dispatch({ type: "set-local-injection-json", text: JSON.stringify(document(9)) });
    await expect(call("recover_agent_document", { requestId: "prepare" })).rejects.toThrow("TARGET_CHANGED");
    await expect(call("abort_agent_document", { token: prepared.token })).rejects.toThrow("TARGET_CHANGED");
    expect(runtime.agent!.local().draft?.document?.fields.qty).toBe(9);
  });

  it.each(["prepare_local_injection", "prepare_scenario"])("aborts only an unchanged unexecuted %s", async name => {
    const { runtime, call, evidence, pageEpoch, execute } = await fixture();
    const args = name === "prepare_scenario" ? { members: [{ kind: "step", id: "one", evidence }] } : { evidence };
    const prepared = await call(name, { pageEpoch, requestId: "prepare", ...args });
    expect(await call("abort_agent_document", { token: prepared.token })).toEqual({ aborted: true });
    expect(runtime.agent!.local().draft).toBeNull(); expect(runtime.agent!.scenario()).toBeNull(); expect(execute).not.toHaveBeenCalled();
    expect((await call(name, { pageEpoch, requestId: "next", ...args })).token).toBeTruthy();
  });

  it("keeps execute-once receipts correlated to exact committed Evidence", async () => {
    const { call, evidence, pageEpoch, execute } = await fixture();
    const prepared = await call("prepare_local_injection", { requestId: "prepare", evidence, pageEpoch });
    const args = { token: prepared.token, requestId: "execute" }; await call("execute_local_injection", args);
    await vi.waitFor(async () => expect((await call("get_operation", { requestId: "execute" })).state).toBe("complete"));
    const receipt = await call("get_operation", { requestId: "execute" });
    expect(receipt.evidence.state).toBe("committed");
    expect((await call("get_evidence", { evidence: receipt.evidence.identity })).lookup.evidence.identity).toEqual(receipt.evidence.identity);
    await call("execute_local_injection", args); expect(execute).toHaveBeenCalledTimes(1);
    await expect(call("abort_agent_document", { token: prepared.token })).rejects.toThrow("TARGET_CHANGED");
  });
});

describe("current COMMAND row patches", () => {
  async function patchFixture() {
    const target = await fixture();
    const scopeId = target.runtime.agent!.scopeSearchSnapshot().nodes.find(node => node.kind === "item")!.id;
    const prepare = (patch: Record<string, unknown>, options: Record<string, unknown> = {}) =>
      target.call("prepare_local_injection", { scopeId, pageEpoch: target.pageEpoch, key: "row", patch, ...options });
    async function update(sequence: number, qty: string | number | null, key = "row") {
      const source = event(sequence, "item-update");
      const fields = { command: "UPDATE", key, qty };
      await target.history.offer({ ...source, update: { ...source.update!, command: "UPDATE", key, fields, changedFields: { qty } } }).settled;
    }
    return { ...target, scopeId, prepare, update };
  }

  it("uses the latest projected fields, protects nested values and reports server replacement without sending again", async () => {
    const { prepare, update, execute, call } = await patchFixture();
    await update(7, JSON.stringify({ code: "A", nested: { keep: true, obsolete: 8 } }));
    await update(8, JSON.stringify({ code: "B", nested: { keep: false, obsolete: 2 } }));
    const current = await call("query_command_state", { pageEpoch: "epoch", subscription: "sub", itemPosition: 1,
      key: "row", projection: "local-effective", fields: ["qty"], compact: true });
    expect(current.fields[0].value).toMatchObject({ code: "B" });
    const prepared = await prepare({ qty: { code: "C", nested: { obsolete: null } } },
      { scopeId: current.target.scopeId, requestId: "prep", maxBytes: 65536 });
    expect(prepared.rowBaseline.sequence).toBe(8);
    const draft = prepared.local.draft;
    expect(draft.document).toMatchObject({ command: "UPDATE", key: "row", isSnapshot: false, fields: { key: "row", command: "UPDATE" } });
    expect(JSON.parse(draft.document.fields.qty)).toEqual({ code: "C", nested: { keep: false } });
    expect(draft.ready).toBe(true);
    expect(execute).not.toHaveBeenCalled();
    const action = { token: prepared.token, requestId: "send" };
    await expect(call("execute_local_injection", { ...action, requestId: "prep" }))
      .rejects.toThrow(/used by prepare_local_injection.*needs its own ID.*delivered nothing/);
    expect(execute).not.toHaveBeenCalled();
    await call("execute_local_injection", action);
    const receipt = () => call("get_operation", { requestId: action.requestId });
    await vi.waitFor(async () => expect((await receipt()).state).toBe("complete"));
    const before = await receipt();
    expect(before.rowStatus).toEqual({ state: "at-injection" });
    expect(before.evidence.state).toBe("committed");
    await update(10, JSON.stringify({ code: "B" }));
    expect(await receipt()).toMatchObject({ outcome: before.outcome, rowStatus: {
      state: "server-updated", sequence: before.evidence.reference.sequence + 1, fields: ["qty"] } });
    await call("execute_local_injection", action);
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it("blocks a stale patch before dispatch, permits explicit re-preparation, and ignores unrelated keys", async () => {
    const { prepare, update, execute, call } = await patchFixture();
    const prepared = await prepare({ qty: 2 });
    await update(7, 9);
    await expect(call("execute_local_injection", { token: prepared.token, requestId: "stale" }))
      .rejects.toThrow(/TARGET_CHANGED.*server.*sequence 7.*delivered nothing/);
    expect(execute).not.toHaveBeenCalled();
    await call("abort_agent_document", { token: prepared.token });
    const replacement = await prepare({ qty: 3 });
    expect(replacement.rowBaseline.sequence).toBe(7);
    await update(8, 12, "another-key");
    await call("execute_local_injection", { token: replacement.token, requestId: "fresh" });
    expect(execute).toHaveBeenCalledOnce();
  });

  it("checks row and nested value conditions before publishing and compares only changed values after delivery", async () => {
    const { prepare, update, call, runtime, execute } = await patchFixture();
    const validate = new Ajv({ strict: false }).compile(AGENT_TOOLS.find(tool => tool.name === "query_command_state")!.outputSchema);
    const target = { subscription: "sub", itemPosition: 1, pageEpoch: "epoch", key: "row",
      projection: "local-effective", fields: ["qty.id", "qty.value"], compact: true };
    await update(7, '{"id":"a","value":1}');
    const original = await call("query_command_state", { ...target, snapshot: true });
    expect(validate(original), JSON.stringify(validate.errors)).toBe(true);
    expect(original.snapshotId).toBeTypeOf("string");
    const ifRow = { intervalId: original.boundary.intervalId, sequence: original.presence.provenance.sequence };
    const ifMatches = [{ field: "qty", path: ["id"], op: "eq", value: "a" },
      { field: "qty", path: ["value"], op: "eq", value: 1 }];
    const patch = { qty: { value: 3 } };
    const wrongType = await prepare(patch, { ifMatches: [ifMatches[0], { ...ifMatches[1], value: "1" }] }).catch(agentToolFailure);
    expect(wrongType.structuredContent.error).toMatchObject({ code: "PRECONDITION_FAILED", automaticRetry: false,
      recovery: { action: "review-row", thisCallDelivered: false } });
    await update(8, '{"id":"a","value":1}');
    await expect(prepare(patch, { ifRow, ifMatches })).rejects.toThrow(/PRECONDITION_FAILED.*sequence 8/);
    expect(runtime.agent!.local().draft).toBeNull();
    const compare = () => call("query_command_state", { ...target, compareTo: original.snapshotId });
    expect((await compare()).comparison).toMatchObject({ status: "UNCHANGED", changes: [] });
    await update(9, 11, "unrelated");
    const prepared = await prepare(patch, { scopeId: original.target.scopeId, ifRow: { ...ifRow, sequence: 8 }, ifMatches });
    expect(execute).not.toHaveBeenCalled();
    await call("execute_local_injection", { requestId: "guarded", token: prepared.token });
    await vi.waitFor(async () => expect((await call("get_operation", { requestId: "guarded" })).state).toBe("complete"));
    const result = await compare();
    expect(validate(result), JSON.stringify(validate.errors)).toBe(true);
    expect(result.fields).toBeUndefined();
    expect(result.comparison).toMatchObject({ status: "CHANGED", from: 7, through: 10, inconclusiveFields: [],
      changes: [{ field: "qty.value", before: 1, after: 3, sequence: 10 }] });
    expect(execute).toHaveBeenCalledOnce();
  });

  it("keeps unavailable fields inconclusive, expires snapshots and rejects mismatched comparison targets", async () => {
    const { call, update, service } = await patchFixture();
    const args = { subscription: "sub", itemPosition: 1, pageEpoch: "epoch", key: "row", projection: "local-effective", fields: ["qty"] };
    const first = await call("query_command_state", { ...args, snapshot: true });
    const compare = (extra = {}) => call("query_command_state", { ...args, compareTo: first.snapshotId, ...extra });
    for (const mismatch of [{ key: "elsewhere" }, { projection: "observed-server" }, { fields: ["key"] }]) {
      await expect(compare(mismatch)).rejects.toThrow("INVALID_TARGET");
    }
    await expect(compare({ snapshot: true })).rejects.toThrow("INVALID_ARGUMENT");
    await update(7, '{"token":"private-value"}');
    const result = await compare();
    expect(result.comparison).toMatchObject({ status: "INCONCLUSIVE", changes: [], inconclusiveFields: ["qty"] });
    expect(JSON.stringify(result)).not.toContain("private-value");
    const clock = vi.spyOn(Date, "now").mockReturnValue(Date.now() + 300001);
    await expect(compare()).rejects.toThrow("READ_POINT_UNAVAILABLE");
    clock.mockRestore();
    const again = await call("query_command_state", { ...args, snapshot: true });
    service.revoke();
    await expect(compare({ compareTo: again.snapshotId })).rejects.toThrow("READ_POINT_UNAVAILABLE");
  });

  it("compares selected current state across aligned command-key reads", async () => {
    const { call, update, pageEpoch, scopeId } = await patchFixture();
    const bundle = (options: object) => call("read_bundle", { pageEpoch, maxBytes: 32768, operations: [
      { id: "first", kind: "command-key", args: { scopeId, projection: "local-effective", item: { name: null, position: 1 },
        key: "row", fields: ["qty"], ...options } }
    ] });
    const before = await bundle({ snapshot: true });
    expect(before.status).toBe("COMPLETE");
    await update(7, 12);
    const after = await bundle({ compareTo: before.results[0].result.snapshotId });
    expect(after).toMatchObject({ status: "COMPLETE", results: [{ status: "OK", result: {
      comparison: { status: "CHANGED", changes: [{ field: "qty", before: 1, after: 12, source: "server", sequence: 7 }] }
    } }] });
  });

  it("rejects empty, missing, conflicting or unsafe guard inputs without a Draft", async () => {
    const { prepare, update, call, pageEpoch, scopeId, runtime } = await patchFixture();
    const eq = { field: "qty", op: "eq", value: null };
    await expect(call("prepare_local_injection", { scopeId, pageEpoch, ifMatches: [eq] })).rejects.toThrow("INVALID_ARGUMENT");
    for (const guard of [{ ifMatches: [] }, { ifMatches: [{ ...eq, field: "unknown" }] },
      { ifRow: { intervalId: "other", sequence: 6 } }, { ifMatches: [{ ...eq, path: ["constructor"] }] }]) {
      await expect(prepare({ qty: 2 }, guard)).rejects.toThrow();
    }
    await update(7, '{"count":null}');
    await expect(prepare({ qty: { count: 2 } }, { ifMatches: [{ ...eq, path: ["missing"] }] })).rejects.toThrow("PRECONDITION_FAILED");
    expect(runtime.agent!.local().draft).toBeNull();
    expect(await prepare({ qty: { count: 2 } }, { ifMatches: [{ ...eq, path: ["count"] }] })).toHaveProperty("token");
  });

  it("rejects absent, ambiguous, dangerous, redacted or malformed bases without publishing anything", async () => {
    const { prepare, update, execute, runtime } = await patchFixture();
    for (const patch of [{}, { unknown: 1 }, { key: "other" }, { command: "DELETE" }, { qty: { nested: 1 } }]) {
      await expect(prepare(patch)).rejects.toThrow(/INVALID_ARGUMENT/);
    }
    await expect(prepare({ qty: 4 }, { key: "missing" })).rejects.toThrow(/PROJECTION_UNAVAILABLE/);
    await expect(prepare({ qty: 4 }, { document: document(4) })).rejects.toThrow(/INVALID_ARGUMENT/);
    await update(7, null);
    await expect(prepare({ qty: 3 })).rejects.toThrow(/PROJECTION_UNAVAILABLE/);
    await update(8, '{"password":"private","count":1}');
    await expect(prepare({ qty: { count: 2 } })).rejects.toThrow(/protected JSON/);
    await expect(prepare(JSON.parse('{"qty":{"__proto__":{"unsafe":true}}}'))).rejects.toThrow(/unsafe patch field/);
    expect(runtime.agent!.local().draft).toBeNull();
    expect(execute).not.toHaveBeenCalled();
  });
});
