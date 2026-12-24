import { useSyncExternalStore, type Ref, type RefObject } from "react";
import { UNAVAILABLE_AGENT_CONNECTION, type AgentConnection } from "../agent-connection";

export function AgentAccessStatus({ connection = UNAVAILABLE_AGENT_CONNECTION, disabled, expanded, onOpen }: {
  connection?: AgentConnection;
  disabled?: boolean;
  expanded?: boolean;
  onOpen: (trigger: HTMLButtonElement) => void;
}) {
  const state = useSyncExternalStore(connection.subscribe, connection.getSnapshot, connection.getSnapshot);
  const label = state.status === "connected" ? "On" : state.enabled ? "Waiting" : "Off";
  const unavailable = connection === UNAVAILABLE_AGENT_CONNECTION;
  return <button className="workbench-react__agent-access" type="button" aria-expanded={expanded}
    aria-controls={!disabled && !unavailable ? "workbench-context" : undefined} disabled={disabled || unavailable}
    title={`${state.detail} ${unavailable ? "" : disabled ? "Close the current document to open Agent access controls." : "Open Agent access and setup under More actions."}`.trim()}
    onClick={event => onOpen(event.currentTarget)}>
    Agent access {label}
  </button>;
}

/** More owns access changes; the operating header only reports readiness and navigates here. */
export function AgentAccess({ connection = UNAVAILABLE_AGENT_CONNECTION, detailsRef, controlRef }: {
  connection?: AgentConnection;
  detailsRef?: Ref<HTMLDetailsElement>;
  controlRef?: RefObject<HTMLButtonElement | null>;
}) {
  const state = useSyncExternalStore(connection.subscribe, connection.getSnapshot, connection.getSnapshot);
  return <details id="workbench-agent-access" ref={detailsRef} className="workbench-react__usage-analytics"
    onToggle={({ currentTarget }) => {
      if (currentTarget.open) currentTarget.scrollIntoView?.({ block: "nearest" });
    }}>
    <summary>Agent access and setup</summary>
    <p><button ref={controlRef} type="button" disabled={connection === UNAVAILABLE_AGENT_CONNECTION}
      onClick={() => state.enabled ? connection.disconnect() : connection.useBrowserAgent()}>
      {state.enabled ? "Turn agent access off" : "Use browser agent"}
    </button></p>
    <p role="status">{state.detail}</p>
    <p>A trusted browser agent can read Evidence and inject locally. Requested data may reach your model provider. Local Injection can trigger app actions. Each Client Message requires your approval.</p>
    <p><a href="https://imom39a.github.io/lightstreamer-workbench-extension/docs/agent-access/" target="_blank" rel="noopener noreferrer">Browser agent guide</a></p>
  </details>;
}
