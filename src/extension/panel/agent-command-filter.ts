import type { CommandRow } from "../../core/command-state";
import { matchesFieldPredicate, readProjectedField, type EvidenceFieldPredicate } from "../../core/evidence-field-analytics";
import type { HistoryStatus } from "../../core/event-history-authoritative";
import { commandAfterGap, commandField } from "./agent-command-state";

export type CommandPredicate = Exclude<EvidenceFieldPredicate, { op: "changed" }>;

/** Share a single scan allowance across every item, including items before the
 * cursor. A failed scan cannot publish a partial total as an exact count. */
export function createCommandFilter(history: HistoryStatus, keyContains?: string, predicates?: readonly CommandPredicate[]) {
  let rows = 0, comparisons = 0, keyUnits = 0, fieldUnits = 0;
  const evaluation = { unavailableFields: 0, redactedFields: 0, indeterminateFields: 0, numericConversionFailures: 0, inconclusiveRows: 0 };
  const conversionFailed = () => { evaluation.numericConversionFailures++; };
  function accept(row: Readonly<CommandRow>): boolean | "budget" {
    if (++rows > 100_000 || (keyUnits += row.key.length) > 2 * 1024 * 1024) return "budget";
    if (keyContains !== undefined && !row.key.includes(keyContains)) return false;
    if (!commandAfterGap(history, row.latest)) { evaluation.inconclusiveRows++; return false; }
    let matched = true;
    for (const predicate of predicates ?? []) {
      if (++comparisons > 100_000) return "budget";
      const { source, state, value } = commandField(row, predicate.field);
      if (!commandAfterGap(history, source)) { evaluation.inconclusiveRows++; return false; }
      if (typeof value === "string" && (fieldUnits += value.length) > 2 * 1024 * 1024) return "budget";
      const field = readProjectedField(predicate.field, state, value, predicate.path);
      if (field.state === "unavailable") evaluation.unavailableFields++;
      if (field.state === "redacted") evaluation.redactedFields++;
      if (field.state === "ambiguous-null" || field.state === "unresolved-wire-difference") evaluation.indeterminateFields++;
      if (!matchesFieldPredicate(predicate, field, undefined, conversionFailed)) matched = false;
    }
    return matched;
  }
  return { accept, evaluation };
}
