To trace a changed value, [open Workbench in DevTools]({{site}}docs/getting-started/#open-the-panel) before you reproduce the change. Workbench observes the connections and Subscriptions your application creates.

## Inspect Lightstreamer activity

1. Check **Capture** and **Coverage** at the top of the panel.
2. Reproduce the change. Choose **Freeze Evidence** if rows move too quickly. Capture continues.
3. In **Scope**, select the client, Session, Subscription or item. Start with **Inspected page** if you're unsure.
4. Use **Filter** to narrow events to an item or key. Use **Find** to locate a value without changing the Filter.
5. Select a row marked `U` in **Ordered Evidence**. Compare its fields in **Context** with the previous update for that item and key.
6. Open **Evidence metadata** to check the time and source. **LOCAL** marks a Local Injected Update.

Missing an update? Check [Coverage]({{site}}docs/troubleshooting/#no-lightstreamer-activity-appears) and [retained history]({{site}}docs/evidence/#retained-history).

## Keyboard essentials

- **Tab** and **Shift+Tab** move between controls.
- In Scope, use arrow keys to move and **Enter** or **Space** to select.
- In Evidence, use **↑** and **↓** to select rows and **Enter** to open Context.
- **Ctrl+F** (**⌘F** on Mac) searches scopes, Evidence or the active document, depending on focus.
- **Escape** closes the active control without injecting or clearing history.

Use the on-screen controls to inject, clear or export. Injection has no keyboard shortcut.

Next, [trace a COMMAND key]({{site}}docs/command-state/) or [test a changed value locally]({{site}}docs/local-injection/).
