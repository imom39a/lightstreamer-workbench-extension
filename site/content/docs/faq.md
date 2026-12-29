## Which browsers and clients can I use?

Workbench supports the official Lightstreamer Web Client in Chrome and desktop Firefox 140+ on Windows, macOS and Linux. Use a regular browser window. Firefox private browsing is disabled. Workbench observes the connections and Subscriptions the application creates.

## Do I need Node.js?

For [manual inspection in DevTools]({{site}}docs/getting-started/), the extension is enough. For a local MCP agent, [match the Node companion to the extension]({{site}}docs/agent-access/). Use 0.3.0 with Workbench 2.3.0 once both are available. Keep 0.2.0 with 2.2.0. Setup requires Node.js 22.12.0 or later with npm. The agent skill is optional.

## Why does the toolbar say Allowed with no updates?

**Allowed** saves permission for the website. Ask the agent to [start a session]({{site}}docs/agent-access/#check-the-connection). The badge shows **ON** during the session. Workbench records new activity. It cannot recover Item Updates that arrived before Capture began.

## Can my agent see the panel I already have open?

Only if you choose to share it. The MCP companion uses a separate website session. Allowing a website or opening DevTools keeps panel history private. See [Share an existing panel]({{site}}docs/agent-access/#share-an-existing-panel) for optional read-only sharing in Workbench 2.3.0.

## How do I stop agent access?

**Stop session** ends Capture on this tab and keeps website permission. **Revoke access** removes permission and ends all website sessions for the origin. Use **Authorized websites** in the toolbar popup to revoke access after closing a tab.

## Can captured data leave the browser?

Yes. An export saves data to a file. Other programs running as your user can use the companion on allowed websites. An agent can send requested Evidence to its model provider. Usage analytics excludes captured data. Read [Export and privacy]({{site}}docs/export-and-privacy/).

## How long does Workbench keep Evidence?

Each website session and DevTools panel has a temporary history. At capacity, Workbench removes the oldest records while Capture continues. Closing the panel or stopping the session ends access to that history. See [retention limits]({{site}}docs/evidence/#retained-history).

## Can an Injection change the server?

[Local Injection]({{site}}docs/local-injection/) delivers an Item Update to application listeners. Those listeners can trigger other actions.

[Server Injection]({{site}}docs/server-injection/) sends one real Client Message through the application's current Session. A person must approve each agent-prepared send. A successful send does not guarantee a Server Update.

## Does Workbench know the current COMMAND state on the server?

Workbench can reconstruct [COMMAND key changes]({{site}}docs/command-state/) from captured operations. Missing events or an incomplete snapshot can leave gaps. Only the application server knows its authoritative state.

## Is Workbench an official Lightstreamer product?

No. Workbench is an independent [open-source project]({{github}}) under the Apache-2.0 license.
