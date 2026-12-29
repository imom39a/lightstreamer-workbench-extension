# Lightstreamer Workbench MCP companion

Connect Claude Code, Codex, Kiro or another local MCP client to an application
that uses the official Lightstreamer Web Client. DevTools can stay closed.

## 1. Install Workbench 2.3.0

[Add to Chrome](https://chromewebstore.google.com/detail/lightstreamer-workbench/kfpgbhfphbhkebglopimjhfnnmbifocf)
or [add to desktop Firefox](https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/).
Use [Node.js 22.12 or later](https://nodejs.org/en/download) with npm under
the same OS account as your browser and agent.

Use Workbench 2.3.0 with companion 0.3.0 when both are available. If your
store still offers 2.2.0, use `0.2.0` in place of `0.3.0` for setup and
uninstall. That pair supports website sessions only. Skip `doctor`.

## 2. Run setup once

Run the command for your browser in any folder. Use `npx.cmd` in Windows
PowerShell. If upgrading, stop the old Workbench MCP server first, then
replace its entry with the configuration printed by setup and reconnect.

**Chrome**

```sh
npx --yes lightstreamer-workbench-agent@0.3.0 setup --browser chrome
```

**Firefox**

```sh
npx --yes lightstreamer-workbench-agent@0.3.0 setup --browser firefox
```

Setup copies the companion to your user directory, registers the Native
Messaging host and prints the MCP configuration. Keep the printed JSON.
If you use an unpacked Chrome extension, append `--extension-id YOUR_EXTENSION_ID`
with the ID from `chrome://extensions`. [Edge on Windows](https://github.com/imom39a/lightstreamer-workbench-extension/blob/main/docs/agents/kiro-edge-verification.md)
is unverified and requires its own extension ID.

## 3. Connect your agent

Follow the [agent setup guide](https://imom39a.github.io/lightstreamer-workbench-extension/docs/agent-access/)
for examples, including Cursor, VS Code and Gemini CLI.

- **Claude Code** or **Codex** — register the printed command and arguments with
  `claude mcp add` or `codex mcp add`. Check `/mcp` in a new session.
- **Kiro** — merge the printed server entry into `mcpServers` in
  `~/.kiro/settings/mcp.json`. Check `/mcp` in the CLI or **MCP servers** in the IDE.

## 4. Allow a website and start a session

Use one authorized browser profile at a time. Other programs running as your
user can use the same tools for every allowed origin. Requested data may
reach your agent's model provider.

1. Open the application in a regular tab.
2. Open the Workbench toolbar popup and check the origin.
3. Select **Allow on this website** and wait for **Node companion connected.**
4. Ask the agent to call `list_authorized_tabs`, select the exact tab ID and
   origin, call `start_session`, then `get_status` with the returned
   `panelSessionId`.

Local Injection can trigger application actions. A person must review
and approve each Client Message sent to the server.

With Workbench 2.3.0, companion 0.3.0 can read
[panel history](https://github.com/imom39a/lightstreamer-workbench-extension/blob/main/docs/browser-agent.md#share-panel-history)
after you confirm sharing from the toolbar on a tab with an active website
session. Use the separate `permission: "read"` entry in `list_panel_sessions`.
Choose **Stop sharing** to end that access without ending the website session.

**Stop session** ends Capture and keeps permission. **Revoke access** ends
website sessions for that origin. Revoke all websites before uninstalling.
Remove the MCP entry from your agent, then run the following command.
Substitute `firefox` or `edge` for `chrome` when applicable.

```sh
npx --yes lightstreamer-workbench-agent@0.3.0 uninstall --browser chrome
```

The package also includes the read contract in `READS.md` and an optional
[agent skill](https://github.com/imom39a/lightstreamer-workbench-extension/blob/main/docs/browser-agent.md#get-the-optional-skill)
in `skills/lightstreamer-workbench/SKILL.md`.

## Check the connection with doctor

With companion 0.3.0, run this command under the browser’s user account.
Substitute `firefox` or `edge` as needed. Edge remains unverified.

```sh
npx --yes lightstreamer-workbench-agent@0.3.0 doctor --browser chrome
```

The JSON report checks Node.js, the installed companion and launcher, the
per-user Native Messaging registration and the browser connection. It
compares the installed CLI with the running build and checks the extension
version and COMMAND read version. It requests only a single page of
`list_authorized_tabs` and reports the count without printing tab IDs or
origins. It never grants access, starts a session or repairs files.

Exit code 0 means the connection and build checks passed. Zero authorized
tabs can mean that no allowed website is open. Exit code 1 means a check
failed or could not be verified. Read `next` for the suggested action.
Older extensions can return a tab count with unknown compatibility.
