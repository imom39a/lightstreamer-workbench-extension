# Direct browser access verification

The [connection guide](../browser-agent.md) describes the current workflow.
The [agent decision](../adr/0016-panel-owned-agent-access.md) records its
permission boundaries.

## Browser-only verification

### Recovery without a page reload

In a disposable Chrome for Testing 151 profile, an extension reload left
the prior isolated context in the active page with an invalid runtime.
The previous build failed to find a live bridge when the toolbar opened.
With the repair, the [lifecycle check](../../tests/extension-ui/content-context-lifecycle.spec.ts)
found two matching contexts and one live response. It verified the same
document loader, unsaved form value, unchanged website permission, zero
automatically started sessions and no tool API in the page. A new session
captured 20 test updates exactly once and stopped successfully. The
ordinary page navigation check also passed.

A separate upgrade run used the local official Web Client fixture. It kept
the original page loader and client object across the extension replacement.
The first test script could select a retired Subscription immediately after
resubscribing. Workbench correctly blocked delivery to that target. After
waiting for topology sync and the new committed snapshot, the test matched
the active item and listener, delivered one Local Injection, verified one
rendered update and one Local Evidence record, then stopped the session.
Three consecutive runs passed.

### Codex on an already-open Chrome tab

Codex used its existing Chrome connection and the browser-only build on
the [Basic Chat Demo](https://demos.lightstreamer.com/ChatDemo/). DevTools
stayed closed. The test required no separate service, debugging change or
new website grant. After the extension update, the old isolated context
was still visible but invalid. Opening the Workbench icon once on that tab
restored the bridge. Of two matching top-frame contexts, exactly one
reported the authorized tab and origin. The tab, document loader and time
origin stayed the same.

The agent discovered 39 tools. Repeating `start_session` returned the same
session. A fresh discovery pass found the live context again. The demo
had no new traffic during the initial wait. Resubscribing to `chat_room`
through the application's Web Client produced three Server Updates from
the new snapshot. This redrew the chat and cleared two earlier local rows,
which the test restored with Local Injection.

One additional local test appeared exactly once in the chat and once in
Workbench as a Local record. There were no Evidence Gaps or rejections.
No Client Message or public chat post was sent. After `stop_session`,
the old session ID returned `ACCESS_REVOKED`, the website grant remained
and all three local rows were still visible.

### Connection and delivery

Disposable Chrome and Firefox profiles tested website authorization and
session start without DevTools or an extra tab. Both captured an official
client snapshot, delivered a Local Injection once, completed a Scenario
Checkpoint and blocked Server Injection until the exact Client Message was
approved. Both exercised stop, navigation, revocation and exact origins.
The fixture waits for the replacement subscription's server snapshot in
Workbench before looking up the live item. The application may render it
before Workbench commits the update.

Chrome for Testing 151 exercised the application tab and the extension
background. An isolated tab could not inspect another tab's session. After
65 seconds with the worker debugger detached, the active session still
responded. Firefox 161.0.1 retained active Capture for 65 seconds with the
popup closed and restored only the grant after idle suspension.

The full Chrome fixture run passed 16 browser tests. The separate opt-in
100,000-record retention run was skipped. The fixture now uses the page's
origin so parallel installations can use independent ports. The Firefox
panel run also verified JSON and offline HTML exports.

The installed DevTools checks also verify an absent API before opt-in,
the exact inspected page, retained Evidence and revocation. These fixture
and panel checks use browser automation.

## Earlier dual-connection verification

The following historical results cover the transition to browser access.
The old automatic connection and pairing options have since been removed.

## Browser checks on macOS

- `npm run agent:test:extension` exercised an unpacked Chrome extension.
  The direct path held the set of page targets constant, selected the exact
  inspected page, queried retained Evidence and rejected a stale handle after
  Off. The packaged stdio companion then connected, restarted and disconnected.
- `npm run fixture:test:browser` exercised the official Lightstreamer Web Client.
  Direct calls read Evidence, used a captured update to edit a Draft, delivered
  it once, checked the application DOM, ran ordered Scenario steps and checked
  COMMAND state. Server Injection was blocked before the fixture review click,
  sent once after approval and returned the same receipt on recovery.
- `LSEW_FIREFOX_EXTENSION_ONLY=1 npm run test:firefox` verified direct access,
  unchanged tab identities and activation, a retained Evidence query, Off and
  reconnection via stdio in Firefox 161.0.1. A separate 65-second idle run
  verified that the direct connection survived a Firefox background restart.
- A separate Firefox run used the direct API with the same official-client
  assertions. Marionette processes commands sequentially, so the harness
  started the Evidence wait in the panel before submitting the matching
  injection. The wait matched. One Local Injection, two Scenario steps and
  one reviewed Client Message moved the app update count from one to five.
  Both exports and panel history cleanup passed.
- Both browsers kept the API out of the inspected application. The Chrome
  example from the guide also ran against the built extension.

## UI checks

The full UI run passed 431 cases during development. After switching to the
in-panel design, the final focused run used
`LSEW_UI_PORT=4189 npm run test:ui -- tests/ui/agent-access.spec.ts --output .scratch/direct-qa/inpanel --reporter=list`.
All 53 cases passed. Coverage included compact 563×700, normal 900×700,
shallow 900×320, wide 1440×900 and the dock transition widths. The setup
tests check keyboard activation, focus after switching, return to the header,
forced colors, overflow and serious or critical axe violations.

An independent review found the original wording could imply that local
processes retained access while Off. The revised disclosure ties that access
to a connected companion. Review of the final 12 direct-access captures and
13 comparisons against the original UI passed. Focus, reachability, and
the connection state remained clear. The help and resources comparison
(`LSEW_VISUAL_BASELINE_REF=3ab9c97 npm run test:ui:visual -- --grep help-resources`)
showed zero pixel change in all three maintained adjacent layouts. No visual
baseline was changed.

## Toolbar authorization and independent sessions

This second Material UI change adds a toolbar popup. On macOS, disposable
Chrome for Testing 151.0.7922.71 and Firefox 161.0.1 profiles exercised
the installed action using browser input. No Workbench panel, additional
application tab or MCP companion ran during these tests.

- Opening and closing the popup granted nothing. The tools rejected a
  start before approval, accepted the displayed origin after approval and
  rejected an alternate port. The page had no agent API.
- Repeated starts reused the session. Live Evidence and the ON badge
  appeared. Stopping via the API or toolbar ended the session. A subsequent
  session started empty. Reload, navigation and revocation invalidated
  old session IDs. Only the origin permission survived a background restart.
- The official Web Client fixture received a Local Injected Update and a
  Scenario Step once each, including repeated request IDs. The correlated
  Evidence Checkpoint passed. Discard made a Client Message unsendable.
  A second message required toolbar approval. Delivery produced a single
  application change and recovery returned the original processed receipt.
- The idle tests waited 65 seconds without the popup. Chrome detached the
  debugger from the service worker during the wait. Both browsers observed
  new Evidence in the original session. Firefox also suspended the inactive
  background and woke it without a new view or panel.
- Isolated popup QA covered permission, review and failure states. Across
  90 combinations, widths of 320, 388, 563, 900 and 1440 pixels included
  short heights and forced colors. No horizontal document overflow or
  serious or critical axe violation was observed. Keyboard focus, delayed
  polls, duplicate clicks and confirmation cancellation were checked.
  Independent review found no material issues. The native Chrome popup
  measured 388 pixels wide. Long messages scrolled vertically.

For a local repeat, use the browser binaries and prerequisites from
[Contributing](../../CONTRIBUTING.md) and [Firefox testing](../firefox-testing.md).
The Chrome command builds an isolated unpacked extension. The Firefox
command expects an analytics-disabled build in `dist-firefox`.

```sh
LSEW_ANALYTICS_DISABLED=1 npm run build:firefox
npm run fixture:start
npm run agent:test:chrome-site -- --official
npm run agent:test:firefox-site -- --official
npm run fixture:stop
npm run agent:test:chrome-site -- --idle
npm run agent:test:firefox-site -- --idle
```

Omit both flags for the short lifecycle checks without a fixture server.

### Idle popup follow-up

A separate headless Chrome 151 run could still query and stop an active
session after 65 seconds, but CDP returned a blank target when asked to
reopen the toolbar at that point. The same timeout occurred with an
independent minimal extension containing only a static popup and an idle
background. Chrome for Testing 160.0.8195.19 reopened Workbench and stopped
the same session through the actual toolbar after the identical wait.
This comparison does not establish behavior in a visible Chrome 151 window.

## Codex through the Chrome application tab

### Full extension in the connected Chrome profile

The full unpacked Workbench 2.0.11 build matched a fresh analytics-disabled
build. Codex used its existing Chrome tab connection to select the verified
Workbench isolated context on the local official-client fixture. DevTools
stayed closed. No debugging settings changed and no Workbench MCP companion
ran during this test.

Before the toolbar grant, discovery returned zero tabs and zero sessions.
The user selected **Allow on this website**. Without reloading the page,
Codex then found the one intended tab, 39 tools and no active session.
`start_session` created a session and `get_status` matched the tab and path.
Repeating the start returned the same session ID.

Resubscribing the fixture's official client once raised its rendered update
count from one to two. Workbench captured one fresh server snapshot through
the listener on `scenario.mutate-reinject`. The COMMAND ADD for
`fixture-message.TICKER` matched the rendered model. Capture reported zero
Evidence Gaps. No Injection was needed. After `stop_session`, discovery
returned zero sessions, the toolbar still showed the website as allowed,
and the old session ID returned `ACCESS_REVOKED`.

### Restricted prototype and automated comparisons

The connected Codex Chrome integration allowed tab-scoped Runtime and Page
commands. It denied browser-wide target discovery and service worker access.
No browser debugging setting was changed. With the user's permission, a
temporary unpacked build in the connected profile matched one disposable
loopback document. It substituted one in-memory test grant for the toolbar
and exposed only discovery, start, status, Evidence query and stop.

Codex matched the verified extension origin and top frame in Chrome's
isolated execution contexts. A repeated start returned the same session.
The Evidence query returned one matching synthetic Item Update. Ordinary
page JavaScript could not see the API. Other tab IDs and origins were
rejected. A second same-origin test tab was discoverable through buffered
events without another reload. It saw only itself and could not query the
first session. Stop invalidated the old handle. The temporary extension
was removed, its absence verified, both fixture tabs closed and the
server stopped. No Workbench MCP companion or DevTools panel participated.

Separately, `npm run agent:test:chrome-site` used the full source build and
the real toolbar in a disposable Chrome for Testing profile. It exercised
empty discovery before consent and after revocation, catalog parity,
cross-tab denial, navigation and waking a stopped worker from the isolated
script. The `--official` run exercised the official-client flow above in
both the background and isolated context. With `--official --idle`, the
isolated tab returned the same session's status after 65 seconds without
a worker debugger attached. The automation harness uses its own debugging
connection to drive the browser and popup.

Firefox 161.0.1 passed the official-client flow through its existing
background view in a disposable profile. The original application launch
timed out waiting for Marionette, so the test used a temporary copy of the
same installed Firefox application. No Codex-to-Firefox tab connection
was tested.

The existing DevTools integration suite also exercised the official-client
Message Recipe. Its test now waits for the selected Client to make **Author
Client Message** available, as the other Server Injection journey already
did. The compact panel journey and the Message Recipe passed on rerun.
