import type { AgentToolName } from "../agent/protocol";

export type PanelAgentStatus = "off" | "allowed" | "active" | "shared";

// Sharing an investigation never includes Drafts, Scenario controls or receipts.
// New tools must opt in explicitly, even if they are otherwise read-only.
const historyReads = new Set<string>([
  "get_status", "list_scope", "search_scope", "get_scope", "read_bundle",
  "query_command_state", "query_command_rows", "query_command_keys",
  "query_evidence", "search_evidence", "summarize_evidence", "aggregate_evidence",
  "describe_stream", "wait_for_evidence", "get_evidence", "query_diagnostics"
] satisfies AgentToolName[]);

export function isPanelHistoryRead(name: string): boolean {
  return historyReads.has(name);
}
