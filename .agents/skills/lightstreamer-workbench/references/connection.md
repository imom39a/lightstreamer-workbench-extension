# Connect through Workbench MCP

Use the configured Workbench MCP server for the intended browser. Native
Messaging allows website sessions with DevTools closed. Workbench 2.3.0
and companion 0.3.0 support [COMMAND and JSON queries](query-planning.md#command-and-json-queries)
and [row patches](local-injection.md#command-row-patch). If the store still
offers Workbench 2.2.0, use companion 0.2.0 for website sessions until
both updates are available.

The user chooses **Allow on this website** from the extension icon on
a regular tab. Grants from 2.1.0 do not carry over. A grant
covers all paths and regular tabs on the exact scheme, hostname and port
in that profile. Local programs running as this user can use the companion.
Requested Evidence can reach the model provider. Never allow a website,
share a panel or approve a Client Message for the user.

## Check compatibility

For the new COMMAND options verify both the live tool input schema and
`get_status.readContract.commandReadVersion === 2`. A general read contract
version of `2` also exists on older builds. If either check fails, use
the ordinary reads below and the documented npm 0.2.0 fallbacks.

For connection problems with companion 0.3.0, run
`npx --yes lightstreamer-workbench-agent@0.3.0 doctor --browser chrome`
under the browser’s user account. Substitute `firefox` or `edge` as needed.
Check `installation`, `registration`, `connection`, `matchesBuild` and
`compatibility`. A zero `authorizedTabs` count means no eligible open tab.
This check never grants access or starts a website session. The
0.2.0 CLI lacks `doctor`. Never run setup automatically to fix a warning.

## Website session lifecycle

Check every reply for `isError` and `structuredContent.error`. Use the live
tool schemas and the arguments below.

1. Call `list_authorized_tabs`. Match the intended tab and origin in
   `structuredContent.items`. If several tabs share the origin, ask the
   user to identify the correct tab. Never guess which tab is active.
2. Use `list_sessions` to identify an existing matching website session.
   Reuse it, or call `start_session` with the exact `{ tabId, origin }`
   returned above. Capture begins only when a session starts.
3. Call `get_status` with `{ panelSessionId }`. Verify the browser, tab
   and inspected URL before acting. Keep `panelSessionId` for later calls
   and check the current `pageEpoch` and `capabilities`.
4. When finished with its Evidence, call `stop_session` with
   `{ panelSessionId }` only for a session you started. This removes its
   temporary history and keeps the grant. The user can revoke access from
   the toolbar to end all website sessions on that origin.

Reloading, a new document or a background restart ends the session. After
a disconnect, rediscover the target and check the original receipt if
available. A new session cannot recover an old receipt. Never repeat an
operation with an uncertain outcome.

## Read shared panel history

Use Workbench 2.3.0 and companion 0.3.0. Workbench 2.2.0 exposes only
website sessions through MCP. Never target a private panel.

1. Verify the intended website session is active. Only the user can choose
   **Share panel history…** and **Share history** in the toolbar. This can
   expose retained and incoming Evidence from earlier pages and other
   websites in this panel. Limit queries to the requested investigation.
2. Call `list_panel_sessions` via MCP or the authorized extension background.
   Match the exact tab, origin and `permission: "read"`. Stop on ambiguity
   or a missing share. The `permission: "local"` entry is the separate
   website session. Only website sessions appear in `list_sessions`.
3. Verify the read ID with `get_status`. Use its `panelSessionId` only for
   reads. Never inject, change a Scenario, call `stop_session` with this ID
   or transfer Evidence references or cursors across sessions.
4. **Stop sharing**, closing the panel, navigating to a new document or
   ending the website session invalidates the read ID. Each new share has
   a fresh ID. Rediscover it and verify the target again.

## Connection problems

- **No Workbench server or tools** — Check the configured MCP entry and
  report what is missing. The skill cannot install a server or grant access.
- **No connected Workbench host** — Verify the intended browser and
  grant with the user. Revoking the last website disconnects the host.
  Seeing the MCP tools alone does not verify browser access.
- **Companion unavailable** — Ask the user to verify setup for the
  installed browser and extension ID, then reopen the toolbar popup.
  Use one authorized browser profile at a time.
- **No matching authorized tab** — Verify the intended profile and
  website grant with the user. Keep the application open. Do not reload
  the page or enable debugging to diagnose a missing grant.
- **No updates** — Check Coverage. A session cannot recover earlier
  Item Updates. Ask before resubscribing to obtain a snapshot. This can
  redraw the application and retire the previous target. Wait for the
  new topology and committed Evidence before selecting a live target.

For a separately requested direct browser connection, see
[advanced access](direct-browser.md). A panel owns separate
history. Opening one cannot reveal a website session's Evidence.
