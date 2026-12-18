import { expect } from "vitest";
import { createServer } from "node:net";
import { once } from "node:events";
import { WebSocket } from "ws";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { startPortableBroker } from "../../src/agent/companion/portable-broker";
import { AGENT_PROTOCOL_VERSION } from "../../src/agent/protocol";
import type { LightstreamerEventEnvelope } from "../../src/core/event-envelope";
import type { EventHistory } from "../../src/core/event-history-authoritative";
import type { AgentRuntime } from "../../src/extension/panel/agent-runtime";
import { createAgentService } from "../../src/extension/panel/agent-service";

async function freePort() {
  const server = createServer(); server.listen(0, "127.0.0.1"); await once(server, "listening");
  const address = server.address(); if (!address || typeof address === "string") throw new Error("Could not allocate an ephemeral port.");
  const port = address.port; await new Promise<void>(resolve => server.close(() => resolve())); return port;
}

export async function connectMcpFixture(runtime: AgentRuntime, cli: string) {
  const extensionId = "a".repeat(32), port = await freePort(), panelSessionId = `mcp-efficiency-${port}`;
  const broker = await startPortableBroker({ auth: "off", port }, extensionId);
  const panel = new WebSocket(`ws://127.0.0.1:${port}/workbench`, { headers: { Origin: `chrome-extension://${extensionId}` } });
  const queue: Record<string, unknown>[] = [], readers: ((value: Record<string, unknown>) => void)[] = [];
  panel.on("message", data => { const message = JSON.parse(data.toString()); const reader = readers.shift(); if (reader) reader(message); else queue.push(message); });
  const nextPanelMessage = () => queue.length ? Promise.resolve(queue.shift()!) : new Promise<Record<string, unknown>>(resolve => readers.push(resolve));
  await once(panel, "open");
  panel.send(JSON.stringify({ type: "connect", role: "panel", auth: "off" }));
  expect(await nextPanelMessage()).toEqual({ type: "connected", auth: "off", identity: expect.objectContaining({ extensionId, protocolVersion: AGENT_PROTOCOL_VERSION, readContractVersion: 2 }) });
  panel.send(JSON.stringify({ role: "panel", protocolVersion: AGENT_PROTOCOL_VERSION, panelSessionId, permission: "read" }));
  expect(await nextPanelMessage()).toEqual({ type: "ready" });
  const service = createAgentServiceForRuntime(runtime, panelSessionId);
  panel.on("message", data => {
    const message = JSON.parse(data.toString()) as Record<string, any>;
    if (message.type || typeof message.id !== "string") return;
    void service(message.name, message.args).then(result => panel.send(JSON.stringify({ id: message.id, result })), error => panel.send(JSON.stringify({ id: message.id, error: error instanceof Error ? error.message : String(error) })));
  });
  const client = new Client({ name: "mcp-efficiency-stdio-proof", version: "1" });
  const transport = new StdioClientTransport({ command: process.execPath, args: [cli, "mcp", "--extension-id", extensionId, "--port", String(port)], env: { LSEW_AGENT_CONNECTION: "" }, stderr: "inherit" });
  await client.connect(transport);
  return {
    panelSessionId,
    client,
    close: async () => { await client.close(); panel.close(); broker.close(); }
  };
}

function createAgentServiceForRuntime(runtime: AgentRuntime, panelSessionId: string) {
  const service = createAgentService(runtime, panelSessionId, () => "read");
  return (name: string, args: Record<string, unknown>) => service.call(name, args);
}

function envelope(sequence: number): LightstreamerEventEnvelope {
  const ownItem = sequence % 2 === 0 ? `eff-target-item-${1 + Math.floor(sequence / 2) % 6}` : `eff-other-item-${1 + sequence % 2}`;
  const target = ownItem.startsWith("eff-target");
  const clientId = target || sequence % 3 !== 0 ? "eff-client-a" : "eff-client-b";
  const subscriptionId = target ? "eff-target-subscription" : `eff-unrelated-subscription-${clientId}`;
  const key = sequence % 97 === 0 ? "SHARED-KEY" : `KEY-${String(Math.floor(sequence / 12) % 12).padStart(2, "0")}`;
  const quantity = sequence % 100;
  const fields = { command: "UPDATE", key, quantity, status: sequence % 2 ? "open" : "closed", telemetry: "X".repeat(300), profile: "Y".repeat(300), note: sequence === 12 ? "REDACTED-SECRET-SENTINEL" : "Z".repeat(300), password: "[REDACTED:password]" };
  return {
    id: `eff-event-${sequence}`, timestamp: sequence, direction: "inbound", source: "server", captureSource: "listener", synthetic: false, kind: "item-update",
    client: { id: clientId, sessionId: `eff-session-${clientId}`, status: "CONNECTED:WS-STREAMING" },
    subscription: { id: subscriptionId, mode: "COMMAND", items: [ownItem], fields: Object.keys(fields), active: true, subscribed: true },
    listener: { id: `eff-listener-${subscriptionId}`, callbacks: ["onItemUpdate"] }, item: { name: ownItem, position: 1 },
    topology: { version: 1, kind: "item-observed", pageEpoch: "eff-proof-page", captureSequence: sequence, provenance: { instrumentationSource: "official-public-api" }, coverage: { status: "complete", getters: {} } },
    update: { isSnapshot: false, command: "UPDATE", key, fields, changedFields: fields }
  } as LightstreamerEventEnvelope;
}

export async function appendEvents(history: EventHistory, offset: number, count: number) {
  for (let start = 0; start < count; start += 100) {
    const batchCount = Math.min(100, count - start);
    const receipts = Array.from({ length: batchCount }, (_, index) => history.offer(envelope(offset + start + index + 1)));
    const outcomes = await Promise.all(receipts.map(receipt => receipt.settled));
    const failures = outcomes.filter(outcome => outcome.outcome !== "BECAME_EVIDENCE");
    expect(failures.length, `all ${batchCount} synthetic records enter real Event History; rejected=${failures.length}, problem=${failures[0]?.problem?.code ?? "none"}`).toBe(0);
  }
  return history.status().committedEvidenceBoundary!.sequence;
}

export async function waitFor(check: () => boolean, description: string, timeoutMs = 180_000) {
  const deadline = Date.now() + timeoutMs;
  while (!check()) {
    if (Date.now() >= deadline) throw new Error(`Timed out waiting for ${description}.`);
    await new Promise(resolve => setTimeout(resolve, 25));
  }
}
