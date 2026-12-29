# Toolbar permissions and panel history verification

## Decision and acceptance criteria

The maintainer requested this Material UI change on December 29, 2026.
It removes the second setup path from the DevTools panel. The existing
operating header gives developers the website state while they inspect
Evidence. The toolbar owns authorization even when DevTools is closed.
There is no new permanent panel surface, navigation step or shared component.

- A fresh panel shows no agent control or indicator. An existing website
  grant displays **Agent access allowed**. A running session on this tab
  displays **Agent session active**. Neither shares existing Evidence.
- The toolbar offers **Share panel history…** only with a matching panel
  and an active session. A separate confirmation explains the scope,
  including earlier websites. **Cancel** has initial focus. After approval
  the header displays **Panel history shared**. **Stop sharing** leaves
  both histories intact and immediately revokes the read ID.
- No history read can inject, approve a message or access a Draft. Agent
  Local Injection belongs to the website session. Review each exact
  Client Message separately using **Approve Client Message** in the toolbar.
- Preserve keyboard traversal, focus on status changes, the return path
  from **More actions**, selection, live Capture and human investigation.
  Retain the existing destructive confirmations for stopping a session
  and revoking a website.

## Visual packet

Review against `68f1d4444210de4dea8f8d67ec4bd454f3dacf6d` used deterministic
local fixtures. Generate the focused and broad comparisons with these commands.

```sh
node scripts/generate-agent-access-visual-evidence.mjs HEAD
LSEW_VISUAL_BASELINE_REF=$(git rev-parse HEAD) npm run test:ui:visual
LSEW_UI_PORT=4537 node_modules/.bin/playwright test tests/ui/toolbar-history.spec.ts --output=/tmp/lsew-toolbar-history-qa --reporter=list
```

- `test-results/agent-readiness-visual/manifest.json` indexes 45 comparisons
  for header states, Session operations and pressure cases. Panel sizes
  include compact 563×700, normal 900×700, shallow 900×320 and wide 1440×900.
  Media checks verify forced colors. The existing panel-wide palette
  override keeps rendering consistent across dark and forced-color modes.
- The popup tests capture four states at 300×520, 388×600, 388×320 and
  600×600 in dark and forced colors. The review included 32 screenshots and
  24 differences relative to the same active session without a panel.
- `test-results/workbench-visual-qa/manifest.json` indexes 115 panel
  comparisons. No browser diagnostics, shell or document overflow were
  reported. All 109 axe checks were free of serious and critical violations.
  All 95 checked focus targets were visible and unobscured.

The deliberate baseline update removes the former agent shortcut from
ordinary fresh-panel scenarios. It also accounts for the shorter compact
header and the removed setup disclosure in Session operations. No screenshot
threshold or comparison area changed.

```sh
LSEW_UI_PORT=4481 npm run test:ui:update -- tests/ui/visual-regression.spec.ts tests/ui/filter-state-controls.spec.ts
LSEW_UI_PORT=4481 npm run test:ui:update -- tests/ui/key-json-stream.spec.ts
CI=1 LSEW_UI_PORT=4481 npm run test:ui -- --workers=2
```

## Independent review and checks

Independent visual review found no material issues across the 45 focused
comparisons, 32 toolbar screenshots, 24 state differences, 127 changed
Darwin baselines and representative Linux captures. At 320px popup height,
the site line scrolls above the viewport on confirmation. The complete
scope prompt, visible **Cancel** focus and both actions remain together.
Header changes preserve keyboard order and the developer's selection.

Each platform has 127 deliberate baseline updates. On Darwin, 90 changes
were confined to the header, 34 compact layouts regained 11px and three
affected Session operations. Linux baselines were generated with the
Playwright 1.62.1 ARM64 image (config
`sha256:caa6083aa787e4cfcaa661c73dd6244e4fa38d754dab0cc3b472156b277b0394`).
Nine fresh-context samples passed. Two samples showed small glyph differences
also reproduced on the base commit in that image. Only the header changed
between matched renders. Linux verification was sampled.

Installed Chrome and desktop Firefox checks covered the panel and independent
website sessions, including Native Messaging with DevTools closed. The Chrome
official-client agent journey passed with DevTools open and closed. Firefox
161.0.1 also passed its official-client panel proof.

```sh
npm run test:ui:extension
npm run agent:test:chrome-site -- --companion
LSEW_FIREFOX_EXTENSION_ONLY=1 npm run test:firefox
npm run agent:test:firefox-site -- --companion
npm run test:firefox
```

The broad browser run was stopped at the maintainer's request after 346
passes, with two cases interrupted and 59 unrun. A separate fixture run
exceeded the JSON-rich IndexedDB throughput threshold (10,186 ms against
10,000 ms). Earlier unit runs also had unresolved timing failures in
instrumentation topology lifetime and panel Scenario lazy rendering.
No performance reruns were made after the stop request.

The final focused functional run passed 130 tests across 19 files. It
included panel mounting, toolbar authorization, revocation, read-only
access, session routing, COMMAND reads, Draft preparation and execution
receipts.
