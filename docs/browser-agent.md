# Connect an agent to Lightstreamer Workbench

Check [browser release status](https://imom39a.github.io/lightstreamer-workbench-extension/releases/) and pair **Workbench 2.3.0** with [Node MCP companion 0.3.0](https://www.npmjs.com/package/lightstreamer-workbench-agent/v/0.3.0). Register the companion once per browser, then connect any local agent that supports MCP over stdio. DevTools and the browser console can stay closed. You need no browser automation, debugging port or second MCP server.

[Install the companion](#install-and-register-the-companion) → choose [Claude Code](#claude-code), [Codex](#codex), [Kiro](#kiro), [Cursor](#cursor), [GitHub Copilot in VS Code](#github-copilot-in-vs-code) or [another client](#other-local-clients) → [allow your website](#allow-a-website-once) → [try a first request](#start-and-inspect).

## Install and register the companion

1. Check the installed version of **Lightstreamer Workbench**. If needed, install from the [Chrome Web Store](https://chromewebstore.google.com/detail/lightstreamer-workbench/kfpgbhfphbhkebglopimjhfnnmbifocf) or [Mozilla Add-ons](https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/).
2. Install [Node.js](https://nodejs.org/en/download) 22.12.0 or later with npm. Run the browser, agent and setup under the same user account on the same computer. For a Windows browser, use Windows PowerShell and `npx.cmd`. A separate WSL home or remote workspace cannot reach this local installation.
3. Run **one** setup command for your browser below. `npx` downloads the pinned companion from npm. You can run it from any folder. Save the printed JSON for [your agent](#connect-your-agent).

**If your store still offers 2.2.0**, use companion 0.2.0 for [website sessions](agent-reads.md#using-npm-020). Replace `0.3.0` with `0.2.0` in the setup, MCP, skill and uninstall commands. Skip `doctor`, panel history sharing and the new COMMAND options. Workbench 2.1.0 cannot use the companion.

**Upgrading?** Once Workbench 2.3.0 is installed, stop the older Workbench MCP server in your agent client, including any 0.1.8 installation. Run setup again, replace its entry with the printed configuration and reconnect. Keep other servers. If upgrading from 2.1.0, [allow each website again](#allow-a-website-once).

### Chrome

For the [Chrome Web Store installation](https://chromewebstore.google.com/detail/lightstreamer-workbench/kfpgbhfphbhkebglopimjhfnnmbifocf), setup uses the store ID `kfpgbhfphbhkebglopimjhfnnmbifocf` automatically.

```sh
npx --yes lightstreamer-workbench-agent@0.3.0 setup --browser chrome
```

For **unpacked Chrome**, open `chrome://extensions`. Copy the ID from the installed Workbench entry. Replace `YOUR_EXTENSION_ID` below with that ID. Never take the ID from the inspected website. For a store installation, omit this option.

```sh
npx --yes lightstreamer-workbench-agent@0.3.0 setup --browser chrome --extension-id YOUR_EXTENSION_ID
```

### Desktop Firefox

Use [Workbench for desktop Firefox 140+](https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/) in a regular window. Setup uses the fixed add-on ID `lightstreamer-workbench@imom39a`.

```sh
npx --yes lightstreamer-workbench-agent@0.3.0 setup --browser firefox
```

### Edge on Windows

**Edge is unverified.** For an existing installation, copy the Workbench ID from `edge://extensions`. Paste the ID at the PowerShell prompt.

```powershell
$extensionId = Read-Host 'Workbench ID from edge://extensions'
npx.cmd --yes lightstreamer-workbench-agent@0.3.0 setup --browser edge --extension-id $extensionId
```

For [Kiro on Windows with Edge](agents/kiro-edge-verification.md), merge the printed entry into `$HOME\.kiro\settings\mcp.json`, save and check `/mcp` in Kiro CLI. For other clients, follow the instructions below.

## Connect your agent

Setup registers the Native Messaging host for your user and copies the standalone companion to `~/.lightstreamer-workbench/<browser>/`. It prints JSON and leaves agent settings untouched. Keep that output. For example, Chrome on macOS might print the following.

```json
{
  "mcpServers": {
    "lightstreamer-workbench-chrome": {
      "command": "/usr/local/bin/node",
      "args": ["/Users/sam/.lightstreamer-workbench/chrome/cli.mjs", "mcp", "--browser", "chrome"]
    }
  }
}
```

The CLI examples below use `npx` after browser setup. For Firefox or Edge, change both the server name and final browser argument. In native Windows PowerShell, replace `-- npx` with `-- cmd /c npx` in the agent registration command. The [interactive setup guide](https://imom39a.github.io/lightstreamer-workbench-extension/docs/agent-access/) shows commands for the browser you select.

If the agent cannot find `npx`, use the printed `command` and arguments instead. In JSON, keep the escaped backslashes from setup.

For JSON clients, paste the entire output into a new file, or merge the named server into the existing `mcpServers` object. Remove an obsolete Workbench entry and keep unrelated servers. Avoid committing personal paths to a shared repository. If you upgrade Node or the companion, repeat setup and check the saved paths.

### Claude Code

1. [Install Claude Code](https://code.claude.com/docs/en/quickstart). On Windows use `winget install Anthropic.ClaudeCode`. On macOS or Linux use the native installer on the linked page. Open the project, run `claude` and sign in.
2. In a terminal in that project, [add the stdio server](https://code.claude.com/docs/en/mcp). Local scope makes it private to you in this project. For all projects, use `--scope user` instead.

```sh
claude mcp add --scope local --transport stdio lightstreamer-workbench-chrome -- npx --yes lightstreamer-workbench-agent@0.3.0 mcp --browser chrome
claude mcp get lightstreamer-workbench-chrome
```

3. Open Claude Code and run `/mcp`. Check that the server connects. To remove this entry later, run `claude mcp remove --scope local lightstreamer-workbench-chrome` in the same project, matching the scope you chose.

### Codex

1. Install the [Codex CLI](https://developers.openai.com/codex/cli/) with `npm install -g @openai/codex` or use the native installer in the guide. Open your project and run `codex` to sign in.
2. [Register the server](https://developers.openai.com/codex/mcp/) from a terminal and check the list.

```sh
codex mcp add lightstreamer-workbench-chrome -- npx --yes lightstreamer-workbench-agent@0.3.0 mcp --browser chrome
codex mcp list
```

3. Open a new local Codex session and use `/mcp` to check available tools. To remove the entry, run `codex mcp remove lightstreamer-workbench-chrome`.

For manual setup instead of `codex mcp add`, add one table to `~/.codex/config.toml` or a trusted project's `.codex/config.toml`. Here is a Windows Edge example. TOML single quotes keep Windows paths literal.

```toml
[mcp_servers.lightstreamer-workbench-edge]
command = 'C:\Program Files\nodejs\node.exe'
args = ['C:\Users\Sam\.lightstreamer-workbench\edge\cli.mjs', 'mcp', '--browser', 'edge']
```

### Kiro

1. [Install Kiro CLI or IDE](https://kiro.dev/docs/getting-started/installation/) and sign in. For the CLI, open the project and run `kiro-cli chat`. For the IDE, open a trusted workspace.
2. Merge the setup JSON into [Kiro's MCP settings](https://kiro.dev/docs/mcp/configuration/). Choose `~/.kiro/settings/mcp.json` for your account or `.kiro/settings/mcp.json` in the workspace. In Windows PowerShell the user file is `$HOME\.kiro\settings\mcp.json`.
3. Save the file. Check `/mcp` in the CLI or **MCP servers** in the IDE. If you replaced the program at the same path, reconnect the server. [Kiro troubleshooting](https://kiro.dev/docs/mcp/usage/).

### Cursor

Install [Cursor](https://cursor.com/downloads) and open a local project. Merge the setup JSON into `~/.cursor/mcp.json` or the project's `.cursor/mcp.json`. Set `"type": "stdio"` alongside `"command"` inside the server entry. Open [Cursor's MCP settings](https://cursor.com/docs/context/mcp), enable the server and check the available tools.

### GitHub Copilot in VS Code

Install [VS Code](https://code.visualstudio.com/download), sign in to GitHub and open Copilot Chat. In the Command Palette, use **Chat: Open Customizations** → **MCP Servers** and check [which configuration your client uses](https://code.visualstudio.com/docs/agents/reference/mcp-configuration).

- For the Copilot configuration (`~/.copilot/mcp-config.json` or workspace `.mcp.json`), keep `mcpServers` and add `"type": "stdio"` to the entry.
- For editor-managed `.vscode/mcp.json` use the top-level key `servers`. Keep the generated name, command and argument array. For example, the editor configuration for Chrome looks like this.

```json
{
  "servers": {
    "lightstreamer-workbench-chrome": {
      "type": "stdio",
      "command": "/usr/local/bin/node",
      "args": ["/Users/sam/.lightstreamer-workbench/chrome/cli.mjs", "mcp", "--browser", "chrome"]
    }
  }
}
```

Use [MCP: List Servers](https://code.visualstudio.com/docs/agents/run/manage-mcp-servers) to start or inspect the server. Review its command before accepting any trust prompt. Enable its tools in the chat session.

### Other local clients

For [Gemini CLI](https://geminicli.com/docs/tools/mcp-server/) with an eligible account, merge the JSON into `~/.gemini/settings.json`, then run `gemini mcp list`. For any local MCP client with a form, choose **stdio**. Enter the server name, the printed `command` and each `args` item in order as a separate argument. Leave the URL empty. The `setup` command is for registration. The agent always launches `mcp`.

A server appearing in a client confirms configuration. Use the website check below to confirm the full connection.

## Allow a website once

Access starts off. Use one browser profile with authorized websites at a time.
Permissions from Workbench 2.1.0 do not carry over. If the popup already
shows **Allowed** for the intended origin, continue to [Start and inspect](#start-and-inspect).

1. Open your application in a regular tab after loading the extension.
2. Select the **Lightstreamer Workbench** toolbar icon.
3. Check the displayed origin. A grant covers every path and regular tab
   with that scheme, hostname and port in this profile.
4. Choose **Allow on this website** if you trust access to that origin.

**Allowed** means permission is saved. Look for **Node companion connected.**
Capture starts when the agent starts a session. Other programs running under your OS account can use the companion for allowed websites. A grant does not select one agent. Requested Evidence
may reach your model provider. See [Privacy](../PRIVACY.md).

## Start and inspect

Give your agent the exact origin. Replace the example origin with your own.

> Use the Workbench MCP tools to list authorized tabs. If exactly one
> matches `https://quotes.example`, start a session there and check its
> status. Report the tab, Coverage and active Subscriptions. Stop if the
> target is unclear. Do not reload, inject updates or send messages.

The badge shows **ON** during a session. For troubleshooting, check the
[tool calls](../.agents/skills/lightstreamer-workbench/references/connection.md).

1. `list_authorized_tabs` returns eligible tab IDs and origins. Resolve
   duplicate matches before starting.
2. Check `list_sessions` for a website session on that tab. Reuse a matching
   session or call `start_session` with the exact `tabId` and `origin`.
   Repeating a start on the same document returns its existing session.
3. `get_status` takes the returned `panelSessionId`. Verify `inspectedPage`,
   `pageEpoch`, Coverage and `capabilities` before acting.
4. Ask the agent to use `stop_session` with that `panelSessionId` when you
   finish. Stop only sessions you started.

A website session can discover existing Subscriptions and capture later
Item Updates. It can also receive a snapshot of current COMMAND rows.
Its history is independent of the panel. Reloading the page or restarting
the extension background ends the session. See the [read contract](agent-reads.md).

**Stop session** in the toolbar ends that tab's session and clears its
temporary history. It keeps permission. **Revoke access** removes permission
and ends all website sessions for the origin. For closed sites, use
**Authorized websites**.

Local Injection can trigger application actions. For Server Injection,
review the exact Client Message, target and options from the toolbar on
the target tab. Approval permits one send. Never repeat an Injection with
an unknown outcome. Check the existing receipt.

## Ask about current rows

These workflows use Workbench 2.3.0 and companion 0.3.0.
Check the tool inputs and `get_status.readContract.commandReadVersion`
for `2`. Companion 0.2.0 supports the
[earlier workflow](agent-reads.md#using-npm-020).

For an investigation, try this prompt after substituting your field names.

> Find current COMMAND rows where payload.status is pending. Search active
> Subscriptions, return only the key, item, payload.id and status, and
> flag ambiguous matches. Do not inject or send messages.

For a local test with an already verified row, try this prompt.

> Save the row's current status. Only if it is still pending, prepare and
> review a Local Injection changing it to ready. Execute once and check
> whether it stays ready for one second. Compare before and after. Report
> any intervening update and any uncertainty. Do not send a Client Message.

The [agent read guide](agent-reads.md#command-and-evidence-shortcuts) covers
filters, conditional patches, verification, comparisons and recovery.
A local result alone cannot establish what the app rendered.

## Share panel history

With Workbench 2.3.0 and companion 0.3.0, you can share Evidence that an
open DevTools panel has already captured. Use the same companion and
website session. No setup is needed in the panel.

1. Keep the Workbench panel open on the application tab. Check that the
   agent has an active website session on that tab.
2. Open the Workbench toolbar icon and choose **Share panel history…**.
3. Review the scope. Sharing gives agents and local programs using the
   companion under your account read-only access to retained and incoming
   Evidence. This can include earlier pages and other websites inspected
   in this panel. Requested data may reach your model provider.
4. Choose **Share history** if you agree. Only you can confirm sharing.
5. Ask the agent to call `list_panel_sessions`. Select the matching tab
   and origin with `permission: "read"`. Verify the new `panelSessionId`
   with `get_status` and use it for [Evidence reads](agent-reads.md).

The panel header only shows status. With access off it has no indicator.
**Agent access allowed** means the website has permission. **Agent session
active** means a website session is running on this tab. **Panel history
shared** means that session can also read this panel's history.

Choose **Stop sharing** in the toolbar to end access to the panel and
keep both sessions running. Closing the panel, navigating to a new document
or ending the website session also ends sharing. Each new share has a fresh
ID. Never use that ID for Injection or `stop_session`. The website session
keeps its separate `permission: "local"` ID. Only website sessions appear
in `list_sessions`.

## If the agent cannot find a tab

With companion 0.3.0, run this read-only check in a terminal. Replace
`chrome` with `firefox` or `edge` as needed. In PowerShell, use `npx.cmd`.

```sh
npx --yes lightstreamer-workbench-agent@0.3.0 doctor --browser chrome
```

Read `next` in the [diagnostic report](../agent/README.md#check-the-connection-with-doctor).
It checks registration, connection and compatibility and counts authorized
tabs without printing addresses or starting Capture. With companion 0.2.0,
use the checks below.

- **npm cannot find 0.3.0** — Check `npm config get registry` and the version your registry offers. Keep a working 2.2.0 and 0.2.0 installation until both updates are available.
- **No Workbench tools in your agent** — Check the printed server entry, Node
  installation and file paths. Check the client’s server status and reconnect.
- **Node companion unavailable. Check setup and reopen this popup.** —
  Check the browser, user account and installed extension ID. Run setup
  for that installation again. Reopen the toolbar popup. If your device
  blocks Native Messaging, check with your administrator.
- **No connected Workbench host** — Open the icon in the intended
  profile and check the grant. The browser connects the host only while at
  least one website is allowed. The MCP tool list alone cannot verify this.
- **Multiple Workbench profiles are connected** — Keep only the intended
  profile connected. Ask the agent to list authorized tabs again.
- **No matching tab** — Check the active profile and exact origin.

### Recover after a Chrome extension update

Open the Workbench icon on the existing tab. Chrome can restore the
connection without reloading the page. Check the website grant and ask
the agent to list authorized tabs again. If a client started before
installation, check Coverage. Save your work before deciding to reload.

## Remove the companion

Revoke all website grants in the toolbar. Remove the named Workbench entry from each agent client using it and reconnect. Run only the command for the browser you registered.

**Chrome**

```sh
npx --yes lightstreamer-workbench-agent@0.3.0 uninstall --browser chrome
```

**Desktop Firefox**

```sh
npx --yes lightstreamer-workbench-agent@0.3.0 uninstall --browser firefox
```

**Edge on Windows**

```powershell
npx.cmd --yes lightstreamer-workbench-agent@0.3.0 uninstall --browser edge
```

## Get the optional skill

MCP supplies the tools. The [Workbench skill](../.agents/skills/lightstreamer-workbench/SKILL.md) teaches an agent how to investigate Evidence, verify a Scope and handle an uncertain result. Use the skill packaged with your companion version.

To get the skill from npm, open an empty temporary folder and run these commands. In Windows PowerShell, use `npm.cmd` for the first command.

```sh
npm pack lightstreamer-workbench-agent@0.3.0
tar -xzf lightstreamer-workbench-agent-0.3.0.tgz package/skills/lightstreamer-workbench
```

Review the extracted `package/skills/lightstreamer-workbench/` folder. Copy the **whole folder** to one location below in the application project. Keep `references/` beside `SKILL.md`. Preserve any local changes when updating a previous copy.

| Agent | Project location for the copied folder |
| --- | --- |
| [Claude Code](https://code.claude.com/docs/en/skills) | `.claude/skills/lightstreamer-workbench/` |
| [Codex](https://developers.openai.com/codex/skills/) | `.agents/skills/lightstreamer-workbench/` |
| [Kiro](https://kiro.dev/docs/skills/) | `.kiro/skills/lightstreamer-workbench/` |
| [Cursor](https://cursor.com/docs/context/skills) | `.cursor/skills/lightstreamer-workbench/` |
| [Copilot](https://code.visualstudio.com/docs/agents/reference/agent-skills-reference) | `.github/skills/lightstreamer-workbench/` |

Start a new chat. Mention `$lightstreamer-workbench` in Codex or use `/lightstreamer-workbench` in Claude Code or Kiro. The skill cannot register the companion or grant access.

## Try the Basic Chat Demo

Open the [Basic Chat Demo](https://demos.lightstreamer.com/ChatDemo/) and
allow the website only if you trust the entire `https://demos.lightstreamer.com`
origin. Ask the agent for a read-only check.

> Use the Workbench MCP tools on my Basic Chat Demo tab. Verify the origin,
> check `list_sessions` and stop here if the tab already has a session.
> Otherwise start a session and check Coverage. Look for the DISTINCT Subscription
> to chat_room. Wait up to 20 seconds for a new Item Update. Report what
> you observed and stop the session you started. Do not reload, resubscribe
> or post.

A quiet chat may have no new updates. Other demos on this origin share
the grant. Revoke it after testing.

## Advanced access

For a trusted agent that already has browser debugging access, see
[the advanced browser guide](browser-agent-advanced.md).
