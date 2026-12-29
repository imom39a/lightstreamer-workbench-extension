import type { BoundedMap } from "../../../core/bounded-map";
import type { AgentCommandField, AgentCommandStateResult } from "../agent-command-state";
import type { AgentRuntime } from "../agent-runtime";

type Read = Extract<AgentCommandStateResult, { status: "ok" }>;
type Value = Pick<AgentCommandField, "name" | "value">;
export type CommandSnapshot = {
  expiresAt: number;
  target: string;
  intervalId: string;
  sequence: number;
  gapCount: number;
  presence: Read["presence"]["state"];
  fields: Value[];
};

// Only retain safe scalars that the caller requested and could actually read.
// Never cache a whole row, redacted previews or raw Evidence for a comparison.
function selected(field: AgentCommandField): Value {
  return field.state === "concrete" && field.certainty === "projected"
    ? { name: field.name, value: field.value } : { name: field.name };
}

export function compareCommandRead(snapshots: BoundedMap<string, CommandSnapshot>, runtime: AgentRuntime,
  read: Read, compareTo?: string) {
  const { history, pageEpoch } = runtime.status();
  const { interval, committedEvidenceBoundary: point, retainedRange } = read.readPoint;
  const gapCount = history.continuity?.gapCount ?? 0;
  if (!point || point.intervalId !== interval.id || point.sequence !== history.committedEvidenceBoundary?.sequence ||
      history.committedEvidenceBoundary.intervalId !== interval.id || read.target.pageEpoch !== pageEpoch) {
    throw new Error("PROJECTION_UNAVAILABLE: Wait for the current COMMAND projection to catch up to committed Evidence.");
  }
  if (read.truncated || read.fieldsReturned !== read.fieldsRequested) {
    throw new Error("RESULT_BUDGET_EXCEEDED: A comparison needs all selected fields. Narrow fields or increase maxBytes.");
  }
  const target = JSON.stringify([read.projection, read.target, read.fields.map(field => field.name)]);
  if (!compareTo) {
    const snapshotId = crypto.randomUUID();
    for (const [id, saved] of snapshots) {
      if (saved.expiresAt <= Date.now() || saved.intervalId !== interval.id ||
          (retainedRange && saved.sequence < retainedRange.first.sequence)) snapshots.delete(id);
    }
    snapshots.set(snapshotId, { target, intervalId: interval.id, sequence: point.sequence, gapCount,
      expiresAt: Date.now() + 5 * 60_000, presence: read.presence.state, fields: read.fields.map(selected) });
    return { snapshotId };
  }
  const saved = snapshots.get(compareTo);
  if (!saved || saved.expiresAt <= Date.now() || saved.intervalId !== interval.id || !retainedRange ||
      saved.sequence < retainedRange.first.sequence || saved.sequence > point.sequence) {
    snapshots.delete(compareTo);
    throw new Error("READ_POINT_UNAVAILABLE: Comparison baseline expired or left retained history. Capture a fresh snapshot.");
  }
  if (saved.target !== target) {
    throw new Error("INVALID_TARGET: Use the original page, projection, item, key and ordered field selection for this comparison.");
  }

  const before = saved.presence, after = read.presence.state;
  const unknown = saved.gapCount !== gapCount || before === "inconclusive" || after === "inconclusive";
  const changes = [];
  const inconclusiveFields: string[] = [];
  for (const [i, field] of read.fields.entries()) {
    const oldValue = saved.fields[i]!.value;
    const newValue = selected(field).value;
    if (unknown || (before === "present" && oldValue === undefined) || (after === "present" && newValue === undefined)) {
      inconclusiveFields.push(field.name);
    } else if (oldValue !== newValue) {
      const provenance = after === "absent" ? read.presence.provenance : field.provenance;
      changes.push({ field: field.name, ...(before === "present" ? { before: oldValue } : {}),
        ...(after === "present" ? { after: newValue } : {}), source: provenance?.source ?? null,
        sequence: provenance?.evidence?.sequence ?? null });
    }
  }
  const status = unknown || inconclusiveFields.length ? "INCONCLUSIVE" :
    changes.length || before !== after ? "CHANGED" : "UNCHANGED";
  return { comparison: { status, from: saved.sequence, through: point.sequence,
    presence: { before, after }, changes, inconclusiveFields } };
}
