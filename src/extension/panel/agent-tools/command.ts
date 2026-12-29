import { AGENT_RESPONSE_CONTRACT } from "../../../agent/protocol";
import type { AgentCommandField, AgentCommandProvenance, AgentCommandStateResult } from "../agent-command-state";
import type { AgentCommandRowsInput } from "../agent-command-rows";
import type { AgentServiceContext, AgentToolHandlers } from "./context";
import { fitAgentPrefix } from "./query";
import { compareCommandRead } from "./command-comparison";
import { cloneCredentialSafe, safeCommandState } from "./redaction";

type KeyRead = Extract<AgentCommandStateResult, { status: "ok" }>;
type SafeRead = Omit<KeyRead, "fields"> & { fields: readonly (AgentCommandField & { redactedValue?: unknown })[] };

function compactBoundary(readPoint: KeyRead["readPoint"]) {
  return { intervalId: readPoint.interval.id, sequence: readPoint.committedEvidenceBoundary?.sequence ?? null };
}

function compactProvenance(detail: AgentCommandProvenance | null) {
  return detail && { source: detail.source, sequence: detail.evidence?.sequence ?? null, evidenceRetained: detail.evidenceRetained };
}

// Decode only the sanitized field representation. Keep scalar text and
// out-of-range numbers intact rather than turning identifiers into rounded values.
function compactValue(value: unknown): unknown {
  if (typeof value !== "string" || !/^\s*[[{]/.test(value)) return value;
  try {
    return JSON.parse(value, (_key, parsed: unknown) => {
      if (typeof parsed === "number" && (!Number.isFinite(parsed) || (Number.isInteger(parsed) && !Number.isSafeInteger(parsed)))) {
        throw new RangeError();
      }
      return parsed;
    });
  } catch { return value; }
}

function compactRow({ presence, fields, fieldsTotal, fieldsRequested, fieldsReturned, truncated }: SafeRead) {
  return {
    presence: { ...presence, provenance: compactProvenance(presence.provenance) },
    fields: fields.map(({ name, state, certainty, provenance, value, redactedValue, path }) => ({
      name, state, certainty, provenance: compactProvenance(provenance),
      ...(value === undefined ? {} : { value: path ? value : compactValue(value) }),
      ...(redactedValue === undefined ? {} : { redactedValue: compactValue(redactedValue) })
    })),
    fieldsTotal, fieldsRequested, fieldsReturned, truncated
  };
}

function compactRows(rows: SafeRead[], page = false) {
  return rows.map(row => ({ key: row.target.key, ...(page ? { target: row.target } : {}), ...compactRow(row) }));
}

function limitations(rows: SafeRead[]) {
  return rows.length ? [...new Set(rows.flatMap(row => row.limitations))]
    : ["No matching active row was observed. This does not establish absence in the application or on the server."];
}

/** Derived COMMAND key/row reads at an applied Evidence boundary. */
export function createCommandHandlers({ runtime, state }: AgentServiceContext): AgentToolHandlers {
  const { commandRowCursors } = state;
  return {
    query_command_state(args) {
      if (!runtime.commandState) throw new Error("UNSUPPORTED_CAPABILITY: This panel build does not support derived COMMAND state reads.");
      const { panelSessionId: _panelSessionId, compact, snapshot, compareTo, ...input } = args;
      const result = runtime.commandState(input);
      if (result.status === "error") throw new Error(`${result.problem.code}: ${result.problem.message}`);
      const safe = safeCommandState(result, args.maxBytes ?? AGENT_RESPONSE_CONTRACT.defaultMaxBytes) as SafeRead;
      const comparison = snapshot || compareTo ? compareCommandRead(state.commandSnapshots, runtime, safe, compareTo) : {};
      if (compareTo) return { status: safe.status, projection: safe.projection, target: safe.target,
        ...(compact ? { compact: true, boundary: compactBoundary(safe.readPoint) } : { readPoint: safe.readPoint }),
        limitations: safe.limitations, ...comparison };
      if (!compact) return { ...safe, ...comparison };
      return { status: safe.status, compact: true, projection: safe.projection, target: safe.target,
        boundary: compactBoundary(safe.readPoint), limitations: safe.limitations, ...compactRow(safe), ...comparison };
    },
    query_command_rows(args) {
      if (!runtime.commandRows) throw new Error("UNSUPPORTED_CAPABILITY: This panel build cannot page derived COMMAND rows.");
      const saved = args.cursor ? commandRowCursors.get(args.cursor) : undefined;
      if (args.cursor && !saved) throw new Error("CURSOR_EXPIRED: COMMAND row cursor expired. Start a current row read.");
      const status = runtime.status();
      if (saved && saved.pageEpoch !== status.pageEpoch) throw new Error("TARGET_CHANGED: The inspected page changed. Restart row discovery.");
      const gapCount = status.history.continuity?.gapCount ?? 0;
      if (saved && (saved.intervalId !== status.history.interval.id || saved.gapCount !== gapCount)) {
        throw new Error("PROJECTION_CHANGED: Evidence continuity changed. Restart row discovery.");
      }
      const { panelSessionId: _panel, cursor: _cursor, ...options } = args;
      // Without a cursor, validateAgentCall requires a scoped search or exact item.
      const input = saved?.input ?? options as AgentCommandRowsInput;
      const budget = saved?.maxBytes ?? args.maxBytes ?? AGENT_RESPONSE_CONTRACT.defaultMaxBytes;
      const result = runtime.commandRows(input);
      if (result.status === "error") throw new Error(`${result.problem.code}: ${result.problem.message}`);
      const { nextKey: _nextKey, rows: _rows, ...metadata } = result;
      if (!result.rows.length && JSON.stringify(cloneCredentialSafe(result.target)) !== JSON.stringify(result.target)) {
        throw new Error("CREDENTIAL_IDENTITY_UNAVAILABLE: This COMMAND target contains recognized credential data.");
      }
      const rows = result.rows.map(row => safeCommandState(row, budget) as SafeRead);
      const concise = input.compact ? compactRows(rows, result.within === "page") : null;
      const response = (count: number) => {
        const nextCursor = count < rows.length || result.nextKey ? "00000000-0000-0000-0000-000000000000" : null;
        if (!concise) return { ...metadata, rows: rows.slice(0, count), nextCursor };
        return { status: result.status, compact: true, projection: result.projection,
          ...(result.within === "page" ? { within: result.within } : { target: result.target }),
          ...(result.fieldEvaluation ? { fieldEvaluation: result.fieldEvaluation } : {}),
          boundary: compactBoundary(result.readPoint), revision: result.revision, total: result.total,
          rows: concise.slice(0, count), limitations: [...(result.limitations ?? []), ...limitations(rows.slice(0, count))], nextCursor };
      };
      const count = fitAgentPrefix(rows.length, budget, response, "One COMMAND row exceeds maxBytes. Request fewer fields or a larger budget.");
      let nextCursor: string | null = null;
      if ((count < rows.length || result.nextKey) && count > 0) {
        nextCursor = crypto.randomUUID();
        const anchor = result.rows[count - 1]!.target;
        commandRowCursors.set(nextCursor, { input: { ...structuredClone(input), revision: result.revision, afterKey: anchor.key,
          ...(input.within === "page" ? { afterScopeId: anchor.scopeId } : {}) },
          pageEpoch: input.pageEpoch, intervalId: result.readPoint.interval.id, gapCount, maxBytes: budget });
      }
      return { ...response(count), nextCursor };
    },
    query_command_keys(args) {
      if (!runtime.commandState) throw new Error("UNSUPPORTED_CAPABILITY: This panel build cannot compare exact COMMAND keys.");
      const { panelSessionId: _panel, keys: _keys, compact, ...input } = args;
      const budget = args.maxBytes ?? AGENT_RESPONSE_CONTRACT.defaultMaxBytes;
      const rows = args.keys.map(key => runtime.commandState!({ ...input, key }));
      const first = rows[0]!;
      for (const row of rows) if (row.status === "error") throw new Error(`${row.problem.code}: ${row.problem.message}`);
      if (first.status !== "ok") throw new Error("PROJECTION_UNAVAILABLE: COMMAND comparison is unavailable.");
      const boundary = JSON.stringify([first.readPoint.interval, first.readPoint.committedEvidenceBoundary]);
      if (rows.some(row => row.status !== "ok" || JSON.stringify([row.readPoint.interval, row.readPoint.committedEvidenceBoundary]) !== boundary)) throw new Error("READ_BOUNDARY_UNALIGNED: COMMAND keys did not share one applied Evidence boundary.");
      const safe = rows.map(row => safeCommandState(row as KeyRead, budget) as SafeRead);
      if (compact) {
        const { key: _key, ...target } = safe[0]!.target;
        return { status: first.status, compact: true, projection: first.projection, target,
          boundary: compactBoundary(first.readPoint), rows: compactRows(safe), limitations: limitations(safe) };
      }
      return { status: "ok", projection: first.projection, readPoint: first.readPoint, rows: safe,
        limitations: ["All requested exact keys are compared at one applied boundary. Derived presence is not authoritative server or application state."] };
    }
  };
}
