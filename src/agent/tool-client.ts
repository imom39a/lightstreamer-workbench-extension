import type { BrowserChannel } from "./browser-channel";
import { AGENT_RESPONSE_CONTRACT, agentTimeoutCode, isReservedAgentCall, validateAgentCall } from "./protocol";
import { agentToolFailure, agentToolResult, agentToolResultBytes, isAgentPreconditionFailure } from "./tool-result";

const cursorReads = new Set(["search_scope", "query_evidence", "search_evidence", "summarize_evidence", "query_command_rows"]);
const consequential = new Set(["execute_local_injection", "execute_server_injection", "control_scenario"]);

type AgentToolReply = (ReturnType<typeof agentToolResult> & { isError?: false }) | ReturnType<typeof agentToolFailure>;

/** Bounded request lifecycle for browser agents. */
export function createAgentToolClient(channel: BrowserChannel) {
  const pending = new Map<string, { settle(error?: Error, value?: unknown): void; reserved: boolean }>();
  let closed: Error | undefined;
  channel.onMessage(message => {
    if (typeof message.id !== "string") return;
    const error = isAgentPreconditionFailure(message.error) ? message.error
      : typeof message.error === "string" ? new Error(message.error) : undefined;
    pending.get(message.id)?.settle(error, message.result);
  });
  channel.onClose(() => {
    if (closed) return;
    closed = new Error("ACCESS_REVOKED: Workbench connection closed. An in-flight operation may have an unknown outcome; inspect its existing requestId/receipt and do not retry automatically.");
    for (const callback of pending.values()) callback.settle(closed);
  });
  channel.send({ role: "agent" });

  async function callTool(name: string, args: Record<string, unknown> = {}, signal?: AbortSignal): Promise<AgentToolReply> {
    if (closed) return agentToolFailure(closed);
    try { validateAgentCall(name, args); }
    catch (error) { return agentToolFailure(error, "INVALID_ARGUMENT"); }
    try {
      const reserved = isReservedAgentCall(name, args);
      const reservedCount = [...pending.values()].filter(call => call.reserved).length;
      if (pending.size >= 72 || (reserved ? reservedCount >= 8 : pending.size - reservedCount >= 64)) throw new Error("REQUEST_CAPACITY: Too many pending Workbench calls. Reserved status, receipt, recovery, pause and stop calls have bounded headroom.");

      const result = await new Promise<unknown>((resolve, reject) => {
        const id = crypto.randomUUID();
        const timeoutCode = agentTimeoutCode(name, args);
        function cancelRoute(error: Error) {
          settle(error);
          try { channel.send({ type: "cancel", id }); } catch { /* The result remains uncertain. */ }
        }
        const cancel = () => {
          const code = timeoutCode === "QUERY_FAILED" ? "QUERY_CANCELLED" : timeoutCode;
          cancelRoute(new Error(`${code}: The request was cancelled. Inspect its existing requestId before any further execution.`));
        };
        const timer = setTimeout(() => {
          cancelRoute(new Error(`${timeoutCode}: Workbench reply timed out. Inspect the existing operation before any further execution.`));
        }, 35000);
        function settle(error?: Error, value?: unknown) {
          pending.delete(id);
          clearTimeout(timer);
          signal?.removeEventListener("abort", cancel);
          if (error) reject(error); else resolve(value);
        }
        pending.set(id, { settle, reserved });
        signal?.addEventListener("abort", cancel, { once: true });
        if (signal?.aborted) { cancel(); return; }
        try { channel.send({ id, name, args }); }
        catch (error) { settle(error instanceof Error ? error : new Error("ACCESS_REVOKED: Could not send the request.")); }
      });

      // The panel fits its own pages. Check both serialized copies here too for
      // calls outside the panel service, including session discovery.
      const budget = args.cursor && cursorReads.has(name) ? AGENT_RESPONSE_CONTRACT.maxBytes : Number(args.maxBytes ?? AGENT_RESPONSE_CONTRACT.defaultMaxBytes);
      if (agentToolResultBytes(result) > budget) {
        if (consequential.has(name)) throw new Error(`DELIVERY_UNKNOWN: The connected panel returned an oversized operation receipt for requestId ${String(args.requestId).slice(0, 128)}. Inspect this existing operation; do not repeat execution with a new id.`);
        throw new Error("RESULT_BUDGET_EXCEEDED: The connected panel exceeded the response budget. Request a smaller page or inspect the object in Workbench.");
      }
      return agentToolResult(result);
    } catch (error) { return agentToolFailure(error); }
  }
  return { callTool };
}
