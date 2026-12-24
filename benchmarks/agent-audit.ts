import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { expect, it, vi } from "vitest";
import type { EvidenceQueryTelemetry } from "../src/core/evidence-filter-contract";
import { createInMemoryEventHistory } from "../src/core/event-history-authoritative";
import { createIndexedDbEventHistory } from "../src/core/event-history-indexeddb";
import { createWorkbenchRuntime } from "../src/extension/panel/workbench-runtime";
import { appendEvents, connectBrowserFixture, waitFor } from "../tests/support/browser-agent-fixture";
import { summarize, tokenizer, type Round } from "./agent-metrics";

const requestedSamples = Number(process.env.LSEW_AGENT_SAMPLES ?? 20);
const setup = ["sessions", "status"];
const paths = {
  // Same question: count historical keys and inspect quantity/status for the
  // first matching update. Extra lookups are deliberately kept in the control.
  exploratory: [...setup, "parent", "child", "search", "more", "summary", "examples", "exact"],
  scoped: [...setup, "direct", "summary", "one"],
  combined: [...setup, "direct", "discover"],
  pairedReads: ["summary", "one"],
  bundledReads: ["bundle"]
};

type Counters = Pick<EvidenceQueryTelemetry, "projectionReads" | "discoveryProjectionReads" | "postingDriver" | "payloadHydrations">;
type Fixture = Awaited<ReturnType<typeof connectBrowserFixture>>;
type Args = Record<string, unknown>;
type Scope = { scopeId: string; label: string; ancestorIds: string[] };
type Row = { identity: { sequence: number }; fields: Record<string, { state: string; value: unknown }> };

async function measure(connection: Fixture, count: number, repetitions: number, warmups: number, queries: Counters[]) {
  const { client, panelSessionId } = connection;
  const catalog = client.listTools();
  const serialized = JSON.stringify(catalog);
  expect(catalog).toHaveLength(35);
  expect(Buffer.byteLength(serialized)).toBeLessThanOrEqual(134 * 1024);
  const encoder = tokenizer();
  const catalogIndex = encoder.add(serialized);
  const investigation = new Set(["list_panel_sessions", "get_status", "search_scope", "query_evidence", "summarize_evidence"]);
  const subsetIndex = encoder.add(JSON.stringify({ tools: catalog.filter(tool => investigation.has(tool.name)) }));
  const tools = catalog.map(tool => ({
    name: tool.name, all: encoder.add(JSON.stringify(tool)),
    input: encoder.add(JSON.stringify(tool.inputSchema)),
    output: encoder.add(JSON.stringify(tool.outputSchema ?? {}))
  }));
  const rounds: Round[] = [];
  const item = "eff-target-item-1";
  const expected = Math.floor(count / 12);
  const keyCounts: Record<string, number> = {};
  for (let n = 1; n <= expected; n++) {
    const key = n % 97 ? "KEY-" + String(n % 12).padStart(2, "0") : "SHARED-KEY";
    keyCounts[key] = (keyCounts[key] ?? 0) + 1;
  }
  const storage: Record<string, Counters[]> = {};
  const returnedRows: Record<string, number> = {};
  const probes: Record<string, { ms: number; bytes: number; outcome: string }> = {};
  const fields = ["quantity", "status"];
  const where = { kind: ["ITEM-UPDATE"], mode: ["COMMAND"], operation: ["UPDATE"] };

  const stress = warmups === 0;
  for (let i = -warmups; i < repetitions; i++) {
    const round: Round = {};
    async function read(label: string, name: string, options: Args = {}, allowedError?: string, probe = false) {
      const args = name === "list_panel_sessions" ? {} : { panelSessionId, ...options };
      queries.length = 0;
      const start = performance.now();
      const result = await client.callTool(name, args);
      const ms = performance.now() - start;
      if (i === repetitions - 1 && queries.length) storage[label] = [...queries];
      const envelope = JSON.stringify(result);
      const bytes = Buffer.byteLength(envelope);
      expect(bytes, label).toBeLessThanOrEqual(Number(options.maxBytes ?? 8192));
      const content = result.content as Array<{ type: string; text: string }>;
      expect(content).toHaveLength(1);
      const text = content[0].text;
      const value = JSON.parse(text);
      expect(result.structuredContent, label).toEqual(Array.isArray(value) ? { items: value } : value);
      if (Array.isArray(value.evidence)) returnedRows[label] = value.evidence.length;
      const code = result.isError ? value.error.code : undefined;
      if (probe) {
        probes[label] = { ms: +ms.toFixed(2), bytes, outcome: code ?? "OK" };
        if (code) expect(code, label).toBe(allowedError);
        return value;
      }
      expect(code, label).toBe(allowedError);
      if (i >= 0) round[label] = {
        ms, bytes, input: encoder.add(JSON.stringify(args)), text: encoder.add(text), envelope: encoder.add(envelope)
      };
      return value;
    }

    const sessions = await read("sessions", "list_panel_sessions");
    expect(sessions).toContainEqual(expect.objectContaining({ panelSessionId }));
    const status = await read("status", "get_status");
    expect(status).toMatchObject({ panelSessionId, pageEpoch: "eff-proof-page", readContract: { version: 2 } });
    expect(status.capabilities).toContain("read_bundle");
    const parent = await read("parent", "search_scope", { text: "eff-target-subscription", kind: "subscription", limit: 25 });
    expect(parent.total).toBe(1);
    const target = { text: item, kind: "item", limit: 25 };
    const child = await read("child", "search_scope", { ...target, parentScopeId: parent.scopes[0].scopeId });
    const direct = await read("direct", "search_scope", target);
    expect(direct.total).toBe(1);
    const scope: Scope = direct.scopes[0];
    expect(scope.ancestorIds).toContain(parent.scopes[0].scopeId);
    expect(scope.scopeId).toBe(child.scopes[0].scopeId);
    const scopeId = scope.scopeId;
    const facet = { scopeId, where, facet: "key", limit: 40 };
    const example = { scopeId, where, fields, limit: 1 };
    const discovery = { ...example, discover: [{ facet: "key", limit: 40 }] };
    const bundleArgs = { pageEpoch: status.pageEpoch, maxBytes: 16384, operations: [
      { kind: "summary", id: "keys", args: facet }, { kind: "evidence", id: "one", args: example }
    ] };
    function checkCounts(values: { value: { value: string }; count: number }[]) {
      expect(values).toHaveLength(Object.keys(keyCounts).length);
      expect(Object.fromEntries(values.map(v => [v.value.value, v.count]))).toEqual(keyCounts);
    }
    if (stress) {
      // Large simulated IndexedDB scans can hit the real work deadline. Report
      // those separately, never mix failed or cold reads into warm percentiles.
      const workError = "QUERY_WORK_BUDGET_EXCEEDED";
      const summary = await read("summary", "summarize_evidence", facet, workError, true);
      if (!summary.error) checkCounts(summary.values);
      const single = await read("discover", "query_evidence", discovery, workError, true);
      if (!single.error) {
        checkCounts(single.discoveries.key.values);
        expect(single.evidence[0].identity.sequence).toBe(12);
      }
      const bundle = await read("bundle", "read_bundle", bundleArgs, workError, true);
      expect(storage.bundle?.[0]).toMatchObject({ projectionReads: 0, discoveryProjectionReads: 0, payloadHydrations: 0 });
      if (bundle.status === "LIMITED") {
        const errors = bundle.results.filter((r: { status: string }) => r.status !== "OK");
        expect(errors.length).toBeGreaterThan(0);
        for (const result of errors) expect(result.error.code).toBe(workError);
        probes.bundle.outcome = "LIMITED/" + workError;
      } else if (!bundle.error) {
        expect(bundle.status).toBe("COMPLETE");
        checkCounts(bundle.results[0].result.values);
        expect(bundle.results[1].result.evidence[0].identity.sequence).toBe(12);
      }
      const scopeOnly = await read("scopeOnly", "summarize_evidence", { scopeId, facet: "key", limit: 40 }, workError, true);
      if (!scopeOnly.error) checkCounts(scopeOnly.values);
      return { probes, storage, returnedRows };
    }
    const search = await read("search", "search_evidence", { within: "page", text: "KEY-", limit: 100 });
    expect(search.nextCursor).toBeTruthy();
    const more = await read("more", "search_evidence", { cursor: search.nextCursor });
    expect(more.readPoint).toEqual(search.readPoint);

    const summary = await read("summary", "summarize_evidence", facet);
    const at = summary.readPoint;
    expect(at.committedEvidenceBoundary.sequence).toBe(count);
    expect(summary.totals.matching).toBe(expected);
    expect(summary.evaluation).toBe("COMPLETE");
    expect(summary.coverage).toBe("COMPLETE");
    expect(summary.discoveryState).toBe("AVAILABLE");
    expect(summary.distinctTotal).toBe(Object.keys(keyCounts).length);
    checkCounts(summary.values);
    expect(summary.nextCursor).toBeNull();
    const examples = await read("examples", "query_evidence", { ...example, limit: 100, at });
    expect(examples.readPoint).toEqual(at);
    expect(examples.nextCursor).toBeTruthy();
    const first: Row = examples.evidence[0];
    expect(first.identity.sequence).toBe(12);
    expect(first.fields).toEqual({ quantity: { state: "concrete", value: 12 }, status: { state: "concrete", value: "closed" } });
    const exact = await read("exact", "get_evidence", { evidence: first.identity, fields });
    expect(exact.lookup.evidence.fields).toEqual(first.fields);
    const one = await read("one", "query_evidence", { ...example, at });
    const combined = await read("discover", "query_evidence", discovery);
    const bundle = await read("bundle", "read_bundle", bundleArgs);
    expect(bundle.status).toBe("COMPLETE");
    expect(bundle.results[0].result.values).toEqual(summary.values);
    for (const response of [one, combined, bundle.results[1].result]) {
      expect(response.evaluation).toBe("COMPLETE");
      expect(response.coverage).toEqual(summary.coverage);
      expect(response.readPoint).toEqual(at);
      expect(response.totals.matching).toBe(expected);
      expect(response.evidence).toEqual([first]);
    }
    expect(combined.discoveries.key.state).toBe("AVAILABLE");
    expect(combined.discoveries.key.nextCursor).toBeNull();
    expect(combined.discoveries.key.distinctTotal).toBe(summary.distinctTotal);
    expect(combined.discoveries.key.values).toMatchObject(summary.values);

    const three = { scopeId, where, limit: 3 };
    const projected = () => read("projected", "query_evidence", { ...three, fields });
    const full = () => read("full", "query_evidence", { ...three, includePayload: true, maxBytes: 65536 });
    const firstRead = await (i % 2 ? projected() : full());
    const secondRead = await (i % 2 ? full() : projected());
    const [compact, payload] = i % 2 ? [firstRead, secondRead] : [secondRead, firstRead];
    expect(compact.evidence).toHaveLength(3);
    expect(payload.evidence).toHaveLength(3);
    expect(compact.readPoint).toEqual(payload.readPoint);
    for (const [index, row] of compact.evidence.entries()) {
      const source = payload.evidence[index];
      expect(row.identity).toEqual(source.identity);
      expect(row.identity.sequence).toBe(12 * (index + 1));
      expect(Object.keys(row.fields).sort()).toEqual(["quantity", "status"]);
      for (const field of fields) expect(row.fields[field].value).toEqual(source.payload.update.fields[field]);
    }
    expect(JSON.stringify(compact)).not.toContain("REDACTED-SECRET-SENTINEL");
    expect(compact.nextCursor).toBeTruthy();
    const invalid = await read("changedCursor", "query_evidence", { cursor: compact.nextCursor, limit: 1 }, "QUERY_OPTIONS_CHANGED");
    expect(invalid.error.automaticRetry).toBe(false);
    const next = await read("continue", "query_evidence", { cursor: compact.nextCursor });
    expect(next.evidence[0].identity.sequence).toBe(48);
    expect(next.readPoint).toEqual(at);
    if (i >= 0) rounds.push(round);
    if (i === repetitions - 1) {
      // All records here are COMMAND updates. Omitting the predicates can
      // exercise a different storage plan while preserving this fixture's answer.
      const unfiltered = await read("scopeOnly", "summarize_evidence", { scopeId, facet: "key", limit: 40 }, "QUERY_WORK_BUDGET_EXCEEDED", true);
      if (!unfiltered.error) expect(unfiltered.values).toEqual(summary.values);
    }
  }
  const { version, counts } = encoder.finish();
  // Strict browser validators require literal properties for required keys.
  expect(counts[catalogIndex]).toBeLessThanOrEqual(36000);
  expect(storage.bundle).toHaveLength(3);
  expect(storage.bundle[0]).toMatchObject({ projectionReads: 0, discoveryProjectionReads: 0, payloadHydrations: 0 });
  const stats = (labels: string[]) => summarize(rounds, labels, counts);
  const profiles = Object.fromEntries(Object.entries(paths).map(([key, labels]) => [key, stats(labels)]));
  expect(storage.examples).toHaveLength(1);
  expect(storage.examples[0].payloadHydrations).toBeLessThanOrEqual(returnedRows.examples + 1);
  expect(profiles.scoped.calls).toBe(5);
  expect(profiles.scoped.textTokens).toBeLessThan(profiles.exploratory.textTokens / 2);
  expect(profiles.combined.textTokens).toBeLessThan(profiles.exploratory.textTokens);
  expect(stats(["projected"]).textTokens).toBeLessThan(stats(["full"]).textTokens / 2);
  return {
    tokenizer: { encoding: "o200k_base", version },
    catalog: { bytes: Buffer.byteLength(serialized), tokens: counts[catalogIndex], fiveReadTools: counts[subsetIndex], tools: tools.map(t => ({
      name: t.name, tokens: counts[t.all], input: counts[t.input], output: counts[t.output]
    })).sort((a, b) => b.tokens - a.tokens) },
    probes, storage, returnedRows, profiles, calls: Object.fromEntries(Object.keys(rounds[0]).map(name => [name, stats([name])]))
  };
}

it("measures equivalent reads over the browser agent channel", async () => {
  expect(Number.isInteger(requestedSamples) && requestedSamples >= 1 && requestedSamples <= 100).toBe(true);
  const output = resolve("test-results/agent-audit");
  const reports = [];
  vi.stubGlobal("indexedDB", new IDBFactory());
  vi.stubGlobal("IDBKeyRange", IDBKeyRange);
  try {
    for (const records of [1000, 10000]) for (const backend of ["memory", "indexeddb"]) {
      const options = { panelSessionId: "query-efficiency-proof" };
      const history = backend === "memory" ? createInMemoryEventHistory(options) : await createIndexedDbEventHistory(options);
      let runtime: ReturnType<typeof createWorkbenchRuntime> | undefined;
      try {
        await appendEvents(history, 0, records);
        expect(history.status().retained).toBe(records);
        runtime = createWorkbenchRuntime({ history, captureStatus: "capturing" });
        const panel = runtime;
        await waitFor(() => panel.getSnapshot().scope.nodes.some(n => n.kind === "item" && n.label.includes("eff-target-item-1")), "target item replay");
        const agent = panel.agent!;
        const queries: Counters[] = [];
        const connection = connectBrowserFixture({
          ...agent,
          async query(input) {
            const result = await agent.query(input);
            if (result.telemetry) {
              const { projectionReads, discoveryProjectionReads, postingDriver, payloadHydrations } = result.telemetry;
              queries.push({ projectionReads, discoveryProjectionReads, postingDriver, payloadHydrations });
            }
            return result;
          }
        });
        try {
          const stress = backend === "indexeddb" && records === 10000;
          const repetitions = stress ? 1 : requestedSamples;
          const warmups = stress ? 0 : 2;
          const result = await measure(connection, records, repetitions, warmups, queries);
          reports.push({ backend, records, repetitions, warmups, node: process.version, ...result });
          console.info(backend, records, result.probes, result.profiles?.combined);
        } finally { connection.close(); }
      } finally { if (runtime) await runtime.disposeAndWait(); else await history.close(); }
    }
  } finally { vi.unstubAllGlobals(); }
  await mkdir(output, { recursive: true });
  await writeFile(resolve(output, "report.json"), JSON.stringify(reports, null, 2) + "\n");
});
