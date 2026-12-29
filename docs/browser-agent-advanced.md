# Direct browser access for trusted agents

Use this reference only if your agent already has permission to debug the
browser and you want to use that connection. For Kiro and other local MCP
clients, follow the [Node companion guide](browser-agent.md). The companion
does not need any of the privileges described here.

In Workbench 2.2.0 and 2.3.0, website grants also apply to the Node companion
when installed. Local programs running as your user can use it.
A browser debugger can act outside Workbench. Revoking a website grant
does not remove those independent privileges. Only a person can
[allow a website](browser-agent.md#allow-a-website-once) or approve a
Client Message. In Workbench 2.3.0, only the user can
[share panel history](browser-agent.md#share-panel-history) from the toolbar.

## Connect through the Chrome application tab

Codex can connect when its existing Chrome DevTools Protocol (CDP) access
allows it to select and evaluate in an isolated execution context.
The Workbench grant does not enable browser debugging or identify Codex.
The agent needs to know the Workbench connection procedure.
The [repository skill](../.agents/skills/lightstreamer-workbench/references/direct-browser.md)
provides it. A browser connection limited to ordinary page interactions
cannot use this route. See [OpenAI's Developer mode guidance](https://learn.chatgpt.com/docs/browser?surface=app)
for permissions and administrator restrictions. Workbench opens no port.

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
the packaged page and isolated scripts in place. This can repair an
existing connection without a reload. If the upgrade reset your grant,
allow the site again from the toolbar. Repeat the read-only discovery steps
above. Check for a live session before starting a new one. Never replay a mutation after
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
starts on the same document return the same session. Check `list_sessions`
before starting. Pass `{ panelSessionId }` to `stop_session` only for a
website session you started. Leave an existing session running. Never
replay operations from an old session after a disconnect. Use the
application tab separately to check effects.

## Read shared panel history

Workbench 2.2.0 lists only website sessions through the companion and
the extension background. With Workbench 2.3.0, use the extension
background or companion 0.3.0 and ask the user to
[share the panel from the toolbar](browser-agent.md#share-panel-history).
Do not target a DevTools panel frame. Its header only shows status.

- The Chrome tab route is limited to the calling document's website session.
- The extension background and Node companion can list sessions across
  allowed tabs in this profile. `list_sessions` lists website sessions only.
  `list_panel_sessions` includes both website sessions (`permission: "local"`)
  and explicitly shared panel histories (`permission: "read"`).
- Match the tab ID, origin and permission. Verify the read ID with
  `get_status` before using it. Each share gets a new `panelSessionId`.
  Never use the read ID for Injection or `stop_session`. If sharing ends,
  discard that ID. Do not substitute the website session's separate history.

## Tool calls

Use `await globalThis.lightstreamerWorkbench.listTools()` for tool schemas.
Check `get_status.capabilities` before use. Each `callTool` takes a name and
JSON arguments. Background calls also accept an optional
`AbortSignal`. Replies include `content` and `structuredContent`. On failure
check `isError` and `structuredContent.error`. See the [read contract](agent-reads.md)
for bounded queries. If a debugger runs one command at a time, start
concurrent operations in the same evaluation before awaiting either
promise. Waiting for Evidence in one command can block a later command
that would produce it.

The background also exposes `instructions`, `readContract` and
`investigationPrompt(question)`.
