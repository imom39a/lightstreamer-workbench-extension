# Browser-only panel access verification

This Material UI change affects the DevTools panel's **Agent access** shortcut
and **More actions → Agent access and setup** disclosure. It uses the existing
surfaces and native controls. The toolbar's website grants and the protected
Client Message review remain independent.

A fresh panel must show **Off**. Opening the header shortcut moves focus to
**Use browser agent** without granting access. Keyboard activation enables
inspection and Local Injection, and **Turn agent access off** revokes them.
Closing the disclosure leaves the grant unchanged. A failed connection must
return to Off and wait for an explicit retry. Back returns focus to the
originating shortcut.

## Focused evidence

The original panel failed the new Off-by-default browser assertion. The
first revision also failed a shallow-layout check because permission text
was below the visible boundary. Opening the disclosure now scrolls its
contents into view. The action and warning were visible at all four tested
sizes. No new permanent surface or shared UI component was introduced.

- `npx vitest run tests/agent-connection*.test.ts tests/browser-agent-channel.test.ts tests/browser-agent-tools.test.ts`
  passed 17 tests. They cover late initialization, lost grants, stale handles,
  cancellation, session identity, bounded provider work and recovery.
- `LSEW_UI_PORT=47933 npx playwright test tests/ui/agent-access.spec.ts tests/ui/agent-server-approval.spec.ts --output=.scratch/browser-only-ui/final --reporter=list`
  passed 49 tests using headless Chrome for Testing 151.0.7922.71 on macOS.
  The checks include keyboard focus, one-use approval, duplicate suppression,
  receipt recovery, empty Scope and high-volume Frozen Evidence. The axe
  checks reported no serious or critical violations.
- The size matrix covers compact 563×700, normal 900×700, shallow 900×320
  and wide 1440×900. Header hit testing also covers widths 700, 760, 761,
  799, 800, 801 and 846 at heights 320 and 700.
- The local review packet in `.scratch/browser-only-ui/` contains the
  previous and current panels, image differences and contact sheets for
  the header, open disclosure, changed grant and connection failure.
  Each was captured in Dark and forced colors. The rendering context
  confirmed the forced-colors media query before capture. The existing
  panel-wide `forced-color-adjust: none` rule keeps the palette unchanged.
  The logs in `forced-base.jsonl` and `forced-current.jsonl` record each
  setting. Independent review passed compact, normal and wide. Reinspection
  confirmed that the shallow disclosure and focus are visible together
  after the scroll correction.

## Existing visual scenarios

The committed screenshots depict a connected session. The visual matrix,
filter and key-stream comparisons now explicitly request `agent=ready`
to exercise that state. The default harness starts Off. The focused
tests separately cover a fresh panel and deliberate activation. A read-only
control comparison with access Off showed 37 changed pixels in the header
status in both normal density and shallow authored Local Injection. The
existing images, thresholds and comparison areas remain unchanged.

## Read-only regression results

- `LSEW_UI_PORT=47935 LSEW_UI_UPDATE=0 npm run test:ui -- --output=.scratch/browser-only-ui/full-host --reporter=list --workers=3`
  passed 420 of 421 macOS tests on the first run, including every one of
  the 127 screenshot comparisons. Playwright timed out creating the page
  for the first Activity summary test, before running any assertions.
  `npm run test:ui -- tests/ui/activity-summary-context.spec.ts:42 --reporter=list --output=.scratch/browser-only-ui/activity-recheck`
  passed in isolation on the same UI server with one worker.
- The pinned Linux ARM64 Playwright image
  `sha256:caa6083aa787e4cfcaa661c73dd6244e4fa38d754dab0cc3b472156b277b0394`
  ran an isolated copy with Node 24.18.1 and Chromium 151.0.7922.34.
  After `npm ci --ignore-scripts --no-fund --no-audit`, all 127 screenshot
  checks passed using `LSEW_UI_UPDATE=0 npm run test:ui -- -g "visual baseline:|filter state visual:|key/JSON stream keeps|Codes reference is grouped|Readable JSON is identified" --reporter=list --workers=2 --max-failures=3`.
- `npx tsc --noEmit` and ESLint on the changed source, scripts and tests
  passed. All 254 tracked platform screenshots remained unchanged.

## Visual review packets

`npm run test:ui:visual` used baseline revision
`3ab9c9705a1d6a31f5e26fb3870d1bcc1738b150`. The initial run captured a
new panel with access Off. The second run specified the connected fixture
for the existing matrix. The respective `LSEW_VISUAL_ARTIFACT_ROOT` values
were `.scratch/browser-only-ui/production` and `.scratch/browser-only-ui/matrix`,
with `LSEW_VISUAL_PANEL_PORT` values 47934 and 47937. Each packet contains
115 scenarios, zero browser diagnostics, zero document or shell overflows
and 109 accessibility checks with zero serious or critical violations.

The review generator reports differences from the committed reference in
34 of the 106 ordinary connected scenarios. Its additional nine review
scenes use intentionally different references. A direct comparison of the
two current captures across all 115 scenes found changes confined to the
header, through pixel row 27, using the generator's summed RGB difference
threshold of 24. The local `toggle-delta.json` records the bounds. The
separate Playwright comparisons above check the actual committed images.
