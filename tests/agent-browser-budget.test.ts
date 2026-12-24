import { describe, expect, it } from "vitest";
import { createBrowserTools, browserDiscovery } from "../src/extension/panel/browser-agent-tools";
import type { BrowserChannel } from "../src/agent/browser-channel";
import { AGENT_TOOLS } from "../src/agent/protocol";

const identity = { intervalId: "i", pageId: "p", ownerId: "o", sequence: 1, eventId: "e" };
const readPoint = { interval: { id: "i", ordinal: 1 }, committedEvidenceBoundary: identity, retainedRange: { first: identity, last: identity } };

const argumentsByTool: Record<string, Record<string, unknown>> = {
  list_panel_sessions: {},
  get_status: {}, list_scope: {}, search_scope: { text: "item" }, get_scope: { scopeId: "page" },
  aggregate_evidence: { within: "page", aggregate: { unit: "evidence-records" } },
  generate_agent_candidates: { pageEpoch: "epoch", base: { scopeId: "item" } },
  read_bundle: { pageEpoch: "epoch", operations: [{ id: "read", kind: "evidence", args: { within: "page" } }] },
  query_evidence: { within: "page" }, search_evidence: { within: "page", text: "item" }, summarize_evidence: { within: "page" }, describe_stream: {},
  wait_for_evidence: { after: readPoint, pageEpoch: "epoch" }, get_evidence: { evidence: identity }, query_diagnostics: {},
  query_command_state: { scopeId: "subscription", pageEpoch: "epoch", projection: "observed-server", item: { name: "rows", position: 1 }, key: "row" },
  query_command_rows: { scopeId: "subscription", pageEpoch: "epoch", projection: "observed-server", item: { name: "rows", position: 1 } },
  query_command_keys: { scopeId: "subscription", pageEpoch: "epoch", projection: "observed-server", item: { name: "rows", position: 1 }, keys: ["row"] },
  update_agent_document: { token: "token", document: "{}" }, prepare_local_injection: { pageEpoch: "epoch", scopeId: "page" },
  prepare_server_injection: { pageEpoch: "epoch", clientId: "client", sessionId: "session", message: "body", sequence: "seq", delayTimeout: null, enqueueWhileDisconnected: false, requestId: "server" },
  execute_server_injection: { token: "token", requestId: "server" }, recover_server_injection: {}, abort_server_injection: { token: "token" },
  recover_agent_document: {}, abort_agent_document: { token: "token" },
  execute_local_injection: { token: "token", requestId: "injection" }, get_operation: { requestId: "injection" },
  wait_for_operation: { requestId: "injection" },
  wait_for_scenario: { runId: "run", pageEpoch: "epoch" },
  validate_agent_candidate: { pageEpoch: "epoch", draft: { scopeId: "page" } },
  prepare_scenario: { pageEpoch: "epoch", steps: [{ scopeId: "page" }] },
  control_scenario: { runId: "run", requestId: "control", action: "pause" }, get_scenario_trace: {}, finish_agent_document: { token: "token" }
};

describe("agent read budget backstop", () => {
  it("keeps discovery within the browser catalog budget", () => {
    const catalog = browserDiscovery.listTools();
    expect(browserDiscovery.listTools()).toEqual(catalog);
    expect(catalog).toHaveLength(35);
    expect(new TextEncoder().encode(JSON.stringify(catalog)).byteLength).toBeLessThanOrEqual(160 * 1024);
  });

  it("provides bounded read guidance and investigation prompts through discovery", () => {
    const { instructions, readContract, investigationPrompt } = browserDiscovery;
    expect(instructions).toContain("list_panel_sessions");
    expect(instructions).toContain("exact inspected tab");
    expect(readContract).toContain("Counts are retained Evidence records");
    expect(new TextEncoder().encode(readContract).byteLength).toBeLessThanOrEqual(16 * 1024);
    const prompt = investigationPrompt("why did the COMMAND row disappear?");
    for (const guidance of [instructions, readContract, prompt]) {
      expect(guidance).toContain("search_scope");
      expect(guidance).toContain("limit:1");
      expect(guidance).toContain("totals.matching");
    }
    expect(prompt).toContain("why did the COMMAND row disappear?");
    expect(prompt).toContain("never repeat delivery with a new id");
    expect(prompt).toContain("do not claim that a host will wake or resume automatically");
    expect(new TextEncoder().encode(prompt).byteLength).toBeLessThanOrEqual(8 * 1024);
  });

  it("bounds every advertised tool before oversized internal data reaches a browser client", async () => {
    // Include valid success fields for every declared output schema. This tests
    // the browser response guard before output validation.
    const reply = {
      readPoint, totals: { matching: 0, inScope: 0 }, coverage: "COMPLETE", evaluation: "COMPLETE", storage: "MEMORY_FALLBACK",
      discoveries: {}, nextCursor: null, evidence: [], omissions: [], countMeaning: "Evidence records", values: [], distinctTotal: 0,
      matchingTotal: 0, sampled: 0, completeness: "COMPLETE", status: "TIMED_OUT", reason: "timeout", after: readPoint,
      mayHaveMoreMatches: false, legacyDump: "oversized-private-data".repeat(10_000)
    };
    let receive: (message: Record<string, unknown>) => void = () => {};
    const channel: BrowserChannel = {
      send(message) { if (message.id) queueMicrotask(() => receive({ id: message.id, result: reply })); },
      onMessage(callback) { receive = callback; }, onClose() {}, close() {}
    };
    const client = createBrowserTools(channel);
    try {
      expect(Object.keys(argumentsByTool).sort()).toEqual(AGENT_TOOLS.map(tool => tool.name).sort());
      for (const tool of AGENT_TOOLS) {
        const global = tool.name === "list_panel_sessions";
        const result = await client.callTool(tool.name, { ...(global ? {} : { panelSessionId: "p" }), ...argumentsByTool[tool.name] });
        const serialized = JSON.stringify(result);
        expect(new TextEncoder().encode(serialized).byteLength, `${tool.name} must have a serialized default budget`).toBeLessThanOrEqual(8192);
        expect(serialized, `${tool.name} must not leak the oversized source`).not.toContain("oversized-private-data");
        expect(result.isError).toBe(true);
        expect(result.structuredContent, `${tool.name} reports an actionable budget failure`).toMatchObject({ error: {
          code: ["execute_local_injection", "execute_server_injection", "control_scenario"].includes(tool.name) ? "DELIVERY_UNKNOWN" : "RESULT_BUDGET_EXCEEDED",
          automaticRetry: false
        } });
      }
    } finally { channel.close(); }
  });

  it.each(["💥\\\"", "\u0000", "\ud800"])("bounds older-panel errors containing heavily escaped text (%j)", async marker => {
    let receive: (message: Record<string, unknown>) => void = () => {};
    const channel: BrowserChannel = {
      send(message) { if (message.id) queueMicrotask(() => receive({ id: message.id, error: `QUERY_FAILED: ${marker.repeat(30_000)}` })); },
      onMessage(callback) { receive = callback; }, onClose() {}, close() {}
    };
    const client = createBrowserTools(channel);
    try {
      const result = await client.callTool("get_status", { panelSessionId: "p" });
      expect(result.isError).toBe(true);
      expect(result.structuredContent).toMatchObject({ error: { code: "QUERY_FAILED", automaticRetry: false } });
      expect(new TextEncoder().encode(JSON.stringify(result)).byteLength).toBeLessThanOrEqual(8192);
    } finally { channel.close(); }
  });

  it("refuses oversized replies from an incompatible panel before exposing their contents", async () => {
    let receive: (message: Record<string, unknown>) => void = () => {};
    let payloadSize = 6_000;
    const channel: BrowserChannel = {
      send(message) {
        if (message.id) queueMicrotask(() => receive({ id: message.id, result: { legacyDump: "private-sentinel".repeat(payloadSize) } }));
      },
      onMessage(callback) { receive = callback; }, onClose() {}, close() {}
    };
    const client = createBrowserTools(channel);
    try {
      const result = await client.callTool("get_evidence", { panelSessionId: "p", evidence: identity });
      expect(result.isError).toBe(true);
      expect(result.structuredContent).toMatchObject({ error: { code: "RESULT_BUDGET_EXCEEDED", automaticRetry: false } });
      expect(JSON.stringify(result)).not.toContain("private-sentinel");
      expect(new TextEncoder().encode(JSON.stringify(result)).byteLength).toBeLessThan(4096);

      payloadSize = 300;
      const explicit = await client.callTool("get_evidence", { panelSessionId: "p", evidence: identity, maxBytes: 16_384 });
      expect(explicit.isError).not.toBe(true);
      expect(explicit.structuredContent).toHaveProperty("legacyDump");

      payloadSize = 6_000;
      const cursor = await client.callTool("query_evidence", { panelSessionId: "p", cursor: "c" });
      expect(cursor.structuredContent).toMatchObject({ error: { code: "RESULT_BUDGET_EXCEEDED" } });
    } finally { channel.close(); }
  });

  it("preserves the bound response ceiling on COMMAND-row cursor continuations", async () => {
    let receive: (message: Record<string, unknown>) => void = () => {};
    const channel: BrowserChannel = {
      send(message) { if (message.id) queueMicrotask(() => receive({ id: message.id, result: {
        status: "ok", revision: 1, total: 0, projection: "observed-server", target: { scopeId: "scope", pageEpoch: "epoch", subscriptionId: "sub", item: { name: "item", position: 1 } },
        readPoint, rows: [], nextCursor: null, boundedAdditionalMetadata: "x".repeat(5000)
      } })); }, onMessage(callback) { receive = callback; }, onClose() {}, close() {}
    };
    const client = createBrowserTools(channel);
    try {
      const result = await client.callTool("query_command_rows", { panelSessionId: "p", cursor: "bound-16k-row-cursor" });
      expect(result.isError).not.toBe(true);
      expect(new TextEncoder().encode(JSON.stringify(result)).byteLength).toBeGreaterThan(8192);
      expect(new TextEncoder().encode(JSON.stringify(result)).byteLength).toBeLessThanOrEqual(65536);
    } finally { channel.close(); }
  });
});
