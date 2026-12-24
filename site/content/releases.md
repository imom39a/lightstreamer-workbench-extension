## Extension 2.1.0 — browser agent access

**[Firefox 2.1.0 is available](https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/).**
Mozilla published it on December 24, 2026. Chrome 2.1.0 is under review.
The Chrome Web Store still offers 2.0.11. To try 2.1.0 in Chrome before
approval, use the [source build]({{github}}/blob/main/CONTRIBUTING.md#load-the-extension-locally).

Workbench 2.1.0 connects to trusted agents through the browser. Open the
extension icon on your application, choose **Allow on this website**, then
ask your agent to start a session. DevTools can stay closed. The agent
needs access to the Workbench context in the same browser profile.
See the [browser agent guide]({{site}}docs/agent-access/) for setup and revocation.

If the agent loses its connection after you update Workbench in Chrome,
open the icon once on the existing tab. The agent can [reconnect without reloading the
page]({{site}}docs/agent-access/#reconnect-after-workbench-updates-in-chrome).
Try the [Basic Chat Demo walkthrough]({{site}}docs/agent-access/#try-the-basic-chat-demo)
to check local delivery without posting to the chat.

Workbench saves each website grant in extension storage until you revoke it.
The new `activeTab` and `scripting` permissions let Workbench send an approved
Client Message from the toolbar. In Chrome they also restore the connection
on the active tab after an update. Opening the toolbar does not grant agent
access. Persistent host access, Firefox data categories and usage analytics
stay unchanged.

The Chrome submission restores nine data categories listed in the
[privacy policy]({{site}}privacy/). They describe information that inspected
applications can contain. This disclosure update does not change what
Workbench collects.

This build removes the separate Workbench server. If your agent app starts
one, disable that entry when upgrading. Clients that can only connect to a
server cannot use this build. Server Injection still requires approval of
each exact Client Message.

## Earlier releases

These versions used the previous connection. The dates below record past
submissions and checks. See the [release archive](https://github.com/imom39a/lightstreamer-workbench-extension/releases)
for historical packages and checksums.

### Extension 2.0.11

Chrome received the submission on **November 30, 2026** and Mozilla on
**December 1, 2026**. This version follows listener callbacks that the
application replaces, instruments only official Lightstreamer Web Client
constructors and lowers page overhead while no panel is open. It keeps
Event History commits atomic with explicit Evidence Gaps and improves
panel reconnection.

### Extension 2.0.10

Both public store listings were checked on **November 30, 2026**. This
release clarified why the stores list sensitive data categories and how
local inspection, requested agent sharing and usage analytics differ.
See [Privacy]({{site}}privacy/#why-the-stores-list-sensitive-data).

### Extension 2.0.9

Both public store listings were checked on **November 3, 2026**. The
packages were submitted on **October 6, 2026** from the same reviewed source.

- Added regular desktop Firefox 140+ support on Windows, macOS and Linux.
- Preserved Capture, COMMAND Evidence, Local Injection, Scenarios, reviewed Server Injection and JSON and offline HTML exports across browsers.
- Added agent preparation of Client Messages with exact human approval and duplicate receipt recovery.
- Declared Firefox data sharing at installation. Optional analytics requires both native permission and the Workbench preference.

### Extension 2.0.8

Extension 2.0.8 simplified the workspace and improved captured-update Scenario composition.

- Search captured updates for the exact target through bounded pages, independently of the current investigation.
- Add selected batches explicitly to an ordered queue with one focused Source/Draft editor.
- Preserve focus and member reading positions through switching, Park/Resume, and Undo.
- Label MERGE and DISTINCT Steps as Item update and bound deleted COMMAND-key history in long sessions.

### Extension 2.0.7

Extension 2.0.7 fixes COMMAND Clear and exact whitespace-key handling, bounds historical bookkeeping, and releases discarded runtime objects. Selected Context preserves encoded JSON numbers and explains uncertain values and unverified JSON Patch basis. Repeated Server Injection correlations do not resend after receipt capacity is reached.

Chrome published 2.0.7 on **October 1, 2026**. Agent improvements included exact COMMAND key queries, receipt waits and cancellable reads.

### Extension 2.0.6

The Chrome Web Store listing was confirmed on **September 30, 2026**.
This release introduced bounded agent replies and pagination and removed
cached Evidence results from operational status.

### Extension 2.0.4

- Shows complete keys and readable JSON in the Evidence stream.
- Adds capture reliability and memory fallback improvements.
- Uses Off / Include / Exclude filter controls.
- Supports dark mode and forced colors.

### Extension 2.0.3

- Captures outbound Client Messages and their outcomes.
- Adds reviewed Server Injection.
- Adds optional usage analytics. See [Privacy]({{site}}privacy/) for data and controls.

### Extension 2.0.2

- Adds Local Injection Scenarios and Checkpoints.
- Adds Notifications for conditions and diagnostics.
- Improves Scope and Context.

### Extension 2.0.0

Introduces the shared Scope, Evidence, and Context workspace, Local Injection Drafts, and scoped exports.

Check `chrome://extensions` for your installed version. The [Chrome Web Store listing]({{store}}) shows the available Store release.
