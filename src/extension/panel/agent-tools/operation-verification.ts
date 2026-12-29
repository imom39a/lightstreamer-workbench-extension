import { AGENT_RESPONSE_CONTRACT } from "../../../agent/protocol";
import type { AgentScalarArgument, AgentToolArguments } from "../../../agent/tool-arguments";
import { createCommandStateProjections } from "../../../core/command-state";
import { containsCredentialJson, isCredentialFieldName } from "../../../core/credential-field";
import type { LightstreamerEventEnvelope } from "../../../core/event-envelope";
import { readProjectedField } from "../../../core/evidence-field-analytics";
import { MAX_EVIDENCE_PAGE_SIZE } from "../../../core/evidence-filter-contract";
import { commandField } from "../agent-command-state";
import type { AgentLocalSettlement, AgentQueryInput } from "../agent-runtime";
import { assertNotCancelled, type AgentServiceContext, type OperationEntry } from "./context";
import { makeReadQuery } from "./query";
import { cloneCredentialSafe } from "./redaction";

const MAX_READS = 24;

type Expectation = NonNullable<AgentToolArguments<"wait_for_operation">["expect"]>;
type Observation = { actual: AgentScalarArgument; sequence: number; source: "server" | "synthetic" };
type Verification = Pick<Expectation, "field" | "stableForMs"> & (
  | { status: "TIMED_OUT" }
  | { status: "INCONCLUSIVE"; reason: string }
  | ({ status: "STABLE" | "MISMATCH" | "REVERTED" } & Observation)
);

export function verificationTimeout({ field, stableForMs }: Expectation): Verification {
  return { status: "TIMED_OUT", field, stableForMs };
}

function shareable(value: AgentScalarArgument | undefined): value is AgentScalarArgument {
  if (typeof value === "string") return value.length <= 1024 && !containsCredentialJson(value) && cloneCredentialSafe(value) === value;
  if (typeof value === "number") return Number.isFinite(value) && (!Number.isInteger(value) || Number.isSafeInteger(value));
  return value === null || typeof value === "boolean";
}

/** Replay the committed delivery and all later writes in order. A current
 * projection alone misses a reversion followed by restoration between reads. */
export async function verifyRowPatch(context: AgentServiceContext, operation: OperationEntry, expected: Expectation,
  expiresAt: number, signal: AbortSignal): Promise<Verification> {
  assertNotCancelled(signal);
  const { runtime } = context;
  const { field, stableForMs } = expected;
  const stableAt = performance.now() + stableForMs;
  const uncertain = (reason: string): Verification => ({ status: "INCONCLUSIVE", field, stableForMs, reason });
  const interrupted = uncertain("Capture, retained history or the active row target changed.");
  const unavailable = uncertain("The selected field is unavailable, protected or outside the row patch.");
  if (operation.kind !== "local" || !operation.baseline || operation.value.state !== "complete") {
    return uncertain("Verification requires a completed Local Injection row patch.");
  }
  const evidence = operation.value.evidence as AgentLocalSettlement["evidence"] | undefined;
  if (evidence?.state !== "committed") return uncertain("A committed Local Injection is required.");
  const delivery = evidence.reference;
  const baseline = operation.baseline;
  if (baseline.intervalId !== delivery.intervalId || !runtime.subscribeEvidence || !runtime.commandState) return interrupted;
  let target;
  try { target = runtime.scope(baseline.scopeId).localInjection; } catch { return interrupted; }
  if (!("anchor" in target)) return interrupted;
  const { subscriptionId, fieldSchema } = target.anchor;
  const [root, ...path] = fieldSchema.includes(field) ? [field] : field.split(".");
  if (!root || !baseline.fields.includes(root) || !fieldSchema.includes(root) || isCredentialFieldName(field) ||
      !shareable(expected.equals)) return unavailable;

  const rowTarget = { subscriptionId, key: baseline.key, item: baseline.item };
  const subscription = { kind: "SUBSCRIPTION", subscriptionId } as const;
  const item = { kind: "ITEM", subscriptionId, itemPosition: baseline.item.position ?? undefined } as const;
  const updates = makeReadQuery(runtime, { where: { key: [baseline.key] } }).filter;
  const interruptions = makeReadQuery(runtime, { where: {
    kind: ["SUBSCRIPTION-ENDED", "SUBSCRIPTION-ERROR", "CLEAR-SNAPSHOT", "LOST-UPDATES"]
  } }).filter;
  const projections = createCommandStateProjections();
  const reader = new AbortController();
  let through = delivery.sequence - 1;
  let last: Observation | undefined;
  let remaining = MAX_EVIDENCE_PAGE_SIZE;
  let reads = 0;

  function boundary() {
    const { history, capture, pageEpoch } = runtime.status();
    if (pageEpoch !== baseline.pageEpoch || history.interval.id !== baseline.intervalId || history.phase !== "RUNNING" ||
        capture.operation !== "RUNNING" || capture.coverage !== "USEFUL" || history.continuity?.state === "GAPPED" ||
        !history.retainedRange || history.retainedRange.first.sequence > delivery.sequence) return;
    return history.committedEvidenceBoundary?.sequence;
  }

  async function read(scope: AgentQueryInput["scope"], filter: AgentQueryInput["filter"], at: AgentQueryInput["at"]) {
    if (!remaining || ++reads > MAX_READS) return;
    const snapshot = await context.guardedQuery({ at, scope, filter,
      sequenceWindow: { after: through }, size: remaining, order: "OLDEST_FIRST", includePayload: true,
      workBudget: { maxProjectionReads: 125000, maxPayloadHydrations: remaining, deadlineMs: Math.max(1, Math.ceil(expiresAt - performance.now())) }
    }, reader.signal);
    remaining -= snapshot.page.evidence.length;
    return snapshot;
  }

  async function scan(): Promise<Verification | undefined> {
    const overBudget = uncertain("Verification exceeded its Evidence read budget.");
    const snapshot = await read(item, updates, "LATEST_COMMITTED");
    if (!snapshot) return overBudget;
    const end = snapshot.readPoint.committedEvidenceBoundary;
    if (snapshot.evaluation !== "COMPLETE" || !end || end.intervalId !== baseline.intervalId || end.sequence <= through ||
        !snapshot.readPoint.retainedRange || snapshot.readPoint.retainedRange.first.sequence > delivery.sequence) return interrupted;
    // Resets and lost updates have no COMMAND key. Read these at the same
    // boundary without spending the payload budget on unrelated rows.
    const records = [...snapshot.page.evidence];
    if (end.sequence - through > records.length) {
      const resets = await read(subscription, interruptions, snapshot.readPoint);
      if (!resets || resets.page.nextCursor) return overBudget;
      if (resets.evaluation !== "COMPLETE" || resets.readPoint.committedEvidenceBoundary?.sequence !== end.sequence) return interrupted;
      records.push(...resets.page.evidence);
      records.sort((a, b) => a.identity.sequence - b.identity.sequence);
    }
    if (boundary() === undefined) return interrupted;
    for (const record of records) {
      const { identity } = record;
      const event = record.payload as LightstreamerEventEnvelope | undefined;
      if (!event || identity.intervalId !== baseline.intervalId || identity.sequence <= through || identity.sequence > end.sequence ||
          (!last && (identity.sequence !== delivery.sequence || identity.eventId !== delivery.eventId || !event.synthetic))) return interrupted;
      if (event.kind === "lost-updates" && (event.item?.position == null || event.item.position === baseline.item.position)) return interrupted;
      projections.apply(event, identity);
      const { row } = projections.readKey("local-effective", rowTarget);
      if (!row) return uncertain("The row was cleared, deleted or could not be projected.");
      if (row.latest.evidence?.sequence !== identity.sequence) continue;
      const captured = commandField(row, root);
      const projected = readProjectedField(root, captured.state, captured.value, path.length ? path : undefined);
      const source = row.latest.source;
      if (!shareable(projected.value) || (source !== "synthetic" && source !== "server")) return unavailable;
      last = { actual: projected.value, source, sequence: identity.sequence };
      if (last.actual !== expected.equals) {
        return { status: identity.sequence === delivery.sequence ? "MISMATCH" : "REVERTED", field, stableForMs, ...last };
      }
    }
    if (!last || snapshot.page.nextCursor) return uncertain("The complete Evidence window could not be verified.");
    through = end.sequence;
  }

  function confirm(): Verification {
    const current = runtime.commandState!({ scopeId: baseline.scopeId, pageEpoch: baseline.pageEpoch, key: baseline.key,
      item: baseline.item, projection: "local-effective", fields: [field], maxBytes: AGENT_RESPONSE_CONTRACT.maxBytes });
    if (current.status !== "ok" || current.target.subscriptionId !== subscriptionId || current.truncated ||
        current.readPoint.interval.id !== baseline.intervalId || current.readPoint.committedEvidenceBoundary?.sequence !== through ||
        current.presence.state !== "present" || !last || current.presence.provenance?.evidence?.sequence !== last.sequence ||
        current.fields[0]?.certainty !== "projected" || current.fields[0].state !== "concrete" ||
        current.fields[0].value !== expected.equals || runtime.status().history.awaitingAcceptance > 0) return interrupted;
    return { status: "STABLE", field, stableForMs, ...last };
  }

  // Retain one wait slot and one absolute deadline across receipt and reads.
  // Coalesce notifications while scanning. Every scan resumes after its own
  // committed boundary so a burst cannot hide an intermediate write.
  return new Promise<Verification>((resolve, reject) => {
    let unsubscribe = () => {};
    let busy = true;
    let wakeAt = Infinity;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const deadline = setTimeout(() => finish(verificationTimeout(expected)), Math.max(0, expiresAt - performance.now()));
    function finish(result?: Verification) {
      if (reader.signal.aborted) return;
      reader.abort();
      clearTimeout(timer);
      clearTimeout(deadline);
      unsubscribe();
      signal.removeEventListener("abort", cancel);
      if (!result) reject(new Error("QUERY_CANCELLED: Row verification was cancelled. The original receipt remains available."));
      else resolve(performance.now() >= expiresAt ? verificationTimeout(expected) : result);
    }
    function cancel() { finish(); }
    function changed() {
      if (reader.signal.aborted) return;
      const latest = boundary();
      if (latest === undefined || latest < delivery.sequence || latest < through) return finish(interrupted);
      if (busy) return;
      const now = performance.now();
      const delay = Math.max(100, (stableAt - now) / Math.max(1, Math.floor((MAX_READS - reads) / 2)));
      const at = latest === through ? stableAt : Math.min(stableAt, now + delay);
      if (at >= wakeAt) return;
      clearTimeout(timer);
      wakeAt = at;
      timer = setTimeout(check, Math.max(0, Math.ceil(at - performance.now())));
    }
    async function check() {
      wakeAt = Infinity;
      busy = true;
      try {
        const latest = boundary();
        if (latest === undefined || latest < delivery.sequence || latest < through) return finish(interrupted);
        if (latest > through) {
          const result = await scan();
          if (result) return finish(result);
        }
        if (boundary() === through && performance.now() >= stableAt) return finish(confirm());
      } catch { return finish(interrupted); }
      finally { busy = false; changed(); }
    }
    signal.addEventListener("abort", cancel, { once: true });
    try {
      unsubscribe = runtime.subscribeEvidence!(changed);
      if (reader.signal.aborted) { unsubscribe(); return; }
      void check();
    } catch { finish(interrupted); }
  });
}
