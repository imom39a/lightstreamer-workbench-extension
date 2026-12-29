import { useSyncExternalStore } from "react";
import type { PanelAgentStatusStore } from "../agent-status";

const statuses = {
  allowed: {
    label: "Agent access allowed",
    detail: "An agent can start a session on this website. Revoke access from the Workbench toolbar popup."
  },
  active: {
    label: "Agent session active",
    detail: "An agent session is active on this tab. This panel’s history is separate. Stop the session from the Workbench toolbar popup."
  },
  shared: {
    label: "Panel history shared",
    detail: "The active agent session has read-only access to this panel’s history. Stop sharing from the Workbench toolbar popup."
  }
} as const;

export function AgentAccessStatus({ store }: { store: PanelAgentStatusStore }) {
  const status = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (status === "off") return null;
  const { label, detail } = statuses[status];
  return <span role="status" className="workbench-react__agent-status" data-agent-status={status}
    aria-label={label} title={detail}>{label}</span>;
}
