# Local Injection and Scenarios

Use a verified website session with `permission: "local"`. A shared panel
is read-only. Its Evidence identities belong to a different history.

## COMMAND row patch

With Workbench 2.3.0 and companion 0.3.0, check the live tool schema for
`key` and `patch` on `prepare_local_injection`. With npm 0.2.0 use the
[complete Draft workflow](#one-item-update) below.

For a known current row, skip fetching and copying its values. Verify the
unambiguous live COMMAND item Scope and exact key. If you used the
[direct Subscription lookup](query-planning.md#command-and-json-queries)
in this session, reuse the returned item `target.scopeId`. Replace example IDs
with fresh request IDs for each new experiment. Capture the baseline
application observation. Call `prepare_local_injection` without `evidence`
or `document`.

```json
{"panelSessionId":"<website-session>","pageEpoch":"<epoch>","scopeId":"<item-scope>","key":"batch-7","patch":{"payload":{"status":"ready"}},"ifMatches":[{"field":"payload","path":["status"],"op":"eq","value":"pending"}],"requestId":"prep"}
```

Here the change requires `payload.status` to still equal `"pending"`.
Keep conditions that matter to the user's request. `ifMatches` requires
all conditions to be true with exact types. With `ifRow` pass
`{"intervalId":"<interval>","sequence":42}` using the local-effective
row's `presence.provenance.sequence` and `boundary.intervalId` from a
compact read. In full mode use the row's `presence.provenance.evidence`.
The global boundary sequence may refer to another key.

Workbench prepares an UPDATE Draft from the latest `local-effective` row.
Every declared data field (1–32) needs a concrete projected value.
Protected credential data blocks preparation. Patch declared data fields
only. Object patches merge into encoded JSON objects. Nested `null` removes
a property, arrays replace arrays and a top-level field set to `null`
retains its name with explicit null.

Review the complete Draft, target, readiness and diagnostics. A
scope-authored patch can return encoded JSON text in a declared field.
Decode it once for review. Preserve the prepared token unchanged. Execute only
the authorized change. Give `execute_local_injection` a fresh execution ID.

```json
{"panelSessionId":"<website-session>","token":"<reviewed-token>","requestId":"deliver"}
```

If execution explicitly rejects a stale row before delivery, use
`abort_agent_document` with the current token. Prepare a new patch with a
fresh ID and review again. Never repeat an uncertain delivery. Check
`get_operation` with the execution ID (`deliver` here). Its `rowStatus`
can report a later server write or removal, sequence and affected patch
fields when verifiable. Treat `inconclusive` or `unavailable` as unknown.
A later write may have the same value. Local Injection does not pin a row.
Check the application separately.

### Verify and recover

Use `wait_for_operation` once with the execution ID to verify a patched
scalar. Choose a stability window shorter than the overall deadline.

```json
{"panelSessionId":"<website-session>","requestId":"deliver","expect":{"field":"payload.status","equals":"ready","stableForMs":1000},"timeoutMs":10000}
```

`COMPLETE` describes the receipt. Inspect `verification.status` separately.
`STABLE` covers the local projection through the window. `MISMATCH` means
the injected value differed. `REVERTED` identifies a later divergence,
even one followed by restoration. Report `source` and `sequence` when
available. Treat `INCONCLUSIVE` and `TIMED_OUT` as unknown. A repeat
read can use the same execution ID. Never repeat the effect.

Inspect `error.recovery.action` on failure. `review-row` means the
condition failed before preparation. `abort-and-review` means this
execution was blocked before delivery. Recheck the user's intent before
preparing a replacement. `thisCallDelivered:false` applies only to that
call. If delivery is uncertain, `check-receipt` with `get_operation`.
For a lost preparation reply, `check-document` with `recover_agent_document`.
Keep the original request ID in both cases.

## One Item Update

1. Capture the baseline app observation and Workbench committed Evidence boundary.
2. Validate the source-grounded candidate with `validate_agent_candidate`,
   using `{pageEpoch, draft: {evidence}}` (or an explicit `scopeId`/document).
   Resolve target or value diagnostics before preparing it.
3. Call `prepare_local_injection` with a fresh `requestId`, current `pageEpoch` and exactly one
   `evidence` identity or `scopeId`. For captured Evidence, omit `document` first:
   preparation copies the complete editable template. `get_scope.localInjection`
   being unavailable does not rule out Evidence-based preparation; follow its
   `recovery` route to a retained update or exact current item and check diagnostics.
4. Inspect the returned anchor, `draft.document`, `draft.documentContract` and
   validation. Preserve every `requiredFields` entry, including unchanged values.
   In COMMAND mode, the listed `mirroredFields` mirror top-level command/key.
   `jsonStringFields` identifies wire-encoded JSON: edit those fields as objects
   or arrays in the expanded document; Workbench serializes them for delivery.
   Change only values needed by the experiment. Send the complete edited object
   or JSON text through `update_agent_document` with the current token, and use
   its replacement token. Continue only when `ready:true` and diagnostics allow
   the intended delivery. Human edits invalidate the agent's prepared version.
5. Call `execute_local_injection` with that token and a fresh stable `requestId`
   distinct from the preparation ID.
6. Use `wait_for_operation` with the execution ID when advertised, or read
   its receipt with `get_operation`. Inspect the settled outcome; a bounded wait
   timeout leaves the current receipt pending. Repeating the same request id
   retrieves the operation and must not create another delivery. Partial, failed,
   blocked and unknown outcomes require diagnosis. A new request id is a new
   deliberate experiment, never a transport retry.
7. Verify corresponding Local Evidence and the concrete app behavior separately.
   `DELIVERED LOCALLY` with unretained Evidence is not an Evidence-backed success.
8. `finish_agent_document` closes only an unchanged, completed agent-owned document.
   Existing human Drafts are protected; conflicts require resolution in Workbench.

For example, a captured four-field schema might produce this expanded document:

```json
{
  "command": "UPDATE",
  "key": "<exact-observed-key>",
  "isSnapshot": false,
  "fields": {
    "key": "<exact-observed-key>",
    "command": "UPDATE",
    "modelId": "<observed-model-id>",
    "modelValues": { "seat": null, "status": "confirmed" }
  }
}
```

This illustrates the editing format, not an application contract. Use the
prepared template's actual key, declared fields and complete `modelValues`;
replace placeholders and preserve unrelated properties. The application's
code determines whether nulling a seat represents removal. Ordinary Lightstreamer
fields remain strings or null; only fields marked as encoded JSON use containers.

## Ordered reproduction

Call `validate_agent_candidate` with the current `pageEpoch` and the explicit
ordered `members` first. Resolve candidate diagnostics, then use `prepare_scenario`
with the same plan (1–100 Steps, up to 200 members) on the same exact target.
Each Step has an Evidence source or Scope, optional JSON document and `delayMs`.
Steps and Checkpoints retain their chosen ids. Review validates COMMAND Steps in
their planned order, so an UPDATE can follow a planned ADD. Inspect validation
and the returned immutable Run before executing.
Use `update_agent_document` with `stepId` to correct an unexecuted Step.

Use `control_scenario` with exact `runId`, action and a fresh `requestId` for
each new deliberate command. After a timeout, call `get_operation` with the
original request id for its receipt and `get_scenario_trace` for progress.
Repeating the identical control with the same id returns its original receipt;
never use a new id to retry a lost reply. An unknown operation after remount
cannot establish non-delivery and stops further dispatch until resolved.
`step` is useful for observing the app after each update; `play` runs frozen
relative delays. `pause` prevents the next dispatch, and `stop` ends scheduling.
Neither rolls back an update already delivered. Query `get_scenario_trace` for
per-Step outcomes and Evidence references.
Continue with `nextOffset` when the returned Step/trace page is incomplete.
If a preview is omitted, use `recover_agent_document` with a larger supported
budget. Opening a DevTools panel cannot
display a website session's Draft. Stop if the full document is unavailable.

Website sessions do not require an open panel. A changed listener set or an
interleaving Server Update can pause for drift: inspect the new Evidence before
deliberately using `re-review`. Partial delivery, unknown delivery, unavailable
Evidence and retired targets stop progress. Do not bypass these states through
page globals, raw callbacks, direct WebSocket writes or an automatic new Run.

Scenario checkpoints concern Workbench facts; application DOM assertions belong
to the browser tool. These tools do not set arbitrary app state or server state.
