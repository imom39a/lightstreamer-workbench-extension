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
