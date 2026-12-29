import Ajv from "ajv";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AGENT_TOOLS } from "../src/agent/protocol";
import { agentToolResultBytes } from "../src/agent/tool-result";
import { createInMemoryEventHistory } from "../src/core/event-history-authoritative";
import type { LightstreamerEventEnvelope } from "../src/core/event-envelope";
import { createScopeSearchIndex, searchScopes } from "../src/core/scope-search";
import { createAgentService } from "../src/extension/panel/agent-service";
import { createWorkbenchRuntime, type WorkbenchRuntime } from "../src/extension/panel/workbench-runtime";

let runtime: WorkbenchRuntime | undefined;
afterEach(async () => { await runtime?.disposeAndWait(); });

async function fixture(extraFields: string[] = []) {
  const history = createInMemoryEventHistory({ panelSessionId: "panel" });
  runtime = createWorkbenchRuntime({ history, captureStatus: "capturing" });
  const service = createAgentService(runtime.agent!, "panel", () => "read");
  const call = (name: string, args: Record<string, unknown>) => service.call(name, { panelSessionId: "panel", ...args }) as Promise<any>;
  let sequence = 0;
  async function record(kind: LightstreamerEventEnvelope["kind"], subscriptionId: string, position = 4, key = "first", value = "{}") {
    const items = ["alpha", "beta", "gamma", "delta"];
    const id = ++sequence;
    const fields = { command: "ADD", key, value };
    await history.offer({
      id: "event-" + id, timestamp: id, direction: "inbound", source: "server", captureSource: "listener", synthetic: false, kind,
      client: { id: "client", sessionId: "session", status: "CONNECTED:WS-STREAMING" },
      subscription: { id: subscriptionId, mode: "COMMAND", items, fields: ["command", "key", "value", ...extraFields], active: true, subscribed: true },
      listener: { id: "listener", callbacks: ["onItemUpdate"] }, item: { name: items[position - 1]!, position },
      topology: { version: 1, kind: "item-observed", pageEpoch: "epoch", captureSequence: id,
        provenance: { instrumentationSource: "official-public-api" }, coverage: { status: "complete", getters: {} } },
      ...(kind === "item-update" ? { logicalEventId: "logical-" + id,
        update: { command: "ADD", key, isSnapshot: false, fields, changedFields: fields } } : {})
    }).settled;
  }
  const id = "subscription-19";
  await record("client-created", id);
  await record("client-status", id);
  for (const subscription of ["subscription-190", id]) {
    await record("subscription-created", subscription);
    await record("subscription-started", subscription);
    await record("listener-added", subscription);
  }
  await record("item-update", "subscription-190", 4, "other:[A]");
  await record("item-update", id, 2, "other-item:[A]");
  const add = (key: string, json?: string) => record("item-update", id, 4, key, json);
  await add("wrong-case:[a]");
  await add("a:[A]", '{"rows":[1,2]}');
  await add("literal:A");
  await add("b:[A]", '[{"token":"hide-me","value":1}]');
  await add(" c:[A] ", "42");
  await vi.waitFor(() => expect(runtime!.getSnapshot().evidence.loading).toBe(false));
  const lookup = await call("search_scope", { kind: "subscription", text: id });
  expect(lookup.scopes.map((row: any) => row.subscriptionId).sort()).toEqual([id, "subscription-190"]);
  const subscription = lookup.scopes.find((row: any) => row.subscriptionId === id);
  expect(subscription).toMatchObject({ kind: "subscription", lifecycle: "active", retired: false });
  expect(subscription.matchedFields).toContain("subscriptionId");
  const { scopeId } = subscription;
  expect((await call("get_scope", { scopeId })).node.id).toBe(scopeId);
  return { add, call, record, target: { scopeId, pageEpoch: "epoch", item: { name: null, position: 4 },
    projection: "observed-server", fields: ["value"] } };
}

describe("COMMAND lookup from a Subscription identity", () => {
  it("indexes a plain Subscription ID even when the label and Scope identity differ", () => {
    const index = createScopeSearchIndex([{ kind: "subscription", id: "scope", parentId: null, label: "Events", subscriptionId: "subscription-19" }]);
    expect(searchScopes(index, "SUBSCRIPTION-19").matches).toMatchObject([{ node: { id: "scope" }, matchedFields: ["subscriptionId"] }]);
  });

  it("resolves an Evidence subscription and position to the same live item Scope on all three COMMAND tools", async () => {
    const { call, target } = await fixture();
    const source = { subscription: "subscription-19", itemPosition: 4, pageEpoch: target.pageEpoch, projection: target.projection };
    const key = "a:[A]";
    const state = await call("query_command_state", { ...source, key });
    const { scopeId } = state.target;
    expect(scopeId).not.toBe(target.scopeId);
    const expected = { scopeId, pageEpoch: source.pageEpoch, subscriptionId: source.subscription, item: { name: "delta", position: 4 } };
    expect(state).toMatchObject({ target: { ...expected, key }, presence: { state: "present" } });
    expect(await call("get_scope", { scopeId })).toMatchObject({
      node: { id: scopeId, kind: "item", parentId: target.scopeId },
      readContext: { source: { subscriptionId: source.subscription }, item: expected.item }
    });
    const keys = await call("query_command_keys", { ...source, keys: [key, "other:[A]"], compact: true });
    expect(keys).toMatchObject({ target: expected, rows: [{ key, presence: { state: "present" } }, { key: "other:[A]", presence: { state: "inconclusive" } }] });
    const rows = await call("query_command_rows", { ...source, keyContains: "[A]", limit: 1 });
    expect(rows).toMatchObject({ total: 3, target: expected, rows: [{ target: { ...expected, key } }] });
    expect(await call("query_command_rows", { cursor: rows.nextCursor })).toMatchObject({ target: expected, rows: [{ target: { key: "b:[A]" } }] });
  });

  it("rejects unknown, stale and mixed Evidence targets without falling back to a nearby Scope", async () => {
    const { call, target } = await fixture();
    const source = { subscription: "subscription-19", itemPosition: 4, pageEpoch: target.pageEpoch, projection: target.projection };
    await expect(call("query_command_rows", { ...source, subscription: "subscription-1" })).rejects.toThrow("INVALID_TARGET");
    await expect(call("query_command_rows", { ...source, itemPosition: 5 })).rejects.toThrow("INVALID_TARGET");
    await expect(call("query_command_rows", { ...source, pageEpoch: "stale" })).rejects.toThrow("TARGET_CHANGED");
    await expect(call("query_command_rows", { ...target, ...source })).rejects.toThrow("INVALID_ARGUMENT");
    await expect(call("query_command_state", { ...source, key: "a:[A]", item: target.item })).rejects.toThrow("INVALID_ARGUMENT");
    await expect(call("query_command_keys", { ...source, keys: ["a:[A]"], scopeId: target.scopeId })).rejects.toThrow("INVALID_ARGUMENT");
  });

  it("uses the returned subscription Scope for the exact position and filters before paging", async () => {
    const { call, target, add } = await fixture();
    const single = await call("query_command_state", { ...target, key: "a:[A]" });
    expect(single.target).toMatchObject({ subscriptionId: "subscription-19", item: { name: "delta", position: 4 } });
    expect(single.fields[0].value).toBe('{"rows":[1,2]}');
    expect(single.readPoint).toBeDefined();
    const first = await call("query_command_rows", { ...target, keyContains: "[A]", limit: 1 });
    expect(first).toMatchObject({ total: 3, rows: [{ target: { key: "a:[A]" } }] });
    expect(first.nextCursor).toBeTruthy();
    await expect(call("query_command_rows", { cursor: first.nextCursor, keyContains: "A" })).rejects.toThrow("QUERY_OPTIONS_CHANGED");
    const next = await call("query_command_rows", { cursor: first.nextCursor });
    expect(next).toMatchObject({ total: 3, rows: [{ target: { key: "b:[A]" } }] });
    const last = await call("query_command_rows", { cursor: next.nextCursor });
    expect(last).toMatchObject({ total: 3, nextCursor: null, rows: [{ target: { key: " c:[A] " } }] });
    expect(await call("query_command_rows", { ...target, keyContains: " " })).toMatchObject({ total: 1 });
    expect(await call("query_command_rows", { ...target, keyContains: "absent" })).toMatchObject({ total: 0, rows: [], nextCursor: null });
    await expect(call("query_command_rows", { ...target, keyContains: "" })).rejects.toThrow();
    await expect(call("query_command_rows", { ...target, item: { name: "delta", position: 2 } })).rejects.toThrow("INVALID_TARGET");
    await add("another:[A]");
    await expect(call("query_command_rows", { cursor: first.nextCursor })).rejects.toThrow("PROJECTION_CHANGED");
  });

  it("keeps compact boundary, certainty and redaction across all three reads and cursor pages", async () => {
    const { call, target } = await fixture();
    const key = "a:[A]";
    const state = await call("query_command_state", { ...target, key, compact: true });
    expect(state).toMatchObject({
      status: "ok", compact: true, projection: target.projection, target: { key },
      boundary: { intervalId: expect.any(String), sequence: 15 },
      presence: { state: "present", basis: "row", provenance: { source: "server", sequence: 12, evidenceRetained: true } },
      fields: [{ name: "value", value: { rows: [1, 2] }, certainty: "projected", state: "concrete" }]
    });
    expect(state.readPoint).toBeUndefined();
    expect(state.limitations.length).toBeGreaterThan(0);
    const comparison = await call("query_command_keys", { ...target, keys: [key, "unknown"], compact: true });
    expect(comparison).toMatchObject({ boundary: state.boundary, target: { scopeId: target.scopeId }, rows: [
      { key, fields: state.fields }, { key: "unknown", presence: { state: "inconclusive" } }
    ] });
    expect(JSON.stringify(comparison)).not.toContain("readPoint");
    const rows = await call("query_command_rows", { ...target, keyContains: "[A]", compact: true, limit: 2 });
    expect(rows).toMatchObject({ total: 3, compact: true, boundary: state.boundary,
      rows: [{ key }, { key: "b:[A]", fields: [{ state: "redacted", redactedValue: [{ value: 1 }] }] }] });
    expect(JSON.stringify(rows)).not.toContain("hide-me");
    expect(JSON.stringify(rows)).not.toContain("readPoint");
    const last = await call("query_command_rows", { cursor: rows.nextCursor });
    expect(last).toMatchObject({ compact: true, total: 3, nextCursor: null, rows: [{ key: " c:[A] ", fields: [{ value: "42" }] }] });
    expect(agentToolResultBytes(rows)).toBeLessThanOrEqual(8192);
    const ajv = new Ajv({ strict: false });
    for (const [name, response] of [["query_command_state", state], ["query_command_keys", comparison],
      ["query_command_rows", rows], ["query_command_rows", last]] as const) {
      const validate = ajv.compile(AGENT_TOOLS.find(tool => tool.name === name)!.outputSchema);
      expect(validate(response), ajv.errorsText(validate.errors)).toBe(true);
    }
  });

  it("filters inside an aligned bundle and retains the full read point for alignment", async () => {
    const { call, target } = await fixture();
    const { pageEpoch, ...fields } = target;
    const args = { ...fields, keyContains: "[A]", limit: 1 };
    const bundle = (options: typeof args & { compact?: boolean }) => call("read_bundle", { pageEpoch, maxBytes: 16384,
      operations: [{ id: "matches", kind: "command-rows", args: options }] });
    const read = await bundle(args);
    expect(read).toMatchObject({ status: "COMPLETE", results: [{ status: "OK", result: {
      total: 3, readPoint: read.readPoint, rows: [{ target: { key: "a:[A]" } }]
    } }] });
    await expect(bundle({ ...args, compact: true })).rejects.toThrow();
  });

  it("keeps the matching keys in order when the byte budget shortens a compact page", async () => {
    const { add, call, target } = await fixture();
    const values = ['{"id":9007199254740993}', '{"invalid":', '["text"]', "true", "null"];
    for (const [i, value] of values.entries()) await add("match-" + i, value);
    const request = (args: Record<string, unknown>) => call("query_command_rows", args);
    let page = await request({ ...target, keyContains: "match-", compact: true, maxBytes: 4096 });
    expect(page.nextCursor).toBeTruthy();
    const rows = [];
    for (;;) {
      expect(page).toMatchObject({ total: values.length, compact: true });
      expect(agentToolResultBytes(page)).toBeLessThanOrEqual(4096);
      expect(page.rows.length).toBeGreaterThan(0);
      rows.push(...page.rows);
      if (!page.nextCursor) break;
      expect(rows.length).toBeLessThan(values.length);
      page = await request({ cursor: page.nextCursor });
    }
    expect(rows.map(row => row.key)).toEqual(values.map((_, i) => "match-" + i));
    expect(rows.map(row => row.fields[0].value)).toEqual([values[0], values[1], ["text"], "true", "null"]);
  });
});

describe("current COMMAND field search", () => {
  const query = { within: "page", projection: "observed-server", pageEpoch: "epoch" };
  const predicate = { field: "value", path: ["details", "id"], op: "eq", value: 3 };
  const fields = ["value.details.id"];

  it("selects scalars on state, keys and rows with literal name precedence and native certainty", async () => {
    const { call, target, add } = await fixture(["value.literal"]);
    const key = "nested";
    await add(key, '{"details":{"id":3},"nil":null,"literal":"must not win","unsafe":9007199254740993}');
    const state = await call("query_command_state", { ...target, key, fields: [...fields, "value.nil", "value.literal", "value.details", "value.unsafe"], maxBytes: 16384 });
    expect(state.fields).toMatchObject([
      { name: fields[0], value: 3, certainty: "projected", provenance: { evidence: { sequence: 16 } } },
      { name: "value.nil", state: "concrete", value: null },
      { name: "value.literal", state: "unavailable" },
      { name: "value.details", state: "unavailable" },
      { name: "value.unsafe", state: "unavailable" }
    ]);
    expect(JSON.stringify(state)).not.toContain("must not win");
    const keys = await call("query_command_keys", { ...target, fields, keys: [key, "missing"], compact: true });
    expect(keys.rows).toMatchObject([{ fields: [{ value: 3 }] }, { fields: [{ state: "unavailable" }] }]);
    const rows = await call("query_command_rows", { ...target, fields, fieldPredicates: [predicate] });
    expect(rows).toMatchObject({ total: 1, rows: [{ target: { key }, fields: [{ value: 3 }] }] });
  });

  it("ANDs key and field predicates before counting, including explicit numeric conversion", async () => {
    const { call, add, target } = await fixture();
    await add("match-yes", '{"details":{"id":3},"number":"12"}');
    await add("match-no", '{"details":{"id":3},"number":"twelve"}');
    await add("match-wrong-id", '{"details":{"id":4},"number":"12"}');
    await add("exclude", '{"details":{"id":3},"number":"12"}');
    const fieldPredicates = [{ field: "value", op: "exists" }, { field: "value", op: "value-state", state: "concrete" },
      { field: "value", path: predicate.path, op: "in", values: [3] },
      { field: "value", path: ["number"], op: "range", type: "number", min: 12, max: 12, convert: "number-string" }];
    const rows = await call("query_command_rows", { ...target, fields, fieldPredicates, compact: true, keyContains: "match-" });
    expect(rows).toMatchObject({ total: 1, rows: [{ key: "match-yes", fields: [{ value: 3 }] }], fieldEvaluation: { numericConversionFailures: 1 } });
    await expect(call("query_command_rows", { ...target, fieldPredicates: [{ field: "value", op: "changed" }] })).rejects.toThrow();
    await expect(call("query_command_rows", { ...target, fieldPredicates: [{ field: "value", op: "range", type: "number", min: 3, max: 2 }] })).rejects.toThrow();
  });

  it.each([false, true])("paginates identical keys across live items by exact item Scope (compact=%s)", async compact => {
    const { call, record, add } = await fixture();
    for (const [id, position] of [["subscription-190", 4], ["subscription-19", 4], ["subscription-19", 2]] as const) {
      await record("item-update", id, position, "same", '{"details":{"id":3}}');
    }
    const first = await call("query_command_rows", { ...query, fieldPredicates: [predicate], fields, limit: 1, compact });
    const validate = new Ajv({ strict: false }).compile(AGENT_TOOLS.find(tool => tool.name === "query_command_rows")!.outputSchema);
    let page = first;
    const scopes = new Set<string>();
    const identities: string[] = [];
    for (let i = 0; i < 3; i++) {
      expect(validate(page), JSON.stringify(validate.errors)).toBe(true);
      expect(page).toMatchObject({ within: "page", total: 3, revision: first.revision,
        rows: [{ target: { key: "same", pageEpoch: "epoch" }, fields: [{ name: fields[0], value: 3 }] }] });
      const { scopeId, subscriptionId, item } = page.rows[0].target;
      scopes.add(scopeId);
      identities.push(subscriptionId + "/" + item.position);
      expect(await call("get_scope", { scopeId })).toMatchObject({ node: { kind: "item" }, readContext: { source: { subscriptionId }, item } });
      if (i < 2) page = await call("query_command_rows", { cursor: page.nextCursor });
    }
    expect(page.nextCursor).toBeNull();
    expect(scopes.size).toBe(3);
    expect(identities.sort()).toEqual(["subscription-19/2", "subscription-19/4", "subscription-190/4"]);
    await add("late");
    await expect(call("query_command_rows", { cursor: first.nextCursor })).rejects.toThrow("PROJECTION_CHANGED");
  });

  it("requires a bounded page search and never matches credential-bearing JSON or leaks sibling values", async () => {
    const { call, target, add } = await fixture();
    await add("sensitive", '{"token":"sensitive-value","details":{"id":3}}');
    const state = await call("query_command_state", { ...target, key: "sensitive", fields, compact: true });
    expect(state.fields).toMatchObject([{ state: "redacted", certainty: "unavailable" }]);
    for (const candidate of [predicate, { ...predicate, path: ["token"], value: "sensitive-value" }]) {
      const result = await call("query_command_rows", { ...query, fields, keyContains: "sensitive", fieldPredicates: [candidate], compact: true });
      expect(result).toMatchObject({ total: 0, rows: [], nextCursor: null, fieldEvaluation: { redactedFields: 1 } });
      expect(JSON.stringify(result)).not.toContain("sensitive-value");
    }
    await expect(call("query_command_rows", query)).rejects.toThrow("INVALID_ARGUMENT");
    await expect(call("query_command_rows", { ...query, ...target, keyContains: "a" })).rejects.toThrow("INVALID_ARGUMENT");
    await expect(call("query_command_rows", { ...query, pageEpoch: "stale", keyContains: "a" })).rejects.toThrow("TARGET_CHANGED");
    expect(await call("query_command_rows", { ...query, fields, keyContains: "[A]", compact: true })).toMatchObject({ total: 5 });
  });
});
