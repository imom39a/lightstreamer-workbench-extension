# Contributing

Thank you for helping improve Lightstreamer Workbench. This project is a Chrome and Firefox developer-tools extension for developers who need to diagnose and deliberately reproduce Lightstreamer Web Client behavior, especially COMMAND subscription lifecycles.

## Ground Rules

- Keep the core model Lightstreamer-native. Do not add app-specific business objects to core capture, normalization, or COMMAND state modules.
- Preserve the captured-data privacy boundary. Captured Evidence stays local unless the user exports it or an authorized agent requests it. Agent access starts off. Users manage website grants and can approve read-only sharing of panel history from the extension icon. The panel header shows status. Requested agent data may reach the agent's model provider. Additional analytics, remote logging, account sign-in, or other off-device upload require an explicit design decision, policy update, and maintainer approval before implementation.
- Treat Local Injection as local delivery through a captured listener or captured WebSocket. Do not imply that either path injects data into the real Lightstreamer Server stream.
- Respect the official distribution boundary. Source forks are allowed under the project license, but the official Chrome Web Store item is published by maintainers only.
- Prefer focused pull requests with clear user impact and test coverage.
- Redact proprietary event payloads, tokens, cookies, customer data, account IDs, and internal URLs before posting issues or PR artifacts.

## Contribution License

This project is licensed under [Apache-2.0](LICENSE).

Unless you explicitly mark a submission as "Not a Contribution", any issue comment, pull request, patch, code review suggestion, documentation update, fixture, test, or other contribution intentionally submitted to this repository is provided under Apache-2.0.

Do not submit code or assets that you are not allowed to license under Apache-2.0. If a contribution includes third-party code, generated assets, screenshots, sample data, or copied documentation, identify the source and license in the pull request.

## Reporting Issues

Before opening a new issue:

1. Search existing issues and pull requests.
2. Confirm you are using a current build or describe the exact commit/version.
3. Try to reproduce on a minimal Lightstreamer page or the local fixture when possible.
4. Use the matching issue template.

Useful bug reports include:

- Browser and version, including the Firefox release/ESR line when applicable.
- Operating system.
- Extension version or commit SHA.
- Lightstreamer Web Client version, if known.
- Whether the page loads Lightstreamer before DevTools opens.
- Subscription mode and field schema, especially for COMMAND subscriptions.
- Expected behavior, actual behavior, and repro steps.
- Sanitized screenshots, console errors, captured envelope snippets, or fixture changes.

Do not include secrets or production payloads that you are not allowed to share.

## Asking Questions

Usage questions are welcome as GitHub issues when they may help future users. Include the workflow you are trying to debug and what you already tried. If the question contains private page data, redact it first.

## Suggesting Features

Feature requests should describe the debugging workflow, not just the UI control. For example, explain what Lightstreamer behavior is hard to inspect, what evidence you need from the extension, and how you would verify the result.

Good feature proposals usually answer:

- Which user is affected: developer, QA engineer, maintainer, or release owner.
- Which Lightstreamer primitive is involved: client, session, subscription, item, field, key, command, update, snapshot, client message, or Local Injection.
- Whether the feature needs page instrumentation, panel UI, state reconstruction, release tooling, or documentation.
- What should stay local-only.

## Development Setup

Install dependencies:

```bash
npm ci
```

Run checks:

```bash
npm run lint
npm run typecheck
npm run typecheck:scripts
npm test
npm run build
```

Before pushing, select the existing checks from an explicit comparison:

```bash
npm run preflight -- --base origin/main --head HEAD --dry-run
npm run preflight -- --base origin/main --head HEAD
npm run preflight -- --base origin/main --head HEAD --json
npm run preflight -- --release --dry-run
```

The comparison includes both sides of renames and deleted paths. Site content,
policies, and `docs/assets/` run the complete `test:site` check, including browser
wording assertions. Other Markdown guidance runs `docs:check`. Changes to the
Workbench skill also run browser checks. Shared dependencies, configuration,
and unknown executable inputs select every group. `--json` and `--dry-run` only
describe selection. Commit the candidate changes first: `--head HEAD` checks the
committed revision, while the selected commands execute in the current checkout.

`--release` selects all host checks, including loaded Chrome, Firefox, official-client
fixtures, UI, build and package audits. Install the browser and fixture prerequisites
below; Firefox uses the [owned-profile procedure](docs/firefox-testing.md).
Preflight uses analytics-disabled browser QA builds and never uploads or publishes.
One host run does not replace the release CI matrix: Chrome and Firefox latest on
Windows/macOS/Linux, with Firefox minimum and supported ESR entries on Linux.
`npm run test:scripts` maintains the Node release/preflight contract suites alongside
the TypeScript suites in `npm test`.

CI plans checks inside each verification workflow, so an irrelevant heavy job can
skip without leaving the whole workflow pending. Required-check configuration should
use these always-running results: **Extension verification result**, **Fixture
verification result**, **Panel verification result**, and **Public site verification
result**. They reject selected jobs that fail, cancel, skip unexpectedly, or have no
result. Existing heavy job names remain for diagnostics; migrate branch-protection
requirements to the aggregate names when enabling the new workflow configuration.
This code change does not modify remote branch protection.

The fixture and panel workflows expose `workflow_call` with `full: true` for pinned
release verification. Reuse `npm run test:site` in a release job for the public site;
the Pages workflow also owns deployment permissions and is kept separate from that
verification call. Manual verification always selects the full scope.

To create an optional Chrome package for distribution testing, run the packaging command.

```bash
npm run release:package
```

### Load the extension locally

From a trusted checkout, run `npm ci` once to install build dependencies.
For Chrome, run `npm run build` and load the unpacked extension.

1. Open `chrome://extensions`.
2. Enable `Developer mode`.
3. Select `Load unpacked`.
4. Choose the generated `dist/` directory from this repository.
5. Open a page that uses the official Lightstreamer Web Client.
6. For manual inspection, open Chrome DevTools and select the `Lightstreamer Workbench` panel. For an agent session, follow the [Node companion guide](docs/browser-agent.md) with DevTools closed.

If a Workbench update interrupted an existing Chrome connection, [repair it from the toolbar](docs/browser-agent.md#recover-after-a-chrome-extension-update). For a first installation, check Coverage before deciding whether to reload to capture clients from startup.

For Firefox, run `npm run build:firefox`, open `about:debugging#/runtime/this-firefox`,
select **Load Temporary Add-on**, and choose `dist-firefox/manifest.json`. Open
the application after installation. Select Workbench in Firefox Developer
Tools for manual inspection or use the [Node companion](docs/browser-agent.md#install-and-register-the-companion)
for agent access. Temporary installation ends at browser restart. Normal distribution requires Mozilla signing.
Run `npm run test:firefox` using the owned-profile procedure in
[Firefox verification](docs/firefox-testing.md). Chrome and Firefox are built from
shared source with separate generated manifests and the same extension version.

## Develop the Node companion

For normal agent setup, [install the matching companion from npm](docs/browser-agent.md#install-and-register-the-companion).
To test local companion changes, use Node 24 or Node 22.14+ in a trusted checkout.
Run `npm ci` once. Run `npm run build:agent` for the standalone program or
`npm run agent:pack` for a local archive. The generated CLI is
`agent/dist/cli.mjs`. Use `node agent/dist/cli.mjs --help` to check its commands.

On macOS or Linux,
`npm run agent:test:companion` tests Chrome with a temporary home and
the generated MCP client configuration. Add `-- --official` to exercise
the running Lightstreamer fixture. For Firefox, build the companion and
an analytics-disabled Firefox extension, then run
`npm run agent:test:firefox-site -- --companion`. These proofs register
only inside isolated homes. Windows registration is tested with a mock.
See [companion verification](docs/agents/node-companion-verification.md) and
[Kiro on Windows with Edge](docs/agents/kiro-edge-verification.md).

## Lightstreamer Fixture

Run `npm run benchmark:agent` for the local, synthetic browser tool benchmark.
See [agent reads](docs/agent-reads.md) for bounded queries and Evidence.

Run `npm run agent:test:extension` to check explicit panel access, retained
Evidence and revocation in Chrome. Run `npm run agent:test:chrome-site` to
check website authorization through the extension icon with DevTools closed.
These checks use disposable profiles and need Chrome for Testing, without Docker.
For desktop Firefox, follow [Firefox testing](docs/firefox-testing.md).

`npm run agent:test:browser` runs the official-client proof, including Local
Injection, Scenario delivery and a reviewed Client Message through the real
panel and toolbar-authorized website sessions. With the fixture already running, `npm run agent:test:chrome-site -- --official`
uses website authorization for the same application. Add `--idle` to the
website proof to exercise background lifetime. See [browser agent setup](docs/browser-agent.md)
and the [agent-access ADR](docs/adr/0016-panel-owned-agent-access.md).

The fixture path requires a project-supported Node.js release (`20.19+` or `22.12+`), Docker Desktop/Engine, Maven on `PATH`, and Chrome for Testing or Chromium. Install the dedicated test browser once with the cross-platform Puppeteer installer:

```bash
npm run fixture:browser:install
```

Then run the complete fixture verification:

```bash
npm run fixture:test
```

This command builds the single Store extension and fixture adapter, starts a local Lightstreamer container, runs the static Capture assertions, then drives the shipped React Workbench in a headless real-DevTools session through CDP. The browser proof exercises a protected standalone Local Injection Draft and a reviewed three-Step ADD → UPDATE → DELETE Scenario. The Scenario uses exactly three ordinary local-delivery requests and application callbacks, preserves distinct Scenario, Run, Step, Injection, request, and Evidence identities, leaves Observed Server COMMAND State unchanged while Local Effective COMMAND State reflects the local sequence, and allocates fresh identities for **Run again**. Applicable direct and compatibility-fallback delivery checks remain part of the fixture packet.

To run only the real-browser proof, use `npm run fixture:test:browser`. The acceptance browser path is unconditionally headless, uses only cached Chrome for Testing 151, and refuses a system-Chrome fallback.

For the normal History Capacity release gate, first build the production
extension, then run the four-workload, three-sample headless-CFT matrix:

```bash
LSEW_BROWSER_CACHE_DIR=.cache/lsew-browsers \
npm run measure:event-history:100k
```

Every matrix cell uses a fresh temporary profile and native IndexedDB. The
normal tier is 100,000 Evidence records or 256 MiB of canonical accounted
bytes; the memory fallback retains up to 25,000 records or 128 MiB. Browser
quota estimates and physical origin usage are advisory measurements, not
reservations, and the gate never requires `unlimitedStorage`.

## Shipped Extension Panel Smoke

Run the independent DevTools-panel smoke proof with:

```bash
LSEW_BROWSER_CACHE_DIR=.cache/lsew-browsers \
npm run test:ui:extension
```

This command builds the extension, loads the generated `dist/` directory into headless Chrome for Testing 151 through CDP, selects the real **Lightstreamer Workbench** DevTools panel, and verifies the accepted Scoped Evidence Workspace. It does not start the Lightstreamer fixture; keep `npm run fixture:test:browser` for the official-client Local Injection proof. Browser/CDP waits are at least 240 seconds; failures include the available DevTools targets and a Chrome log tail.

To validate the complete orchestration without starting Docker or Maven, run `npm run fixture:test:dry-run`.

## Playwright UI Scenarios

Run the deterministic Workbench panel scenarios in Chromium with:

```bash
npm run test:ui
```

The runner covers deterministic Diagnose, Scope, Ordered Evidence, degraded operation, responsive layout, protected standalone Drafts, and Local Injection Scenario authoring, membership, Review, clock controls, drift, fail-closed outcomes, and Checkpoints. It retains screenshots, traces, videos, page HTML, and browser console output when a check fails. Select one scenario, viewport, or theme when diagnosing a case:

```bash
npm run test:ui -- --scenario=local-injection-authored --viewport=900x700 --theme=dark
```

Workbench uses the accepted Dark theme, including forced-colors support. Light browser emulation remains a regression input for legacy matrix identifiers; it does not enable a separate panel theme. The semantic suite does not maintain a second renderer's screenshot baselines; it retains screenshots and other browser artifacts when a check fails. Capture deliberate visual-review evidence through the Workbench UI verification procedure. The runner uses `CHROME_PATH` when set, then the Chrome for Testing browser installed by `npm run fixture:browser:install`, then a system Chrome installation.

The production visual-regression matrix is part of `npm run test:ui`; it never rewrites its committed Playwright snapshots. Run `npm run test:ui:update` only for an intentional, reviewed baseline creation or update. Run `npm run test:ui:visual` to create the committed production baseline, current production, and visual-diff packet at compact `563×700`, normal `900×700`, shallow `900×320`, and wide `1440×900` geometry. That packet is ignored local evidence for independent visual QA, not a pixel-parity acceptance threshold. References come from committed snapshots at `HEAD`; set `LSEW_VISUAL_BASELINE_REF` to the reviewed base revision when comparing a UI change. Four visual-only History states name existing production baselines at matching geometry; storage-headroom states retain their clean-production reference. The manifest records the exact reference revision and path.

Before handoff for a Material UI change, run and record the purpose and outcome of:

```bash
npm run lint                      # ESLint (errors fail; warnings are tracked debt)
npm run typecheck                 # Type contracts
npm run typecheck:scripts         # checkJs over Node release and tooling scripts
npm test                          # Unit and command-contract tests
npm run test:ui                   # Chromium behavior and read-only visual baselines
npm run test:ui:visual            # Committed baseline/current/diff review packet
npm run test:ui:extension         # Shipped unpacked DevTools panel
npm run fixture:test:browser      # Official-client Local Injection proof
npm run build                      # Production build and extension audit
npm run release:package           # Chrome Store package audit
npm run docs:check                # Documented-command and local-link integrity
```

## UI Definition of Done

Classify panel changes as Non-UI, Bounded UI, or Material UI under the
[`Workbench UI Standard`](docs/WORKBENCH_UI_STANDARD.md), then collect the
proportional evidence through
[`docs/agents/ui-verification.md`](docs/agents/ui-verification.md). Add a
failing user-facing test before changing browser-visible behavior, inspect the
relevant screenshots, and record the tested workflows, accessibility results,
and visual artifacts in the pull request or internal Project ticket. Material
UI changes also require the independent review defined in
[`docs/agents/ui-visual-qa.md`](docs/agents/ui-visual-qa.md). `npm test` alone
is not enough for browser-visible behavior.

The `fixture:*` npm commands use a cross-platform Node runner and work from Windows PowerShell/cmd as well as macOS and Linux shells. Individual lifecycle commands are also available:

```bash
npm run fixture:build
npm run fixture:start
npm run fixture:wait
npm run fixture:stop
```

Use the fixture for instrumentation, Capture, normalization, and Local Injection delivery changes whenever a unit test alone does not prove browser/runtime behavior.

## Project Architecture

- `src/injected/` runs in the inspected page's MAIN world and instruments official Lightstreamer constructors, listeners, and WebSocket/TLCP fallback diagnostics.
- `src/content/` bridges page messages into extension messaging.
- `src/extension/background.ts` routes messages between the inspected tab and panel.
- `src/extension/panel/` renders the DevTools panel and user workflows.
- `src/core/` contains event envelopes, normalization, filtering, COMMAND state, draft validation, and synthetic event creation.
- `src/bridge/` defines cross-context message contracts.
- `tests/` covers core behavior, instrumentation, panel rendering, bridge validation, and the fixture path.

## Pull Request Process

1. Create a topic branch.
2. Keep the branch focused on one behavior or documentation goal.
3. Confirm that your contribution can be licensed under Apache-2.0.
4. Add or update tests for user-visible behavior and cross-context message changes.
5. Run the relevant checks before opening the PR.
6. Fill out the pull request template.
7. Link related issues with `Fixes #123` or `Refs #123` when applicable.

For documentation-only changes, run at least a local review of links, commands, and claims. For source changes, run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` unless the PR explains why a check is not applicable.

## Review Expectations

Reviewers should look for:

- Correctness of Lightstreamer semantics, especially COMMAND ADD/UPDATE/DELETE and snapshot handling.
- Extension-context boundaries across injected script, content script, background service worker, and DevTools panel.
- Privacy regressions, expanded permissions, remote calls, or persistence changes.
- Analytics, tracking, remote logging, or other off-device data paths introduced without an explicit approved design and matching policy/store disclosures.
- Clear synthetic event labeling and local-only behavior.
- Tests that cover the changed behavior at the right layer.

## Release Changes

Chrome Web Store publishing is maintainer-only. Release packaging and upload details live in [RELEASE.md](RELEASE.md), and maintainer role rules live in [MAINTAINERS.md](MAINTAINERS.md). Store listing copy and generated assets live in `store-listing/`.

Do not commit private release credentials, `.env.release`, CRX private keys, service account keys, or generated private artifacts.

Pull requests that change permissions, host access, data handling, privacy copy, release credentials, extension identity, or store listing metadata require maintainer review before merge.
