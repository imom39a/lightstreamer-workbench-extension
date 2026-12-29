import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { describe, expect, it, vi } from "vitest";
import { createMemoryEventHistoryForTests } from "../src/core/event-history-authoritative";
import { createIndexedDbEventHistory } from "../src/core/event-history-indexeddb";
import type { LightstreamerEventEnvelope } from "../src/core/event-envelope";
import { createEvidenceFieldQuery, validateEvidenceFieldQuery, type EvidenceFieldPredicate } from "../src/core/evidence-field-analytics";
const event = (index: number): LightstreamerEventEnvelope => ({ id: `field-${index}`, logicalEventId: index < 2 ? "same-update" : index === 4 ? undefined : `update-${index}`, timestamp: index * 100, direction: "inbound", source: "server", synthetic: false, kind: "item-update",
  client: { id: "client", sessionId: "session" }, subscription: { id: "sub", mode: "COMMAND", fields: ["key", "command", "quantity", "optional", "password", "document"] }, item: { name: "rows", position: 1 },
  update: { isSnapshot: false, key: `key-${index}`, command: "ADD", fields: { key: `key-${index}`, command: "ADD", quantity: index === 3 ? "invalid" : String(index), optional: null, password: "secret-value", document: '{"token":"hidden"}' }, changedFields: index % 2 === 0 ? { quantity: String(index) } : {}, fieldValueStates: { optional: index === 0 ? "concrete" : index === 1 ? "redacted" : "ambiguous-null" } } });
const filter = { revision: 1, text: "", criteria: {}, around: null, unsupported: [] };

describe("encoded JSON field predicates", () => {
  it("limits paths to one through eight bounded object keys on scalar comparisons", () => {
    const validate = (input: unknown) => validateEvidenceFieldQuery([input as EvidenceFieldPredicate]);
    const keys = Array<string>(8).fill("key");
    const source = event(1);
    source.update!.fields!.document = '{"key":'.repeat(keys.length) + '"value"' + "}".repeat(keys.length);
    const query = createEvidenceFieldQuery([{ field: "document", path: keys, op: "range", type: "string", min: "value" }]);
    expect(query.matches(1, source)).toBe(true);
    for (const path of [[], [""], ["x".repeat(257)], [...keys, "key"], [1], "key"]) {
      expect(() => validate({ field: "document", op: "eq", path, value: "x" })).toThrow(/path/i);
    }
    for (const predicate of [{ op: "exists" }, { op: "changed" }, { op: "value-state", state: "concrete" }]) {
      expect(() => validate({ ...predicate, field: "document", path: ["key"] })).toThrow(/path/i);
    }
  });

  it("never compares unavailable, unsafe or protected values through a path", () => {
    const source = event(1);
    const matches = (encoded: string, path: string[], value: string | number) => {
      source.update!.fields!.document = encoded;
      return createEvidenceFieldQuery([{ field: "document", op: "eq", path, value }]).matches(1, source);
    };
    for (const input of [
      '{"value":"guess", "token":"hidden"}',
      JSON.stringify({ value: "guess", nested: JSON.stringify({ password: "hidden" }) }),
      '{"value":"guess"', '[{"value":"guess"}]', '{"value":{"child":"guess"}}'
    ]) expect(matches(input, ["value"], "guess")).toBe(false);
    expect(matches('{"secret":"guess"}', ["secret"], "guess")).toBe(false);
    expect(matches('{"__proto__":{"value":"guess"}}', ["__proto__", "value"], "guess")).toBe(false);
    expect(matches('{"rows":[{"value":"guess"}]}', ["rows", "0", "value"], "guess")).toBe(false);
    expect(matches('{"value":9007199254740993}', ["value"], 9007199254740992)).toBe(false);
    source.update!.fields!.document = '{"value":"9007199254740993"}';
    const numeric = createEvidenceFieldQuery([{ field: "document", path: ["value"], op: "range", type: "number", convert: "number-string", min: 1 }]);
    expect(numeric.matches(1, source)).toBe(false);
    expect(numeric.result().fieldEvaluation.numericConversionFailures).toBe(1);
    source.update!.fieldValueStates = { document: "redacted" };
    expect(matches('{"value":"guess"}', ["value"], "guess")).toBe(false);
  });
});

describe.each(["memory", "indexeddb", "volatile"] as const)("typed fields and analytics (%s)", tier => {
  it("matches exact scalar paths without interpreting dots in declared names or key segments", async () => {
    vi.stubGlobal("indexedDB", new IDBFactory()); vi.stubGlobal("IDBKeyRange", IDBKeyRange);
    const options = { panelSessionId: `field-paths-${tier}`, ...(tier === "volatile" ? { commitBatch: async () => { throw new Error("journal unavailable"); } } : {}) };
    const history = tier === "memory" ? await createMemoryEventHistoryForTests(options) : await createIndexedDbEventHistory(options);
    try {
      for (const [i, seatId] of ["06C", "06D", "06C"].entries()) {
        const captured = event(i);
        captured.subscription!.fields!.push("payload", "payload.seatId");
        captured.update!.fields!.payload = JSON.stringify({ seatId, row: { "unit.price": 10, count: "2", empty: null, active: false } });
        captured.update!.fields!["payload.seatId"] = "exact";
        await history.offer(captured).settled;
      }
      const request = { at: "LATEST_COMMITTED" as const, page: { order: "OLDEST_FIRST" as const, size: 1 }, filter,
        fieldPredicates: [
          { field: "payload", path: ["seatId"], op: "eq", value: "06C" },
          { field: "payload.seatId", op: "eq", value: "exact" },
          { field: "payload", path: ["row", "active"], op: "in", values: [false] },
          { field: "payload", path: ["row", "empty"], op: "eq", value: null },
          { field: "payload", path: ["row", "unit.price"], op: "range", type: "number", min: 9 },
          { field: "payload", path: ["row", "count"], op: "range", type: "number", convert: "number-string", max: 2 }
        ] satisfies EvidenceFieldPredicate[] };
      const first = await history.query!(request);
      if (!first.ok) throw new Error(first.problem.message);
      expect(first.value.totals.matching).toBe(2);
      const next = { ...request, at: first.value.readPoint, page: { ...request.page, cursor: first.value.page.nextCursor! } };
      expect(await history.query!(next)).toMatchObject({ ok: true, value: { page: { evidence: [{ identity: { eventId: "field-2" } }] } } });
      expect(await history.query!({ ...next, fieldPredicates: [{ ...request.fieldPredicates[0], path: ["other"] }, ...request.fieldPredicates.slice(1)] })).toMatchObject({ ok: false });
    } finally { await history.close(); vi.unstubAllGlobals(); }
  });
  it("filters declared fields with explicit certainty/conversion and binds continuation", async () => {
    vi.stubGlobal("indexedDB", new IDBFactory()); vi.stubGlobal("IDBKeyRange", IDBKeyRange);
    const options = { panelSessionId: `field-predicates-${tier}`, ...(tier === "volatile" ? { commitBatch: async () => { throw new Error("journal unavailable"); } } : {}) };
    const history = tier === "memory" ? await createMemoryEventHistoryForTests(options) : await createIndexedDbEventHistory(options);
    try {
      await Promise.all(Array.from({ length: 5 }, (_, i) => history.offer(event(i)).settled));
      const request = { at: "LATEST_COMMITTED" as const, page: { order: "OLDEST_FIRST" as const, size: 1 }, filter };
      const run = (fieldPredicates: EvidenceFieldPredicate[]) => history.query!({ ...request, fieldPredicates });
      expect(await run([{ field: "optional", op: "eq", value: null }])).toMatchObject({ ok: true, value: { totals: { matching: 1 } } });
      expect(await run([{ field: "optional", op: "value-state", state: "ambiguous-null" }])).toMatchObject({ ok: true, value: { totals: { matching: 3 } } });
      expect(await run([{ field: "password", op: "eq", value: "secret-value" }])).toMatchObject({ ok: true, value: { totals: { matching: 0 } } });
      expect(await run([{ field: "document", op: "eq", value: '{"token":"hidden"}' }])).toMatchObject({ ok: true, value: { totals: { matching: 0 } } });
      expect(await run([{ field: "password", op: "value-state", state: "redacted" }])).toMatchObject({ ok: true, value: { totals: { matching: 5 } } });
      expect(await run([{ field: "missing", op: "exists", present: false }])).toMatchObject({ ok: true, value: { totals: { matching: 5 } } });
      expect(await run([{ field: "quantity", op: "changed" }])).toMatchObject({ ok: true, value: { totals: { matching: 3 } } });
      const predicates: EvidenceFieldPredicate[] = [{ field: "quantity", op: "range", type: "number", convert: "number-string", min: 1 }];
      const first = await run(predicates); if (!first.ok) throw new Error(first.problem.message);
      expect(first.value.totals.matching).toBe(3);
      expect(first.value.fieldEvaluation?.numericConversionFailures).toBe(1);
      expect(first.value.page.evidence[0]!.identity.eventId).toBe("field-1");
      const second = await history.query!({ ...request, at: first.value.readPoint, fieldPredicates: predicates, page: { ...request.page, cursor: first.value.page.nextCursor! } });
      expect(second.ok && second.value.page.evidence[0]!.identity.eventId).toBe("field-2");
      expect(await history.query!({ ...request, at: first.value.readPoint, fieldPredicates: [{ field: "quantity", op: "eq", value: "2" }], page: { ...request.page, cursor: first.value.page.nextCursor! } })).toMatchObject({ ok: false });
      expect(await history.query!({ ...request, fieldPredicates: predicates, workBudget: { maxPayloadHydrations: 1 } })).toMatchObject({ ok: false, problem: { code: "QUERY_WORK_BUDGET_EXCEEDED" } });
    } finally { await history.close(); vi.unstubAllGlobals(); }
  });
  it("counts explicit logical units with bounded groups and credential-safe field states", async () => {
    vi.stubGlobal("indexedDB", new IDBFactory()); vi.stubGlobal("IDBKeyRange", IDBKeyRange);
    const options = { panelSessionId: `field-aggregate-${tier}`, ...(tier === "volatile" ? { commitBatch: async () => { throw new Error("journal unavailable"); } } : {}) };
    const history = tier === "memory" ? await createMemoryEventHistoryForTests(options) : await createIndexedDbEventHistory(options);
    try {
      await Promise.all(Array.from({ length: 5 }, (_, i) => history.offer(event(i)).settled));
      const request = { at: "LATEST_COMMITTED" as const, page: { order: "OLDEST_FIRST" as const, size: 1 }, filter };
      const result = await history.query!({ ...request, aggregate: { unit: "distinct-logical-updates", groupBy: ["quantity"], maxGroups: 1, timeBucketMs: 200 } });
      expect(result).toMatchObject({ ok: true, value: { aggregate: { count: 3, matchingEvidenceRecords: 5, missingLogicalIds: 1, omittedGroups: 2, omittedGroupRecords: 2, groups: [{ count: 1, bucketStart: 0 }] } } });
      const safe = await history.query!({ ...request, aggregate: { unit: "evidence-records", groupBy: ["password"] } });
      expect(safe).toMatchObject({ ok: true, value: { aggregate: { count: 5, groups: [{ values: [{ field: "password", state: "redacted" }], count: 5 }] } } });
      expect(safe.ok && JSON.stringify(safe.value.aggregate)).not.toContain("secret-value");
    } finally { await history.close(); vi.unstubAllGlobals(); }
  });
  it("redacts credentials nested inside encoded JSON strings before filtering or grouping", async () => {
    vi.stubGlobal("indexedDB", new IDBFactory()); vi.stubGlobal("IDBKeyRange", IDBKeyRange);
    const options = { panelSessionId: `nested-credentials-${tier}`, ...(tier === "volatile" ? { commitBatch: async () => { throw new Error("journal unavailable"); } } : {}) };
    const history = tier === "memory" ? await createMemoryEventHistoryForTests(options) : await createIndexedDbEventHistory(options);
    try {
      const encoded = JSON.stringify({ nested: JSON.stringify([{ token: "private-guess" }]) });
      const captured = event(0); captured.update!.fields!.document = encoded;
      await history.offer(captured).settled;
      const request = { at: "LATEST_COMMITTED" as const, page: { order: "OLDEST_FIRST" as const, size: 1 }, filter };
      for (const predicate of [
        { field: "document", op: "eq", value: encoded },
        { field: "document", op: "in", values: [encoded] },
        { field: "document", op: "range", type: "string", min: encoded, max: encoded }
      ] satisfies EvidenceFieldPredicate[]) {
        expect(await history.query!({ ...request, fieldPredicates: [predicate] })).toMatchObject({ ok: true, value: { totals: { matching: 0 } } });
      }
      expect(await history.query!({ ...request, fieldPredicates: [{ field: "document", op: "value-state", state: "redacted" }] })).toMatchObject({ ok: true, value: { totals: { matching: 1 } } });
      const grouped = await history.query!({ ...request, aggregate: { unit: "evidence-records", groupBy: ["document"] } });
      expect(grouped).toMatchObject({ ok: true, value: { aggregate: { groups: [{ values: [{ field: "document", state: "redacted" }], count: 1 }] } } });
      expect(grouped.ok && JSON.stringify(grouped.value.aggregate)).not.toContain("private-guess");
    } finally { await history.close(); vi.unstubAllGlobals(); }
  });
});
