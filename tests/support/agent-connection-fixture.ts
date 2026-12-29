import type { PanelAgentStatusStore } from "../../src/extension/panel/agent-status";

type Status = ReturnType<PanelAgentStatusStore["getSnapshot"]>;

/** The browser fixture publishes toolbar state independently of the investigation. */
export function agentStatusFixture(scene?: string | null): PanelAgentStatusStore & { setStatus(status: Status): void } {
  let status: Status = scene === "allowed" || scene === "active" || scene === "shared" ? scene : "off";
  const listeners = new Set<() => void>();
  return {
    getSnapshot: () => status,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    setStatus(next) {
      status = next;
      listeners.forEach(listener => listener());
    }
  };
}
