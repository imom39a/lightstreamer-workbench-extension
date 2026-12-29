import { afterEach, describe, expect, it, vi } from "vitest";
import type { LightstreamerEventEnvelope } from "../src/core/event-envelope";
import { createAgentService } from "../src/extension/panel/agent-service";
import { createWorkbenchRuntime, type WorkbenchRuntime } from "../src/extension/panel/workbench-runtime";
import { createAuthoritativeHistory } from "./support/authoritative-history";

const runtimes: WorkbenchRuntime[] = [];
afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  await Promise.all(runtimes.splice(0).map(runtime => runtime.disposeAndWait()));
});

function event(id: number, kind: LightstreamerEventEnvelope["kind"], value: unknown = { seatId: "05A" }, key = "row"): LightstreamerEventEnvelope {
  const command = id === 6 ? "ADD" : "UPDATE";
  const fields = { command, key, modelValues: JSON.stringify(value) };
  return { id: `verify-${id}`, timestamp: id, direction: "inbound", source: "server", captureSource: "listener", synthetic: false, kind,
    client: { id: "client", sessionId: "session", status: "CONNECTED:WS-STREAMING" },
    subscription: { id: "sub", mode: "COMMAND", items: ["rows"], fields: ["command", "key", "modelValues"], active: true, subscribed: true },
    listener: { id: "listener", callbacks: ["onItemUpdate"] }, item: { name: "rows", position: 1 },
    topology: { version: 1, kind: "item-observed", pageEpoch: "epoch", captureSequence: id, provenance: { instrumentationSource: "official-public-api" }, coverage: { status: "complete", getters: {} } },
    ...(kind === "item-update" ? { update: { command, key, isSnapshot: false, fields, changedFields: fields } } : {}) };
}

const expectation = { field: "modelValues.seatId", equals: "06C", stableForMs: 0 };

async function fixture() {
  const history = createAuthoritativeHistory({ precommitted: [event(1, "client-created"), event(2, "client-status"),
    event(3, "subscription-created"), event(4, "subscription-started"), event(5, "listener-added"), event(6, "item-update")] });
  const execute = vi.fn(async () => ({ requestId: "wire", ok: true, status: "success" as const, timestamp: 10, attemptedCount: 1, deliveredCount: 1, failedCount: 0 }));
  const runtime = createWorkbenchRuntime({ history, captureStatus: "capturing", localInjectionExecutor: { execute } });
  runtimes.push(runtime);
  await vi.waitFor(() => expect(runtime.getSnapshot().evidence.loading).toBe(false));
  const agent = runtime.agent!;
  const service = createAgentService(agent, "panel", () => "local");
  const call = (name: string, args: Record<string, unknown>, signal?: AbortSignal) =>
    service.call(name, { panelSessionId: "panel", ...args }, { signal }) as Promise<any>;
  const scopeId = agent.scopeSearchSnapshot().nodes.find(node => node.kind === "item")!.id;
  const prepared = await call("prepare_local_injection", { scopeId, pageEpoch: "epoch", key: "row", patch: { modelValues: { seatId: "06C" } } });
  await call("execute_local_injection", { requestId: "send", token: prepared.token });
  const verify = (options: Record<string, unknown> = {}, signal?: AbortSignal) =>
    call("wait_for_operation", { requestId: "send", expect: expectation, ...options }, signal);
  const update = (id: number, value: unknown, key?: string) => history.offer(event(id, "item-update", value, key)).settled;
  return { verify, update, agent, service, execute, history, call };
}

describe("row patch observation through wait_for_operation", () => {
  it("verifies the committed field and reports an initial mismatch without repeating delivery", async () => {
    const { verify, update, execute } = await fixture();
    await expect(verify()).resolves.toMatchObject({ status: "COMPLETE", operation: { state: "complete", evidence: { state: "committed" } },
      verification: { status: "STABLE", field: "modelValues.seatId", stableForMs: 0, actual: "06C", sequence: 7, source: "synthetic" } });
    await update(8, { seatId: "03F" }, "another");
    await expect(verify({ expect: { ...expectation, equals: "03F" } })).resolves.toMatchObject({
      verification: { status: "MISMATCH", actual: "06C", source: "synthetic", sequence: 7 } });
    await expect(verify({ expect: { ...expectation, stableForMs: 15 } })).resolves.toMatchObject({
      verification: { status: "STABLE", source: "synthetic", sequence: 7 } });
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it("returns the first server reversion even when restored before the call", async () => {
    const { verify, update, execute, call } = await fixture();
    await expect(call("wait_for_operation", { requestId: "send" })).resolves.not.toHaveProperty("verification");
    await update(8, { seatId: "05A" });
    await update(9, { seatId: "06C" });
    await expect(verify()).resolves.toMatchObject({ verification: { status: "REVERTED", actual: "05A", source: "server", sequence: 8 } });
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it("observes transient changes during the stability window", async () => {
    const { verify, update } = await fixture();
    const waiting = verify({ expect: { ...expectation, stableForMs: 1000 } });
    await update(8, { seatId: "06C", labels: ["new"] });
    await update(9, { seatId: null });
    await update(10, { seatId: "06C" });
    await expect(waiting).resolves.toMatchObject({ verification: { status: "REVERTED", actual: null, source: "server", sequence: 9 } });
  });

  it("does not compare or expose credentials, unsafe selectors or unpatched fields", async () => {
    const { verify, update } = await fixture();
    for (const field of ["modelValues.__proto__", "modelValues.seatId.length", "modelValues.token", "key"]) {
      await expect(verify({ expect: { ...expectation, field } })).resolves.toMatchObject({ verification: { status: "INCONCLUSIVE" } });
    }
    await update(8, { seatId: "private-name", nested: { token: "private-value" } });
    const response = await verify();
    expect(response.verification).toMatchObject({ status: "INCONCLUSIVE" });
    expect(response.verification).not.toHaveProperty("actual");
    expect(JSON.stringify(response)).not.toContain("private-");
  });

  it("keeps unrelated writes out of the payload budget, including the same key on another item", async () => {
    const { verify, update, history, agent } = await fixture();
    await verify();
    await update(8, { seatId: "02D" }, "another");
    await history.offer({ ...event(9, "item-update", { seatId: "06D" }), item: { name: "other", position: 2 } }).settled;
    const read = agent.query;
    const payloads: string[] = [];
    vi.spyOn(agent, "query").mockImplementation(async request => {
      const result = await read(request);
      payloads.push(...result.page.evidence.map(record => record.identity.eventId));
      return result;
    });
    await expect(verify()).resolves.toMatchObject({ verification: { status: "STABLE", actual: "06C" } });
    expect(payloads).toHaveLength(1);
  });

  it.each(["clear-snapshot", "lost-updates", "subscription-ended"] as const)("detects %s even if a later update restores the row", async kind => {
    const { verify, history, update } = await fixture();
    await verify();
    await history.offer(event(8, kind)).settled;
    await update(9, { seatId: "06C" });
    await expect(verify()).resolves.toMatchObject({ verification: { status: "INCONCLUSIVE" } });
  });

  it("stops on limited coverage or a missing delivery", async () => {
    const { verify, history, agent } = await fixture();
    await verify();
    const status = agent.status();
    vi.spyOn(agent, "status").mockReturnValueOnce({ ...status, capture: { ...status.capture, coverage: "LIMITED" } });
    await expect(verify()).resolves.toMatchObject({ verification: { status: "INCONCLUSIVE" } });
    await history.clear();
    await expect(verify()).resolves.toMatchObject({ verification: { status: "INCONCLUSIVE" } });
  });

  it("shares one deadline, aborts reads on cancellation, and releases the wait slot", async () => {
    const { verify, agent, execute } = await fixture();
    await expect(verify({ timeoutMs: 10, expect: { ...expectation, stableForMs: 1000 } })).resolves.toMatchObject({
      status: "TIMED_OUT", verification: { status: "TIMED_OUT" } });
    let reader: AbortSignal | undefined;
    vi.spyOn(agent, "query").mockImplementationOnce(input => { reader = input.signal; return new Promise(() => {}); });
    const controller = new AbortController();
    const waiting = verify({}, controller.signal);
    await vi.waitFor(() => expect(reader).toBeDefined());
    controller.abort();
    await expect(waiting).rejects.toThrow("QUERY_CANCELLED");
    expect(reader?.aborted).toBe(true);
    await expect(verify()).resolves.toMatchObject({ verification: { status: "STABLE" } });
    expect(execute).toHaveBeenCalledTimes(1);
  });
});
