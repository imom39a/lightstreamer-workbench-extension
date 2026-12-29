Trace one COMMAND key. `ADD` creates a row, `UPDATE` changes it and `DELETE` removes it. A later `ADD` starts a new lifecycle.

## Investigate a keyed lifecycle

1. Select the COMMAND Subscription, item or listener in **Scope**.
2. Filter **Ordered Evidence** by item and key. Different items can share a key.
3. Read updates in retained order. Look for `ADD` and `DELETE` beside `U`. Select a row to check its command, changed fields, source and observation path in **Context**.
4. Separate snapshot (`S`) from live updates. Check for **LOCAL** injections.
5. Review **Notifications** for missing keys, duplicate operations, lost updates and limits on Coverage or snapshots.

If the first visible operation is an `UPDATE`, the `ADD` may predate Capture or have expired from [retained history]({{site}}docs/evidence/#retained-history).

## Internal state services

Workbench derives two views from committed Evidence for each Subscription.

- **Observed Server COMMAND State** uses captured Server Updates only.
- **Local Effective COMMAND State** also includes successful Local Injected Updates once their Evidence is committed. Workbench uses it to validate Drafts, prepare Scenarios and evaluate COMMAND Checkpoints.

Incomplete snapshots and Evidence Gaps limit these diagnostics. The server application remains authoritative.

## Snapshot behavior

A COMMAND snapshot contains `ADD` operations for active keys. `EOS` marks the end of the item's snapshot. Check second-level Subscriptions separately.

To reproduce the sequence, [build a Local Injection Scenario]({{site}}docs/local-injection/#test-a-sequence).

## Search across Subscriptions with an agent

With Workbench 2.3.0 and companion 0.3.0, [start a website session]({{site}}docs/agent-access/#check-the-connection) or [share the panel for reading]({{site}}docs/agent-access/#share-an-existing-panel). Try this request.

> Search current Observed Server COMMAND rows across the page for payload.status equal to pending. Show payload.id, the exact Subscription, item and key. Report any uncertain fields or gaps. Do not change anything.

Use `query_command_rows` with `within:"page"`, a literal case-sensitive `keyContains` or `fieldPredicates`. Filters apply together before paging. For a known item, use its `subscription` and `itemPosition` instead. Each match identifies the exact target. An empty result cannot prove absence on the server.

To compare one row over time, ask the agent to save selected fields with `query_command_state` and `snapshot:true`. After the action, pass the returned `snapshotId` as `compareTo` with the same target, projection and fields. This comparison is separate from the server snapshot above. [See agent examples]({{github}}/blob/main/docs/agent-reads.md#command-and-evidence-shortcuts).
