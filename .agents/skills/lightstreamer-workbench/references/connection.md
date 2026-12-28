# Connect through Workbench MCP

Use the configured Workbench MCP server for the intended browser. The
Node companion 0.2.0 needs the matching Workbench 2.2.0 extension.
It connects to website sessions through Native Messaging. It does not
require the DevTools panel, a page console or a debugger.

The user chooses **Allow on this website** from the extension icon on
a regular tab. Older permissions do not carry over to this build. A grant
covers all paths and regular tabs on the exact scheme, hostname and port
in that profile. Local programs running as this user can use the companion.
Requested Evidence can reach the model provider. Never allow a website or
approve a Client Message for the user.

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

For a separately requested direct browser connection or a shared DevTools
panel, see [advanced access](direct-browser.md). A panel owns separate
history. Opening one cannot reveal a website session's Evidence.
