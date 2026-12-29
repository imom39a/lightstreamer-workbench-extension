import { containsCredentialJson, isCredentialFieldName } from "../../../core/credential-field";
import { matchesFieldPredicate, readProjectedField } from "../../../core/evidence-field-analytics";
import { parseJsonContainerString } from "../../../core/json-string-fields";
import { AGENT_RESPONSE_CONTRACT } from "../../../agent/protocol";
import { agentPreconditionFailure } from "../../../agent/tool-result";
import type { RowPreconditions } from "../../../agent/tool-arguments";
import type { AgentCommandStateInput } from "../agent-command-state";
import type { AgentRuntime } from "../agent-runtime";

type Row = Pick<AgentCommandStateInput, "scopeId" | "pageEpoch" | "item" | "key">;
export type RowBaseline = Row & { intervalId: string; sequence: number; fields: string[] };

function invalid(reason: string): never { throw new Error("INVALID_ARGUMENT: " + reason); }
function unavailable(reason: string): never { throw new Error("PROJECTION_UNAVAILABLE: " + reason); }
function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

// A patch never silently copies redacted data into the application or rounds
// identifiers that do not fit a JavaScript number.
function checkValue(value: unknown, depth = 0): void {
  if (depth > 16) invalid("The row patch exceeds the supported JSON depth.");
  if (typeof value === "number" && (!Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value)))) {
    invalid("Unsafe numeric value in the row patch.");
  }
  if (typeof value === "string" && containsCredentialJson(value)) invalid("Cannot base a patch on protected JSON.");
  if (value && typeof value === "object") {
    for (const [name, child] of Object.entries(value)) {
      if (isCredentialFieldName(name) || ["__proto__", "constructor", "prototype"].includes(name)) invalid("Protected or unsafe patch field.");
      checkValue(child, depth + 1);
    }
  }
}

// JSON Merge Patch semantics inside an encoded object. Top-level fields
// always retain their declared names, including explicit nulls.
function merge(base: unknown, patch: Record<string, unknown>): Record<string, unknown> {
  const result = object(base) ? { ...base } : {};
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) delete result[key];
    else result[key] = object(value) ? merge(Object.hasOwn(result, key) ? result[key] : undefined, value) : value;
  }
  return result;
}

function read(runtime: AgentRuntime, target: Row, fields: readonly string[]) {
  if (!runtime.commandState) unavailable("COMMAND state is unavailable.");
  const result = runtime.commandState({ scopeId: target.scopeId, pageEpoch: target.pageEpoch, item: target.item,
    key: target.key, projection: "local-effective", fields, maxBytes: AGENT_RESPONSE_CONTRACT.maxBytes });
  if (result.status === "error") throw new Error(`${result.problem.code}: ${result.problem.message}`);
  const committed = runtime.status().history.committedEvidenceBoundary;
  if (!committed || result.readPoint.interval.id !== committed.intervalId ||
      result.readPoint.committedEvidenceBoundary?.sequence !== committed.sequence) {
    unavailable("Wait for the COMMAND projection to reach the latest committed Evidence.");
  }
  return result;
}

export function prepareRowPatch(runtime: AgentRuntime, scopeId: string, pageEpoch: string, key: string,
  patch: Readonly<Record<string, unknown>>, { ifMatches, ifRow }: RowPreconditions) {
  const scope = runtime.scope(scopeId);
  const target = scope.localInjection;
  if (!("anchor" in target) || target.anchor.subscriptionMode !== "COMMAND") {
    throw new Error("INVALID_TARGET: Choose a live, injectable COMMAND item with a declared field list.");
  }
  const { itemName: name, itemPosition: position, fieldSchema } = target.anchor;
  const row = { scopeId, pageEpoch, item: { name, position }, key };
  const fields = fieldSchema.filter(field => field !== "key" && field !== "command");
  if (!fields.length || fields.length > 32 || Object.keys(patch).some(field => !fields.includes(field))) {
    invalid("Patch only declared data fields on a COMMAND row with up to 32 data fields. The key and command are fixed.");
  }
  checkValue(patch);
  checkValue(key);
  const result = read(runtime, row, fields);
  const ref = result.presence.provenance?.evidence;
  if (result.presence.state !== "present" || !ref || ref.intervalId !== result.readPoint.interval.id ||
      result.truncated || result.fields.length !== fields.length) unavailable("The current COMMAND row is absent, incomplete or too large to patch.");
  if (ifRow && (ifRow.intervalId !== ref.intervalId || ifRow.sequence !== ref.sequence)) {
    throw agentPreconditionFailure("PRECONDITION_FAILED", `The row is now at sequence ${ref.sequence}. Read it again before preparing a new patch.`);
  }
  // Evaluate every condition against the same projection as the merge. Never
  // reveal an actual value in an error or treat a missing value as JSON null.
  for (const condition of ifMatches ?? []) {
    if (!fields.includes(condition.field)) invalid("Patch conditions must refer to declared data fields.");
    checkValue(condition.value);
    const current = result.fields.find(field => field.name === condition.field);
    if (!current || current.state !== "concrete" || current.certainty !== "projected" ||
        !matchesFieldPredicate(condition, readProjectedField(current.name, current.state, current.value, condition.path))) {
      throw agentPreconditionFailure("PRECONDITION_FAILED", `A required value did not match or was unavailable at row sequence ${ref.sequence}. Review the current row before preparing a new patch.`);
    }
  }
  const entries = result.fields.map(field => {
    if (field.state !== "concrete" || field.certainty !== "projected" || field.value === undefined ||
        isCredentialFieldName(field.name)) unavailable("All declared fields must have concrete, shareable current values.");
    checkValue(field.value);
    if (!Object.hasOwn(patch, field.name)) return [field.name, field.value];
    const change = patch[field.name];
    if (!object(change) && !Array.isArray(change)) return [field.name, change];
    const decoded = parseJsonContainerString(field.value);
    if (!decoded || Array.isArray(decoded) !== Array.isArray(change)) invalid("An object or array patch needs a matching encoded JSON container.");
    checkValue(decoded);
    // An authored Draft carries JSON as a string. Preserve untouched fields
    // byte for byte and encode the changed container exactly once.
    return [field.name, JSON.stringify(object(change) ? merge(decoded, change) : change)];
  });
  const document = JSON.stringify({ command: "UPDATE", key, isSnapshot: false,
    fields: { command: "UPDATE", key, ...Object.fromEntries(entries) } });
  if (new TextEncoder().encode(document).byteLength > 64 * 1024) throw new Error("DOCUMENT_BUDGET_EXCEEDED: Patched document exceeds 64 KiB.");
  const baseline: RowBaseline = { ...row, intervalId: ref.intervalId, sequence: ref.sequence, fields: Object.keys(patch) };
  return { document, baseline };
}

export function assertRowUnchanged(runtime: AgentRuntime, baseline: RowBaseline) {
  const latest = read(runtime, baseline, ["key"]);
  const ref = latest.presence.provenance?.evidence;
  if (latest.presence.state !== "present" || ref?.intervalId !== baseline.intervalId || ref.sequence !== baseline.sequence) {
    const reason = ref?.intervalId === baseline.intervalId && ref.sequence > baseline.sequence
      ? `A newer ${latest.presence.provenance!.source} update at sequence ${ref.sequence} superseded the baseline.`
      : "The baseline is unavailable.";
    throw agentPreconditionFailure("TARGET_CHANGED", `${reason} This call delivered nothing. Discard the Draft and prepare a fresh patch.`);
  }
}

// This observation supplements the immutable receipt. A newer write to a
// field is not proof that its value changed, or that a UI rendered it.
export function patchRowStatus(runtime: AgentRuntime, baseline: RowBaseline, delivered: { intervalId: string; sequence: number }) {
  const unknown = { state: "unavailable" } as const;
  try {
    if (delivered.intervalId !== baseline.intervalId || runtime.status().history.continuity?.state === "GAPPED") return unknown;
    const row = read(runtime, baseline, baseline.fields);
    const latest = row.presence.provenance;
    if (!latest?.evidence || latest.evidence.intervalId !== delivered.intervalId ||
        row.presence.state === "inconclusive" || row.truncated) return unknown;
    const replaced = row.fields.filter(field => field.provenance?.source === "server" &&
      field.provenance.evidence?.intervalId === delivered.intervalId && field.provenance.evidence.sequence > delivered.sequence);
    const removed = row.presence.state === "absent" && latest.source === "server" && latest.evidence.sequence > delivered.sequence;
    if (removed || replaced.length) return {
      state: removed ? "server-removed" : "server-updated",
      sequence: removed ? latest.evidence.sequence : Math.max(...replaced.map(field => field.provenance!.evidence!.sequence)),
      fields: replaced.map(field => field.name)
    };
    return { state: latest.evidence.sequence === delivered.sequence ? "at-injection" : "inconclusive" };
  } catch { return unknown; }
}
