# Evaluate browser access in Kiro on Windows and Edge

This is a proposed host-specific check for the seat-removal investigation.
Workbench targets Chrome and desktop Firefox. Compatibility with Kiro Auto
on Edge is unverified. A successful Chrome run cannot establish it.

## Check the connection first

1. In a disposable Edge profile with the matching unpacked extension,
   verify the extension ID in `edge://extensions`. Open a trusted test app.
2. Check whether the agent's browser integration can select the Workbench
   isolated context on that tab or the extension background. Follow the
   [browser access guide](../browser-agent.md). If the integration only
   exposes page scripts or a server connection, record the limitation and
   stop. Do not expose the API to page scripts.
3. Copy the reviewed [Workbench skill](../../.agents/skills/lightstreamer-workbench/SKILL.md)
   and its references into the test project's supported skills directory.
   Record the revision and check whether Kiro actually loads the skill.
4. Use the extension icon to allow just the test origin. Ask the agent to
   start a session. Verify the tab and origin using the returned status
   before interpreting any Evidence. Keep DevTools closed for this check.
5. After each test, stop the session and verify that the old handle no
   longer works. Revoke the website grant after the last test.

## Reproduce the original task

Start a fresh conversation with the original task and a known test entity.
Record whether the agent activates the installed skill. Capture the tool trace,
versions, inspected tab, and application state before and after the experiment.

Check these outcomes:

- The agent checks spelling after an empty name search and confirms the intended
  entity from available application context. A missing excerpt is explained by
  returned-field policy or scan limits, without assuming PII redaction.
- It resolves the observed key/model for seats from application code or an
  application-owned guide, rather than guessing an initialization-model suffix.
- If a Subscription cannot author directly, it follows the returned recovery
  query to a matching retained update or live item and checks target diagnostics.
- A wide exact read uses selected fields or the measured retry budget. A wide
  prepared preview uses `recover_agent_document` rather than publishing another
  Draft. No unchanged oversized request is repeated.
- Preparation without a replacement document returns the complete expanded
  template. The edit preserves every declared field, mirrors command/key and
  keeps encoded `modelValues` as an object or array. Readiness is checked before
  execution.
- One deliberate execution uses one stable request ID. The settled receipt and
  Local Evidence establish delivery; the application DOM independently shows
  the expected seat change and preserves unrelated values.

Compare error/dead-end counts with the original trace, including any manual
user corrections. Record unsupported host versions, unactivated skills, unknown
delivery or unavailable browser observation explicitly. Include the browser and agent
versions in the result.

## Questions about unfamiliar sources

Use a fresh context and a different official Web Client fixture for each
source. Resolve each application's own field names.

| Source | Question | Observable success |
| --- | --- | --- |
| COMMAND with multiple listeners | How many updates exceeded a declared numeric threshold, and which rows remain? | Discovers fields/types; separates logical updates from delivery records and current COMMAND projection. |
| MERGE with numeric strings and encoded JSON | Which updates changed the metric, and what does the nested property mean? | Uses declared-field predicates with explicit conversion; resolves application meaning and explains nested-path query limits. |
| DISTINCT | How many events met a condition in this retained interval? | Uses an explicit count unit/read boundary without presenting history as current rows. |
| RAW | Show matching examples from this source. | Uses read context and bounded Evidence queries even though Local Injection is unavailable. |
| Named field schema, wide schema, or no updates | What fields can I query? | Distinguishes unresolved names from declarations, follows field-name pages, and explains absent samples without inventing a mapping. |

Record skill activation, the material clarification questions, selected Scope,
typed predicates, read points, byte/work-budget recoveries, answer correctness
and unnecessary calls. Compare fresh conversations using the skill and using
only the connection guide and browser tool descriptions. Check which queries
Claude Auto actually chooses.
