# Lightstreamer Workbench MCP companion

Connect Claude Code, Codex, Kiro or another local MCP client to an application
that uses the official Lightstreamer Web Client. DevTools can stay closed.

## 1. Install Workbench 2.2.0

[Add to Chrome](https://chromewebstore.google.com/detail/lightstreamer-workbench/kfpgbhfphbhkebglopimjhfnnmbifocf)
or [add to desktop Firefox](https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/).
Use [Node.js 22.12 or later](https://nodejs.org/en/download) with npm under
the same OS account as your browser and agent. Upgrade from Workbench 2.1.0
or companion 0.1.8 before connecting.

## 2. Run setup once

Run the command for your browser in any folder. Use `npx.cmd` in Windows
PowerShell.

**Chrome**

```sh
npx --yes lightstreamer-workbench-agent@0.2.0 setup --browser chrome
```

**Firefox**

```sh
npx --yes lightstreamer-workbench-agent@0.2.0 setup --browser firefox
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

The companion cannot access a shared DevTools panel. Local Injection can
trigger application actions. A person must review and approve each Client
Message sent to the server.

**Stop session** ends Capture and keeps permission. **Revoke access** ends
website sessions for that origin. Revoke all websites before uninstalling.
Remove the MCP entry from your agent, then run the following command.
Substitute `firefox` or `edge` for `chrome` when applicable.

```sh
npx --yes lightstreamer-workbench-agent@0.2.0 uninstall --browser chrome
```

The package also includes the read contract in `READS.md` and an optional
[agent skill](https://github.com/imom39a/lightstreamer-workbench-extension/blob/main/docs/browser-agent.md#get-the-optional-skill)
in `skills/lightstreamer-workbench/SKILL.md`.
