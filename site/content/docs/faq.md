## Which clients does Workbench support?

The official Lightstreamer Web Client. Workbench is not a generic WebSocket inspector. It observes the page's clients without connecting or subscribing for the application.

## Which browsers does Workbench support?

Chrome and desktop Firefox 140+ on Windows, macOS, and Linux. Firefox private browsing is disabled. See [Release notes]({{site}}releases/) for store availability. Safari is not supported yet.

## Does Local Injection reach the server?

No. It delivers an Item Update locally. Application listeners can still trigger other actions. See [Local Injection]({{site}}docs/local-injection/).

## What does Server Injection send?

One reviewed Client Message through the page-owned client. It does not create an inbound Server Update. See [Server Injection]({{site}}docs/server-injection/).

## Does Workbench show the server COMMAND state?

No. It shows captured operations and diagnostics. Derived state supports validation and Scenarios but is not direct access to server state.

## Can captured data leave the browser?

Yes. Agent access can share requested Evidence with your model provider. You can also create exports. Usage analytics excludes captured data. See [Export and privacy]({{site}}docs/export-and-privacy/).

## How long is Evidence retained?

Each website session and DevTools panel has its own temporary history. Stopping the session or closing the panel ends access to that history. Rolling limits remove the oldest Evidence while Capture continues. See [retained history]({{site}}docs/evidence/#retained-history) for capacity and cleanup details.

## Can an agent use Workbench?

Yes. Allow a website from the Workbench icon. An agent can then inspect Evidence and use Local Injection. Each Server Injection requires human review and approval. See [Agent access]({{site}}docs/agent-access/).

## What do I need to install?

For manual inspection, install Workbench for your browser. For Claude Code, Codex, Kiro and other local agents, use [Workbench 2.2.0 and the Node companion]({{site}}docs/agent-access/#set-up-once). The [agent skill]({{site}}docs/agent-access/#optional-agent-skill) is optional.

## Do I need to reload my Chrome tab after a Workbench update?

Usually you can keep the app open. If the agent loses its connection, open the Workbench toolbar icon once on the affected tab and ask the agent to reconnect. Allow the website again if the update reset its grant. If you first installed Workbench after the app started, a reload may help capture clients that were already running. See [connection recovery]({{site}}docs/troubleshooting/#extension-context-invalidated).

## Is this an official Lightstreamer product?

No. This independent, [open-source project]({{github}}) uses the Apache-2.0 license.
