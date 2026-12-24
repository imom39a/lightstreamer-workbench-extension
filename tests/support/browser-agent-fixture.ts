import { expect } from "vitest";
import { createBrowserAgentChannel, type BrowserTools } from "../../src/extension/panel/browser-agent-channel";
import { AGENT_PROTOCOL_VERSION } from "../../src/agent/protocol";
import type { LightstreamerEventEnvelope } from "../../src/core/event-envelope";
import type { EventHistory } from "../../src/core/event-history-authoritative";
import type { AgentRuntime } from "../../src/extension/panel/agent-runtime";
import { createAgentService } from "../../src/extension/panel/agent-service";

export function connectBrowserFixture(runtime: AgentRuntime) {
  const panelSessionId = crypto.randomUUID();
  let client!: BrowserTools;
  const panel = createBrowserAgentChannel(tools => {
    client = tools;
    return () => {};
  });
  const service = createAgentService(runtime, panelSessionId, () => "read");
  panel.onMessage(message => {
    if (typeof message.id !== "string" || typeof message.name !== "string") return;
    void service.call(message.name, message.args as Record<string, unknown>).then(
      result => panel.send({ id: message.id, result }),
      error => panel.send({ id: message.id, error: error instanceof Error ? error.message : String(error) })
    );
  });
  panel.send({ role: "panel", protocolVersion: AGENT_PROTOCOL_VERSION, panelSessionId, tabId: 1, permission: "read" });
  return { panelSessionId, client, close() { service.revoke(); panel.close(); } };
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
