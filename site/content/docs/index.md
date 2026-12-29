Install Workbench in the browser you use for your application. Open a page that uses the official Lightstreamer Web Client.

<div class="install-links">
  <a class="store-button" href="{{store}}" target="_blank" rel="noopener noreferrer">Add to Chrome</a>
  <a class="store-button secondary" href="https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/" target="_blank" rel="noopener noreferrer">Add to Firefox</a>
</div>

Choose how to inspect your first Item Update. [Connect an MCP agent](#connect-an-mcp-agent) or [use DevTools](#use-the-devtools-panel). Each method has its own temporary history.

## Connect an MCP agent

Use Claude Code, Codex, Kiro or another local MCP client. DevTools can stay closed.

Install [Node.js 22.12.0 or later](https://nodejs.org/en/download). Run the command for your browser **once** in a terminal. In Windows PowerShell, use `npx.cmd`.

Check your installed version. **Workbench 2.3.0** uses [companion **0.3.0** from npm](https://www.npmjs.com/package/lightstreamer-workbench-agent/v/0.3.0). If the store still offers **2.2.0**, [use companion 0.2.0]({{site}}docs/agent-access/#workbench-220).

{{browser-commands}}

1. Keep the printed settings and [choose your agent]({{site}}docs/agent-access/#choose-your-agent).
2. On your application tab, click the Workbench icon.
3. Check the origin before you choose **Allow on this website**.

Local programs running as your user can access allowed websites through the companion. Requested Evidence may reach your model provider.

Try this request with your site's origin.

> Use list_authorized_tabs and list_sessions. Start a Workbench session only if exactly one authorized tab matches `https://quotes.example` and it has no session. Otherwise stop here. Report the active Subscriptions and wait up to 20 seconds for an Item Update. Stop the session you started. Do not reload, inject or send messages.

## Use the DevTools panel

The extension alone is enough for [manual inspection]({{site}}docs/getting-started/).

1. Open developer tools on the application tab.
2. Select **Lightstreamer Workbench**.
3. Select a Subscription in **Scope**.
4. Select an Item Update in **Ordered Evidence** to see its fields in **Context**.

If the panel is empty, [check Capture and Coverage]({{site}}docs/troubleshooting/).

## Follow an update

[Inspect activity]({{site}}docs/developer-guide/) to find a Subscription. [Search its Evidence]({{site}}docs/evidence/) for a value or [follow one COMMAND key]({{site}}docs/command-state/) from ADD to DELETE.

To test the page's response, use [Local Injection]({{site}}docs/local-injection/). To send a real Client Message, review it first in [Server Injection]({{site}}docs/server-injection/).
