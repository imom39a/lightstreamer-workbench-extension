# Direct browser access in Workbench

Install [Workbench for Firefox](https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/)
or the [source build](../CONTRIBUTING.md#load-the-extension-locally).
Workbench 2.1.0 and later support agents through the **Chrome application tab** or
the **extension background** in Chrome and desktop Firefox. Both paths use
the agent's existing browser debugging access in the profile running
Workbench. DevTools can stay closed. No separate service or new tab is
required. Check the [release notes](https://imom39a.github.io/lightstreamer-workbench-extension/releases/)
before using a store build. If you previously configured a Workbench server,
disable its entry in the agent app when switching to browser access.

## Get the optional skill

The skill teaches the connection and investigation steps. It cannot grant
browser access or make Workbench appear in a page-only tool.

1. Use a trusted copy of this repository at the revision matching your
   extension. To get the files without a checkout, open that revision on
   [GitHub](https://github.com/imom39a/lightstreamer-workbench-extension),
   choose **Code → Download ZIP** and extract it.
2. Review [the skill](../.agents/skills/lightstreamer-workbench/SKILL.md) and
   its references. Copy the entire `.agents/skills/lightstreamer-workbench`
   directory into your agent's skills directory. For a Codex project the
   result should be `<project>/.agents/skills/lightstreamer-workbench/SKILL.md`
   with `references/` alongside it. Preserve local edits when updating.
3. Open a session in that project and name `$lightstreamer-workbench` in
   your request. Give the agent the verified extension ID for an unpacked
   build. Without a skill, share this guide with the agent.

## Allow a website once

Access starts off. Only allow sites you trust.

1. Open the application in a regular Chrome or desktop Firefox tab. Click
   the **Lightstreamer Workbench** extension icon.
2. Check the displayed origin, then choose **Allow on this website**. Close
   the popup. The scheme, hostname and port must all match. Paths on this
   origin share the grant. Other ports, subdomains and browser profiles
   need separate permission.
3. Ask your trusted agent to start a session on the intended tab. The badge
   shows **ON** during a session. Opening the popup or allowing a website
   alone does not start Capture. Workbench syncs the current topology and
   captures subsequent activity. It cannot reconstruct missed Item Updates.
4. Choose **Stop session** to end this tab's session and release its
   temporary history. **Revoke access** ends all website sessions for the
   origin and removes its permission. **Authorized websites** also lets
   you revoke permissions for websites that are closed.

Reloading or leaving the document ends its session. On the next visit the
agent can request a new session with the existing grant. A background
restart also requires a fresh session. Opening DevTools creates a separate
Panel Session with its own history. Closing it or turning off its agent
connection leaves the website authorization under the extension icon.

Only grant browser debugging access to an agent you trust. A browser
debugger can run code and operate controls outside Workbench. Revoking
a website in Workbench cannot withdraw independent browser privileges.
Requested Evidence can reach the model provider. Local Injection can
trigger application actions. For Server Injection, open the extension icon
on the target tab, review the exact Client Message and options, then approve
or discard it. Approval lets the agent send it once. If delivery is uncertain,
inspect the original receipt before proceeding. See [Privacy](../PRIVACY.md).

## Connect through the Chrome application tab

Codex can connect when its existing Chrome DevTools Protocol (CDP) access
allows it to select and evaluate in an isolated execution context.
The Workbench grant does not enable browser debugging or identify Codex.
The agent needs to know the Workbench connection procedure.
The [repository skill](../.agents/skills/lightstreamer-workbench/references/connection.md)
provides it. A browser connection limited to ordinary page interactions
cannot use this route. See [OpenAI's Developer mode guidance](https://learn.chatgpt.com/docs/browser?surface=app)
for permissions and administrator restrictions. Workbench opens no port.

### Try the Basic Chat Demo

Open the [Basic Chat Demo](https://demos.lightstreamer.com/ChatDemo/) in
Chrome or use its existing tab. Allow the website from the Workbench icon
only if you trust the whole `https://demos.lightstreamer.com` origin.
Other demos on that origin share the permission. With the skill installed,
start with a read-only request.

> Use @Chrome and $lightstreamer-workbench on my existing Basic Chat Demo
> tab. Verify the tab and origin, start a session and check Coverage. Look
> for the DISTINCT Subscription to chat_room. Tell me whether a new Item
> Update arrives within 30 seconds. Do not reload, resubscribe or post.

The demo can be quiet. A visible chat row may predate Capture. If the
session has no matching Evidence, wait for a new update or stop the
session. Requesting a fresh snapshot can redraw the chat and remove local
rows. Ask before changing a Subscription.

Once a new update arrives, you can test local delivery.

> Use the captured chat_room update as a template for one Local Injection.
> Use a synthetic sender and the message “Workbench test (local only)”.
> Verify one Local record and one matching row in the tab. Do not use the
> chat's Send button or Server Injection. Stop the session you started.

Stopping Capture leaves the rendered row under the application's control.
Revoke access from the icon when you finish testing. See the
[verified Chrome run](agents/direct-browser-agent-evidence.md#codex-on-an-already-open-chrome-tab).

### How an agent finds Workbench

1. Select the intended tab. Verify the URL and the trusted extension ID.
   The [Chrome Web Store listing](https://chromewebstore.google.com/detail/lightstreamer-workbench/kfpgbhfphbhkebglopimjhfnnmbifocf)
   uses `kfpgbhfphbhkebglopimjhfnnmbifocf`. An unpacked build can have a
   different ID. Open `chrome://extensions` and verify **Details** for the
   trusted installation. Never use an ID or label provided by the page.
2. Read the top frame ID with `Page.getFrameTree`. If Runtime was already
   enabled or the event stream may be stale, call `Runtime.disable` on this
   debugging session. Set a fresh event cursor before `Runtime.enable` so
   you receive the current `Runtime.executionContextCreated` events and skip
   older ones. Discard destroyed contexts and duplicates.
3. Keep only top-frame contexts with the exact `chrome-extension://<trusted-id>`
   origin, `auxData.type === "isolated"`, `auxData.isDefault === false` and a
   `uniqueId`. Never evaluate tool calls in the site's default world.
4. Probe **each** candidate with `Runtime.evaluate`, setting `uniqueContextId`
   to its `uniqueId`, `awaitPromise: true` and `returnByValue: true`. First
   verify `chrome.runtime.id` against the trusted ID and `location.origin`
   against the intended website. Only if both match, call
   `globalThis.lightstreamerWorkbench.callTool("list_authorized_tabs")`.
   This read can wake the worker. A live, authorized tab context returns
   exactly one entry in `structuredContent.items` for the calling tab and
   origin. An empty list means the agent has no website access there.
5. Proceed only with **one live, authorized match** for the intended tab.
   Never choose by event order. Stop on ambiguity. Await
   `globalThis.lightstreamerWorkbench.listTools()` in the verified context,
   then use [the session calls below](#start-and-inspect). Rediscover the
   context after navigation. Never retry a mutation to test a connection.

### Recover after a Chrome extension update

An open tab can retain an invalid context after Workbench updates or
reloads. If every candidate is invalid after refreshing the event stream,
open the **Lightstreamer Workbench** toolbar icon once on the intended tab.
Codex can open it if its browser connection supports this action. Only the
user can choose **Allow on this website** or approve a Client Message.

Opening the popup uses Chrome's existing `activeTab` permission to restore
the packaged page and isolated scripts in place. It needs no page reload,
new permission or configuration. Repeat the read-only discovery steps above. Check for a
live session before starting a new one. Never replay a mutation after
losing its reply.

If the application was already running when Workbench was first installed,
the extension may have missed clients created before it attached. Check
Coverage. If a full capture from startup is needed, save work and ask the
user before reloading the application. Reloading ends the current session.

Chrome keeps the [content script's isolated world](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts#work_in_isolated_worlds)
separate from website JavaScript. The bridge sends private extension
messages. It never accepts tool calls through the DOM, page console or
`postMessage`. An agent with broad debugger privileges may have access to
other contexts independently of this interface.

## Connect to the extension background

Use a debugging connection the user has already authorized. Workbench
opens no debugging port. Check the extension identity before evaluating.

- **Chrome** — Select the `service_worker` target at
  `chrome-extension://<trusted-workbench-id>/extension/background.js`.
  If dormant, issue the CDP command `ServiceWorker.startWorker` with
  `scopeURL` set to `chrome-extension://<trusted-workbench-id>/` through
  the existing page debugging connection. Refresh the target list and
  attach to that worker. Use `Runtime.evaluate` with `awaitPromise: true`
  and `returnByValue: true`.
- **Firefox** — Target the `background` view of the installed add-on
  `lightstreamer-workbench@imom39a`. Its `moz-extension://` origin is
  specific to the profile. A dormant background needs a debugger able to
  wake it. The [Firefox proof](../tests/firefox/site-agent.mjs) demonstrates
  this in a privileged Marionette session using an isolated test profile.
  It waits for the background to be running before evaluating.

### Start and inspect

In the verified Chrome isolated context or extension background, run the
following to find eligible tabs.

```js
globalThis.lightstreamerWorkbench.callTool("list_authorized_tabs")
```

Match the intended tab in `structuredContent.items`. The list returns
only tab IDs and authorized origins. Resolve multiple matches before
starting. Substitute the exact result for the example target below.

```js
(async () => {
  const tools = globalThis.lightstreamerWorkbench
  async function call(name, args) {
    const reply = await tools.callTool(name, args)
    if (reply.isError) throw new Error(reply.structuredContent.error.message)
    return reply.structuredContent
  }
  const target = { tabId: 42, origin: "https://quotes.example" }
  const { panelSessionId } = await call("start_session", target)
  return call("get_status", { panelSessionId })
})()
```

Check `inspectedPage`, `pageEpoch` and `capabilities` before acting. Repeated
starts on the same document return the same session. `list_sessions` and
`list_panel_sessions` here report running website sessions only. The
Chrome tab sees its own document. The background sees all allowed tabs
in this profile. Pass `{ panelSessionId }` to `stop_session` when the session
you started is no longer needed. Never replay operations from an old session after a disconnect. Use the
application tab separately to check effects.

## Optional direct access inside DevTools

For an existing human investigation, an agent can use the inspected
panel's history through a different connection. The debugger must be
able to select that extension frame.

1. In Chrome or desktop Firefox, open your application's DevTools and select
   **Lightstreamer Workbench**.
2. Choose **Agent access → Use browser agent**. Access starts off in each
   new panel. **On** means the tools are available in this frame.
3. Ask the agent to call `list_panel_sessions` in this panel. Verify the
   inspected tab and URL with `get_status`. Keep the panel visible for
   Scenarios. Review any agent-prepared Client Message in this panel.
4. Choose **Turn agent access off** to remove the API, revoke pending panel
   approvals and pause agent Scenarios. Closing the panel ends its session.
   Neither action revokes a website grant.

### Target the correct frame

Use the browser debugging connection the agent already controls. Workbench
opens no debugging port.

- **Chrome** — For a Chrome DevTools Protocol connection, find the `iframe`
  target whose URL is exactly
  `chrome-extension://<trusted-workbench-id>/extension/panel/index.html`.
  Use the browser's target list or the authorized local debugging endpoint's
  `/json/list`. Attach to that target with its `webSocketDebuggerUrl` or the
  client's equivalent. Run the check below with `Runtime.evaluate` using
  `awaitPromise: true` and `returnByValue: true`.
- **Firefox** — Use a debugger with access to extension views. Select the
  Workbench `devtools_panel` view at
  `moz-extension://<workbench-profile-uuid>/extension/panel/index.html`.
  The UUID belongs to the current profile. Workbench's permanent extension ID
  is `lightstreamer-workbench@imom39a`. The
  [Firefox test procedure](firefox-testing.md) uses Marionette in an isolated
  test profile.

Verify the extension identity. A page title alone cannot establish it. If more
than one panel is open, check each candidate's status against the intended
browser and inspected tab before using its tools.

### Read-only check

Evaluate this expression in the **Workbench panel frame**.

```js
(async () => {
  const tools = globalThis.lightstreamerWorkbench
  if (!tools) throw new Error("Select Use browser agent in this panel.")
  const sessions = await tools.callTool("list_panel_sessions")
  if (sessions.isError) throw new Error(sessions.structuredContent.error.message)
  const [{ panelSessionId }] = sessions.structuredContent.items
  const status = await tools.callTool("get_status", { panelSessionId })
  if (status.isError) throw new Error(status.structuredContent.error.message)
  return status.structuredContent
})()
```

Use `await globalThis.lightstreamerWorkbench.listTools()` for tool schemas.
Check `get_status.capabilities` before use. Each `callTool` takes a name and
JSON arguments. Panel and background calls also accept an optional
`AbortSignal`. Replies include `content` and `structuredContent`. On failure
check `isError` and `structuredContent.error`. See the [read contract](agent-reads.md)
for bounded queries. If a debugger runs one command at a time, start
concurrent operations in the same evaluation before awaiting either
promise. Waiting for Evidence in one command can block a later command
that would produce it.

Panel and background tools also expose `instructions`, `readContract` and
`investigationPrompt(question)`.
