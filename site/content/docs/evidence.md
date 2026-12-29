To trace a value, select a Subscription in [Scope]({{site}}docs/workspace/#runtime-scope).

## Select and search

| Control | Purpose |
| --- | --- |
| **Scope** | Choose the runtime object. |
| **Filter** | Narrow events by item, key or other criteria. |
| **Find** | Move between matches without changing Filter. |
| **Selection** | Keep an event open in Context. |

If a Filter hides your selection, **Reveal selected Evidence** removes the blocking criteria when possible. **Clear selection** keeps the Filter.

## Read a row

**Op** stays pinned as you scroll across **Key / item** and **Data**. Open **Codes** for all operations.

- `U` marks an Item Update. `S` marks snapshot activity.
- **LOCAL** identifies a Local Injected Update.
- `R` marks runtime activity and `W` marks Workbench activity.

**Readable** formats JSON strings and labels them **JSON string**. Choose **Raw fields** to check captured types. For truncated previews, select the row to inspect its fields, identity, time, source and phase in **Context**.

## Live and Frozen

**Freeze Evidence** holds the current view. Use **Oldest**, **Older**, **Newer** and **Newest** to navigate. **Follow Live** returns to new matches. Capture and rolling retention continue throughout.

## Retained history

Each panel or website session has its own temporary Event History. Compare captured, retained and visible counts under **More actions → History and privacy details**.

| Storage | Record limit | Size limit |
| --- | --- | --- |
| IndexedDB | 100,000 | 256 MiB |
| Memory fallback | 25,000 | 128 MiB |

At either limit, Workbench removes the oldest records and keeps capturing. Repeated IndexedDB failures switch the session to memory. Check **Notifications** for the cause. Memory fallback alone leaves Coverage unchanged.

Check three things before investigating a missing update.

- **Coverage** describes what Workbench could observe.
- The **Retained Range** shows which accepted events remain available through the **Committed Evidence Boundary**.
- An **Evidence Gap** marks activity Workbench couldn't store. Later events can still appear. Routine removal of old records creates no gap.

**Clear retained Evidence…** requires confirmation and clears the whole panel history regardless of Scope or Filter. See [storage and cleanup]({{site}}docs/export-and-privacy/#temporary-storage) or [Event History architecture]({{github}}/blob/main/docs/ARCHITECTURE.md#event-history-architecture).

## Client Messages

Find a submission (`M+`) and its listener outcome, if available. **RUNTIME** identifies application sends and **WORKBENCH** identifies Server Injection. [Processed]({{site}}docs/server-injection/#read-the-outcome) confirms handling by Lightstreamer. Verify downstream effects separately.
