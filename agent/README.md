# Lightstreamer Workbench MCP companion

Use companion **0.2.0** with **Workbench 2.2.0**. The old 0.1.8 companion
and Workbench 2.1.0 are incompatible with this connection.

Follow the [installation guide](https://github.com/imom39a/lightstreamer-workbench-extension/blob/main/docs/browser-agent.md)
for a source build and per-agent examples. To install a local archive,
run `npm ci` and `npm run agent:pack` in the matching repository root
with Node 24, then run the following command in the same directory.

```sh
npm install -g ./lightstreamer-workbench-agent-0.2.0.tgz
```

Run Node.js 22.12 or later under the same account as the browser and your
MCP client. Setup copies the bundled program, registers a per-user Native
Messaging host and prints an MCP configuration. For an unpacked extension,
copy the actual ID from the browser's extensions page and append
`--extension-id YOUR_EXTENSION_ID` to the Chrome command.

```sh
lightstreamer-workbench-agent setup --browser chrome
lightstreamer-workbench-agent setup --browser firefox
```

Run only the command for your browser. For Edge testing on Windows, see
[the Edge guide](https://github.com/imom39a/lightstreamer-workbench-extension/blob/main/docs/agents/kiro-edge-verification.md).
Edge requires its own verified extension ID.

1. [Connect your agent](https://github.com/imom39a/lightstreamer-workbench-extension/blob/main/docs/browser-agent.md#connect-your-agent).
   For Claude Code or Codex, use the printed command and arguments with
   `claude mcp add` or `codex mcp add`. For Kiro, merge the printed
   `mcpServers` entry into `~/.kiro/settings/mcp.json`. Check `/mcp` in
   the CLI. The guide also covers Cursor, VS Code and Gemini CLI.
2. Open the application in a regular tab. Check the origin in the Workbench
   toolbar popup. Choose **Allow on this website**. Wait for **Node companion connected.**
3. Ask your agent to call `list_authorized_tabs`, select the exact tab ID and
   origin, call `start_session`, then `get_status` with the returned
   `panelSessionId`. Leave DevTools closed.

Other programs running as your user can use the same tools for every allowed
origin. Requested data may reach your agent's model provider. Local Injection
can trigger application actions. A person must review and approve each
Client Message sent to the server. Use only one authorized profile at a time.
The companion has no access to a shared DevTools panel.

**Stop session** ends Capture and keeps permission. **Revoke access** ends
website sessions for that origin. Revoke all websites before uninstalling.
Remove the MCP entry and run the command for the selected browser.

```sh
lightstreamer-workbench-agent uninstall --browser chrome
```

See [the setup guide](https://github.com/imom39a/lightstreamer-workbench-extension/blob/main/docs/browser-agent.md),
the bundled read contract in `READS.md` and the skill in
`skills/lightstreamer-workbench/SKILL.md`.
