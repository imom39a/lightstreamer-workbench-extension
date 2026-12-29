Let a local agent inspect Lightstreamer activity on a website you authorize. DevTools can stay closed. Use **Workbench 2.2.0** with the [Node MCP companion 0.2.0 on npm](https://www.npmjs.com/package/lightstreamer-workbench-agent).

<h2 id="set-up-once">1. Set up your browser</h2>

Install [Node.js 22.12.0 or later](https://nodejs.org/en/download) with npm and npx. No build is required. Use the same computer and account for setup, browser and agent. Run setup once in a terminal. In Windows PowerShell, use `npx.cmd`.

<div data-tabs="browser">
<div data-tab="Chrome">
<h3 id="chrome">Chrome</h3>

Install Workbench from the [Chrome Web Store]({{store}}), then run this command.

```sh
npx --yes lightstreamer-workbench-agent@0.2.0 setup --browser chrome
```

<details>
<summary>Using an unpacked Chrome extension?</summary>

Use this command instead. Replace `YOUR_EXTENSION_ID` with the ID on the Workbench entry in `chrome://extensions`.

```sh
npx --yes lightstreamer-workbench-agent@0.2.0 setup --browser chrome --extension-id YOUR_EXTENSION_ID
```

</details>
</div>
<div data-tab="Firefox">
<h3 id="firefox">Firefox</h3>

Install Workbench from [Mozilla Add-ons](https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/). Use desktop Firefox 140+ in a regular window.

```sh
npx --yes lightstreamer-workbench-agent@0.2.0 setup --browser firefox
```

</div>
<div data-tab="Edge">
<h3 id="edge">Edge</h3>

**Edge is unverified.** If needed, install Workbench from the [Chrome Web Store]({{store}}) in Edge. On Windows, open `edge://extensions` and verify that Workbench 2.2.0 is installed. Copy its ID from **Details** and paste it at the PowerShell prompt.

```powershell
$extensionId = Read-Host 'Workbench ID from edge://extensions'
npx.cmd --yes lightstreamer-workbench-agent@0.2.0 setup --browser edge --extension-id $extensionId
```

See [Kiro on Windows with Edge]({{github}}/blob/main/docs/agents/kiro-edge-verification.md) for a walkthrough.

</div>
</div>

**Keep the printed JSON** for Kiro, Cursor, VS Code or Gemini CLI. [Setup]({{github}}/blob/main/docs/browser-agent.md#install-and-register-the-companion) registers the Native Messaging host for this browser. It leaves your agent settings unchanged.

<h2 id="choose-your-agent">2. Choose your agent</h2>

Complete [browser setup](#set-up-once) first. Sign in to your agent and open a trusted local project. Replace any old Workbench entry and keep unrelated servers.

<noscript><p>For Firefox or Edge, replace both occurrences of <code>chrome</code> in the agent command with <code>firefox</code> or <code>edge</code>. Use the same browser name when uninstalling.</p></noscript>

<div data-tabs="agent">
<div data-tab="Claude Code">
<h3 id="claude-code">Claude Code</h3>

Install [Claude Code](https://code.claude.com/docs/en/quickstart). Run the command for your operating system in your project folder. This keeps the connection private to you in this project.

**macOS or Linux**

<div data-browser-command>

```sh
claude mcp add --scope local --transport stdio lightstreamer-workbench-chrome -- npx --yes lightstreamer-workbench-agent@0.2.0 mcp --browser chrome
```

</div>
<details>
<summary>Windows PowerShell</summary>
<div data-browser-command>

```powershell
claude mcp add --scope local --transport stdio lightstreamer-workbench-chrome -- cmd /c npx --yes lightstreamer-workbench-agent@0.2.0 mcp --browser chrome
```

</div>
</details>

Open Claude Code in that project and check `/mcp` for Workbench.

</div>
<div data-tab="Codex">
<h3 id="codex">Codex</h3>

Install the [Codex](https://developers.openai.com/codex/cli/) CLI and run the command for your operating system.

**macOS or Linux**

<div data-browser-command>

```sh
codex mcp add lightstreamer-workbench-chrome -- npx --yes lightstreamer-workbench-agent@0.2.0 mcp --browser chrome
```

</div>
<details>
<summary>Windows PowerShell</summary>
<div data-browser-command>

```powershell
codex mcp add lightstreamer-workbench-chrome -- cmd /c npx --yes lightstreamer-workbench-agent@0.2.0 mcp --browser chrome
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

Access starts off. Allow previously approved websites again after upgrading. Use one browser profile at a time.

1. Open your app in a regular tab and select the **Lightstreamer Workbench** toolbar icon.
2. Verify the origin. Access covers every regular tab and path with that scheme, hostname and port. Local programs running as your user can use the companion on allowed websites.
3. Choose **Allow on this website**. Wait for **Node companion connected.**

**Allowed** means permission is saved. Capture starts when the agent starts a session.

<h2 id="check-the-connection">4. Check the connection</h2>

Replace `https://quotes.example` with your site's origin and send this read-only request to your agent.

> Use the Workbench MCP tools. Call list_authorized_tabs. Continue only if exactly one tab matches `https://quotes.example`. Call start_session with its tabId and origin, then get_status with the returned panelSessionId. Report the tab and Coverage. Do not reload, inject or send messages.

The badge shows **ON** during Capture. Workbench can observe new Item Updates. [Troubleshoot a missing tab]({{site}}docs/troubleshooting/#an-agent-cannot-find-workbench).

<details id="try-the-basic-chat-demo">
<summary>Try the Basic Chat Demo</summary>

Open the [Basic Chat Demo](https://demos.lightstreamer.com/ChatDemo/). Only allow it if you trust the entire `https://demos.lightstreamer.com` origin.

> Find my Basic Chat Demo tab. Check list_sessions first. If there is already a session on this tab or the tab is ambiguous, stop here. Otherwise start a Workbench session. Wait up to 20 seconds for a new chat_room Item Update. Report the result and stop the session you started. Do not reload, resubscribe or post.

A quiet chat may have no updates. Revoke access after testing.

</details>

<h2 id="access-and-data">Manage access and data</h2>

- **Stop session** or `stop_session` clears temporary history and keeps permission.
- **Revoke access** ends website sessions for the origin and removes permission. Use **Authorized websites** for closed sites.

Requested Evidence may reach your model provider. Local Injection can trigger application actions. Review the exact Client Message and options before Server Injection. Approval permits one send. Do not repeat an Injection with an unknown result. Read [Privacy]({{site}}privacy/) and [Security]({{site}}security/).

<details id="remove-the-companion">
<summary>Remove the companion</summary>

Revoke website access and remove the Workbench entry from each agent. Check the browser name in the command before running it.

<div data-browser-command>

```sh
npx --yes lightstreamer-workbench-agent@0.2.0 uninstall --browser chrome
```

</div>
</details>
<details id="optional-agent-skill">
<summary>Optional agent skill</summary>

Review the [skill folder]({{github}}/tree/main/.agents/skills/lightstreamer-workbench) and follow the [per-agent installation steps]({{github}}/blob/main/docs/browser-agent.md#get-the-optional-skill). Keep `.agents/skills/lightstreamer-workbench/SKILL.md` and `references/` together. The skill cannot grant access.

</details>
<details id="share-an-existing-panel">
<summary>Share an existing panel</summary>

A DevTools panel has separate history and its own opt-in. For direct access to a tab or a shared panel, see the [advanced browser guide]({{github}}/blob/main/docs/browser-agent-advanced.md).

</details>
