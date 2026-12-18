# MCP read performance and correctness audit

Baseline on 2026-12-18 at `df7db3a`, extension 2.0.11 and companion 0.1.8.
The investigation asks which historical COMMAND keys had UPDATE records for
one known item, how many records each key had, and what quantity and status
the first update carried. It says nothing about which keys are currently active.

## P0 changes and verification

The updated `query_evidence` handler prices each selected row after applying
the normal redaction and projection rules. It includes both SDK representations,
the cursor when required, discovery data and field evaluation. History stops
loading payloads at the first row that would exceed the budget. The cursor
points to the last returned identity. The final serialization check remains
in place, including the explicit error for an oversized first row. Metadata
queries and the evaluation of predicates across the full selection retain
their existing semantics.

The skill, MCP initialization instructions, read resource and investigation
prompt recommend direct item resolution, reusing matching counts and fields,
and requesting a single row for a single example. The stdio regression test
executes the [documented example](../.agents/skills/lightstreamer-workbench/references/investigation.md#known-item-example)
against 10,000 retained records. It checks all 13 historical key counts and the
first matching row against the longer investigation. The host still chooses
which tools to call.

### MCP rerun

| Storage | Records | Plan | Calls | RPC p50 / p95 ms | Result text tokens | Loaded / returned for example request |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| Memory | 1,000 | Exploratory | 9 | 45.99 / 47.40 | 4,803 | 5 / 4 |
| Memory | 1,000 | Scoped | 5 | 24.84 / 26.14 | 1,919 | 1 / 1 |
| Simulated IndexedDB | 1,000 | Exploratory | 9 | 156.85 / 164.98 | 4,801 | 5 / 4 |
| Simulated IndexedDB | 1,000 | Scoped | 5 | 140.06 / 148.67 | 1,920 | 1 / 1 |
| Memory | 10,000 | Exploratory | 9 | 317.23 / 326.67 | 4,846 | 5 / 4 |
| Memory | 10,000 | Scoped | 5 | 182.71 / 187.33 | 1,953 | 1 / 1 |

At 10,000 records the scoped plan used 60% fewer response text tokens and
42% less median RPC time than the exploratory control in this run. Argument
tokens dropped from 570 to 380. This saving depends on following the shorter
plan. The storage change alone preserves the response. The 100-row request
returned the same four rows in 7,384 bytes, with median time moving from
65.90 to 62.81 ms in memory. At 1,000 records the simulated IndexedDB scoped
median was higher than baseline (140.06 versus 128.72 ms), including slower
summary and single-row calls that do not use incremental loading.
The same two 10,000-record simulated stress probes hit the work limit.
All five operations completed on both native engines.

### Paired native browser check

Both browsers loaded five payloads to return the same four records in
7,374 bytes, a 95% reduction from 100 loads. The query still examines 10,000
projections for the exact total. Loading fewer payloads does not remove this
scan. An initial run under concurrent machine load was slower across several
operations, including unaffected summaries. To isolate the change, a second
diagnostic alternated the eager and bounded paths in the same browser and
history. It disabled the page callback for the eager control. Each browser
ran one warmup pair and eight measured pairs. All results matched after
normalizing opaque cursor IDs.

| Browser | Eager median | Bounded median | Eager mean | Bounded mean |
| --- | ---: | ---: | ---: | ---: |
| Chrome 151 | 705 ms | 684 ms | 706 ms | 726 ms |
| Firefox 161 | 887 ms | 886 ms | 1,145 ms | 1,175 ms |

Medians were stable or slightly lower. Means rose about 3% with outliers
in this small sample. The reliable improvement is reduced payload work.
These diagnostics time the panel service on native IndexedDB. The portable
extension checks independently exercise the browser connection.

## Reproduce

After the usual `npm ci`, use an isolated Python environment for token counting.
The first use of tiktoken may download its public encoding data. All test inputs
are synthetic. Tokenization runs locally after RPC timing.

```sh
python3 -m venv /tmp/lsew-mcp-tokens
/tmp/lsew-mcp-tokens/bin/python -m pip install tiktoken==0.9.0
LSEW_MCP_PYTHON=/tmp/lsew-mcp-tokens/bin/python npm run benchmark:mcp
```

The command builds the CLI, starts a read-only ephemeral broker, connects an MCP
SDK client over stdio, and writes `test-results/mcp-audit/report.json` on success.
It leaves agent configuration and live panels alone. Set `LSEW_MCP_SAMPLES=1`
for a smoke run. Use the default 20 samples for comparisons. The normal test
suite has no Python dependency.

The baseline used an Apple M1 Pro, Node 25.9.0, MCP SDK 1.32.2, Vitest 4.1.12,
jsdom and fake-indexeddb 6.2.8. Each configuration has a fresh process and a
static history. Warm runs discard two rounds. Each profile sums SDK call times
within a round, then takes nearest-rank p50 and p95 across rounds. The profiles
share calls in one fixed replay. They estimate sequential RPC time and exclude
startup, tool discovery, model reasoning, retries and user time. The large
simulated IndexedDB case runs once as a separate stress probe. Browser storage,
concurrent Capture, network variability and rendering need separate validation.

Token counts are medians of compact JSON measured with `o200k_base`. Arguments
exclude method names and framing. Text counts the tool's returned text. Envelope
counts the entire SDK result including text, structured data and escaping.
Choose one result column when estimating context. Client-side formatting and
schema loading determine actual model inputs and billing. Opaque IDs and
cursors can shift counts slightly.

## Original workflow comparison

- **Exploratory** starts with sessions and status, searches for a subscription
  then its item, pages through two broad text searches, summarizes keys, requests
  up to 100 projected examples and looks up the first record again.
- **Scoped** keeps sessions and status, searches directly for the known item,
  summarizes keys and requests one example at the summary's read point.
- **Combined** uses the same direct lookup and one `query_evidence` with
  `discover` and a 12 KiB cap. The comparison assumes no filter on the key
  facet itself. Discovery can exclude its own criterion while a summary keeps
  it. Check discovery availability, coverage and continuation before claiming
  completeness.

| Storage | Records | Workflow | Calls | RPC p50 / p95 ms | Argument tokens | Text tokens | Envelope tokens |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| Memory | 1,000 | Exploratory | 9 | 44.58 / 47.38 | 570 | 4,809 | 9,941 |
| Memory | 1,000 | Scoped | 5 | 23.52 / 25.03 | 380 | 1,925 | 4,018 |
| Memory | 1,000 | Combined | 4 | 15.91 / 16.91 | 147 | 1,965 | 4,210 |
| Simulated IndexedDB | 1,000 | Exploratory | 9 | 148.11 / 156.57 | 571 | 4,803 | 9,929 |
| Simulated IndexedDB | 1,000 | Scoped | 5 | 128.72 / 147.62 | 380 | 1,921 | 4,010 |
| Simulated IndexedDB | 1,000 | Combined | 4 | 87.70 / 95.88 | 147 | 1,963 | 4,206 |
| Memory | 10,000 | Exploratory | 9 | 323.23 / 334.81 | 571 | 4,847 | 10,019 |
| Memory | 10,000 | Scoped | 5 | 184.22 / 191.51 | 380 | 1,955 | 4,080 |
| Memory | 10,000 | Combined | 4 | 121.12 / 124.33 | 147 | 2,016 | 4,325 |

A second 20-round run at 10,000 in memory reproduced the ranking. Medians
were 329.51, 187.32 and 124.28 ms, respectively. P95s moved to 391.20,
204.43 and 142.87 ms. Use the direction and magnitude of the comparison
when deciding what to optimize. A single p95 here covers only 20 observations.

**Use the scoped workflow when the item is known and unique.** It reduced
result text by 60% and median RPC time by 43% at 10,000 records. Most of the
token savings came from skipping two irrelevant search pages (1,848 tokens
together) and avoiding a repeated exact lookup (338 tokens). If the question
needs only the matching record count and a sample, inspect the query's
`totals.matching` first. A breakdown by key still needs facet data. Keep
parent disambiguation when item names repeat and recheck status after a
reconnect, permission change or navigation. The status response alone used
621 tokens. Avoid repeating setup between every read of a stable investigation.

The combined path was fastest and used the fewest argument tokens. It fit
at 12 distinct keys (7,824 bytes in memory) but needed 8,234 bytes at 13.
The latter returned `RESULT_BUDGET_EXCEEDED` under the 8,192-byte default.
A blind retry adds work. Prefer separate reads when cardinality is unknown.
The larger limit in the experiment is local to that specific call.

## Original performance findings

1. **Avoid loading rows the client will never receive.** In the 10,000-record
   memory case, a projected request for 100 records hydrated 100 payloads,
   then returned four in 7,384 bytes. A limit of one hydrated one and returned
   one. The first safe step is to request the needed sample size. In
   [the query handler](../src/extension/panel/agent-tools/evidence.ts), fields
   trigger payload loading before byte fitting. Investigate incremental
   hydration of a bounded prefix while preserving exact totals, cursor order
   and the largest prefix that fits. Do not rescan history to fit the result.
2. **Investigate the cost of freezing a bundle.** Two aligned reads took
   181.76 ms and 1,004 text tokens at 10,000 in memory. A single
   `read_bundle` with a 16 KiB cap took 195.37 ms and 1,291 tokens.
   At 1,000 in simulated IndexedDB the medians were 126.73 and 312.85 ms.
   The handler first issues a separate `NONE` Scope query to freeze the
   boundary. That preliminary query read 10,000 projections in memory and
   1,000 in simulated IndexedDB. Its work precedes the bundle timer. Investigate
   replacing this step with a cheaper boundary read. Retain alignment checks, cancellation and explicit partial results.
3. **Measure the cost of different query plans.** At 10,000 simulated
   IndexedDB records the filtered key summary completed in 841 ms and the
   combined query in 849 ms. The bundle and a scope-only key summary each
   returned `QUERY_WORK_BUDGET_EXCEEDED` around 15 seconds. No successful
   storage query was recorded for that bundle. Both summaries describe the
   same fixture because every record is a COMMAND UPDATE. Adding filters to
   mixed traffic changes the question. Compare the cursor path and the
   [posting-driven path](../src/core/event-history-indexeddb.ts) before
   changing indexes or timeouts. A failed read leaves the answer unknown.

**Selected fields are primarily a context saving.** Three projected rows
used 712 text tokens and 6,062 bytes versus 2,543 tokens and 21,232 bytes
for full payloads at 10,000 in memory. The full request allowed 64 KiB.
Both hydrated three records and read 10,000 projections. The respective
medians were 63.26 and 63.71 ms. Requesting just quantity and status
saved 72% of text tokens with little change in storage work.

## Native IndexedDB cross-check

The two 15-second simulator timeouts did **not** reproduce in either
browser. A separate diagnostic loaded the same 10,000-record fixture into
native IndexedDB on a loopback origin in fresh headless profiles. It invoked
the production panel agent service directly and timed three sequential passes
through the five operations below. This isolates storage and service work
from transport and DevTools rendering. The diagnostic was separate from
`npm run benchmark:mcp`. Firefox used a temporary copy of the installed
application after the system launcher failed to start Marionette.

| Operation | Chrome 151 median ms | Firefox 161 median ms |
| --- | ---: | ---: |
| Filtered key summary | 1,656 | 2,083 |
| Key discovery plus one example | 1,638 | 2,831 |
| Bundle of summary and example | 2,989 | 5,816 |
| Scope-only key summary | 865 | 1,592 |
| Request up to 100 projected examples | 906 | 989 |

All 30 reads completed. Both browsers returned 833 matching records in the
totals and 13 keys wherever requested. The scope-only summary was faster
than the filtered summary in both browsers, reversing the simulation.
Use native timings for optimization decisions. Three observations are too
few for a tail-latency target.

Both browsers loaded 100 payloads to return four rows on every large
example request. The preliminary bundle query read 10,000 projections
and took 270–295 ms in Chrome and 298–353 ms in Firefox. Those are
repeatable sources of unnecessary work to investigate before changing
timeouts. The preliminary query accounts for only part of the bundle cost.

## Tool discovery

The 37-tool SDK catalog occupied 138,984 bytes and 35,739 tokens once per
explicit listing. Standalone output schemas summed to 18,644 tokens. The
largest tools were `read_bundle` (2,799), `validate_agent_candidate` (2,510)
and `prepare_scenario` (1,942). The five tools for the scoped workflow,
serialized as a subset offline, measured 4,953 tokens. That is a sizing
experiment. The server continues to expose all tools.

Check how often the host loads schemas and whether it presents both result
representations to the model. Where supported, reuse discovery for the
current server version, respect invalidation, and expose one representation
to the model. Keep schemas, validation, text-only client support and
structured results intact. Never cache live permissions or read points as
part of a catalog optimization.

## Regression checks

The benchmark verifies exact key counts against fixture arithmetic, record
identity and order, read boundaries, field values, text and structured
parity, byte limits, and cursor behavior. The three-row comparison alternates
request order. The fourth record must follow the third after a rejected
cursor change. An unrequested marker in an ordinary field must stay out of
the projected response. The harness also enforces the catalog byte ceiling
and relative token savings. Timing values are descriptive. Compare repeated
runs on the same machine before treating a latency difference as a regression.

A separate selective workload exercises the storage adapter and service
without stdio. Run it with the following command. It writes to
`.scratch/mcp-agent-audit/evidence/`.

```sh
LSEW_AGENT_HISTORY_PROOF=1 npx vitest run tests/agent-maximum-history-work.test.ts --maxWorkers=1 --no-file-parallelism
```

| Tier | Retained | First / continued projection reads | Last 10 reads | Initial payload hydrations |
| --- | ---: | ---: | ---: | ---: |
| Memory test tier | 100,000 | 100 / 100 | 10 | 0 |
| Simulated IndexedDB | 100,000 | 100 / 101 | 10 | 0 |
| Forced memory fallback | 25,000 | 25 / 25 | 10 | 0 |

The selective test uses a rare key and a metadata-only initial page. It
also checks cancellation and an explicit work limit. Its cost cannot be
extrapolated to broad facet summaries. For production changes rerun the
[agent checks](../CONTRIBUTING.md#lightstreamer-fixture) and the
[Firefox proof](../docs/firefox-testing.md), including an actively changing
history before making latency claims for either browser.

### Optimization checks

| Candidate | Evidence of improvement | Required invariants |
| --- | --- | --- |
| Fit projected pages during hydration (verified) | Five loads for four rows, including one lookahead | Preserve the same ordered page, exact totals, field states and gap-free continuation at the original boundary |
| Freeze a bundle without scanning the retained interval | Boundary acquisition work stays bounded as history grows from 1,000 to 10,000 | Respect historical read points, retention, revocation, navigation and per-operation alignment errors |
| Reduce repeated summary work | Improve native 10,000-record summaries on both browsers within the current work budget | Match independent counts on mixed operations and preserve unavailable or incomplete coverage |

At baseline, the 290 agent tests passed along with all three opt-in capacity cases.
The portable extension tests passed on Chrome for Testing 151 and Firefox
161.0.1 with disposable profiles. They exercised retained Evidence, reconnects
and revocation. These extension checks ran separately from the native
storage measurements.
