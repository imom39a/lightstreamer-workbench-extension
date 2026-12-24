import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { describe, expect, it, vi } from "vitest";
import { agentToolResultBytes } from "../src/agent/tool-result";
import { createInMemoryEventHistory } from "../src/core/event-history-authoritative";
import { createIndexedDbEventHistory } from "../src/core/event-history-indexeddb";
import { createAgentService } from "../src/extension/panel/agent-service";
import { createWorkbenchRuntime } from "../src/extension/panel/workbench-runtime";
import { appendEvents, waitFor } from "./support/browser-agent-fixture";

type Page = {
  evidence: { identity: { sequence: number } }[];
  nextCursor: string | null;
  totals: { matching: number };
  discoveries: Record<string, { nextCursor: string | null }>;
  readPoint: unknown;
};

// Compare all returned data independently of per-call opaque handles.
function comparable(page: Page) {
  const discoveries = Object.fromEntries(Object.entries(page.discoveries).map(([key, facet]) => [key, { ...facet, nextCursor: !!facet.nextCursor }]));
  return { ...page, discoveries, nextCursor: !!page.nextCursor };
}

describe.each(["memory", "indexeddb", "volatile"])("byte-bounded agent reads (%s)", tier => {
  async function setup() {
    vi.stubGlobal("indexedDB", new IDBFactory());
    vi.stubGlobal("IDBKeyRange", IDBKeyRange);
    const panelSessionId = "page-proof";
    const options = { panelSessionId, ...(tier === "volatile" ? { commitBatch: async () => { throw new Error("journal unavailable"); } } : {}) };
    const history = tier === "memory" ? createInMemoryEventHistory(options) : await createIndexedDbEventHistory(options);
    const panel = createWorkbenchRuntime({ history, captureStatus: "capturing" });
    try {
      await appendEvents(history, 0, 100);
      const agent = panel.agent!;
      await waitFor(() => agent.status().pageEpoch === "eff-proof-page", "panel epoch", 3000);
      return { history, panel, agent, panelSessionId };
    } catch (error) {
      await panel.disposeAndWait();
      vi.unstubAllGlobals();
      throw error;
    }
  }

  it("pages a large facet at a frozen boundary without dropping values or moving the example", async () => {
    const { history, panel, agent, panelSessionId } = await setup();
    try {
      const service = createAgentService(agent, panelSessionId, () => "read");
      const read = (args: Record<string, unknown>) => service.call("query_evidence", { panelSessionId, ...args }) as Promise<Page>;
      const base = { within: "page", fields: ["quantity", "status"] };
      const first = await read({ ...base, limit: 1 });
      await appendEvents(history, 100, 1);
      // Fit a facet page and one row together, then resume at the same boundary.
      const combined = { ...base, limit: 1, maxBytes: 5000 };
      const facet = { facet: "key", limit: 40 };
      const discover = async (cursor?: string) => await read({ ...combined, at: first.readPoint,
        discover: [{ ...facet, ...(cursor ? { cursor } : {}) }] }) as Page & {
          discoveries: { key: { values: unknown[]; nextCursor: string | null; distinctTotal: number } };
        };
      const all = await read({ ...combined, at: first.readPoint, maxBytes: 16384, discover: [facet] }) as Awaited<ReturnType<typeof discover>>;
      let part = await discover();
      const startCursor = part.discoveries.key.nextCursor;
      expect(startCursor).toBeTruthy();
      const values: unknown[] = [];
      for (;;) {
        expect(part.readPoint).toEqual(first.readPoint);
        expect(part.evidence).toEqual(all.evidence);
        expect(agentToolResultBytes(part)).toBeLessThanOrEqual(5000);
        const page = part.discoveries.key;
        expect(page.distinctTotal).toBe(all.discoveries.key.distinctTotal);
        expect(page.values.length).toBeGreaterThan(0);
        values.push(...page.values);
        expect(values.length).toBeLessThanOrEqual(page.distinctTotal);
        if (!page.nextCursor) break;
        part = await discover(page.nextCursor);
      }
      expect(values).toEqual(all.discoveries.key.values);
      await expect(read({ ...combined, at: first.readPoint, sequenceWindow: { after: 2 },
        discover: [{ ...facet, cursor: startCursor }] })).rejects.toThrow("QUERY_OPTIONS_CHANGED");
      // An active facet can have pins outside the ordered page. Never drop them.
      await expect(read({ ...combined, where: { key: ["KEY-00"] }, discover: [facet] })).rejects.toThrow("RESULT_BUDGET_EXCEEDED");
      service.revoke();
      await expect(discover(startCursor!)).rejects.toThrow("CURSOR_EXPIRED");
    } finally {
      await panel.disposeAndWait();
      vi.unstubAllGlobals();
    }
  });

  it("freezes bundles without reading projections and rejects a cleared boundary", async () => {
    const { history, panel, agent, panelSessionId } = await setup();
    try {
      const steps: unknown[] = [];
      const service = createAgentService({
        ...agent,
        async query(input) {
          const result = await agent.query(input);
          steps.push(result.telemetry);
          return result;
        }
      }, panelSessionId, () => "read");
      const bundle = (at?: unknown) => service.call("read_bundle", {
        panelSessionId, pageEpoch: "eff-proof-page", maxBytes: 16384, ...(at ? { at } : {}),
        operations: [{ id: "one", kind: "evidence", args: { within: "page", limit: 1 } }]
      }) as Promise<{ readPoint: unknown }>;
      const first = await bundle();
      await appendEvents(history, 100, 1);
      const frozen = await bundle(first.readPoint);
      for (const result of [first, frozen]) expect(result).toMatchObject({
        status: "COMPLETE", readPoint: first.readPoint,
        results: [{ status: "OK", result: { readPoint: first.readPoint, totals: { matching: 100 } } }]
      });
      expect(steps).toHaveLength(4);
      for (const step of [steps[0], steps[2]]) expect(step).toMatchObject({ projectionReads: 0, payloadHydrations: 0, postingReads: 0, fullRetainedScan: false });
      await history.clear();
      await expect(bundle(first.readPoint)).rejects.toThrow("HISTORY_INTERVAL_UNAVAILABLE");
    } finally {
      await panel.disposeAndWait();
      vi.unstubAllGlobals();
    }
  });

  it("loads at most one extra payload while preserving the largest fitting prefix and frozen order", async () => {
    const { history, panel, agent, panelSessionId } = await setup();
    try {
      const loads: number[] = [];
      const service = createAgentService({
        ...agent,
        async query(input) {
          const result = await agent.query(input);
          loads.push(result.telemetry!.payloadHydrations);
          return result;
        }
      }, panelSessionId, () => "read");
      async function read(args: Record<string, unknown>) {
        loads.length = 0;
        return await service.call("query_evidence", { panelSessionId, ...args }) as Page;
      }
      // Emulate an older adapter that only applies the final agent byte check.
      const eager = createAgentService({
        ...agent, query: input => agent.query({ ...input, payloadFits: undefined })
      }, panelSessionId, () => "read");
      const base = { within: "page", fields: ["quantity", "status"], limit: 100 };
      const first = await read(base);
      expect(first.totals.matching).toBe(100);
      expect(first.evidence.length).toBeGreaterThan(1);
      expect(first.nextCursor).toBeTruthy();
      expect(loads).toEqual([first.evidence.length + 1]);
      const exactBytes = agentToolResultBytes(first);
      expect(exactBytes).toBeLessThanOrEqual(8192);
      const exact = await read({ ...base, maxBytes: exactBytes });
      expect(exact.evidence).toEqual(first.evidence);
      const smaller = await read({ ...base, maxBytes: exactBytes - 1 });
      expect(smaller.evidence).toEqual(first.evidence.slice(0, -1));
      expect(loads).toEqual([first.evidence.length]);
      await appendEvents(history, 100, 1);
      const seen = [...first.evidence];
      let cursor = first.nextCursor;
      while (cursor) {
        const page = await read({ cursor });
        expect(page.readPoint).toEqual(first.readPoint);
        expect(page.totals).toEqual(first.totals);
        expect(page.evidence.length).toBeGreaterThan(0);
        expect(loads).toHaveLength(1);
        expect(loads[0]).toBeLessThanOrEqual(page.evidence.length + 1);
        seen.push(...page.evidence);
        expect(seen.length).toBeLessThanOrEqual(100);
        cursor = page.nextCursor;
      }
      expect(seen.map(r => r.identity.sequence)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
      for (const args of [
        { ...base, sequenceWindow: { after: 5, through: 17 }, maxBytes: 6000 },
        { ...base, fields: ["quantity", "password", "note"], maxBytes: 12000 },
        { ...base, discover: [{ facet: "key", limit: 5 }], maxBytes: 10000 },
        { ...base, fieldPredicates: [{ field: "quantity", op: "exists", present: true }] },
        { within: "page", limit: 100, includePayload: true, maxBytes: 24000 }
      ]) {
        const reference = await eager.call("query_evidence", { panelSessionId, ...args }) as Page;
        const actual = await read(args);
        expect(comparable(actual)).toEqual(comparable(reference));
        expect(agentToolResultBytes(actual)).toEqual(agentToolResultBytes(reference));
      }
      const descending = await read({ ...base, order: "NEWEST_FIRST", discover: [{ facet: "mode" }] });
      expect(descending.evidence[0].identity.sequence).toBe(101);
      expect(loads).toEqual([descending.evidence.length + 1]);
      const next = await read({ cursor: descending.nextCursor });
      expect(next.evidence[0].identity.sequence).toBe(101 - descending.evidence.length);
      await expect(read({ within: "page", includePayload: true, limit: 100, maxBytes: 4096 })).rejects.toThrow("RESULT_BUDGET_EXCEEDED");
      expect(loads).toEqual([1]);
      await expect(read({ ...base, workBudget: { maxPayloadHydrations: 1 } })).rejects.toThrow("QUERY_WORK_BUDGET_EXCEEDED");
      const metadata = await read({ within: "page", limit: 100 });
      expect(metadata.totals.matching).toBe(101);
      expect(loads).toEqual([0]);
    } finally {
      await panel.disposeAndWait();
      vi.unstubAllGlobals();
    }
  });
});
