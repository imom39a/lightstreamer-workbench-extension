## No Lightstreamer activity appears

Confirm the page uses the official Lightstreamer Web Client. Check **Capture** and **Coverage** in the session you are investigating.

- **Website session** — Ask the agent to [verify the tab and session]({{site}}docs/agent-access/#check-the-connection) and check for new activity. A page can display updates that arrived before Capture began. Opening DevTools creates a separate history.
- **DevTools panel** — Select Page Scope and clear the active Filter. If Coverage is limited, follow the displayed recovery action.

Missing Evidence does not prove that an event did not occur. Reloading ends a website session. Save any work before reloading to capture a missing client from startup.

## Extension context invalidated

After an extension update or reload, an open tab can still contain an old Workbench script.

1. In Chrome, ask the agent to refresh its list of isolated contexts and check each trusted Workbench context in the top frame. It should continue only if exactly one live context reports the intended authorized tab and origin.
2. If all contexts are invalid, open the **Lightstreamer Workbench** toolbar icon once on that tab. Codex can open it when supported. Chrome repairs the connection in place using the existing permission. No page reload or setup change is needed.
3. Ask the agent to [check the connection]({{site}}docs/agent-access/#check-the-connection) again. If the website needs permission, review the exact origin yourself before allowing it. Never repeat an Injection after a lost reply.

If the app started before you first installed Workbench, some existing clients may be missing. Save your work before reloading to capture them from startup. Reloading ends the current session.

For a disconnected DevTools panel, reopen DevTools. In Firefox, reload the inspected page to attach a fresh bridge.

For an unpacked build, keep Developer mode enabled in `chrome://extensions`.

Firefox temporary developer installs use `about:debugging#/runtime/this-firefox` and disappear when Firefox exits. Regular users should use the signed Mozilla Add-ons release.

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

Check the build, profile, exact origin and [browser connection]({{site}}docs/agent-access/#check-the-connection). Ordinary page access cannot discover the tools. Chrome needs access to the verified isolated Workbench context or extension background. Firefox needs privileged add-on background access. The optional skill explains the connection.

If the agent needs an open panel's history, choose **Agent access → Use browser agent** in that panel. The debugger must be able to select the panel frame. Website sessions have separate history.

## The interface differs from this guide

Check the installed version in `chrome://extensions` or Firefox `about:addons`. Compare it with [Release notes]({{site}}releases/).

If the problem continues, contact [Support]({{site}}support/). Remove private data before sharing a report.
