# Kiro on Windows with Edge

**Edge is unverified.** Workbench supports Chrome and desktop Firefox.
This procedure tests the 2.2.0 extension with the 0.2.0 Node companion.
[Install Kiro CLI or the IDE](https://kiro.dev/docs/getting-started/installation/) and sign in.
Use a regular Edge profile and a test site you can authorize. Leave
DevTools closed throughout. Kiro needs only the Workbench MCP server.

## Use your existing Workbench installation

1. Open `edge://extensions` in the profile you use for the application.
2. Find **Lightstreamer Workbench** and verify the version is **2.2.0**.
   Keep your existing installation if it matches. Version 2.1.0 lacks
   the Native Messaging connection.
3. Copy the ID shown for this installation. If needed, open **Details**
   to find the ID. Never use an ID supplied by a web page.

If Workbench is missing, open its [Chrome Web Store page](https://chromewebstore.google.com/detail/lightstreamer-workbench/kfpgbhfphbhkebglopimjhfnnmbifocf)
in Edge and follow [Microsoft's instructions for other stores](https://support.microsoft.com/en-us/edge/add-turn-off-or-remove-extensions-in-microsoft-edge).
The listing ID belongs to the Chrome Web Store. Verify the installed
ID in Edge before you run setup.

## Configure Kiro once

Use [Node.js](https://nodejs.org/en/download) 22.12.0 or later with npm.
Open Windows PowerShell under the same Windows account as Edge and Kiro.
Run these commands from any folder. Paste the verified ID at the prompt.

```powershell
node --version
$extensionId = Read-Host 'Workbench ID from edge://extensions'
npx.cmd --yes lightstreamer-workbench-agent@0.2.0 setup --browser edge --extension-id $extensionId
```

Setup copies the companion to your user directory and registers a
[Native Messaging host for Edge](https://learn.microsoft.com/en-us/microsoft-edge/extensions/developer-guide/native-messaging).
It prints JSON for Kiro. It does not change Kiro's settings.

1. Open the [active Kiro MCP file](https://kiro.dev/docs/mcp/configuration/).
   For a workspace, use `.kiro\settings\mcp.json` under the project root.
   For your user account, use `$HOME\.kiro\settings\mcp.json`.
2. Merge the printed `lightstreamer-workbench-edge` entry into
   `mcpServers`. If the file is new, use the entire JSON output.
   If upgrading from 0.1.8, stop the old Workbench server and replace
   its entry. Preserve other servers.
3. Save and wait for Kiro to reconnect. If the path is unchanged after an upgrade, reconnect the server manually.
4. In Kiro CLI, run `/mcp` and confirm that `lightstreamer-workbench-edge`
   is running. In the IDE, check **MCP servers** in the Kiro panel.
   This verifies the client configuration. Confirm browser access below.

## Start a website session

1. Open the test application in a regular Edge tab after installing Workbench.
2. Select the **Lightstreamer Workbench** toolbar icon.
3. Under **Agent access**, check the exact origin. Access applies to all
   paths on that origin in this profile. Local programs running as your
   user can use the companion. Requested Evidence may reach your model provider.
4. Choose **Allow on this website**. Earlier grants do not carry over.
   **Allowed** means the grant is saved. Wait for **Node companion connected.**
5. Ask Kiro to run the check below. Replace the example origin.

> Use only the Workbench MCP server for Edge. Call list_authorized_tabs.
> If exactly one tab matches `https://quotes.example`, check list_sessions.
> Stop if the tab already has a session or the target is unclear. Otherwise
> use its tabId and origin with start_session. Call get_status with the
> returned panelSessionId. Report the tab and Coverage.
> Do not reload, inject or send messages.

Confirm the toolbar shows **Session active**. Check the returned tab
and origin before interpreting Evidence. Follow the [session guide](../browser-agent.md#start-and-inspect)
for access controls and each required human approval.

If the popup reports **Node companion unavailable. Check setup and reopen
this popup.**, verify the installed ID, Node path, browser and Windows
account. Repeat setup for Edge and reopen the popup. Use one active
browser profile with website grants. If policy blocks Native Messaging
or blocks PowerShell or `cmd.exe`, contact your administrator.

## Verify cleanup

Ask Kiro to call `stop_session` with the same `panelSessionId`. Check that
the old session is unavailable and the toolbar still shows **Allowed**.
Choose **Revoke access** and verify the origin is gone from **Authorized websites**.
If another site remains allowed, confirm that `list_authorized_tabs` omits
the revoked origin. Revoking the last grant disconnects the host. A new
call should then report **No connected Workbench host**.

To uninstall the companion, revoke all website grants and remove the
Workbench entry from Kiro. Run this command in Windows PowerShell.
You can keep the extension installed.

```powershell
npx.cmd --yes lightstreamer-workbench-agent@0.2.0 uninstall --browser edge
```

Record the Windows, Edge, Node, Kiro and Workbench versions. Keep personal
data, credentials and internal addresses out of shared reports.

## Optional application checks

For a separate test with the [optional skill from npm](../browser-agent.md#get-the-optional-skill),
copy the whole folder to `.kiro\skills\lightstreamer-workbench\` in
the project. In a new Kiro chat, use `/lightstreamer-workbench` with an
authorized test fixture. An application UI observation requires an independent check
by the tester or an already authorized browser tool.

### Reproduce the original task

Start a fresh conversation with the original task and a known test entity.
Record whether the agent activates the installed skill. Capture the tool trace,
versions, inspected tab, and application state before and after the experiment.

Check these outcomes:

- The agent checks spelling after an empty name search and confirms the intended
  entity from available application context. A missing excerpt is explained by
  returned-field policy or scan limits, without assuming PII redaction.
- It resolves the observed key/model for seats from application code or an
  application-owned guide, rather than guessing an initialization-model suffix.
- If a Subscription cannot author directly, it follows the returned recovery
  query to a matching retained update or live item and checks target diagnostics.
- A wide exact read uses selected fields or the measured retry budget. A wide
  prepared preview uses `recover_agent_document` rather than publishing another
  Draft. No unchanged oversized request is repeated.
- Preparation without a replacement document returns the complete expanded
  template. The edit preserves every declared field, mirrors command/key and
  keeps encoded `modelValues` as an object or array. Readiness is checked before
  execution.
- One deliberate execution uses one stable request ID. The settled receipt and
  Local Evidence establish delivery; the application DOM independently shows
  the expected seat change and preserves unrelated values.

Compare error/dead-end counts with the original trace, including any manual
user corrections. Record unsupported host versions, unactivated skills, unknown
delivery or unavailable browser observation explicitly. Include the browser and agent
versions in the result.

### Questions about unfamiliar sources

Use a fresh context and a different official Web Client fixture for each
source. Resolve each application's own field names.

| Source | Question | Observable success |
| --- | --- | --- |
| COMMAND with multiple listeners | How many updates exceeded a declared numeric threshold, and which rows remain? | Discovers fields/types; separates logical updates from delivery records and current COMMAND projection. |
| MERGE with numeric strings and encoded JSON | Which updates changed the metric, and what does the nested property mean? | Uses declared-field predicates with explicit conversion; resolves application meaning and explains nested-path query limits. |
| DISTINCT | How many events met a condition in this retained interval? | Uses an explicit count unit/read boundary without presenting history as current rows. |
| RAW | Show matching examples from this source. | Uses read context and bounded Evidence queries even though Local Injection is unavailable. |
| Named field schema, wide schema, or no updates | What fields can I query? | Distinguishes unresolved names from declarations, follows field-name pages, and explains absent samples without inventing a mapping. |

Record skill activation, the material clarification questions, selected Scope,
typed predicates, read points, byte/work-budget recoveries, answer correctness
and unnecessary calls. Compare fresh conversations using the skill and using
only the connection guide and MCP tool descriptions. Check which queries
Kiro actually chooses.
