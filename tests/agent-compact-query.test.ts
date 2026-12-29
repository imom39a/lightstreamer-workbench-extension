import { afterEach, describe, expect, it, vi } from "vitest";
import { createWorkbenchRuntime, type WorkbenchRuntime } from "../src/extension/panel/workbench-runtime";
import { createAgentService } from "../src/extension/panel/agent-service";
import { createInMemoryEventHistory } from "../src/core/event-history-authoritative";
import type { LightstreamerEventEnvelope } from "../src/core/event-envelope";
import { agentToolResultBytes } from "../src/agent/tool-result";

const runtimes: WorkbenchRuntime[] = [];
afterEach(async () => { await Promise.all(runtimes.splice(0).map(runtime => runtime.disposeAndWait())); });

function item(id: number, key: string): LightstreamerEventEnvelope {
  return { id: `item-${id}`, timestamp: id, direction: "inbound", source: "server", captureSource: "listener", synthetic: false, kind: "item-update",
    client: { id: "client-1", sessionId: "session-1" }, subscription: { id: "sub-1", mode: "COMMAND", items: ["rows"], fields: ["command", "key", "qty"], active: true, subscribed: true },
    listener: { id: "listener-1" }, item: { name: "rows", position: 1 },
    update: { command: "ADD", key, isSnapshot: false, fields: { command: "ADD", key, qty: id, password: "secret", details: '{"password":"nested-secret","note":"safe"}' }, fieldValueStates: { password: "redacted" } } };
}
async function fixture(events: LightstreamerEventEnvelope[]) {
  const history = createInMemoryEventHistory({ panelSessionId: `compact-query-${crypto.randomUUID()}` });
  const runtime = createWorkbenchRuntime({ history, captureStatus: "capturing" });
  runtimes.push(runtime);
  const outcomes = await Promise.all(events.map(event => history.offer(event).settled));
  expect(outcomes.every(outcome => outcome.outcome === "BECAME_EVIDENCE")).toBe(true);
  await vi.waitFor(() => expect(runtime.getSnapshot().evidence.loading).toBe(false));
  return createAgentService(runtime.agent!, "panel", () => "read");
}

describe("compact public agent reads", () => {
  it("filters an encoded JSON object and selects its scalars consistently across Evidence reads", async () => {
    const source = item(1, "row-a");
    source.subscription!.fields!.push("payload", "payload.status", "payload.missing");
    const payload = JSON.stringify({ seatId: "06C", row: { active: false, weight: 1.25, blank: null }, status: "nested", missing: "nested" });
    Object.assign(source.update!.fields!, { payload, "payload.status": "literal" });
    const service = await fixture([source, item(2, "row-b")]);
    const options = { panelSessionId: "panel", fields: ["payload.seatId", "payload.row.active", "payload.row.weight", "payload.row.blank", "payload.status", "payload.missing"] };
    const query = await service.call("query_evidence", { ...options, within: "page",
      fieldPredicates: [{ field: "payload", path: ["seatId"], op: "eq", value: "06C" }] }) as { evidence: { identity: unknown }[] };
    const fields = {
      "payload.seatId": { state: "concrete", value: "06C" },
      "payload.row.active": { state: "concrete", value: false },
      "payload.row.weight": { state: "concrete", value: 1.25 },
      "payload.row.blank": { state: "concrete", value: null },
      "payload.status": { state: "concrete", value: "literal" },
      "payload.missing": { state: "unavailable" }
    };
    expect(query).toMatchObject({ totals: { matching: 1 }, evidence: [{ fields }] });
    const selected = query.evidence[0].identity;
    expect(await service.call("get_evidence", { ...options, evidence: selected })).toMatchObject({ lookup: { evidence: { fields } } });
    expect(await service.call("search_evidence", { ...options, within: "page", text: "06C" })).toMatchObject({ evidence: [{ fields }] });
    expect(source.update!.fields!.payload).toBe(payload);
  });

  it("keeps protected or unavailable JSON paths out of selected values", async () => {
    const source = item(1, "row-a");
    source.subscription!.fields!.push("payload", "details", "malformed", "protected", "password", "deep");
    Object.assign(source.update!.fields!, {
      payload: '{"row":{"value":1},"list":["hidden"],"id":9007199254740993,"overflow":1e999,"__proto__":"hidden"}',
      malformed: '{"row":"hidden"', protected: '{"row":"hidden"}', password: '{"row":"hidden"}',
      deep: '{"a":{"b":{"c":{"d":{"e":{"f":{"g":{"h":{"i":"hidden"}}}}}}}}}',
      undeclared: '{"row":"hidden"}'
    });
    source.update!.fieldValueStates = { protected: "redacted" };
    const service = await fixture([source]);
    const unavailable = ["payload.row", "payload.unknown", "payload.list.0", "payload.id", "payload.overflow", "payload.__proto__",
      "payload.constructor", "payload..row", "malformed.row", "deep.a.b.c.d.e.f.g.h.i", "undeclared.row"];
    const redacted = ["details.password", "details.note", "protected.row", "password.row"];
    const result = await service.call("query_evidence", { panelSessionId: "panel", within: "page", fields: [...unavailable, ...redacted] }) as
      { evidence: { fields: Record<string, unknown> }[] };
    for (const key of unavailable) expect(result.evidence[0].fields[key], key).toEqual({ state: "unavailable" });
    for (const key of redacted) expect(result.evidence[0].fields[key], key).toEqual({ state: "redacted" });
    expect(JSON.stringify(result)).not.toContain("hidden");
  });

  it("fits each wide terminal page with one history evaluation and preserves every tail record", async () => {
    const events = Array.from({ length: 40 }, (_, index) => {
      const event = item(index + 1, `wide-${index}`);
      event.update!.fields!.qty = '\n"\\'.repeat(64);
      return event;
    });
    const service = await fixture(events);
    const query = vi.spyOn(runtimes.at(-1)!.agent!, "query");
    const ids: string[] = [];
    let cursor: string | null = null;
    do {
      const before = query.mock.calls.length;
      const page: any = await service.call("query_evidence", { panelSessionId: "panel", ...(cursor ? { cursor } : { within: "page", limit: 100, fields: ["qty"], maxBytes: 8192 }) });
      expect(query.mock.calls.length - before).toBe(1);
      expect(agentToolResultBytes(page)).toBeLessThanOrEqual(8192);
      expect(page.totals.matching).toBe(40);
      ids.push(...page.evidence.map((entry: any) => entry.identity.eventId));
      cursor = page.nextCursor;
    } while (cursor);
    expect(ids).toEqual(events.map(event => event.id));
  });

  it("fits distinct terminal summary pages once without losing values", async () => {
    const events = Array.from({ length: 40 }, (_, index) => item(index + 1, `key-${String(index).padStart(2, "0")}-${"K".repeat(120)}`));
    const service = await fixture(events);
    const query = vi.spyOn(runtimes.at(-1)!.agent!, "query");
    const values: string[] = [];
    let cursor: string | null = null;
    do {
      const before = query.mock.calls.length;
      const page: any = await service.call("summarize_evidence", { panelSessionId: "panel", ...(cursor ? { cursor } : { within: "page", facet: "key", limit: 100, maxBytes: 4096 }) });
      expect(query.mock.calls.length - before).toBe(1);
      expect(agentToolResultBytes(page)).toBeLessThanOrEqual(4096);
      expect(page.distinctTotal).toBe(40);
      values.push(...page.values.map((entry: any) => entry.value.value)); cursor = page.nextCursor;
    } while (cursor);
    expect(values).toEqual(events.map(event => event.update!.key));
  });

  it("filters retained Evidence by simple facets and projects requested safe fields", async () => {
    const service = await fixture([item(1, "row-a"), item(2, "row-b")]);
    const result = await service.call("query_evidence", { panelSessionId: "panel", within: "page", where: { kind: ["item-update"], key: ["row-a"] }, fields: ["qty", "password", "details"] }) as any;
    expect(result.totals.matching).toBe(1);
    expect(result.evidence).toHaveLength(1);
    expect(result.evidence[0].key).toBe("row-a");
    expect(result.evidence[0].fields.qty).toEqual({ state: "concrete", value: 1 });
    expect(result.evidence[0].fields.password).toEqual({ state: "redacted" });
    expect(JSON.stringify(result)).not.toContain("nested-secret");
    expect(result.evidence[0].payload).toBeUndefined();
    expect(result.evidence[0].facets).toBeUndefined();
  });
  it("preserves exact application JSON strings and reports embedded redaction honestly", async () => {
    const plain = ' { "large" : 9007199254740993, "precise":1.2300, "nested": "[1, 2]" } ';
    const secret = ' { "large" : 9007199254740993, "password":"hidden", "note":"safe" } ';
    const nested = JSON.stringify({ inner: secret });
    const event = item(1, "row-a");
    event.update!.fields = { plain, details: secret, nested };
    const service = await fixture([event]);
    for (const tool of ["query_evidence", "search_evidence"]) {
      const args = { panelSessionId: "panel", within: "page", fields: ["plain", "details", "nested"], ...(tool === "search_evidence" ? { text: "safe" } : {}) };
      const result = await service.call(tool, args) as any;
      expect(result.evidence[0].fields.plain).toEqual({ state: "concrete", value: plain });
      expect(result.evidence[0].fields.details).toMatchObject({ state: "redacted" });
      expect(result.evidence[0].fields.details.value).toBeUndefined();
      expect(result.evidence[0].fields.details.redactedValue).toContain('9007199254740993');
      expect(result.evidence[0].fields.nested).toMatchObject({ state: "redacted" });
      expect(JSON.stringify(result)).not.toContain("hidden");
    }
    const payload = await service.call("query_evidence", { panelSessionId: "panel", within: "page", includePayload: true, maxBytes: 65536 }) as any;
    expect(payload.evidence[0].payload.update.fields.plain).toBe(plain);
    expect(payload.evidence[0].payload.update.fields.details).toContain('9007199254740993');
    expect(payload.evidence[0].payload.update.fieldValueStates.details).toBe('redacted');
  });
  it("preserves ambiguous captured nulls and explicit concrete nulls in selected fields", async () => {
    const event = item(1, "row-null");
    event.update!.fields = { command: "ADD", key: "row-null", qty: null, details: null };
    event.update!.fieldValueStates = { details: "concrete" };
    const service = await fixture([event]);
    const result: any = await service.call("query_evidence", { panelSessionId: "panel", within: "page", fields: ["qty", "details"] });
    expect(result.evidence[0].fields.qty).toEqual({ state: "ambiguous-null" });
    expect(result.evidence[0].fields.details).toEqual({ state: "concrete", value: null });
  });
  it("bounds deep embedded JSON and redacts escaped credential keys", async () => {
    const event = item(1, "row-a");
    event.update!.fields = {
      details: String.raw`[9007199254740993, {"api\u004bey":"credential-marker","note":"safe"}]`,
      nested: JSON.stringify({ safe: 900, password: "credential-marker" }),
      deep: "[".repeat(20000) + '"credential-marker"' + "]".repeat(20000)
    };
    const service = await fixture([event]);
    const result = await service.call("query_evidence", { panelSessionId: "panel", within: "page", fields: ["details", "nested", "deep"], maxBytes: 65536 }) as any;
    expect(result.evidence[0].fields.details).toMatchObject({ state: "redacted", redactedValue: expect.stringContaining("9007199254740993") });
    expect(result.evidence[0].fields.nested).toMatchObject({ state: "redacted", redactedValue: expect.stringContaining("900") });
    expect(result.evidence[0].fields.deep).toMatchObject({ state: "redacted", redactedValue: expect.stringContaining("OMITTED:deeply-nested-data") });
    expect(JSON.stringify(result)).not.toContain("credential-marker");
  });
  it("pages every matching record within the whole agent result budget and counts distinct keys", async () => {
    const service = await fixture(Array.from({ length: 40 }, (_, index) => item(index + 1, `row-${index % 3}`)));
    const call = (name: string, args: Record<string, unknown>) => service.call(name, { panelSessionId: "panel", ...args }) as Promise<any>;
    const keys: string[] = [];
    let cursor: string | null = null;
    do {
      const page = await call("query_evidence", cursor ? { cursor } : { within: "page", limit: 40, maxBytes: 4096 });
      expect(agentToolResultBytes(page)).toBeLessThanOrEqual(4096);
      keys.push(...page.evidence.map((entry: any) => entry.identity.eventId));
      cursor = page.nextCursor;
    } while (cursor);
    expect(keys).toEqual(Array.from({ length: 40 }, (_, index) => `item-${index + 1}`));
    const summary = await call("summarize_evidence", { within: "page", facet: "key" });
    expect(summary.totals.matching).toBe(40);
    expect(summary.distinctTotal).toBe(3);
    expect(summary.values.map((entry: any) => entry.count).sort()).toEqual([13, 13, 14]);
    const narrowed = await call("summarize_evidence", { within: "page", where: { key: ["row-1"] }, facet: "key" });
    expect(narrowed.totals.matching).toBe(13);
    expect(narrowed.distinctTotal).toBe(1);
    expect(narrowed.values).toMatchObject([{ value: { value: "row-1" }, count: 13 }]);
  });
  it("shrinks a later page without losing its cursor anchor or any Evidence", async () => {
    const service = await fixture(Array.from({ length: 24 }, (_, index) => item(index + 1, index < 8 ? `k${index}` : `long-${index}-${"x".repeat(1000)}`)));
    const seen: string[] = [];
    const pageSizes: number[] = [];
    const hadMore: boolean[] = [];
    let cursor: string | null = null;
    do {
      const page = await service.call("query_evidence", { panelSessionId: "panel", ...(cursor ? { cursor } : { within: "page", limit: 24, maxBytes: 8192 }) }) as any;
      expect(agentToolResultBytes(page)).toBeLessThanOrEqual(8192);
      seen.push(...page.evidence.map((entry: any) => entry.identity.eventId));
      pageSizes.push(page.evidence.length);
      hadMore.push(Boolean(page.nextCursor));
      cursor = page.nextCursor;
    } while (cursor);
    expect(seen).toEqual(Array.from({ length: 24 }, (_, index) => `item-${index + 1}`));
    expect(pageSizes.some((size, index) => index > 0 && hadMore[index] && size < pageSizes[0]!)).toBe(true);
  });
  it("freezes the human Filter for current-investigation reads and rejects overrides", async () => {
    const history = createInMemoryEventHistory({ panelSessionId: `compact-current-${crypto.randomUUID()}` });
    const runtime = createWorkbenchRuntime({ history, captureStatus: "capturing" });
    runtimes.push(runtime);
    await Promise.all([item(1, "row-a"), item(2, "row-b")].map(event => history.offer(event).settled));
    await vi.waitFor(() => expect(runtime.getSnapshot().evidence.loading).toBe(false));
    runtime.dispatch({ type: "apply-filter-mutations", expectedRevision: runtime.getSnapshot().evidence.investigation.filter.revision, operations: [{ type: "set-text", text: "row-a" }] });
    const service = createAgentService(runtime.agent!, "panel", () => "read");
    const call = (name: string, args: Record<string, unknown>) => service.call(name, { panelSessionId: "panel", ...args }) as Promise<any>;
    const before = runtime.getSnapshot().evidence.investigation.filter;
    const result = await call("query_evidence", { within: "current-investigation" });
    expect(result.totals.matching).toBe(1);
    expect(result.evidence[0].key).toBe("row-a");
    const searched = await call("search_evidence", { within: "current-investigation", text: "row" });
    expect(searched.total).toBe(1);
    await expect(call("query_evidence", { within: "current-investigation", where: { key: ["row-b"] } })).rejects.toThrow("human Filter");
    expect(runtime.getSnapshot().evidence.investigation.filter).toEqual(before);
    runtime.dispatch({ type: "apply-filter-mutations", expectedRevision: before.revision, operations: [{ type: "add-unsupported", criterion: { id: "unknown-field", reason: "UNSUPPORTED_FACET" } }] });
    await expect(call("query_evidence", { within: "current-investigation" })).rejects.toThrow("UNSUPPORTED_FILTER");
    await expect(call("summarize_evidence", { within: "current-investigation", facet: "key" })).rejects.toThrow("UNSUPPORTED_FILTER");
  });
});
