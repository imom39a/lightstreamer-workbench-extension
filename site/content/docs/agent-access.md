Connect a local agent through the Node MCP companion. DevTools can stay closed. Use **Workbench 2.2.0** with **companion 0.2.0**. Check your installed version and [release status]({{site}}releases/). Workbench 2.1.0 cannot use this connection.

## Set up once

[Build the companion]({{github}}/blob/main/docs/browser-agent.md#build-and-register-the-companion) from source with Node 24 or 22.14+. Run it with Node.js 22.12.0 or later under the same account and on the same computer as your browser. Use one browser profile with website access at a time.

Choose one command in the project root. For **unpacked Chrome**, substitute the ID from `chrome://extensions`.

```sh
node agent/dist/cli.mjs setup --browser chrome --extension-id YOUR_EXTENSION_ID
```

For **Chrome Web Store** installs of 2.2.0, omit `--extension-id YOUR_EXTENSION_ID`. For **desktop Firefox**, use the following command.

```sh
node agent/dist/cli.mjs setup --browser firefox
```

Edge is unverified. See [Kiro on Windows with Edge]({{github}}/blob/main/docs/agents/kiro-edge-verification.md).

Setup registers the Native Messaging host and prints JSON. Keep the output. Connect each agent separately.

## Choose your agent

Install your agent from its link, sign in and open a local project. See [the full guide]({{github}}/blob/main/docs/browser-agent.md#connect-your-agent) for Windows paths, TOML, JSON and removal.

In these Chrome examples, replace the quoted paths with your printed `command` and first `args` value. For Firefox or Edge, change the server name and final browser argument too.

**[Claude Code](https://code.claude.com/docs/en/quickstart)** — Run in the project. Open Claude Code and check `/mcp`.

```sh
claude mcp add --scope local --transport stdio lightstreamer-workbench-chrome -- "/usr/local/bin/node" "/Users/sam/.lightstreamer-workbench/chrome/cli.mjs" mcp --browser chrome
```

**[Codex](https://developers.openai.com/codex/cli/)** — Run in a terminal, then open a new session and check `/mcp`.

```sh
codex mcp add lightstreamer-workbench-chrome -- "/usr/local/bin/node" "/Users/sam/.lightstreamer-workbench/chrome/cli.mjs" mcp --browser chrome
codex mcp list
```

For JSON clients, merge the printed server into `mcpServers`. Keep other servers.

- **[Kiro](https://kiro.dev/docs/getting-started/installation/)** — Save `~/.kiro/settings/mcp.json` or the workspace's `.kiro/settings/mcp.json`. Check `/mcp` in CLI or **MCP servers** in the IDE.
- **[Cursor](https://cursor.com/downloads)** — Use `~/.cursor/mcp.json`. Add `"type": "stdio"` beside `"command"`. Enable the server and check available tools.
- **[GitHub Copilot](https://code.visualstudio.com/download)** — In VS Code, [check your configuration](https://code.visualstudio.com/docs/agents/reference/mcp-configuration). Use `mcpServers` for `~/.copilot/mcp-config.json` or `servers` for `.vscode/mcp.json`. Add `"type": "stdio"` beside `"command"`. Run **MCP: List Servers**.
- **[Gemini CLI](https://geminicli.com/docs/tools/mcp-server/)** — Use `~/.gemini/settings.json` and check `gemini mcp list`.


## Allow a website

Access starts off. Allow previously approved websites again after upgrading. A grant covers all paths and regular tabs with the same scheme, hostname and port in this profile. Local programs running as your user can use the companion on allowed websites.

1. Open the application in a regular tab.
2. Select the Workbench toolbar icon.
3. Check the displayed origin.
4. Choose **Allow on this website**.

**Allowed** means the grant is saved. Wait for **Node companion connected.** Capture starts when the agent starts a session.

## Check the connection

Replace the example origin in this request.

> Use the Workbench MCP tools. Call list_authorized_tabs. If exactly one tab matches `https://quotes.example`, use its tabId and origin with start_session. Call get_status with the returned panelSessionId. Report Coverage and active Subscriptions. Do not reload, inject or send messages.

The badge shows **ON** during a session. Ask about new activity. Workbench cannot recover earlier Item Updates. If the tab is missing, see [Troubleshooting]({{site}}docs/troubleshooting/#an-agent-cannot-find-workbench).

- Ask the agent to call `stop_session` or choose **Stop session**. This clears the tab's temporary history and keeps permission.
- **Revoke access** ends all website sessions for the origin and removes permission. Use **Authorized websites** for closed sites.

## Try the Basic Chat Demo

Open the [Basic Chat Demo](https://demos.lightstreamer.com/ChatDemo/). Allow access only if you trust the entire `https://demos.lightstreamer.com` origin.

> Start a Workbench session on my Basic Chat Demo tab. Wait up to 20 seconds for a new chat_room Item Update. Report the result and stop the session you started. Do not reload, resubscribe or post.

If the chat is quiet, you may see no updates. Revoke access after testing.

## Access and data

Requested Evidence may reach your model provider. Local Injection can trigger application actions. For Server Injection, review the exact Client Message, target and options in the toolbar popup. Approval permits one send. Do not repeat an Injection with an unknown result. Read [Privacy]({{site}}privacy/) and [Security]({{site}}security/).

## Remove the companion

Revoke website access. Remove the Workbench entry from your agent settings. Replace `<browser>` with the browser you configured.

```sh
node agent/dist/cli.mjs uninstall --browser <browser>
```

## Optional agent skill

Review the [skill folder]({{github}}/tree/main/.agents/skills/lightstreamer-workbench) from the matching checkout. Follow the [per-agent installation steps]({{github}}/blob/main/docs/browser-agent.md#get-the-optional-skill). Keep `.agents/skills/lightstreamer-workbench/SKILL.md` and `references/` together. The skill cannot grant access.

## Share an existing panel

A DevTools panel has separate history. For direct access to a tab or a shared panel, see the [advanced browser guide]({{github}}/blob/main/docs/browser-agent-advanced.md).
