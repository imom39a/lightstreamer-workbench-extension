## Workbench 2.3.0 and MCP companion 0.3.0

**December 29, 2026.** Workbench 2.3.0 was submitted for review to the [Chrome Web Store]({{store}}) and [Mozilla Add-ons for desktop Firefox](https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/). Both stores offered 2.2.0 at submission. Check the version installed in your browser. **Keep Workbench 2.2.0 with [companion 0.2.0]({{site}}docs/agent-access/#workbench-220)** while your store offers 2.2.0.

### What changed

- [Find live COMMAND rows]({{site}}docs/command-state/#search-across-subscriptions-with-an-agent) across Subscriptions with key fragments and typed field filters. Select nested JSON values or go directly from a Subscription ID and item position to a key.
- Compare selected fields before and after an action. Compact results keep the observation boundary and field certainty. [Evidence queries]({{github}}/blob/main/docs/agent-reads.md#command-and-evidence-shortcuts) can also select nested scalars.
- [Prepare a Local Injection patch]({{site}}docs/local-injection/#test-a-command-row-with-an-agent) only when the row or expected fields still match. Check for later server writes and verify whether an observed value stays stable.
- [Share panel history]({{site}}docs/agent-access/#share-an-existing-panel) from the toolbar for read-only investigation. This can expose retained Evidence from earlier websites. Website permission alone keeps the panel private. Each agent-prepared [Client Message]({{site}}docs/server-injection/#review-an-agent-request) still needs your approval.
- Run [doctor]({{site}}docs/agent-access/#connection-diagnostics) to check Native Messaging registration, versions and the browser connection without starting Capture.

### Upgrade together

[Companion 0.3.0 is on npm](https://www.npmjs.com/package/lightstreamer-workbench-agent/v/0.3.0) and includes the updated [agent skill]({{github}}/tree/main/.agents/skills/lightstreamer-workbench). Once you have Workbench 2.3.0, run setup with Node.js 22.12.0 or later.

{{browser-commands}}

Replace the Workbench entry in [your agent]({{site}}docs/agent-access/#choose-your-agent), reconnect and check website access in the toolbar.

## Workbench 2.2.0 and MCP companion 0.2.0

**December 29, 2026.** Workbench 2.2.0 is available from the [Chrome Web Store]({{store}}) and [Mozilla Add-ons for desktop Firefox](https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/). Firefox was published on December 28.

The [Node companion]({{site}}docs/agent-access/) is available on [npm](https://www.npmjs.com/package/lightstreamer-workbench-agent/v/0.2.0). [Use the 2.2.0 setup commands]({{site}}docs/agent-access/#workbench-220).

[Connect your agent]({{site}}docs/agent-access/#choose-your-agent) and allow previously approved websites again from the toolbar. The new `nativeMessaging` permission lets the browser communicate with the local companion. Other programs running as your user can access allowed websites. Revoke the last grant to disconnect the companion.

Agents can start website sessions with DevTools closed. The DevTools panel has separate history.

## Extension 2.1.0 — browser agent access

Mozilla [published Firefox 2.1.0](https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/)
on December 24, 2026. On that date, Chrome 2.1.0 was under review and
the Chrome Web Store offered 2.0.11.

Workbench 2.1.0 added direct access for trusted browser agents. A person
can authorize a website from the toolbar. The agent needs access to the
Workbench context in the same browser profile. See the
[direct browser guide]({{github}}/blob/main/docs/browser-agent-advanced.md).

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

Version 2.1.0 removed the previous local server connection. The earlier
0.1.8 companion worked with Workbench 2.0.11. Neither that companion nor
the new Native Messaging companion connects to 2.1.0.
Server Injection still requires approval of each exact Client Message.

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
