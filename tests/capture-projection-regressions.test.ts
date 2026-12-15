// Exercise the identities emitted by real instrumentation through the panel's projections.
import { expect, it, vi } from "vitest";
import type { CaptureMessage } from "../src/bridge/messages";
import type { LightstreamerHost } from "../src/core/lightstreamer-types";
import { installLightstreamerInstrumentation } from "../src/injected/lightstreamer-instrumentation";
import { normalizeCaptureMessage } from "../src/core/event-normalizer";
import { createCommandStateProjections } from "../src/core/command-state";
import { createSubscriptionDiagnosticProducer } from "../src/core/subscription-diagnostic-producer";
import { createEvidenceFieldQuery } from "../src/core/evidence-field-analytics";
import { createInMemoryEventHistory } from "../src/core/event-history-authoritative";
import { createTopologyProjection } from "../src/extension/panel/topology-projection";
import { createTopologyStructuredSnapshot, serializeTopologySnapshot } from "../src/extension/panel/topology-export";
import { renderTopologyHtmlReport } from "../src/extension/panel/topology-html-report";
import { rebuildActivityProjection } from "../src/core/activity-projection";
import { createFilter } from "../src/core/filter-algebra";
import { createWorkbenchRuntime, type WorkbenchRuntimeScheduler } from "../src/extension/panel/workbench-runtime";

type Listener = { onItemUpdate?(update: unknown): void; onSubscription?(): void };
class Subscription {
  listeners: Listener[] = [];
  active = false;
  subscribed = false;
  constructor(readonly mode: string, readonly items: string[], readonly fields: string[]) {}
  addListener(listener: Listener) { this.listeners.push(listener); }
  getListeners() { return [...this.listeners]; }
  getMode() { return this.mode; }
  getItems() { return this.items; }
  getFields() { return this.fields; }
  isActive() { return this.active; }
  isSubscribed() { return this.subscribed; }
}

class Client {
  session = "a";
  connectionDetails = { getSessionId: () => this.session };
  getStatus() { return "CONNECTED:WS-STREAMING"; }
  subscribe(sub: Subscription) { sub.active = true; }
  addListener(listener: { onStatusChange(status: string): void }) { listener.onStatusChange(this.getStatus()); }
  sendMessage(body: string, _seq: string, _timeout: number, listener: { onProcessed(body: string): void }) {
    listener.onProcessed(body);
  }
}

function page(session = "a") {
  const messages: CaptureMessage[] = [];
  const host = { LightstreamerClient: Client, Subscription };
  installLightstreamerInstrumentation(host as unknown as LightstreamerHost, msg => messages.push(msg as CaptureMessage));
  const client = new host.LightstreamerClient();
  client.session = session;
  const sub = new host.Subscription("COMMAND", ["orders"], ["command", "key"]);
  client.subscribe(sub);
  return { client, sub, messages };
}

function capture(session: string, key: string, listeners = 1, commands = ["ADD"]) {
  const { sub, messages } = page(session);
  for (let i = 0; i < listeners; i++) sub.addListener({ onItemUpdate() {}, onSubscription() {} });
  sub.subscribed = true;
  for (const listener of sub.listeners) listener.onSubscription?.();
  for (const command of commands) {
    const fields = (fn: (name: string, position: number, value: string) => void) => {
      fn("command", 1, command);
      fn("key", 2, key);
    };
    const update = { forEachField: fields, forEachChangedField: fields, getItemName: () => "orders",
      getItemPos: () => 1, isSnapshot: () => false };
    for (const listener of sub.listeners) listener.onItemUpdate?.(update);
  }
  return messages.map((msg, index) => normalizeCaptureMessage(msg, session + "-" + index));
}

it.each(["subscription", "client", "message"])("preserves a frozen %s listener", kind => {
  const { sub, client } = page();
  const handler = vi.fn();
  if (kind === "subscription") {
    sub.addListener(Object.freeze({ onItemUpdate: handler }));
    sub.listeners[0].onItemUpdate?.({});
  } else if (kind === "client") {
    client.addListener(Object.freeze({ onStatusChange: handler }));
  } else {
    client.sendMessage("example", "sequence", 10, Object.freeze({ onProcessed: handler }));
  }
  expect(handler).toHaveBeenCalledOnce();
});

it.each([false, true])("redacts a COMMAND key everywhere, completeEvidence=%s", async completeEvidence => {
  const history = createInMemoryEventHistory();
  const projection = createTopologyProjection();
  const canary = "PRIVATE_COMMAND_KEY";
  for (const candidate of capture("a", canary)) {
    const receipt = await history.offer(candidate).settled;
    if (receipt.outcome !== "BECAME_EVIDENCE") throw new Error("Missing test Evidence");
    projection.ingestCommittedEvidence({ ...receipt.evidence, candidate });
  }
  await history.close();
  const snapshot = (redact: boolean) => createTopologyStructuredSnapshot(projection.snapshot(), projection.status(),
    { redact: redact ? ["command-keys"] : [], completeEvidence });
  expect(serializeTopologySnapshot(snapshot(false))).toContain(canary);
  const redacted = snapshot(true);
  expect.soft(serializeTopologySnapshot(redacted).includes(canary), "JSON includes key").toBe(false);
  expect.soft(renderTopologyHtmlReport(redacted).includes(canary), "HTML includes key").toBe(false);
});

it("keeps four deliveries but applies two Logical Updates to each COMMAND projection", () => {
  const events = capture("a", "row", 2, ["ADD", "DELETE"]);
  const updates = events.filter(e => e.kind === "item-update");
  expect(updates).toHaveLength(4);
  expect(new Set(updates.map(e => e.logicalEventId)).size).toBe(2);
  const diagnostics = createSubscriptionDiagnosticProducer();
  const proposals = events.flatMap((candidate, index) => diagnostics.applyCommittedEvidence({
    intervalId: "interval", candidate, sequence: index + 1, eventId: candidate.id
  }));
  expect(proposals.filter(p => p.kind === "observe" && p.observation.code.startsWith("ls.command."))).toEqual([]);
  const projections = createCommandStateProjections();
  for (const event of events) projections.apply(event);
  for (const projection of ["observed-server", "local-effective"] as const) {
    const item = projections.snapshot(projection).subscriptions[0].items[0];
    expect.soft(item.lifecycleTotal, projection).toBe(2);
    expect.soft(item.diagnostics.map(d => d.code), projection).toEqual([]);
  }
});

it("counts reused logical IDs once per page across multiple deliveries in field aggregates", () => {
  const query = createEvidenceFieldQuery(undefined, { unit: "distinct-logical-updates" });
  const updates = [...capture("same", "row-a", 2), ...capture("same", "row-b", 2)]
    .filter(event => event.kind === "item-update");
  updates.forEach((event, index) => query.matches(index + 1, event));
  expect(query.result().aggregate).toMatchObject({ count: 2, matchingEvidenceRecords: 4 });
});

it.each([true, false])("counts same-session updates on different pages in Activity, explicit identity=%s", explicit => {
  const evidence = [...capture("same", "row-a"), ...capture("same", "row-b")]
    .filter(event => event.kind === "item-update")
    .map((event, i) => ({
      intervalId: "interval", sequence: i + 1,
      event: { ...event, id: "event-" + i, timestamp: 100, logicalEventId: explicit ? event.logicalEventId : undefined }
    }));
  const result = rebuildActivityProjection({
    evidence, scope: { kind: "PAGE" }, filter: createFilter(1),
    readPoint: {
      intervalId: "interval", coverage: "USEFUL", terminal: false,
      committedEvidenceBoundary: { intervalId: "interval", sequence: 2, eventId: evidence[1].event.id },
      retainedRange: { first: { timestamp: evidence[0].event.timestamp, sequence: 1 },
        last: { timestamp: evidence[1].event.timestamp, sequence: 2 } }
    }
  });
  expect(result.updateDeliveryTotal).toBe(2);
  expect(result.logicalUpdateTotal).toBe(2);
});

// Same deterministic scheduler as tests/command-state-runtime-regressions.test.ts.
function controlledScheduler(): WorkbenchRuntimeScheduler & { flush(): void } {
  const frames = new Set<() => void>();
  return {
    requestFrame(callback) { frames.add(callback); return callback; },
    cancelFrame(handle) { frames.delete(handle as () => void); },
    setTimeout() { return 0; }, clearTimeout() {},
    flush() { const pending = [...frames]; frames.clear(); pending.forEach((callback) => callback()); }
  };
}

async function settle(scheduler: ReturnType<typeof controlledScheduler>): Promise<void> {
  await import("../src/extension/panel/evidence-history-operation");
  for (let count = 0; count < 30; count += 1) await Promise.resolve();
  scheduler.flush();
  for (let count = 0; count < 30; count += 1) await Promise.resolve();
}

it("isolates live COMMAND rows when a new page reuses a Subscription ID", async () => {
  const history = createInMemoryEventHistory();
  const scheduler = controlledScheduler();
  const runtime = createWorkbenchRuntime({ history, scheduler, captureStatus: "capturing" });
  try {
    const first = capture("a", "row-a");
    const delayed = first.find(event => event.kind === "item-update")!;
    for (const [session, events] of [["a", first], ["b", capture("b", "row-b")]] as const) {
      for (const e of events) await history.offer(e).settled;
      await settle(scheduler);
      const pageEpoch = events.at(-1)!.topology!.pageEpoch;
      const scope = runtime.getSnapshot().scope.nodes.find(n => n.kind === "subscription")!;
      const read = (key: string) => runtime.agent!.commandState!({
        scopeId: scope.id, pageEpoch, projection: "observed-server", item: { name: "orders", position: 1 }, key
      });
      expect(read("row-" + session)).toMatchObject({ presence: { state: "present" } });
      if (session === "b") {
        expect(read("row-a")).toMatchObject({ presence: { state: "inconclusive" } });
        const receipt = await history.offer({ ...delayed, id: "late-page-a", logicalEventId: "late" }).settled;
        expect(receipt.outcome).toBe("BECAME_EVIDENCE");
        await settle(scheduler);
        expect(read("row-b")).toMatchObject({ presence: { state: "present" } });
        expect(read("row-a")).toMatchObject({ presence: { state: "inconclusive" } });
      }
    }
  } finally {
    await runtime.disposeAndWait();
  }
});
