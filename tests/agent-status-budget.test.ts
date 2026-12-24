import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { afterEach, describe, expect, it } from "vitest";
import { createIndexedDbEventHistory } from "../src/core/event-history-indexeddb";
import type { EventHistory } from "../src/core/event-history-authoritative";
import type { LightstreamerEventEnvelope } from "../src/core/event-envelope";
import { createFilter } from "../src/core/filter-algebra";
import { createWorkbenchRuntime, type WorkbenchRuntime } from "../src/extension/panel/workbench-runtime";
import { connectBrowserFixture } from "./support/browser-agent-fixture";

const histories: EventHistory[] = [];

afterEach(async () => {
  await Promise.all(histories.splice(0).map(history => history.close()));
});

describe("agent status response budget", () => {
  it("keeps IndexedDB diagnostics out of agent context while preserving explicit Evidence reads", async () => {
    Object.assign(globalThis, { indexedDB: new IDBFactory(), IDBKeyRange });
    const history = await createIndexedDbEventHistory({ panelSessionId: `agent-status-budget-${Date.now()}` });
    histories.push(history);
    await appendRealisticEvidence(history, 265);
    const cached = await history.query!({
      at: "LATEST_COMMITTED",
      page: { order: "OLDEST_FIRST", size: 60 },
      filter: createFilter() as any,
      includePayload: true
    });
    expect(cached.ok).toBe(true);
    if (!cached.ok) throw new Error(cached.problem.message);
    expect(cached.value.page.evidence).toHaveLength(60);
    expect(JSON.stringify(history.status())).toContain("lastCoherentQuery");

    const runtime = createWorkbenchRuntime({ history, captureStatus: "capturing" });
    const agent = connectMeasuredBrowser(runtime);
    try {
      await waitFor(() => runtime.agent!.scopeSearchSnapshot().nodes.filter(node => node.kind === "subscription").length >= 9, "runtime topology replays all nine Subscriptions");
      const warmedCache = await history.query!({
        at: "LATEST_COMMITTED",
        page: { order: "OLDEST_FIRST", size: 60 },
        filter: createFilter() as any,
        includePayload: true
      });
      expect(warmedCache.ok).toBe(true);
      const cachedStatus = JSON.stringify(history.status()).toLowerCase();
      expect(cachedStatus).toContain("lastcoherentquery");
      expect(cachedStatus).toContain("status-search-text-sentinel");

      const focusedNodeBefore = runtime.getSnapshot().scope.focusedNodeId;
      const status = await agent.call("get_status", { panelSessionId: agent.panelSessionId });
      expect(agent.bytes("get_status")).toBeLessThanOrEqual(8192);
      const statusJson = JSON.stringify(status).toLowerCase();
      for (const secret of ["status-search-text-sentinel", "captured-field-sentinel", "client-message-sentinel", "client-message-response-sentinel", "raw-envelope-sentinel"]) {
        expect(statusJson).not.toContain(secret);
      }
      expect(statusJson).not.toContain("lastcoherentquery");
      expect(statusJson).not.toContain("searchtext");
      expect(status.readContract.version).toBe(2);
      console.log(JSON.stringify({ proof: "indexeddb+runtime+browser-agent-status-budget", statusResponseBytes: agent.bytes("get_status"), cachedHistoryStatusBytes: new TextEncoder().encode(cachedStatus).byteLength }));

      const firstScopes = await agent.call("list_scope", { panelSessionId: agent.panelSessionId, limit: 100 });
      expect(agent.bytes("list_scope")).toBeLessThanOrEqual(8192);
      expect(firstScopes.total).toBeGreaterThanOrEqual(9);
      expect(firstScopes.nodes.length).toBeGreaterThan(0);
      expect(firstScopes).toHaveProperty("nextOffset");
      if (typeof firstScopes.nextOffset === "number") {
        const remainingScopes = await agent.call("list_scope", { panelSessionId: agent.panelSessionId, offset: firstScopes.nextOffset, limit: 100 });
        expect(agent.bytes("list_scope")).toBeLessThanOrEqual(8192);
        expect(remainingScopes.nodes.length).toBeGreaterThan(0);
        expect(remainingScopes.total).toBe(firstScopes.total);
        expect(remainingScopes.nodes[0].id).not.toBe(firstScopes.nodes[0].id);
      }

      const queried = await agent.call("query_evidence", {
        panelSessionId: agent.panelSessionId,
        within: "page",
        limit: 5,
        fields: ["quantity", "state"]
      });
      expect(agent.bytes("query_evidence")).toBeLessThanOrEqual(8192);
      expect(queried.evidence.length).toBeGreaterThan(0);
      expect(queried.evidence.length).toBeLessThanOrEqual(5);
      expect(queried.readPoint.committedEvidenceBoundary.sequence).toBe(265);
      expect(queried.evidence.every((row: any) => row.fields.quantity !== undefined && row.fields.state !== undefined)).toBe(true);
      expect(JSON.stringify(queried).toLowerCase()).not.toContain("captured-field-sentinel");
      expect(runtime.getSnapshot().scope.focusedNodeId).toBe(focusedNodeBefore);
    } finally {
      await agent.close();
      await runtime.disposeAndWait();
    }
  }, 120_000);
});

function event(sequence: number): LightstreamerEventEnvelope {
  const clientId = `budget-client-${sequence % 3}`;
  const itemName = `budget-item-${sequence % 9}`;
  const clientMessage = sequence % 23 === 0 ? "client-message-sentinel" : `message-${sequence}`;
  const fields = {
    command: sequence % 4 === 0 ? "DELETE" : "UPDATE",
    key: `budget-key-${sequence % 17}`,
    quantity: sequence,
    state: sequence % 2 ? "active" : "idle",
    largeDetail: `captured-field-sentinel-${"d".repeat(280)}`,
    privateNote: `status-search-text-sentinel-${"p".repeat(280)}`,
    rawEnvelope: `raw-envelope-sentinel-${"r".repeat(280)}`
  };
  return {
    id: `budget-event-${sequence}`,
    timestamp: sequence,
    direction: sequence % 23 === 0 ? "outbound" : "inbound",
    source: sequence % 23 === 0 ? "application" : "server",
    captureSource: "listener",
    synthetic: false,
    kind: sequence % 23 === 0 ? "client-message-processed" : "item-update",
    client: { id: clientId, sessionId: `budget-session-${clientId}`, status: "CONNECTED:WS-STREAMING" },
    subscription: { id: `budget-subscription-${sequence % 9}`, mode: "COMMAND", items: [itemName], fields: Object.keys(fields), active: true, subscribed: true },
    listener: { id: `budget-listener-${sequence % 9}`, callbacks: ["onItemUpdate"] },
    item: { name: itemName, position: 1 },
    topology: { version: 1, kind: "item-observed", pageEpoch: "budget-page", captureSequence: sequence, provenance: { instrumentationSource: "official-public-api" }, coverage: { status: "complete", getters: {} } },
    ...(sequence % 23 === 0 ? {
      clientMessage: { id: `budget-message-${sequence}`, pageEpoch: "budget-page", message: clientMessage, messageState: "available", sequence: "UNORDERED_MESSAGES", delayTimeout: null, enqueueWhileDisconnected: false, listenerProvided: true, outcome: "processed", outcomeAvailability: "available", response: "client-message-response-sentinel" },
      raw: { duplicate: clientMessage }
    } : { update: { isSnapshot: false, command: fields.command, key: fields.key, fields, changedFields: fields } })
  };
}

async function appendRealisticEvidence(history: EventHistory, count: number) {
  for (let offset = 1; offset <= count; offset += 1) {
    const receipt = history.offer(event(offset));
    const outcome = await receipt.settled;
    expect(outcome.outcome, `Evidence ${offset} is accepted`).toBe("BECAME_EVIDENCE");
  }
}

async function waitFor(check: () => boolean, description: string, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs;
  while (!check()) {
    if (Date.now() >= deadline) throw new Error(`Timed out waiting for ${description}.`);
    await new Promise(resolve => setTimeout(resolve, 10));
  }
}

function connectMeasuredBrowser(runtime: WorkbenchRuntime) {
  const { panelSessionId, client, close } = connectBrowserFixture(runtime.agent!);
  const responseBytes = new Map<string, number>();
  return {
    panelSessionId,
    call: async (name: string, args: Record<string, unknown> = {}) => {
      const result = await client.callTool(name, args);
      responseBytes.set(name, new TextEncoder().encode(JSON.stringify({ content: result.content, structuredContent: result.structuredContent })).byteLength);
      if (result.isError) throw new Error(`${name}: ${JSON.stringify(result.structuredContent)}`);
      return result.structuredContent as Record<string, any>;
    },
    bytes: (name: string) => responseBytes.get(name) ?? 0,
    close
  };
}
