/** The same compact data is available to structured and text-only consumers. */
export function agentToolResult(result: unknown) {
  const structuredContent: Record<string, unknown> = Array.isArray(result) ? { items: result }
    : result && typeof result === "object" ? result as Record<string, unknown> : { value: result ?? null };
  return { content: [{ type: "text" as const, text: JSON.stringify(result ?? null) }], structuredContent };
}

/** Budget both representations, including JSON escaping, before leaving the panel. */
export function agentToolResultBytes(result: unknown): number {
  return new TextEncoder().encode(JSON.stringify(agentToolResult(result))).byteLength;
}

type Precondition = "PRECONDITION_FAILED" | "TARGET_CHANGED";
// Only a check that runs before dispatch can attest to this call's delivery.
// Never infer that fact from error text, an Error subclass or JSON properties.
const preconditions = new WeakMap<Error, Precondition>();

export function agentPreconditionFailure(code: Precondition, message: string): Error {
  const error = Object.freeze(new Error(`${code}: ${message}`));
  preconditions.set(error, code);
  return error;
}

export function isAgentPreconditionFailure(error: unknown): error is Error {
  return error instanceof Error && preconditions.has(error);
}

// These hints are inspection steps. None grants authority to repeat a call.
const guidance = {
  DELIVERY_UNKNOWN: "check-receipt", CONTROL_OUTCOME_UNKNOWN: "check-receipt",
  OPERATION_UNKNOWN: "check-receipt", REQUEST_ID_CONFLICT: "check-receipt",
  DOCUMENT_PUBLICATION_UNKNOWN: "check-document", DOCUMENT_UNKNOWN: "check-document",
  ACCESS_REVOKED: "verify-access", HUMAN_APPROVAL_REQUIRED: "review-message",
  TARGET_CHANGED: "verify-target", TARGET_RETIRED: "verify-target",
  PRECONDITION_FAILED: "verify-target", INVALID_TARGET: "verify-target", SCOPE_REQUIRED: "verify-target",
  RESULT_BUDGET_EXCEEDED: "narrow-read", QUERY_WORK_BUDGET_EXCEEDED: "narrow-read",
  CURSOR_EXPIRED: "check-boundary", CURSOR_UNAVAILABLE: "check-boundary",
  PROJECTION_CHANGED: "check-boundary", QUERY_OPTIONS_CHANGED: "check-boundary",
  INVALID_ARGUMENT: "review-arguments", UNSUPPORTED_CAPABILITY: "review-arguments"
} as const;

function recoveryFor(error: unknown, code: string) {
  if (isAgentPreconditionFailure(error)) {
    return { action: preconditions.get(error) === "TARGET_CHANGED" ? "abort-and-review" : "review-row", thisCallDelivered: false } as const;
  }
  if (Object.hasOwn(guidance, code)) return { action: guidance[code as keyof typeof guidance] };
}

export function agentToolFailure(error: unknown, fallbackCode = "WORKBENCH_OPERATION_FAILED") {
  const message = error instanceof Error ? error.message : "Workbench operation failed.";
  // Application prose cannot invent error codes or authorize automatic retries.
  const code = /^(HISTORY_INTERVAL_UNAVAILABLE|READ_POINT_UNAVAILABLE|SEQUENCE_WINDOW_UNAVAILABLE|READ_BOUNDARY_UNALIGNED|PROJECTION_CHANGED|CURSOR_UNAVAILABLE|QUERY_FAILED|QUERY_CANCELLED|QUERY_WORK_BUDGET_EXCEEDED|HISTORY_TERMINAL|AROUND_ANCHOR_UNAVAILABLE|INVALID_ARGUMENT|INVALID_CANDIDATE_MATRIX|REQUEST_CAPACITY|DELIVERY_UNKNOWN|CONTROL_OUTCOME_UNKNOWN|DOCUMENT_PUBLICATION_UNKNOWN|REQUEST_ID_CONFLICT|DOCUMENT_UNKNOWN|DOCUMENT_BUDGET_EXCEEDED|SCOPE_REQUIRED|QUERY_OPTIONS_CHANGED|RESULT_BUDGET_EXCEEDED|UNSUPPORTED_FILTER|UNSUPPORTED_CAPABILITY|CURSOR_EXPIRED|PRECONDITION_FAILED|TARGET_CHANGED|TARGET_RETIRED|ACCESS_REVOKED|OPERATION_BUDGET_EXCEEDED|OPERATION_UNKNOWN|INVALID_TARGET|PROJECTION_UNAVAILABLE|CREDENTIAL_IDENTITY_UNAVAILABLE|HUMAN_APPROVAL_REQUIRED):/.exec(message)?.[1] ?? fallbackCode;
  // Error text can include application-controlled values. Keep both copies
  // small even when an old panel or transport supplies an enormous message.
  // A control character can expand to six escaped bytes in each copy. 256
  // UTF-16 units keep even that worst case under a 4 KiB failure envelope.
  const recovery = recoveryFor(error, code);
  const detail = { code, message: message.length > 256 ? `${message.slice(0, 256)}… [details omitted]` : message, automaticRetry: false,
    ...(recovery && { recovery }) };
  return { isError: true, content: [{ type: "text" as const, text: JSON.stringify({ error: detail }) }], structuredContent: { error: detail } };
}
