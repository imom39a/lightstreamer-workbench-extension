import { readProjectedField } from "../../core/evidence-field-analytics";
import type { EvidenceIdentity, EvidenceReadPoint } from "../../core/evidence-filter-contract";
import type { CommandEvidenceIdentity, CommandFieldValue, CommandKeyStateRead, CommandProvenance, CommandRow, CommandStateInspectionInput, CommandStateProjection } from "../../core/command-state";
import type { ItemUpdateFieldValueState } from "../../core/event-envelope";
import type { HistoryStatus } from "../../core/event-history-authoritative";
import type { TopologySelectionTarget } from "./topology-view-model";

export type AgentCommandStateInput = Readonly<{
  scopeId: string;
  pageEpoch: string;
  projection: CommandStateProjection;
  item: Readonly<{ name: string | null; position: number | null }>;
  key: string;
  fields?: readonly string[];
  maxBytes?: number;
}>;
export type AgentCommandProvenance = Omit<CommandProvenance, "evidence"> & Readonly<{ evidence?: EvidenceIdentity; evidenceRetained: boolean }>;
export type AgentCommandField = Readonly<{
  name: string;
  path?: readonly string[];
  state: ItemUpdateFieldValueState | "output-budget";
  value?: CommandFieldValue;
  certainty: "projected" | "last-observed" | "unavailable";
  provenance: AgentCommandProvenance | null;
}>;
export type AgentCommandStateResult = Readonly<{
  status: "error";
  problem: Readonly<{ code: "TARGET_CHANGED" | "INVALID_TARGET" | "INVALID_ARGUMENT" | "PROJECTION_UNAVAILABLE" | "RESULT_BUDGET_EXCEEDED"; message: string }>;
}> | Readonly<{
  status: "ok";
  projection: CommandStateProjection;
  target: Readonly<{ scopeId: string; pageEpoch: string; subscriptionId: string; item: AgentCommandStateInput["item"]; key: string }>;
  readPoint: EvidenceReadPoint;
  presence: Readonly<{ state: "present" | "absent" | "inconclusive"; basis: "row" | "delete" | "clear-snapshot" | "limited-history" | "no-observed-basis"; provenance: AgentCommandProvenance | null }>;
  fields: readonly AgentCommandField[];
  fieldsTotal: number;
  fieldsRequested: number;
  fieldsReturned: number;
  truncated: boolean;
  history: Readonly<{ deletedKeysHasOlder: boolean; lifecycleHasOlder: boolean; diagnosticsHasOlder: boolean }>;
  limitations: readonly string[];
}>;
export type AgentCommandStateContext = Readonly<{
  pageEpoch: string | null;
  disposed: boolean;
  scope: TopologySelectionTarget | null;
  history: HistoryStatus;
  projectionBoundary: CommandEvidenceIdentity | null;
  projectionReady: boolean;
  consumePathBudget?(units: number): boolean;
  readKey(projection: CommandStateProjection, input: CommandStateInspectionInput): CommandKeyStateRead;
}>;

const encoder = new TextEncoder();
const DERIVED_LIMITATION = "Derived from accepted Workbench Evidence; this is not authoritative application or server state.";

function commandEvidenceIdentity(reference: CommandEvidenceIdentity): EvidenceIdentity {
  return { ...reference, pageId: reference.pageId ?? reference.intervalId, ownerId: reference.ownerId ?? "memory-event-history" };
}

export function commandReadPoint({ history, projectionBoundary: boundary }: AgentCommandStateContext): EvidenceReadPoint {
  const range = history.retainedRange;
  return { interval: { ...history.interval }, committedEvidenceBoundary: boundary ? commandEvidenceIdentity(boundary) : null,
    retainedRange: range && boundary && range.first.sequence <= boundary.sequence ? {
      first: commandEvidenceIdentity(range.first), last: commandEvidenceIdentity(range.last.sequence <= boundary.sequence ? range.last : boundary)
    } : null };
}

export function commandAfterGap(history: HistoryStatus, source: CommandProvenance | null): boolean {
  const gap = history.continuity?.state === "GAPPED" ? history.continuity.latestGap : null;
  return !gap || Boolean(source?.evidence && source.evidence.intervalId === history.interval.id
    && source.evidence.sequence > (gap.afterEvidence?.sequence ?? 0));
}

/** The last update to this field can predate the row's latest UPDATE. */
export function commandField(row: Readonly<CommandRow> | null, name: string) {
  if (!row || !Object.hasOwn(row.fields, name)) return { source: null, value: undefined, state: "unavailable" as const };
  const value = row.fields[name];
  const source = Object.hasOwn(row.fieldProvenance, name) ? row.fieldProvenance[name]! : row.latest;
  const state = Object.hasOwn(row.fieldValueStates, name) ? row.fieldValueStates[name]!
    : value === null && source.source === "server" ? "ambiguous-null" : "concrete";
  return { source, value, state };
}

/** Bounded, exact-target, renderer-neutral read; transport redaction remains the service's responsibility. */
export function readAgentCommandState(input: AgentCommandStateInput, context: AgentCommandStateContext): AgentCommandStateResult {
  const fail = (code: Extract<AgentCommandStateResult, { status: "error" }>["problem"]["code"], message: string): AgentCommandStateResult => ({ status: "error", problem: { code, message } });
  if (context.disposed || input.pageEpoch !== context.pageEpoch) return fail("TARGET_CHANGED", "The inspected page changed. Inspect the current page and Scope again.");
  if (!input.item || (input.item.name === null && input.item.position === null) || (input.item.name !== null && typeof input.item.name !== "string")
    || (input.item.position !== null && (!Number.isSafeInteger(input.item.position) || input.item.position < 1))
    || typeof input.key !== "string" || input.key.length === 0 || !["observed-server", "local-effective"].includes(input.projection)
    || (input.fields && (input.fields.length < 1 || input.fields.length > 32 || new Set(input.fields).size !== input.fields.length || input.fields.some(field => typeof field !== "string" || field.length === 0)))) {
    return fail("INVALID_ARGUMENT", "Choose an exact item name or positive position, opaque nonempty key, projection, and at most 32 unique field names.");
  }
  const maxBytes = input.maxBytes ?? 8192;
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 4096 || maxBytes > 64 * 1024) return fail("INVALID_ARGUMENT", "maxBytes must be between 4096 and 65536.");
  const scope = context.scope;
  if (!scope || (scope.kind !== "subscription" && scope.kind !== "item") || scope.subscription.mode !== "COMMAND"
    || !scope.subscription.active || scope.subscription.historical || !scope.subscription.serverEstablished) {
    return fail("INVALID_TARGET", "Choose a live COMMAND Subscription or item Scope.");
  }
  const matchesItem = (item: { name: string | null; position: number | null }) =>
    (input.item.name === null || input.item.name === item.name) && (input.item.position === null || input.item.position === item.position);
  const item = scope.kind === "item" ? (matchesItem(scope.item) ? scope.item : null) : scope.subscription.items.find(matchesItem);
  if (!item) return fail("INVALID_TARGET", "The exact item does not belong to this Scope.");
  if (!context.projectionReady || context.history.phase === "CLOSED") return fail("PROJECTION_UNAVAILABLE", "The COMMAND projection is recovering or unavailable. Read again after recovery.");
  const read = context.readKey(input.projection, { subscriptionId: scope.subscription.id, item: { name: item.name, position: item.position }, key: input.key });
  const readPoint = commandReadPoint(context);
  const range = readPoint.retainedRange;
  const provenance = (source: CommandProvenance | null | undefined): AgentCommandProvenance | null => {
    if (!source) return null;
    const { evidence, ...detail } = source;
    return {
      ...detail,
      ...(evidence ? { evidence: commandEvidenceIdentity(evidence) } : {}),
      evidenceRetained: Boolean(evidence && range && evidence.intervalId === context.history.interval.id
        && evidence.sequence >= range.first.sequence && evidence.sequence <= range.last.sequence)
    };
  };
  const gap = context.history.continuity?.state === "GAPPED" ? context.history.continuity.latestGap : null;

  const basis = read.row ? "row" : read.deleted ? "delete" : read.lastClearSnapshot && !read.deletedKeysHasOlder ? "clear-snapshot"
    : read.deletedKeysHasOlder ? "limited-history" : "no-observed-basis";
  const basisProvenance = read.row?.latest ?? read.deleted?.deletedAt ?? (basis === "clear-snapshot" ? read.lastClearSnapshot : null);
  const supportedPresence = read.itemFound && basisProvenance !== null && commandAfterGap(context.history, basisProvenance);
  const limitations = [DERIVED_LIMITATION];
  if (gap) limitations.push("An Evidence Gap limits continuity-dependent claims; detail before the latest gap is last-observed projection detail.");
  if (read.deletedKeysHasOlder) limitations.push("Older DELETE tombstones and per-key histories were evicted; an unlisted key does not establish absence or a never-seen history.");
  if (read.lifecycleHasOlder || read.diagnosticsHasOlder) limitations.push("Auxiliary lifecycle or diagnostic detail is bounded; older Evidence is available only while retained.");
  if (!supportedPresence) limitations.push("Current key presence cannot be established from the available projection basis.");
  const selected: string[] = input.fields ? [...input.fields] : [];
  if (!input.fields && read.row) {
    for (const field in read.row.fields) {
      if (!Object.prototype.hasOwnProperty.call(read.row.fields, field)) continue;
      if (selected.length === 32) break;
      selected.push(field);
    }
  }
  const result: Extract<AgentCommandStateResult, { status: "ok" }> = {
    status: "ok", projection: input.projection,
    target: { scopeId: input.scopeId, pageEpoch: input.pageEpoch, subscriptionId: scope.subscription.id, item: { name: item.name, position: item.position }, key: input.key },
    readPoint,
    presence: { state: supportedPresence ? read.row ? "present" : "absent" : "inconclusive", basis, provenance: provenance(basisProvenance) },
    fields: [], fieldsTotal: read.fieldsTotal, fieldsRequested: selected.length, fieldsReturned: 0,
    truncated: !input.fields && read.fieldsTotal > selected.length,
    history: { deletedKeysHasOlder: read.deletedKeysHasOlder, lifecycleHasOlder: read.lifecycleHasOlder, diagnosticsHasOlder: read.diagnosticsHasOlder }, limitations
  };
  const size = (value: unknown) => encoder.encode(JSON.stringify(value)).byteLength;
  // Reserve space for the service's result envelope and redaction metadata.
  const budget = maxBytes - 1024;
  if (input.key.length > budget || size(result) > budget) return fail("RESULT_BUDGET_EXCEEDED", "Exact target metadata exceeds this response budget. Use a larger maxBytes.");
  const fields: AgentCommandField[] = [];
  let nestedUnits = 0;
  let truncated = result.truncated;
  for (const name of selected) {
    // A literal captured or declared name, even an unavailable one, always
    // wins over dot notation. Resolve selected scalars before bounding output.
    const nested = name.includes(".") && !(read.row && Object.hasOwn(read.row.fields, name))
      && !scope.subscription.fields?.includes(name) && !scope.subscription.commandSecondLevelFields?.includes(name);
    const [root, ...path] = nested ? name.split(".") : [name];
    const captured = commandField(read.row, root!);
    const { source } = captured;
    let { value, state } = captured;
    const overBudget = nested && typeof value === "string" && ((nestedUnits += value.length) > 256 * 1024
      || context.consumePathBudget?.(value.length) === false);
    if (nested && !overBudget) ({ value, state } = readProjectedField(root!, state, value, path));
    const known = source && (!nested || state === "concrete");
    let field: AgentCommandField = { name, state, certainty: known ? commandAfterGap(context.history, source) ? "projected" : "last-observed" : "unavailable",
      provenance: provenance(source), ...(nested ? { path } : {}), ...(state === "concrete" ? { value } : {}) };
    if (overBudget || (state === "concrete" && typeof value === "string" && value.length > budget)) {
      field = { name, state: "output-budget", certainty: "unavailable", provenance: provenance(source) };
      truncated = true;
    }
    if (size({ ...result, fields: [...fields, field], truncated, fieldsReturned: fields.length + 1 }) > budget) {
      if (state !== "concrete") { truncated = true; break; }
      field = { name, state: "output-budget", certainty: "unavailable", provenance: provenance(source) };
      truncated = true;
      if (size({ ...result, fields: [...fields, field], truncated, fieldsReturned: fields.length + 1 }) > budget) break;
    }
    fields.push(field);
  }
  if (fields.length < selected.length) truncated = true;
  return { ...result, fields, fieldsReturned: fields.length, truncated };
}
