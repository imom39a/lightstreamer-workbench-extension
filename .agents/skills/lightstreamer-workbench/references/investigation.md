# Evidence-guided investigation

Use this workflow when the question depends on a sequence of Lightstreamer
updates or when an ordered Scenario is a useful reproduction. First check
`get_status.capabilities` for the tools available in this session.
For unfamiliar data sources and choosing queries from a user question, start
with [query-planning.md](query-planning.md).

## Discover, inspect and validate

Read-contract version 2 shares Scope, typed `where` filters and stable `at` read
points across records and summaries. `where` supports `kind`, `mode`, `key`,
`operation`, `phase` and `provenance`: arrays are OR within one facet, AND across
facets. For other canonical facets use advanced `filter.criteria` instead of
`where`. Use exact declared field names in `fields` and `fieldPredicates`.
For encoded JSON, check [nested selection and fallback](query-planning.md#command-and-json-queries).

### Known item example

For historical UPDATE counts by key and the first example on one known
COMMAND item, use these calls after connection. Supply `panelSessionId` on
each call. Replace placeholders with verified names and results. Check the
item label and ancestry before using its Scope. If ambiguous, narrow by
`parentScopeId` or ask which item is intended.

```json
[
  ["search_scope", {"text":"<item>","kind":"item"}],
  ["summarize_evidence", {"scopeId":"<scope>","where":{"kind":["ITEM-UPDATE"],"mode":["COMMAND"],"operation":["UPDATE"]},"facet":"key","limit":40}],
  ["query_evidence", {"scopeId":"<scope>","where":{"kind":["ITEM-UPDATE"],"mode":["COMMAND"],"operation":["UPDATE"]},"at":"<readPoint>","fields":["<field1>","<field2>"],"limit":1}]
]
```

Skip the summary if a sample and its `totals.matching` suffice. Omit `at`
when starting fresh. Skip the sample for counts alone. Check `coverage`,
`evaluation`, `discoveryState`, `distinctTotal` and `nextCursor`. Enumerate
keys through summary pages. Counts refer to retained Evidence records.
For all Item Updates, remove the operation filter. Reuse the example's
identity for preparation or for `get_evidence` if further detail is needed.

For a small key breakdown and one example with no key filter, combine the last
two calls by adding `"discover":[{"facet":"key","limit":40}]` to the example
and omitting `at` on the first call. Check `discoveries.key.state` and
`discoveries.key.nextCursor`. To page keys, repeat at the returned `readPoint`
with that cursor inside `discover[0]`. The top-level cursor pages records.
Prefer the summary for large or filtered breakdowns.

All default compact results have an 8192-byte serialized result budget,
including compatibility text and structured data. `maxBytes` explicitly chooses
4096–65536 bytes. A page can contain fewer records than its `limit` to fit.
Read any omissions rather than treating omitted values as null or absent.
For a wide exact record, `get_evidence` reports required serialized bytes and a
bounded `maxBytes` retry when one fits. Use that measured suggestion instead of
repeating the same failed read or assuming 16 KiB always fits. If it exceeds the
maximum, select fewer fields or inspect the visible Workbench document.
`fields` and `includePayload:true` are alternative requests, not combinable.
`QUERY_OPTIONS_CHANGED` means start a new query without the cursor; a cursor
cannot be narrowed or have its payload policy changed. Never raise budgets or
enumerate all events merely to compute counts available through a summary.

For field-shape discovery and reproduction:

1. Use `list_scope` / `get_scope` to read the exact Workbench `scopeId`,
   `readContext` for the Subscription's declared fields and item identities,
   independently of injection availability. `describe_stream` can
   profile a bounded matching Evidence sample:
   it reports declared fields separately from observed fields, raw value types,
   JSON-encoded shapes, observed mode/provenance/phase values and exact Evidence
   references. Its `scopeIdentity` is only a stable profile grouping identity;
   it is not a Workbench `scopeId` and must not be used as one. Treat its completeness as
   sample coverage and inspect `profileOmissions` for fields, shapes, streams or
   examples the profiler bounded. Omission counters can be lower bounds when a
   bounded scan stops early. JSON array shapes describe their first element
   only; they are representative hints, not exhaustive element schemas.
   A sample never proves that an unshown field,
   operation or event does not exist.
2. Use `query_evidence` with the relevant typed `filter`, `at` read point and
   `order` to inspect the exact representative records. Select `fields` when
   field values are needed. `fieldPredicates` supports exact declared field
   comparisons; consult query-planning for operators, explicit numeric-string
   conversion and uncertain values.
   To discover available canonical values, call `summarize_evidence` with the exact
   `panelSessionId`, exact `scopeId` (or explicit `within:"page"`), `facet:"kind"`
   or `facet:"mode"`, and a small `limit`.
   Each available `values[].value` supplies `facet`, `type`,
   `value` and `label`. Copy those four fields into a criterion and add
   `polarity: "include"` or `"exclude"`; do not copy its internal `identity`.
   Summary and Evidence continuation both use only
   `{panelSessionId, cursor: result.nextCursor}`. Start fresh with the same `at`
   to change the facet or filters. Legacy `query_evidence.discover` follows the
   panel's Filter-picker semantics (it excludes the facet being discovered);
   do not use it for exact filtered counts.
   Choose source Evidence deliberately; a profile is a discovery aid, not an
   executable plan. Treat observed mode, provenance and phase as raw canonical
   facet values, not inferred application meaning.
3. For a one-update candidate, call `validate_agent_candidate` with
   `{pageEpoch, draft: {evidence}}` (or an explicit `scopeId`/document). For an
   ordered plan, pass `{pageEpoch, members}`. Validation reports target and
   diagnostics without publishing into a protected Draft or Scenario.
4. Inspect validation against the intended target and hypothesis. Resolve
   unavailable values and target mismatches from Workbench Evidence; never turn
   redacted, ambiguous or unavailable values into authored values.
5. Prepare the reviewed Draft with `prepare_local_injection`, or prepare the
   explicit ordered members with `prepare_scenario`. The reviewed document and
   immutable Run are the execution basis. Existing authorization covers the
   explicitly scoped experiment; do not add a separate approval request for
   each Step.
6. Run one Step at a time when each result matters. Use `control_scenario` with
   the exact `runId` and a fresh `requestId`; retrieve a prior receipt with the
   same id instead of retrying a possibly delivered operation under a new id.
7. Observe the resulting Local Evidence in Workbench, then verify the inspected
   application's DOM through the browser tool. A checkpoint evaluates
   Workbench facts; it is not an application DOM assertion or proof of server
   state.

This generic example shows the actual `validate_agent_candidate` member shape.
Every angle-bracket value is a placeholder to replace with the exact value
discovered in `get_status`, `query_evidence` or `get_scope`; the sequence number
`123` is an integer placeholder. Replace all placeholders before calling the
tool; do not send placeholder text literally.

```json
{
  "panelSessionId": "<list_panel_sessions.panelSessionId>",
  "pageEpoch": "<get_status.pageEpoch>",
  "members": [
    {
      "kind": "step",
      "id": "deliver-captured-update",
      "evidence": {
        "intervalId": "<EvidenceIdentity.intervalId>",
        "pageId": "<EvidenceIdentity.pageId>",
        "ownerId": "<EvidenceIdentity.ownerId>",
        "sequence": 123,
        "eventId": "<EvidenceIdentity.eventId>"
      }
    },
    {
      "kind": "checkpoint",
      "id": "confirm-local-evidence",
      "name": "Captured update reached the local listener",
      "assertions": [
        {
          "id": "step-produced-local-evidence",
          "kind": "correlated-local-evidence-exists",
          "stepId": "deliver-captured-update",
          "withinActiveMs": 5000
        }
      ]
    }
  ]
}
```

`prepare_scenario` accepts the same ordered `members`, `panelSessionId` and `pageEpoch` after
candidate validation. It returns the reviewed Scenario and Run. The checkpoint
above checks for correlated Local Evidence only. Use browser observation for an
application-visible result.

## Waiting for later Evidence

When `wait_for_evidence` appears in capabilities, anchor each wait with the
current `pageEpoch` and an `after` `EvidenceReadPoint`. Supply the same typed
`filter` used by `query_evidence`, a limit no greater than 100, and
`timeoutMs` from 0 through 20,000. A wait is bounded and does not replace a
query at a chosen read point. Its result carries a status, read point and bounded
Evidence records.

Handle the returned status explicitly:

| Status | Interpretation and next action |
| --- | --- |
| `MATCHED` | Inspect exact Evidence identities and `mayHaveMoreMatches`; recover omitted matches as described below. |
| `TIMED_OUT` | No match was returned during this wait; continue from the returned read point or query the retained range. |
| `CANCELLED` | The wait ended by cancellation; decide whether to start a new bounded wait. |
| `HISTORY_CHANGED` | The history interval changed; read current status and establish a new read point. |
| `HISTORY_INCOMPLETE` | An Evidence Gap or incomplete range limits continuity claims; use available recovery/checkpoint Evidence before continuing. |
| `HISTORY_UNAVAILABLE` | The requested history cannot be read; diagnose availability before relying on the wait. |
| `TARGET_CHANGED` | The page epoch changed; rediscover the target and start from its current page epoch. |
| `QUERY_FAILED` | The query did not complete; inspect the failure and retry only as a new read. |

If the connection drops, a tool may return `isError: true` and
`structuredContent.error` or the client may lose the reply entirely.
Neither establishes non-delivery. For an interrupted mutation rediscover
the exact session. Check the original `requestId` receipt if available.
A fresh session cannot recover the outcome. Never automatically retry the
operation under a new ID.

Never interpret a timeout, a bounded sample, or incomplete history as proof of
absence. A `MATCHED` Workbench result still does not prove that the application
rendered or accepted the update; check the same inspected tab with browser
tools.

When `mayHaveMoreMatches` is true, the newest-first wait page may omit earlier
matches after the original boundary. To recover all retained matches, call
`query_evidence` with the same scope/filter, `at: result.readPoint`, and
`order: "OLDEST_FIRST"`; follow its Evidence-page cursors and keep only records
in the original interval whose sequence exceeds the original
`after.committedEvidenceBoundary.sequence` (or zero for an empty boundary).
Do not advance the wait anchor to the returned read point until those pages
are accounted for: that would skip omitted matches. Retention or a Gap may
still make a complete reconstruction unavailable; report that limitation.

## Reading a derived COMMAND key

If supported, use a [known Subscription ID and item position](query-planning.md#command-and-json-queries)
to skip Scope discovery for direct COMMAND reads. Otherwise `query_command_state` reads one live COMMAND
Subscription or item Scope with an explicit `projection`, current `pageEpoch`,
exact `item:{name,position}`, and opaque `key`. At least one item identity member
must be non-null. Keys retain exact whitespace. Supply up to 32 field names
in `fields`. See [current rows](query-planning.md#search-current-rows) for
nested scalar selection, cross-subscription lookup and before/after comparisons.
A default read returns a bounded prefix.

Inspect `presence.state` and `basis`; gaps, missing prior basis or evicted detail
can make presence inconclusive. Field certainty distinguishes projected from
last-observed values. Unavailable, redacted, ambiguous and output-budget states
are not concrete values. The regular result's read point is the applied projection
boundary, reusable with Evidence reads and waits. Retained provenance identities
can be inspected with `get_evidence`. This result is derived Workbench state,
not application or Lightstreamer Server state.

## Waiting for an operation receipt

Use `wait_for_operation` with the execution `requestId` after a pending
Local Injection receipt. Keep the preparation ID separate for document
recovery. The default wait is 10 seconds, with a maximum of
20 seconds. `COMPLETE` means inspect the settled operation outcome.
`TIMED_OUT` retains the available receipt. If you requested
[patch verification](local-injection.md#verify-and-recover), the receipt
can already be complete while the observation window timed out.
A `SCENARIO_CONTROL_RECEIPT` acknowledges a control only. Use
`get_scenario_trace` for Run progress.
`OPERATION_UNKNOWN` does not establish that delivery never occurred.

Cancellation and revoked access stop receipt waits. Each agent connection has
two combined Evidence/receipt wait slots and 16 pending-request slots; each
Panel Session has four wait slots. On `REQUEST_CAPACITY`, finish or cancel an
existing wait before starting another. Never recover a lost mutation reply by
executing under a new request ID.

## Availability

Use the Workbench MCP tool catalog to read live schemas. For a direct
browser connection, see [advanced access](direct-browser.md). Confirm operations with
`get_status.capabilities`. If a required tool is missing, report that limit.
Refresh the skill and its references together from the trusted revision
matching the extension.
