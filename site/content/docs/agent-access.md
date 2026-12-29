Authorize a local agent to inspect Lightstreamer activity. DevTools can stay closed.

Pair **Workbench 2.3.0** with [Node MCP companion 0.3.0](https://www.npmjs.com/package/lightstreamer-workbench-agent) once available. On **2.2.0**, [keep companion 0.2.0](#workbench-220).

<h2 id="set-up-once">1. Set up your browser</h2>

Install [Node.js 22.12.0 or later](https://nodejs.org/en/download) with npm and npx. No build is required. Run setup once on the same computer and account as your browser and agent. In Windows PowerShell, use `npx.cmd`.

<div data-tabs="browser">
<div data-tab="Chrome">
<h3 id="chrome">Chrome</h3>

Install from the [Chrome Web Store]({{store}}).

```sh
npx --yes lightstreamer-workbench-agent@0.3.0 setup --browser chrome
```

<details>
<summary>Using an unpacked Chrome extension?</summary>

Use this command instead. Replace `YOUR_EXTENSION_ID` with the ID on the Workbench entry in `chrome://extensions`.

```sh
npx --yes lightstreamer-workbench-agent@0.3.0 setup --browser chrome --extension-id YOUR_EXTENSION_ID
```

</details>
</div>
<div data-tab="Firefox">
<h3 id="firefox">Firefox</h3>

Install Workbench from [Mozilla Add-ons](https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/). Use desktop Firefox 140+ in a regular window.

```sh
npx --yes lightstreamer-workbench-agent@0.3.0 setup --browser firefox
```

</div>
<div data-tab="Edge">
<h3 id="edge">Edge</h3>

**Edge is unverified.** If needed, install Workbench from the [Chrome Web Store]({{store}}) in Edge. On Windows, open `edge://extensions` and check the installed Workbench version. Copy its ID from **Details** and paste it at the PowerShell prompt.

```powershell
$extensionId = Read-Host 'Workbench ID from edge://extensions'
npx.cmd --yes lightstreamer-workbench-agent@0.3.0 setup --browser edge --extension-id $extensionId
```

See [Kiro on Windows with Edge]({{github}}/blob/main/docs/agents/kiro-edge-verification.md) for a walkthrough.

</div>
</div>

<details id="workbench-220">
<summary>Setup for Workbench 2.2.0</summary>

Keep this pair until you have both new versions. For Chrome, run the following command.

```sh
npx --yes lightstreamer-workbench-agent@0.2.0 setup --browser chrome
```

For Firefox, run this command instead.

```sh
npx --yes lightstreamer-workbench-agent@0.2.0 setup --browser firefox
```

For Edge or unpacked Chrome, use the setup instructions above and replace `@0.3.0` with `@0.2.0`. Make the same substitution in agent registration and uninstall commands. Companion 0.2.0 lacks `doctor` and panel sharing. When both updates are available, repeat setup and replace your Workbench server entry.

</details>

**Keep the printed JSON** for Kiro, Cursor, VS Code or Gemini CLI. [Setup]({{github}}/blob/main/docs/browser-agent.md#install-and-register-the-companion) registers the Native Messaging host without editing agent settings.

<h2 id="choose-your-agent">2. Choose your agent</h2>

Sign in and open a trusted project. Replace only the old Workbench entry.

<noscript><p>For Firefox or Edge, replace both occurrences of <code>chrome</code> in the agent command with <code>firefox</code> or <code>edge</code>. Use the same browser name when uninstalling.</p></noscript>

<div data-tabs="agent">
<div data-tab="Claude Code">
<h3 id="claude-code">Claude Code</h3>

Install [Claude Code](https://code.claude.com/docs/en/quickstart). Run this in your project folder for private, project-specific access.

**macOS or Linux**

<div data-browser-command>

```sh
claude mcp add --scope local --transport stdio lightstreamer-workbench-chrome -- npx --yes lightstreamer-workbench-agent@0.3.0 mcp --browser chrome
```

</div>
<details>
<summary>Windows PowerShell</summary>
<div data-browser-command>

```powershell
claude mcp add --scope local --transport stdio lightstreamer-workbench-chrome -- cmd /c npx --yes lightstreamer-workbench-agent@0.3.0 mcp --browser chrome
```

</div>
</details>

In Claude Code, check `/mcp`.

</div>
<div data-tab="Codex">
<h3 id="codex">Codex</h3>

Install the [Codex](https://developers.openai.com/codex/cli/) CLI and run the command for your operating system.

**macOS or Linux**

<div data-browser-command>

```sh
codex mcp add lightstreamer-workbench-chrome -- npx --yes lightstreamer-workbench-agent@0.3.0 mcp --browser chrome
```

</div>
<details>
<summary>Windows PowerShell</summary>
<div data-browser-command>

```powershell
codex mcp add lightstreamer-workbench-chrome -- cmd /c npx --yes lightstreamer-workbench-agent@0.3.0 mcp --browser chrome
```

</div>
</details>

Run `codex mcp list`. Open a new Codex session and check `/mcp`.

</div>
<div data-tab="Kiro">
<h3 id="kiro">Kiro</h3>

1. Install [Kiro](https://kiro.dev/docs/getting-started/installation/) and open [MCP settings](https://kiro.dev/docs/mcp/configuration/). Choose `~/.kiro/settings/mcp.json` for your account or `.kiro/settings/mcp.json` for this workspace.
2. Paste the setup JSON into a new file. For an existing file, merge the printed server into `mcpServers`. Keep the printed paths and arguments.
3. Save and reconnect. Check `/mcp` in Kiro CLI or **MCP servers** in the IDE.

</div>
<div data-tab="Cursor">
<h3 id="cursor">Cursor</h3>

1. Install [Cursor](https://cursor.com/downloads). Merge the printed server into `mcpServers` in `~/.cursor/mcp.json` or the project's `.cursor/mcp.json`.
2. Add `"type": "stdio"` beside `"command"`. Save, enable Workbench in [MCP settings](https://cursor.com/docs/context/mcp) and check available tools.

</div>
<div data-tab="VS Code">
<h3 id="vs-code">VS Code</h3>

1. Install [VS Code](https://code.visualstudio.com/download) and sign in to [GitHub Copilot](https://code.visualstudio.com/docs/agents/reference/mcp-configuration).
2. In `.vscode/mcp.json`, merge the printed server under `servers`. If using `~/.copilot/mcp-config.json`, keep `mcpServers` instead.
3. Add `"type": "stdio"` beside `"command"`. Save and run **MCP: List Servers** from the Command Palette. Start Workbench and enable its tools in chat.

</div>
<div data-tab="Gemini CLI">
<h3 id="gemini-cli">Gemini CLI</h3>

1. Install [Gemini CLI](https://geminicli.com/docs/get-started/installation/).
2. Merge the printed server into `mcpServers` in `~/.gemini/settings.json` and save.
3. From a trusted project, run [`gemini mcp list`](https://geminicli.com/docs/tools/mcp-server/) to check the connection.

</div>
</div>

<h2 id="allow-a-website">3. Allow a website</h2>

Access starts off. Use one browser profile. Allow previously approved websites again if prompted.

1. Open your app in a regular tab and select the **Lightstreamer Workbench** toolbar icon.
2. Verify the origin. Access covers every regular tab and path with that scheme, hostname and port. Local programs running as your user can use the companion on allowed websites.
3. Choose **Allow on this website**. Wait for **Node companion connected.**

**Allowed** saves permission. Capture begins with a session.

<h2 id="check-the-connection">4. Check the connection</h2>

Substitute your origin in this read-only request.

> Use the Workbench MCP tools. Call list_authorized_tabs. Continue only if exactly one tab matches `https://quotes.example`. Call start_session with its tabId and origin, then get_status with the returned panelSessionId. Report the tab and Coverage. Do not reload, inject or send messages.

The badge shows **ON** during Capture. [Troubleshoot a missing tab]({{site}}docs/troubleshooting/#an-agent-cannot-find-workbench).

<details id="connection-diagnostics">
<summary>Check the connection with doctor</summary>

With companion 0.3.0, run this after setup and website authorization. Use `npx.cmd` in Windows PowerShell.

<div data-browser-command>

```sh
npx --yes lightstreamer-workbench-agent@0.3.0 doctor --browser chrome
```

</div>

Check `compatibility` for `matched` and `authorizedTabs` for the open tab count. Follow `next` if a check fails. This checks the installed host, registration and connected browser without starting Capture or printing website origins.

</details>

<details id="try-the-basic-chat-demo">
<summary>Try the Basic Chat Demo</summary>

Open the [Basic Chat Demo](https://demos.lightstreamer.com/ChatDemo/). Only allow it if you trust the entire `https://demos.lightstreamer.com` origin.

> Check list_sessions. Start Capture only on a unique Basic Chat Demo tab without a session. Wait 20 seconds for a chat_room Item Update. Report and stop your session. Do not reload, resubscribe or post.

Revoke access after testing.

</details>

<details id="current-command-rows">
<summary>Search and compare current COMMAND rows</summary>

Use Workbench 2.3.0 with companion 0.3.0. Ask your agent to check the tool schemas and confirm `get_status.readContract.commandReadVersion` is `2`.

> Find current COMMAND rows where payload.status is pending. Search active Subscriptions and show only the exact targets and payload.id. Flag ambiguous matches. Do not change anything.

Use `query_command_rows` with `within:"page"` and `fieldPredicates` or a literal `keyContains`. If you already know the Subscription and item position, supply `subscription` and `itemPosition`. Verify the full target because two items can share a key.

Use `query_command_state` with `snapshot:true` to save selected fields and `compareTo` to check them later. For an authorized [Local Injection test]({{site}}docs/local-injection/#test-a-command-row-with-an-agent), check the current row before delivery and verify the result separately.

See the [agent examples]({{github}}/blob/main/docs/agent-reads.md#command-and-evidence-shortcuts) for inputs and recovery.

</details>

<h2 id="access-and-data">Manage access and data</h2>

- **Stop session** or `stop_session` clears temporary history and keeps permission.
- **Revoke access** ends website sessions for the origin and removes permission. Use **Authorized websites** for closed sites.

Requested Evidence may reach your model provider. Local Injection can trigger application actions. For Server Injection, open the toolbar on the target tab. Review the exact Client Message and options. Choose **Approve Client Message** or **Discard**. Approval permits one send. Do not repeat an Injection with an unknown result. Read [Privacy]({{site}}privacy/) and [Security]({{site}}security/).

<details id="remove-the-companion">
<summary>Remove the companion</summary>

Revoke website access and remove the Workbench entry from each agent. Check the browser name in the command before running it.

<div data-browser-command>

```sh
npx --yes lightstreamer-workbench-agent@0.3.0 uninstall --browser chrome
```

</div>
</details>
<details id="optional-agent-skill">
<summary>Optional agent skill</summary>

Review the [skill folder]({{github}}/tree/main/.agents/skills/lightstreamer-workbench) and follow the [per-agent installation steps]({{github}}/blob/main/docs/browser-agent.md#get-the-optional-skill). Keep `.agents/skills/lightstreamer-workbench/SKILL.md` and `references/` together. The skill cannot grant access.

</details>
<details id="share-an-existing-panel">
<summary>Share an existing panel</summary>

Workbench 2.2.0 keeps panel history private.

In **2.3.0**, open the panel and start a website session on the same tab. Choose **Share panel history…** in the toolbar.

**Share history** gives agents and local programs under your account read-only access to retained and incoming Evidence. Check for earlier websites before confirming.

| Panel header | What it means |
| --- | --- |
| No agent indicator | No access confirmed |
| **Agent access allowed** | An agent can start a session on this website |
| **Agent session active** | A website session is running on this tab. Panel history stays private |
| **Panel history shared** | The agent can read this investigation |

Ask the agent to call `list_panel_sessions` and verify the entry for this tab with `permission: "read"`. Use the separate website session for Injection. Each Client Message still needs your approval.

**Stop sharing** keeps both sessions running. Closing the panel, navigating or ending the website session stops sharing. See the [advanced browser guide]({{github}}/blob/main/docs/browser-agent-advanced.md) for direct access.

</details>
