import { createAgentRouter } from "../../agent/router";
import { isAgentPreconditionFailure } from "../../agent/tool-result";
import type { BrowserChannel } from "../../agent/browser-channel";
import type { Message } from "../../agent/protocol";
import { createBrowserTools } from "./browser-agent-tools";

export type BrowserTools = ReturnType<typeof createBrowserTools>;

/** One session and one browser agent share the existing router in memory. */
export function createBrowserAgentChannel(expose: (tools: BrowserTools) => () => void): BrowserChannel {
  const router = createAgentRouter();
  let closed = false;
  let panel: ReturnType<typeof router.join> | undefined;
  let receive: (message: Message) => void;
  let disconnected: (() => void) | undefined;
  let revokeTools: (() => void) | undefined;

  function close() {
    if (closed) return;
    closed = true;
    revokeTools?.();
    router.dispose();
    disconnected?.();
  }

  function publishTools() {
    let agent: ReturnType<typeof router.join> | undefined;
    let accept: (message: Message) => void;
    let revoke: () => void;
    const tools = createBrowserTools({
      onClose(listener) { revoke = listener; },
      onMessage(listener) { accept = listener; },
      send(request) {
        if (agent) { agent.receive(request); return; }
        // Normalize optional fields for JSON serialization and avoid
        // sharing mutable panel objects with the browser automation client.
        agent = router.join({ send: reply => {
          // Keep the private, frozen pre-dispatch error until the tool client
          // formats it. A JSON copy would lose its trusted origin.
          if (isAgentPreconditionFailure(reply.error)) accept({ id: reply.id, error: reply.error });
          else accept(JSON.parse(JSON.stringify(reply)));
        }, close }, request);
      },
      close
    });
    const unpublish = expose(tools);
    revokeTools = () => {
      unpublish();
      revoke();
    };
  }

  return {
    onClose(listener) { disconnected = listener; },
    onMessage(listener) { receive = listener; },
    send(message) {
      if (closed) throw new Error("Browser agent access revoked.");
      if (panel) { panel.receive(message); return; }
      panel = router.join({ send: receive, close }, { ...message, extensionOrigin: location.origin });
      if (!closed) publishTools();
    },
    close
  };
}
