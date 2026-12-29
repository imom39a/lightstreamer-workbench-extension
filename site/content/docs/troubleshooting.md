Start with the symptom you see. If an Injection lost its reply, check the original receipt before doing anything else. Never repeat an Injection with an unknown outcome.

## An agent cannot find Workbench

Check the connection in order. The agent can list MCP tools before the browser connects.

### Setup fails or the agent has no tools

1. Check the extension version in `chrome://extensions`, `edge://extensions` or Firefox `about:addons`. Pair 2.3.0 with companion 0.3.0. If the store still offers 2.2.0, [keep companion 0.2.0]({{site}}docs/agent-access/#workbench-220).
2. Run `node --version` in a terminal. Use Node.js 22.12.0 or later.
3. Check the [setup command for your browser]({{site}}docs/agent-access/#set-up-once). If npm cannot find your version, run `npm config get registry`. Ask your administrator whether that registry offers the version.
4. For JSON clients, compare the saved settings with the printed entry. For an `npx` command, check that it runs `mcp` with the same package version and browser you used for setup. Replace obsolete entries.
5. Reconnect the server. In Claude Code, Codex or Kiro CLI, check `/mcp`.

### Check the browser connection

Use [doctor]({{site}}docs/agent-access/#connection-diagnostics) with companion 0.3.0. Choose the browser you set up. For Chrome, run this command.

```sh
npx --yes lightstreamer-workbench-agent@0.3.0 doctor --browser chrome
```

Replace `chrome` with `firefox` or `edge` as needed. In Windows PowerShell use `npx.cmd`. Check `next` for the recommended action. A matched installation with zero authorized tabs still needs an open, allowed application tab. The check does not start Capture.

### The popup says Node companion unavailable

Run setup under the same user account as your browser and agent. If Node moved, repeat setup and update the saved command. For unpacked Chrome or Edge, verify the installed ID in `chrome://extensions` or `edge://extensions`.

Reopen the Workbench icon on the application tab. Look for **Node companion connected.** If your organization blocks Native Messaging, contact your administrator.

### The agent reports No connected Workbench host

Open the Workbench icon in the intended profile. The browser connects to the host only while at least one website is allowed. If you upgraded to 2.2.0, [allow the website again]({{site}}docs/agent-access/#allow-a-website).

### The agent cannot find my tab

Use a regular window. Check the website's scheme, hostname and port against the saved permission. Keep only one browser profile connected to the companion. Ask the agent to run `list_authorized_tabs` again.

**Allowed** means permission is saved. Ask the agent to [start a session]({{site}}docs/agent-access/#check-the-connection). The badge shows **ON** during the session.

## No Lightstreamer activity appears

Check that the application uses the official Lightstreamer Web Client. Start Capture before the action you want to inspect.

- **DevTools panel** — Select the page in **Scope**. Clear the active **Filter**. Check **Capture** and **Coverage**. For limited Coverage, follow the recovery action in the panel.
- **Website session** — Ask the agent to check the tab and Coverage with `get_status`. The DevTools panel has separate history.

A page can still display a value from before Capture started. Wait for a new Item Update.

## Extension context invalidated

After an extension update, an open tab may still have the previous script. In Chrome, open the Workbench icon on that tab. This can restore the connection without a reload. Check the website grant and ask the agent to reconnect.

For a disconnected panel, reopen DevTools. In Firefox, you may need to reload the page. Save your work first. Reloading ends a website session. Start a new session on the new document.

## Older Evidence is missing

Check the [retained range and Evidence Gaps]({{site}}docs/evidence/#retained-history). At capacity, Workbench removes the oldest records while Capture continues. Each new session starts empty. [Export needed Evidence]({{site}}docs/export-and-privacy/#export-evidence) before it expires.

## History uses memory

Check **Notifications** for an IndexedDB error. Memory storage has a smaller capacity. Coverage can still be useful. Restore IndexedDB access before starting a new session.

## Local Injection is unavailable

Choose a live Subscription and a compatible Item Update. Check whether an open Draft or Scenario has a different target. Review any pending edits before closing it. Retired Subscriptions remain visible for inspection. Only live targets can receive a [Local Injection]({{site}}docs/local-injection/).

## Still need help?

Compare your installed version with the [release notes]({{site}}releases/). If the problem continues, [send a report without private data]({{site}}support/#report-a-bug).
