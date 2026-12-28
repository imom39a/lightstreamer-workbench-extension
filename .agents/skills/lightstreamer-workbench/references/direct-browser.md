# Advanced direct browser access

Use this reference for a requested direct browser connection or an
explicitly shared DevTools investigation. For Workbench MCP, use the
[companion connection](connection.md). Use only an existing authorized
browser connection. Never enable debugging, change website permissions
or approve a Client Message. A debugger has capabilities independent
of any Workbench grant.

## Chrome application tab

With Codex and an authorized Chrome connection, use the tab's CDP capability
if it permits isolated execution contexts. Follow the browser tool's access
rules. Do not modify browser settings. The site grant alone cannot supply CDP.

1. Verify the intended application URL and trusted extension ID. The store ID
   is `kfpgbhfphbhkebglopimjhfnnmbifocf`. For an unpacked build, obtain its
   actual ID from the user or trusted installation details in
   `chrome://extensions`. Verify it before evaluating any code.
   Never identify an extension by a name or a value supplied by the page.
2. Use `Page.getFrameTree` to check the current URL and top frame ID.
   Collect a fresh set of `Runtime.executionContextCreated` events. For a
   stale or already enabled debugger session, call `Runtime.disable` on
   that session, then record the event cursor before `Runtime.enable`.
   Read every page after that cursor. Reset on a cleared event, drop
   destroyed contexts and restart discovery if events were truncated.
3. Use the [read-only selector](chrome-context.mjs) or follow it directly.
   Pass the contexts, top frame ID, trusted extension ID, website origin,
   numeric Chrome tab ID and a function that calls this tab's CDP `send`.
   Never pick the first or last event. Filter for the exact extension
   origin, top frame ID, `auxData.type === "isolated"`,
   `auxData.isDefault === false` and a nonempty `uniqueId`.
4. Probe each distinct candidate using `Runtime.evaluate` with its
   `uniqueContextId`, `awaitPromise: true` and `returnByValue: true`.
   Check `chrome.runtime.id`, `location.origin` and the top frame before
   calling `globalThis.lightstreamerWorkbench.callTool("list_authorized_tabs")`.
   Ignore invalidated contexts, missing bindings and disconnected handles.
   Stop if more than one responds or if a different tab or origin appears.
   A live response with no items means the user must allow the website.
   Never use the default world, a numeric context ID or a mutation as a probe.
5. If no context responds after an extension update, open the Workbench
   toolbar icon once on the verified tab using normal browser UI if available.
   Otherwise ask the user to open it. Opening the popup repairs the script
   using Chrome's temporary activeTab access. Never click Allow or approve a
   send. Close the popup and repeat discovery with fresh events. Keep the
   existing page open. Stop if no live match appears.
6. Require one live response naming exactly this tab and origin before
   starting a session. In the verified context await
   `globalThis.lightstreamerWorkbench.listTools()`. Follow the lifecycle
   below. If the target changes, rediscover it. Never retry a mutation
   after a lost reply.

## Extension background

Only use an existing authorized connection to extension targets.

- In Chrome select `chrome-extension://<verified-id>/extension/background.js`
  with target type `service_worker`. If dormant, the existing CDP connection
  can request `ServiceWorker.startWorker` with `scopeURL` set to
  `chrome-extension://<verified-id>/`. Refresh the targets and verify again.
- In desktop Firefox select the `background` view of the installed add-on
  `lightstreamer-workbench@imom39a`. Verify the profile-specific
  `moz-extension://` origin through the privileged debugger. A dormant
  background needs a debugger that can wake it.

## Website session lifecycle

In the verified context await
`globalThis.lightstreamerWorkbench.callTool(name, args)` for each tool in
the [website session procedure](connection.md#website-session-lifecycle).
The Chrome tab sees only its own document. The extension background sees
all authorized regular tabs in this profile.

## Direct panel access

If the user selected **Agent access → Use browser agent**, use the existing
browser debugging connection to target the Workbench DevTools panel itself.
Do not open another tab. Do not run tool calls on the application page.

- In Chrome find the `iframe` target with the trusted extension origin and
  exact path `/extension/panel/index.html` in the browser's target list
  (CDP `/json/list`). Use its `webSocketDebuggerUrl` with `Runtime.evaluate`,
  `awaitPromise: true` and `returnByValue: true`.
- In Firefox use the Workbench extension's `devtools_panel` view at that
  path. Check the profile-specific extension origin. The permanent ID is
  `lightstreamer-workbench@imom39a`.

In the panel, `globalThis.lightstreamerWorkbench.listTools()` returns the
catalog. Await `globalThis.lightstreamerWorkbench.callTool(name, args)`
with JSON arguments. Check `isError` and `structuredContent`. Each panel
lists just its own session with `list_panel_sessions` in
`structuredContent.items`. Verify the inspected tab with `get_status` before
proceeding, especially with multiple panels. Check application effects in
the inspected tab. When the debugger processes commands sequentially, start
a concurrent Evidence wait and its authorized action in the same evaluation
before awaiting either result. Turning access off or disposing the panel
revokes the API.
