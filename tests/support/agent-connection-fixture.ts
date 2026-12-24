import { AGENT_ACCESS_STATES, type AgentConnection, type AgentConnectionState } from "../../src/extension/panel/agent-connection";

/** Only the explicit ready and waiting scenes simulate prior user consent. */
export function agentConnectionFixture(scene?: string | null): AgentConnection {
  let state: AgentConnectionState = scene === "ready" ? AGENT_ACCESS_STATES.connected :
    scene === "waiting" ? AGENT_ACCESS_STATES.connecting : AGENT_ACCESS_STATES.off;
  let failOnce = scene === "error";
  const listeners = new Set<() => void>();
  const publish = (next: AgentConnectionState) => { state = next; listeners.forEach(listener => listener()); };
  return {
    getSnapshot: () => state,
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    useBrowserAgent() {
      publish(failOnce ? AGENT_ACCESS_STATES.error : AGENT_ACCESS_STATES.connected);
      failOnce = false;
    },
    disconnect() { publish(AGENT_ACCESS_STATES.off); },
    dispose() { listeners.clear(); }
  };
}
