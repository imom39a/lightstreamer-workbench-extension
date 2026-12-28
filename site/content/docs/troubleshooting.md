## No Lightstreamer activity appears

Confirm the page uses the official Lightstreamer Web Client. Check **Capture** and **Coverage** in the session you are investigating.

- **Website session** — Ask the agent to [verify the tab and session]({{site}}docs/agent-access/#check-the-connection) and check for new activity. A page can display updates that arrived before Capture began. Opening DevTools creates a separate history.
- **DevTools panel** — Select Page Scope and clear the active Filter. If Coverage is limited, follow the displayed recovery action.

Missing Evidence does not prove that an event did not occur. Reloading ends a website session. Save any work before reloading to capture a missing client from startup.

## Extension context invalidated

After an extension update or reload, an open tab can still contain an old Workbench script.

1. In Chrome, open the Workbench icon on the affected tab. This can restore the connection without reloading the page.
2. Review the displayed origin. If permission is missing, choose **Allow on this website** only if you trust the site.
3. Ask the agent to [check the connection]({{site}}docs/agent-access/#check-the-connection) again. Never repeat an Injection after a lost reply.

If the app started before you first installed Workbench, some existing clients may be missing. Save your work before reloading to capture them from startup. Reloading ends the current session.

For a disconnected DevTools panel, reopen DevTools. In Firefox, reload the inspected page to attach a fresh bridge.

For an unpacked build, keep Developer mode enabled in `chrome://extensions`.

Firefox temporary developer installs use `about:debugging#/runtime/this-firefox` and disappear when Firefox exits. For the source companion, load the matching temporary add-on again after a restart.

## Older Evidence is missing

History has rolling limits. At capacity, Workbench removes the oldest Evidence while Capture continues. Export the records you need before they expire.

Check the retained range and Evidence Gaps before drawing conclusions. See [retained history]({{site}}docs/evidence/#retained-history).

## History uses memory

IndexedDB can be unavailable at startup or fail during capture. Workbench uses the smaller memory capacity for the rest of that Panel Session.

Check Notifications for the cause. Restore IndexedDB before opening a new panel. The new panel starts empty. Memory storage does not reduce Coverage by itself.

## Local Injection is unavailable

1. Select a live target Subscription.
2. Select compatible Item Update Evidence.
3. Close a protected Draft or Scenario that owns a different target.

Retired objects remain available for inspection but cannot receive Local Injection.

## An agent cannot find Workbench

- **No Workbench tools** — Check that the [extension and companion]({{site}}docs/agent-access/#set-up-once) match. Verify the printed server entry in your agent settings. In Claude Code, Codex or Kiro CLI, run `/mcp` to check the server.
- **Node companion unavailable. Check setup and reopen this popup.** — Check the browser, Node path, account and installation ID. Repeat setup for this browser and reopen the toolbar popup. Check with your administrator if policy blocks Native Messaging.
- **No connected Workbench host** — Open the Workbench icon on your tab. The extension connects to the host only while at least one site is allowed. A list of MCP tools in your agent only confirms that the local server is running.
- **Empty tab list** — Use one browser profile with website permission. Check the exact origin. Allow previously approved websites again after upgrading to 2.2.0.
- **Allowed** — Permission is in place. Ask the agent to [start a session]({{site}}docs/agent-access/#check-the-connection). The badge shows **ON** during Capture.

To share a DevTools panel's separate history, use [advanced browser access]({{site}}docs/agent-access/#share-an-existing-panel).

## The interface differs from this guide

Check the installed version in `chrome://extensions` or Firefox `about:addons`. Compare it with [Release notes]({{site}}releases/).

If the problem continues, contact [Support]({{site}}support/). Remove private data before sharing a report.
