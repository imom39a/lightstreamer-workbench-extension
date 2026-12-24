# Local Injection and Scenarios

## One Item Update

1. Capture the baseline app observation and Workbench committed Evidence boundary.
2. Validate the source-grounded candidate with `validate_agent_candidate`,
   using `{pageEpoch, draft: {evidence}}` (or an explicit `scopeId`/document).
   Resolve target or value diagnostics before preparing it.
3. Call `prepare_local_injection` with the current `pageEpoch` and exactly one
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
5. Call `execute_local_injection` with that token and a fresh stable `requestId`.
6. Use `wait_for_operation` with the existing request id when advertised, or read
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
budget. A shared panel can also show its own Draft. A new panel cannot
display a website session's Draft. Stop if the full document is unavailable.

For a shared DevTools investigation, keep Workbench visible. Hiding it
pauses scheduling. Website sessions do not require an open panel. A changed listener set or an
interleaving Server Update can pause for drift: inspect the new Evidence before
deliberately using `re-review`. Partial delivery, unknown delivery, unavailable
Evidence and retired targets stop progress. Do not bypass these states through
page globals, raw callbacks, direct WebSocket writes or an automatic new Run.

Scenario checkpoints concern Workbench facts; application DOM assertions belong
to the browser tool. These tools do not set arbitrary app state or server state.
