# Release Process

This is the local prerelease pipeline for packaging and uploading Lightstreamer Workbench. Chrome Web Store and Mozilla Add-ons receive separate ZIP files with `manifest.json` at the archive root, built from the same source and product version. CRX output is optional for Chrome local/internal distribution.

## Release Authority

The GitHub repository is open source under Apache-2.0. The official Chrome Web Store and Mozilla Add-ons items are controlled by the project maintainers.

- Only release managers or publisher admins listed in [MAINTAINERS.md](MAINTAINERS.md) may upload, submit, stage, publish, cancel, or roll out official store packages.
- Merging a pull request does not authorize a contributor to publish to the official store item.
- Forks must publish under their own publisher account, extension ID, support channel, screenshots, and listing identity unless the maintainers explicitly approve otherwise.
- Release credentials, service account access, publisher membership, CRX private keys, and Chrome Web Store API tokens must never be committed.

Permission, privacy, host-access, remote-communication, or data-retention changes require release-note coverage and maintainer sign-off before publication.

## Version 2.3.0 with Node companion 0.3.0 — December 29, 2026

This release adds live COMMAND searches across Subscriptions, nested JSON
field selection, compact reads and temporary comparisons of selected fields.
Agents can prepare guarded UPDATE patches from Local Effective COMMAND State
and check whether a later Server Update replaced a local change. The npm
package includes the [agent skill](.agents/skills/lightstreamer-workbench/SKILL.md),
read guide and a read-only connection diagnostic. See [setup and upgrade
instructions](docs/browser-agent.md). Live Edge support remains unverified.

**Access and retention.** Browser permissions, website grants and analytics
controls are unchanged. The panel header shows status. From the toolbar,
a person can separately share retained and incoming panel Evidence read-only
during a website session. This can include data from earlier websites.
Programs running under the same account may access shared data, and agent
results may reach a model provider. Selected fields for comparisons expire
automatically. Each agent-prepared Client Message requires approval in the
toolbar. See the [privacy disclosure](PRIVACY.md) and
[panel verification](docs/agents/toolbar-panel-history-evidence.md).

### Browser submission record

On December 29, both stores accepted 2.3.0 for public review. Both still
offered 2.2.0 at submission. Check [release status](https://imom39a.github.io/lightstreamer-workbench-extension/releases/)
before upgrading. Do not resubmit these packages.

- **Chrome Web Store.** The publisher reported `PENDING_REVIEW` for 2.3.0
  with automatic release to 100% after approval. The listing, Native
  Messaging justification and reviewer instructions were updated. The
  nine data categories and privacy policy URL remain unchanged.
- **Mozilla Add-ons.** [Version 6950252](https://addons.mozilla.org/en-US/developers/addon/lightstreamer-workbench/versions/6950252)
  (file `5494251`) showed `Awaiting Review` for desktop Firefox 140+.
  The Developer Hub confirmed the paired reviewer source, Apache-2.0
  license and [submitted notes](https://github.com/imom39a/lightstreamer-workbench-extension/blob/63708dad03b251473cadc88bf88de8c5278df27e/store-listing/firefox-submission.json).
  The public listing describes companion 0.3.0 and panel sharing.
  Mozilla validation `1bcabd354d614769be359fb35470ded0` reported zero
  errors and three warnings. Local web-ext 10.7.0 found the desktop-only
  Android compatibility warning and two generated React DOM `innerHTML`
  warnings in `extension/panel/index.js`.

[Run 52599059231](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/52599059231)
froze the production packages from
[`63708da`](https://github.com/imom39a/lightstreamer-workbench-extension/commit/63708dad03b251473cadc88bf88de8c5278df27e).
The release used macOS 26 Intel runners following Apple Silicon capacity
timeouts. A stalled Firefox dependency install was retried. The resulting
`workbench-release-verification-2` receipt confirmed all nine gates.
Both CI publishers stopped before store operations with `RELEASE_CHROME_CONFIG`
and `RELEASE_AMO_CONFIG`. The local Chrome publisher and Mozilla Developer
Hub submitted the verified files.

| Frozen artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| Chrome `lightstreamer-workbench-v2.3.0.zip` | 588,473 | `6f9ece224603a88d7b892f4d051116e4aa27cbad568d9f8a67ed343756deb7e3` |
| Firefox `lightstreamer-workbench-firefox-v2.3.0.zip` | 590,874 | `e0a4bd6d7f9348a75b6831ee3e2d0dd1f4fd7c32f4a1ffed524a3debd1e1e35e` |
| Firefox reviewer source | 1,037,304 | `1616e1836e896f63ac717225eb4b4b1b4d1191513c2d88512aa2ead461be0e0c` |

Manifest SHA-256 is `e64417ea75a94e0ad2fa89e5ea9c5e267a09594491c7575c2f3c362c9d658f2a`.
Both browser builds reproduced exactly from the reviewer source. Their ZIPs
matched the original 2.3.0 candidate byte for byte. Subsequent changes
covered Linux visual references, Firefox test teardown, runner selection
and docs. Chrome and Firefox passed the official-client companion workflow
on macOS with DevTools closed. One earlier Chrome status read returned
`TARGET_CHANGED` during initialization. A fresh session passed unchanged.

### Companion 0.3.0 on npm

[Run 52576285365](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/52576285365)
published [lightstreamer-workbench-agent@0.3.0](https://www.npmjs.com/package/lightstreamer-workbench-agent/v/0.3.0)
as `latest` with [provenance](https://search.sigstore.dev/?logIndex=4632443228)
from `1706a2b5e4b4d67a8867f17fbedad533bfd542e7`. Registry propagation outlasted
the initial check. The second attempt verified the existing package without
another publish. The public tarball matched the reviewed archive with SHA-256
`068b93c5752fc686c89af6552a3ed7e36bd4bbded4bcfc4a51eca1c15d6566d8`.
The packaged skill and read guide matched the repository byte for byte.
Clean-cache `npx` setup in isolated macOS homes verified Chrome and Firefox
registration. Both the printed configuration and direct `npx` stdio exposed
39 tools, including the new parameters, and denied access without a grant.

## Version 2.2.0 with Node companion 0.2.0 — December 28, 2026

**[Firefox 2.2.0 is public](https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/).**
Mozilla approved [version 6944439](https://addons.mozilla.org/en-US/developers/addon/lightstreamer-workbench/versions/6944439),
file `5488439`, for desktop Firefox 140+ under Apache-2.0. The Developer
Hub retained the paired reviewer source and exact [submission notes](https://github.com/imom39a/lightstreamer-workbench-extension/blob/51812f40793729acc11a452b82d45102733ff58d/store-listing/firefox-submission.json).
The listing and hosted privacy notice cover the new companion. Mozilla
validated upload `ffc74a0c344f4126b43eecac6b8da600` with zero errors and
three warnings. Local web-ext 10.7.0 reported one Android compatibility
warning for this desktop-only build and two generated React DOM
`innerHTML` warnings in `extension/panel/index.js`.

The [signed XPI](https://addons.mozilla.org/firefox/downloads/file/5488439/lightstreamer_workbench-2.2.0.xpi)
was 618,909 bytes. Its SHA-256 matched Mozilla's public digest
`3a4273bfca787c0c7cde1a2e3cfc0108737a728d63e8a237d8d92b94f707c5e8`.
All 35 non-manifest files matched the frozen Firefox ZIP byte for byte.
The parsed manifests matched and Mozilla added five signing files. With
signature checks enabled, Firefox 161.0.1 on macOS installed the signed
XPI in a disposable offline profile. The 2.2.0 panel displayed Evidence
on a loopback page with analytics off and no optional analytics consent.

**Chrome 2.2.0 is public.** On December 29 the Chrome Web Store status API
confirmed `PUBLISHED` for 2.2.0 at 100%. At submission on December 28 the
store accepted the upload and automatic release request, with 2.1.0 then public.
The [listing](store-listing/LISTING.md), Native Messaging justification
and test instructions were saved. All nine data categories stayed selected.

[Release run 52399680954](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/52399680954)
froze production packages from
[`51812f4`](https://github.com/imom39a/lightstreamer-workbench-extension/commit/51812f40793729acc11a452b82d45102733ff58d).
After a macOS runner capacity timeout, the same run's verification receipt
`workbench-release-verification-2` recorded success for all nine gates.
Both automated publishers stopped before any store operations with
`RELEASE_CHROME_CONFIG` and `RELEASE_AMO_CONFIG`. The local Chrome publisher
and Mozilla Developer Hub used the verified files. Do not resubmit them.

| Frozen artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| Chrome `lightstreamer-workbench-v2.2.0.zip` | 577,318 | `170b738cb49300d1eef7f6a683b1dec6a3b4d9237e7889ef7363cbc76b12fcbd` |
| Firefox `lightstreamer-workbench-firefox-v2.2.0.zip` | 579,770 | `2290a32da224cf25d2d3955be9869d63f08abbe2ff53cba854f69f7fc601350a` |
| Firefox reviewer source | 1,006,017 | `045aa5b4622b8bfe61ddffae76c3008d22dc4468ce11a05a662491832ef0ab63` |

Manifest SHA-256 is `653a754b4c1fd642030518daac4ee8376e63fb305c290617caac47b5c0c89c87`.
Rebuilding from the Firefox reviewer source reproduced both packages.

The website session API now accepts MCP stdio calls through a per-user
Native Messaging host. The shared manifest adds `nativeMessaging` for
communication with this local program. Chrome and Firefox share the same
permission and version. No additional website host permissions or analytics
categories are needed. Setup is explicit. Users must grant websites again
because the companion makes those sites accessible to other processes
under the same OS account. Stop keeps the grant. Revoking the last website
disconnects the native host. The 0.1.8 loopback service is incompatible.

The [matching checkout](CONTRIBUTING.md#develop-the-node-companion)
reproduced the bundled companion from a fresh source download. Both frozen
packages passed Native Messaging checks on macOS and Linux. The Windows
jobs covered the browser builds, transport and simulated registration.
Live Windows host registration and Edge still need [manual verification](docs/agents/kiro-edge-verification.md).
See [companion checks](docs/agents/node-companion-verification.md).
The December 28 browser submission was separate from npm publication.

### Companion 0.2.0 on npm — December 29, 2026

[Release run 52544737906](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/52544737906)
published [`lightstreamer-workbench-agent@0.2.0`](https://www.npmjs.com/package/lightstreamer-workbench-agent/v/0.2.0)
as `latest` with [signed provenance](https://search.sigstore.dev/?logIndex=4629597207)
from `29a1f0dadb031970faef852443ce424c3a8ac523`. Its bundled CLI matched
the browser release build. The registry lagged the first verification poll.
The rerun verified the existing package without another submission.
The public tarball matched the reviewed archive byte for byte, with SHA-256
`5d7b052efa4323524856b87a0855f6e06675a65c747d9c016c1cd162874583dc`.
A clean-cache `npx` install on macOS exposed 39 tools through both the
printed configuration and `npx` stdio. See [agent setup](docs/browser-agent.md).

For future companion releases, review the version, [build the archive](CONTRIBUTING.md#develop-the-node-companion)
with Node 24.22.1 and record its SHA-256. Dispatch `agent-companion.yml` on
`main` with the reviewed full `expected_source` commit and `expected_sha256`.
Verification is the default. Set `publish` only for an authorized release.
Only the publishing job uses the `npm` environment and its OIDC trusted
publisher. It checks the verified artifact digest again before publication.
If registry visibility lags, confirm the version and digest on npm before
rerunning the failed job. An existing version is checked without publishing.

## Version 2.1.0 browser agent release — December 24, 2026

**Chrome 2.1.0 is public.** The Chrome Web Store status API confirmed 100% publication on December 28. At submission time, the Chrome Web Store accepted the frozen 2.1.0
ZIP and the request to publish automatically after review. A separate status
check returned `PENDING_REVIEW` for 2.1.0 at 100% and `PUBLISHED` for 2.0.11
at 100%. The listing, fourth screenshot, reviewer instructions and permission
justifications were updated. With maintainer approval, the submission restores
all nine documented data categories that were unchecked in the dashboard.
They describe what inspected applications can contain. This correction does
not add data collection.

**[Firefox 2.1.0 is public](https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/).**
After the maintainer accepted Mozilla's
agreement and policies, the Developer Hub confirmed “Version Submitted” for
the public desktop Firefox listing. [Version 6920621](https://addons.mozilla.org/en-US/developers/addon/lightstreamer-workbench/versions/6920621)
shows file `5464630`, Firefox 140+, Apache License 2.0, the paired reviewer
source and the exact [release and reviewer notes](https://github.com/imom39a/lightstreamer-workbench-extension/blob/bf759fea85d3b0ad3366f7ab9d6530a168c946d9/store-listing/firefox-submission.json).
Mozilla initially showed “Awaiting Review” and then approved the version on
December 24. The public listing, fourth screenshot and hosted privacy notice
now cover browser agent access. The notice retains disclosures for earlier
versions that used the local service.

Mozilla validated upload `b7a161207466430e86f4b539281c76d2` with zero errors,
three warnings and zero notices. One warning concerns Firefox for Android,
which this desktop release excludes. The other two flag generated React DOM
`innerHTML` assignments in `extension/panel/index.js`.

The public API identified 2.1.0 as current and file `5464630` as public.
The [signed XPI](https://addons.mozilla.org/firefox/downloads/file/5464630/lightstreamer_workbench-2.1.0.xpi)
download was 618,057 bytes. Its SHA-256 matched Mozilla's published digest
`6103ccd5bee3da093930c423dc006df3b5fc7e82e46a14a84cd1c535fe08130d`.
All 35 non-manifest files from the frozen ZIP matched byte for byte. The
manifest parsed identically and Mozilla added five `META-INF` signing files.
With signature enforcement enabled, desktop Firefox 161.0.1 on macOS
installed the XPI in a disposable offline profile and opened the 2.1.0
DevTools panel on a loopback page. Evidence was visible. Analytics was off
and the optional native permission was absent.

[Release run 51641961355](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/51641961355)
froze both production packages from
[`bf759fe`](https://github.com/imom39a/lightstreamer-workbench-extension/commit/bf759fea85d3b0ad3366f7ab9d6530a168c946d9).
After two macOS runner capacity failures, `workbench-release-verification-3`
recorded success for all nine gates. The automated publishers stopped with
`RELEASE_CHROME_CONFIG` and `RELEASE_AMO_CONFIG` before any store operation.
The local Chrome publisher used the verified bundle and recorded accepted
upload and submission receipts. Do not rerun publication for this submission.

| Frozen artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| Chrome `lightstreamer-workbench-v2.1.0.zip` | 576,475 | `b0cfff489bf44bdded8a70c63778701f4531f1fdf7beab4d66b1444fee6b86e1` |
| Firefox `lightstreamer-workbench-firefox-v2.1.0.zip` | 578,925 | `15676f3bfc515b60fb92db8827ef51c838d09ce2c30f2898ff50c26888b51b3b` |
| Firefox reviewer source | 981,315 | `00a6cdbcc5713c5a193913fd4f3357d4550c8f7f2f6fc33da32ae461013f835a` |

Manifest SHA-256 is `0d964c9aeae7b592823ce42ed2cf5b4e6d4d4059a2662f593442f74bedc35474`.
Rebuilding from the Firefox reviewer source reproduced every packaged file.

The extension icon now stores exact-origin website permissions in the current
profile. Authorized browser agents can start a session without opening DevTools.
In DevTools a developer can instead enable direct agent access for one panel.
Panel access starts Off. Previous stdio configurations no longer connect to
this build. See [browser agent setup](docs/browser-agent.md) for migration.

The toolbar lets users stop a session, revoke an origin or review one Client
Message. The new `activeTab` and `scripting` permissions support reviewed
delivery and, in Chrome, restoring the packaged scripts on the active tab
after an extension update. Opening the toolbar alone grants no agent access.
This release removes the loopback connection. Persistent host access, Firefox
native data categories and analytics categories stay unchanged. See
[Chrome disclosures](store-listing/LISTING.md), [Firefox disclosures](store-listing/FIREFOX.md)
and [Privacy](PRIVACY.md).

## Local Package

Run the full local gate and create the Web Store ZIP:

```bash
npm ci
npm run release:package
```

`release:package` runs `npm run typecheck`, runs the serialized `npm run test:release`, runs the extension build, validates the built manifest, and writes:

```text
release/lightstreamer-workbench-v<version>.zip
```

The release unit gate reuses the complete `npm test` plan, validated against test discovery, in fresh processes for ordinary tests, IndexedDB tests, and heavy workloads. Every file runs serially, with the existing phase budgets and all explicit latency assertions preserved.

Useful variants:

```bash
npm run release:zip
npm run release:package -- --skip-typecheck
npm run release:package -- --skip-tests
npm run release:package -- --skip-build
```

The package step fails if `package.json` and `public/manifest.json` do not use the same version. Before every store update, bump both versions and rebuild.

The local packager also enforces the Workbench release budget: the stored ZIP must remain below 1 MiB. Inspect the ZIP root, run its integrity check, and record the final byte count with the release evidence.

## Firefox package and first manual submission

Land the reviewed changes on `main` before building either store package. Both
manifests use the version from `package.json` and `public/manifest.json`; Firefox
uses permanent add-on ID `lightstreamer-workbench@imom39a`, desktop Firefox 140+,
and `incognito: not_allowed`. Run the shared gate once, then each browser build:

```sh
npm ci
npm run typecheck
npm run test:release
npm run build
npm run release:zip -- --skip-typecheck --skip-tests --skip-build
npm run build:firefox
npm run release:package:firefox -- --skip-typecheck --skip-tests --skip-build
npm run release:source:firefox
```

Use configured production analytics for the store builds. Real-browser QA uses
analytics-disabled builds or fake ingestion configuration with external traffic
blocked; see [Firefox verification](docs/firefox-testing.md).

Firefox writes `release/lightstreamer-workbench-firefox-v<version>.zip` and
`release/lightstreamer-workbench-firefox-source-v<version>.zip`. The source ZIP
contains locked dependencies and build instructions, plus only the analytics
ingestion configuration already extractable from the extension. Publisher,
account, npm, and signing credentials are excluded. Extract the source into a
fresh directory, run `npm ci` and `npm run build:firefox` with the recorded Node
version, and compare every generated file with the submitted Firefox ZIP.

Run pinned `web-ext@10.7.0 lint --source-dir dist-firefox --output json` under
Node 24. Errors block submission. Record desktop-only Android-version and
generated React DOM warnings with the reviewer source and their disposition.

The first Firefox release is submitted manually from the maintainer's Mozilla
publisher account. Follow [Firefox listing and reviewer instructions](store-listing/FIREFOX.md).
The maintainer completes any binding Distribution Agreement acceptance and
account verification. API credentials are not a prerequisite for this manual
route. Keep Chrome and Firefox upload/submission steps separate. Record
submission, review, signing, and public availability separately for each store;
an uploaded or submitted package is not yet a public release.

## Pinned browser candidate

`.github/workflows/extension-release.yml` prepares one candidate from a verified
commit. Pull requests and pushes run verification only. Manual dispatch defaults
both publication inputs to **false**. Check that repository protections require
the **Extension verification result** check when migrating the workflow.

On a manual run, enter the full approved `expected_source` commit. Publication
requires `main`, that exact checked-out `GITHUB_SHA`, all release gates and
explicit `publish_chrome` or `publish_firefox` intent for each selected store.
If Apple Silicon runners are unavailable, choose `intel_macos` at dispatch
to run the same Chrome and Firefox checks on GitHub's macOS 26 Intel image.
The default remains `macos-latest`. A retry keeps the original runner choice.
Versions must match `package.json` and `public/manifest.json`. Bump both before
a new store release. A matching remote version alone cannot prove which bytes
were submitted. Review
[the Firefox submission metadata](store-listing/firefox-submission.json), update
its release/reviewer notes for the candidate, and commit it before dispatch. An
alternative committed JSON path inside the checkout can be supplied through
`firefox_metadata`. The default metadata explicitly selects the existing
Apache-2.0 license; submission verifies the returned license slug as well as the
release and reviewer notes.

The first package job freezes the Chrome ZIP, Firefox ZIP, paired Firefox reviewer
source and exact submission notes
**before** the heavy gates. `release-manifest.json` v3 binds their filenames,
byte sizes, SHA-256, browser identities, versions, source commit, analytics build
mode and per-channel intent. The extension packages stay separate inside the
same downloadable bundle. No upload command chooses a latest local ZIP.

For a local verification candidate from a clean committed checkout:

```sh
npm ci
node scripts/release.mjs prepare --expected-source FULL_COMMIT_SHA
node scripts/release.mjs restore --bundle release/frozen-input/release-bundle.zip --out-dir release/frozen --expected-source FULL_COMMIT_SHA
node scripts/release.mjs inspect --manifest release/frozen/release-manifest.json --expected-source FULL_COMMIT_SHA
```

The local command defaults to verification-only synthetic ingestion
configuration, regardless of a maintainer's `.env.local`. Store-intent CI builds
require configured production analytics, debug collection disabled and the
existing `analytics:validate` gate. The source archive contains only the same
publicly extractable ingestion configuration. Publisher, signing, account and
npm credentials never enter it. Verification loads the frozen Chrome/Firefox
bytes unchanged; an owned browser profile disables collection through the real
preference/native-consent gates and blocks external traffic. The separate Firefox
consent test continues to use a synthetic configuration.

The full manual gate includes source/unit/docs, Chrome Windows/macOS/Linux,
Firefox latest on all three OSes plus the existing Linux minimum/ESR entries,
reusable full fixture/panel verification, and `npm run test:site`. Pages deployment
stays in its own workflow. Verification produces a manifest-bound JSON receipt
requiring every gate, including preservation of the original downloadable frozen
bundle, to succeed; failure, cancellation or unexpected skip blocks
all selected channels. Existing change-aware aggregate checks remain required.

`workbench-frozen-release-<run-id>` preserves `release-bundle.zip` for 90 days,
including when later checks fail. A successful platform gate also exposes
`workbench-release-bundle-<attempt>`. The bundle is `prepared-unpublished`.
Each store has an independent receipt. Complete any historical release recovery
from the exact workflow and source revision that produced its manifest.

## Automated channel setup and submission

A release manager configures these existing/new GitHub environments and their
secrets; tooling changes alone do not provision publisher access. Restrict each
publication environment to `main` and retain the maintainers' approval policy.
The workflow needs read-only Actions access for same-run artifact/job recovery.

| Location | Configuration |
| --- | --- |
| Repository ingestion secrets | `VITE_LSEW_GA_MEASUREMENT_ID`, `VITE_LSEW_GA_API_SECRET`; these values are intentionally extractable from the store build/source. Debug is forced off. |
| `chrome-store` environment | Variable `CWS_RESOURCE=publishers/PUBLISHER_ID/items/kfpgbhfphbhkebglopimjhfnnmbifocf`; secret `CWS_ACCESS_TOKEN` for a scoped short-lived OAuth token, or `CWS_CLIENT_ID`, `CWS_CLIENT_SECRET`, `CWS_REFRESH_TOKEN` for the documented refresh flow. |
| `firefox-store` environment | AMO API key issuer `AMO_API_KEY` and signing secret `AMO_API_SECRET` from the maintainer's Mozilla publisher account. The permanent existing add-on is `lightstreamer-workbench@imom39a`; create/review the account and accept binding agreements manually. |

Keep Google/Mozilla credentials out of CLI arguments, checked-in files, logs and
artifacts. Google publisher membership and the Chrome Web Store API scope remain
prerequisites from the manual instructions below. Prefer renewable scoped OAuth
or a configured short-lived identity path over pasting a token that will expire
while the full gates run. The adapter's refresh credentials are sent only to
Google's OAuth endpoint, through environment variables. See [Chrome publishing
API](https://developer.chrome.com/docs/webstore/api), [Mozilla API
authentication](https://mozilla.github.io/addons-server/topics/api/auth.html) and
[Mozilla add-on APIs](https://mozilla.github.io/addons-server/topics/api/addons.html).

Chrome uses the v2 exact media upload, fetchStatus and default public-review
publish requests. Firefox uses the v5 existing-add-on **listed** upload and
validation flow, creates one version with its exact paired reviewer source, and
PATCHes translated release notes separately. Each stage persists a JSON receipt
before and after a mutation, and `always()` uploads preserve partial outcomes.
Receipt states distinguish prepared, uploaded, submitted, under review,
approved/signed and publicly available. Submission success is not public release.
Store review remains asynchronous; the CLI reconciles status without waiting
indefinitely.

## Retrying and reconciling a pinned run

Use **rerun failed jobs** or **rerun all jobs on the original run**. A whole-run
retry restores the original frozen bytes. Receipt artifacts are named
`workbench-release-receipt-<channel>-<attempt>`. Each publisher job restores the
latest prior receipt for its channel, checks manifest/source/intent and remote
state before any mutation, and preserves the other channels. A lost/expired
candidate, missing receipt after a started publishing attempt, mismatched source,
different bytes or ambiguous remote outcome stops with an actionable result.
Do not delete those artifacts while a release remains in progress.

For a later read-only store check, restore the original bundle and saved receipt
in an owned checkout of its exact source, then use:

```sh
node scripts/release.mjs reconcile --channel firefox --manifest release/frozen/release-manifest.json --expected-source FULL_COMMIT_SHA --receipt release/receipts/firefox.json
node scripts/release.mjs reconcile --channel chrome --manifest release/frozen/release-manifest.json --expected-source FULL_COMMIT_SHA --receipt release/receipts/chrome.json
```

Supply the original run identity and source context (`GITHUB_RUN_ID`,
`GITHUB_RUN_ATTEMPT`, `GITHUB_SHA`, `GITHUB_REF=refs/heads/main`,
`GITHUB_EVENT_NAME=workflow_dispatch`) and environment-only channel credentials.
This reads remote state and updates the local receipt. A new dispatch requires
its own approved source and version.

Chrome's public API does not expose the uploaded ZIP digest or a durable upload
ID. Its matching version is insufficient for byte equivalence; retry relies on
saved accepted upload/publish receipts tied to the frozen input digest. Firefox
repackages/signs the submitted archive, so its signed file hash differs from the
unsigned frozen ZIP. Accepted upload UUID, version/file identity and exact source
pairing establish the chain; signed output and unsigned input hashes remain
separate. A failed notes PATCH can be retried against the known version without
another upload or version creation. Unknown acceptance stays blocked.

The records below describe earlier releases. Their companion packages, versions
and publication procedures are historical.

## Version 2.0.11 reliability release — preparation, November 30, 2026

This release packages the audit remediation merged from
[pull request 61](https://github.com/imom39a/lightstreamer-workbench-extension/pull/61):
listener-callback fidelity, official-client constructor matching, Capture gating
while no panel is attached, atomic Event History commits with explicit Evidence
Gaps on the memory fallback, bounded page-message validation, capped panel
reconnect backoff, and hidden-panel stale Draft reconciliation. Release
preparation itself is **Non-UI**: both browser versions advance to **2.0.11**,
listing copy and release/reviewer notes change, and no runtime source, panel
control, or visual baseline changes.

Manifest permissions, host access, data categories, consent controls, and
analytics behavior are unchanged from 2.0.10, so no privacy questionnaire or
policy change is required. Companion **0.1.8** remains the matching published
companion: the agent tool list and contracts are unchanged, and the packaged
0.1.8 proof passed against this source. No npm publication is requested.

Before preparation, the Chrome Web Store API reported **2.0.10 PUBLISHED at
100%** with no pending revision, and Mozilla's public API reported **2.0.10
public**. `npm run store:assets` regenerated every listing, docs, and site image;
all of them, including the Local Injection screenshot, match the committed
assets with zero pixel delta, so the committed images are retained.

Local preparation from `npm ci` on Darwin arm64 passed type checking, lint
(0 errors), documentation checks, the serialized release plan (1,602 + 268 + 358
tests, four existing skips), both production builds, and `web-ext@10.7.0 lint`
(0 errors; the known desktop-only Android-version and two generated React DOM
`innerHTML` warnings).

The release source is `b48e7f024e97c9380dc394c2401eac749f62355c` on `main`.
[Release run 46528250524](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/46528250524)
was dispatched with every channel off, so it froze a **verification**-analytics
candidate that is not a store package. Its attempt 1 failed only in the
browser-diagnostics self-test (`ENOTEMPTY` removing the disposable Chrome
profile) before the official-client/MCP journey ran; attempt 2 passed every gate.

[Release run 46536170337](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/46536170337)
was dispatched with `publish_chrome` only, which freezes **production**
analytics. Receipt `workbench-release-verification-1` reports all nine gate
groups successful on attempt 1. Its Chrome publisher stopped with
`RELEASE_CHROME_CONFIG` before any remote operation, because the `chrome-store`
environment holds no credential; the receipt records no operations.
`workbench-frozen-release-46536170337` retains the bundle for 90 days. The frozen
Chrome ZIP is byte-identical to the locally built production ZIP.

| Frozen artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| Chrome `lightstreamer-workbench-v2.0.11.zip` | 562,640 | `ba017eb3a97eeb4b1b53503497c3f8fa144feb3bb83bf7994aaf517fa4e12d79` |
| Firefox `lightstreamer-workbench-firefox-v2.0.11.zip` | 565,048 | `981157e1962f8ef0401dfe54bb6ba57ee7d4c8422d69fdbd0a8127fe1838b775` |
| Firefox reviewer source | 1,009,584 | `e1490fd5b95c54ac5bef363561590323e571bc6abfb374156c19e5b01f2f5a71` |

Manifest SHA-256 is `e1fcd5b873a408ebff3d5802c358c6c65e6dbd8f576b7cfdbefb406cd8356882`.
The frozen Chrome manifest declares version 2.0.11, `storage`, and the Google
Analytics host permission only.

**Both browsers are submitted.** On November 30, 2026, the maintainer-authorized manual
API path, using an in-memory scoped token, uploaded the exact frozen Chrome ZIP
once: `SUCCEEDED`, version **2.0.11**. `DEFAULT_PUBLISH`, warnings blocking,
review required, and 100% distribution returned `PENDING_REVIEW`. A separate
status read confirmed **2.0.11 PENDING_REVIEW** and **2.0.10 PUBLISHED at 100%**.
No dashboard listing copy, screenshots, or privacy answers were changed.

**Firefox is submitted.** On December 1, 2026, the maintainer submitted the
exact frozen Firefox ZIP, its paired reviewer source, and the committed release
and reviewer notes through the authenticated Mozilla Developer Hub. This manual
submission does not change the frozen manifest's `firefox: false` automatic
publication intent. Mozilla's public API then answered `401` for version
2.0.11 (an existing, non-public version; an unknown version answers `404`) and
still listed **2.0.10 public** as the current version, consistent with
**Awaiting Review**. The upload UUID and version and file IDs were not captured
in this record. Companion 0.1.8 remains published; no npm publication was
requested. Store approval is asynchronous; do not reupload an accepted package.

## Version 2.0.10 privacy wording submission — November 3, 2026

The maintainer selected full payload inspection with clearer privacy wording.
This is **Non-UI** release preparation: both browser versions advance to
**2.0.10**, while the existing data-category declarations, native consent,
permissions, Capture, redaction, MCP sharing, and analytics behavior remain.
Companion **0.1.8** remains the matching published companion; this change does
not request a new npm publication.

The policy and both listing drafts explain that sensitive categories can occur
inside captured application values. They distinguish temporary browser Evidence,
deliberate exports/copies, requested MCP sharing, and closed-vocabulary analytics.
The inspected URL is separate from access to the browser's history database;
application location values are separate from device-location access. The Chrome
questionnaire note retains the project's current audit decision without claiming
Google explicitly prescribes all nine categories for every debugger.

Candidate verification, package provenance, store-copy updates, and per-store
submission outcomes must be recorded before declaring this version available.

Local preparation passed type checking, documentation checks, all 2,186 unit
tests in the serialized release plan (four existing skips), both production
browser builds and their extension audits, all 15 analytics-vocabulary validation
requests, four site analytics checks, and eight site browser checks. The Chrome
listing draft was saved with the new explanation; its nine data categories and
canonical policy URL were verified unchanged. The maintainer completed Mozilla
two-step authentication, and its live description and hosted privacy policy were
updated and verified. Preparation checks alone do not establish publication.

The reviewed preparation source is
`179a6cf9559324e5418c837397a0b5f32388331e`. The public policy, export/privacy guide,
and candidate release notes deployed successfully in
[Pages run 41714453489](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/41714453489);
all three live routes returned HTTP 200 with the new wording.

[Release run 41714611335](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/41714611335)
froze production-configured packages and the paired reviewer source in
`workbench-frozen-release-41714611335`, retained for 90 days. The CI browser ZIPs
match the locally verified ZIPs byte-for-byte. A fresh reviewer-source extraction,
locked install, and Firefox build under Node **24.18.1** reproduce all **31**
submitted-candidate output files exactly.

| Frozen artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| Chrome `lightstreamer-workbench-v2.0.10.zip` | 556,302 | `b6c337cafc84109e7ebdbc2ba41bec479d7d871a8655c92432f549572b3e2357` |
| Firefox `lightstreamer-workbench-firefox-v2.0.10.zip` | 558,722 | `072d85ddf2fbe152cf9955381b840622b72fdacd6f5f305861331d60d36ebb91` |
| Firefox reviewer source | 950,569 | `e7d927bfe5567c3df050fe1c95f671e359c5bda9348732c0bb5a7a777bb0f77a` |

**Full frozen verification passed on workflow attempt 2.** The manifest-bound
receipt `workbench-release-verification-2` reports all nine required gate groups
successful. The full panel suite passed in attempt 1. Attempt 2 completed both
macOS gates and the full official-client/MCP journey without source changes or
weaker assertions. Attempt 1's compact 563×700 authored COMMAND journey had
failed on both Playwright attempts waiting for its JSON editor; targeted macOS
and Linux reproductions passed, and its cause remains unestablished. Attempt 1's
macOS jobs could not acquire runners because of hosted arm64 capacity.

**Chrome is submitted; Firefox is publicly available.** Chrome's
workflow publisher stopped before upload because the newly saved wording was
pending review on the old 2.0.9 package. The maintainer-authorized manual path
inspected that revision and returned it to draft. A scoped API status confirmed
2.0.9 `CANCELLED`, then the exact verified frozen Chrome ZIP was uploaded once:
`SUCCEEDED`, version **2.0.10**. `DEFAULT_PUBLISH`, warning blocking, review
required and 100% distribution returned `PENDING_REVIEW`. A separate API read
confirmed **2.0.10 PENDING_REVIEW** and **2.0.9 PUBLISHED at 100%**. This manual
submission is recorded separately; the workflow remains failed at its cautious
pending-revision guard and is not an automated-submission receipt.

Mozilla accepted the exact frozen Firefox ZIP and paired reviewer source through
the authenticated manual Developer Hub path. This separate maintainer-authorized
submission does not change the frozen manifest's `firefox: false` automatic
publication intent. Upload UUID: `6c882eba4a8b46179c3dcb06afb84064`; version ID:
`6661362`; file ID: `5205456`. Validation reported zero errors, three warnings,
zero notices: desktop-only Android-version compatibility and two generated React
DOM `innerHTML` warnings. The version page confirms **Awaiting Review**, existing
**Apache License 2.0**, the exact release/reviewer notes, and attached source.
The finish page confirmed “Version Submitted”. Mozilla subsequently made
**2.0.10 publicly available**: its public API reports file `5205456` as public
and the matching version/download. The downloaded XPI is 596,741 bytes, SHA-256
`23b71584f39f8b39a64c2cf21d054f07ce470aef22ba07d57efad91b18bf36e9`,
matching Mozilla's published digest. Thirty packaged files match the frozen
unsigned input byte-for-byte; manifest JSON is semantically identical with
formatting changes. Five added `META-INF` files contain signing metadata. A separate installed-XPI
smoke attempt could not reach Firefox 157.0.1's Marionette listener in its owned
disposable profile within the startup bound, before installation. Only that
owned hung browser was stopped. Signed-install behavior is not established by
this attempt; the complete frozen Firefox platform gates remain successful.

The retained [manual publication records](docs/agents/privacy-release-2.0.10.json)
bind both submissions to the original source, manifest digest, exact unsigned
package hashes, full verification receipt and separate per-channel outcomes.
Neither browser package was rebuilt after freezing. Companion **0.1.8** remains
published; no npm publication was requested.

The Chrome workflow environment is restricted to `main`, with its existing
public resource identity and production ingestion settings. The ephemeral
publisher token was removed after the completed workflow attempt. Manual API
submission used an in-memory scoped token; no account permission or global
gcloud configuration was changed.

An isolated store-asset regeneration preserved the current source assets.
Four screenshots reproduce exactly; the Local Injection sample now exposes
incomplete native-baseline fixture metadata and was not adopted. Generated
icon, promo, gallery, and social-card byte differences have zero pixel delta.
Internal follow-up `privacy-release-20261103-01` (verification and submission)
is **Done**; `privacy-release-20261103-02` (screenshot fixture) remains **Todo**
in Project #2. They are draft items, not repository Issues. Store approval is
asynchronous; do not rerun publication or reupload these accepted packages.

## Version 2.0.9 public availability — November 3, 2026

The public [Chrome Web Store listing](https://chromewebstore.google.com/detail/lightstreamer-workbench/kfpgbhfphbhkebglopimjhfnnmbifocf)
and [Mozilla Add-ons listing](https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/)
both offer **2.0.9**, verified on November 3, 2026. Chrome reports an October 7,
2026 update; Mozilla reports October 6, 2026 and offers a package download.
This confirms public availability. It does not add installed-package verification
evidence. The submission record below preserves the status at submission time.

## Version 2.0.9 submission record

The maintainer authorized Chrome and the first public Firefox release with the
same extension version, after all work reaches `main`. Chrome product work was
landed at `637e20ca3e088609b0421e988d8afa854016de0d`; the reviewed Firefox and
shared-companion changes reached remote `main` at
`55f9cdee7be1ec02154cb81f929fb5cb17c7981d` before either store package was built.
Both **2.0.9** packages were submitted on **October 6, 2026** and are awaiting
store review. Companion **0.1.8** is published. Store submission does not
establish public availability or signed-install proof.

Firefox keeps the shared Capture, Evidence/COMMAND, Local Injection/Scenario,
reviewed Server Injection, exports, and MCP behavior. One companion verifies
the approved add-on's registered UUID origins and routes simultaneous Chrome
and Firefox panels by exact Panel Session. It reads bounded profile registry
and preference mapping files without executing them.

Firefox requires native installation consent for MCP application-data sharing.
Arbitrary inspected fields can include all sensitive categories declared in its
manifest; recognized credential redaction cannot guarantee their absence.
Agent access remains On by default with a per-panel Off control. Analytics is
optional and starts Off: native technical-and-interaction permission and the
Workbench preference must both allow sending. A transient consent window owns
the required direct user gesture. Cancellation, Deny, opt-out, and native
revocation are tested. Cancel/Deny saves Off; Allow/On and Deny/Off survive panel
recreation without another permission request. Opt-out/revocation erase analytics identifiers. Private
browsing is disabled. Chrome's permissions and analytics defaults are unchanged.

The store privacy audit also corrects Chrome's data-category declarations to
cover all nine categories that captured application Evidence can contain.
The previous saved form declared only user activity and website content. This
updates the disclosure of existing local/MCP handling; it adds no collection
path, recipient, or Chrome permission. The public policy and listing describe
the same boundary. Google's [data-handling FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq)
requires disclosure even when processing is local.

The local stable-Firefox official-client proof passes Capture, IndexedDB, MCP
discovery/read budgets, duplicate Local Injection suppression, Scenarios and
Checkpoints, exact reviewed Server Injection with one send/receipt recovery,
observed application effects, and revocation. Full Chrome panel verification
passed 427 checks with no baseline changes. Independent review of 26 Firefox
images and eight browser/result records passed. The full Windows/Linux unit
and official-client gates passed in [verification run 37520657321](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/37520657321).
Windows verification exposed UTF-8 handling and a preference-readiness race
across DevTools recreation in the developer-only driver. The bridge uses
explicit UTF-8 and the selected window viewport; saved-setting toggles wait
for the loaded, enabled checkbox and use trusted Space input after reopening.
Evidence scans now yield through browser port tasks or
Node immediate tasks rather than accumulating zero-delay timer pauses between
256-record batches. This is Non-UI and preserves cancellation, budgets, latched
read points and retention guards; 27 focused checks passed.

Final exact-source gates passed on `55f9cde`:

- [Companion and browser run 37522892158](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/37522892158): one exact npm artifact, Chrome on Windows/macOS/Linux, Firefox stable on all three platforms, minimum 140.0 and both ESR lines on Linux, bundle assembly, npm publication and registry verification.
- [Unit and official-client run 37522892023](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/37522892023): full Windows/Linux unit gates and official-client/MCP verification.
- [Public documentation run 37522892175](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/37522892175): site build and deployment; live privacy, support and MCP pages returned HTTP 200 with matching disclosures.

Configured production store packages were built on macOS arm64 with Node.js
**24.19.0** and locked dependencies. Both pass ZIP integrity, root manifest,
version, and the strict 1 MiB extension budget. Firefox lint and AMO validation
report **zero errors, three warnings, zero notices**. The warnings are one
Android-version warning outside the desktop release and two generated React DOM
`innerHTML` warnings. A fresh source extraction, `npm ci` and
`npm run build:firefox` reproduce all **30** Firefox output files byte-for-byte.

| Artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| Chrome production `lightstreamer-workbench-v2.0.9.zip` | 553,067 | `38fd8d8afa9cbd0040d642a054be1205d48e55480d924b2f7dcf275f12c974ce` |
| Firefox production `lightstreamer-workbench-firefox-v2.0.9.zip` | 555,441 | `af49374120587e9c30b4364a8c90d168a6ab4a6d659fecb001c26f4e8c4ef62a` |
| Firefox reviewer source `lightstreamer-workbench-firefox-source-v2.0.9.zip` | 895,806 | `537a68af7589d71e0e6f0a19354feb58da467c6258efa33588bd7bca70dcbc5f` |
| Published `lightstreamer-workbench-agent-0.1.8.tgz` | 204,252 | `cb0187bb9304ab5214809d96126d916fe239fff77887be8e56f7e7d2abc66a4c` |
| CI `lightstreamer-workbench-mcp-v2.0.9.zip` | 758,045 | `5da657fc32584782a445129c231d8b1e9dbc05aaf05fb6b9aed29e91f82b9fa2` |

The npm registry's `latest` is **0.1.8**, its `gitHead` is the full reviewed
source above, and its public tarball matches the tested CI bytes. The
[GitHub release](https://github.com/imom39a/lightstreamer-workbench-extension/releases/tag/agent-v0.1.8)
contains that tarball, the exact CI bundle and `SHA256SUMS`; all three anonymous
asset downloads returned HTTP 200 with matching digests. The immutable bundle's
`prepared-unpublished` manifest describes assembly before publication. Its
included Chrome ZIP has analytics disabled for verification; only
`extension/background.js` differs from the configured Chrome store build.
The npm publication guard is restored to **false**.

The Chrome dashboard confirms submitted draft **2.0.9**, **Pending review**,
and published version **2.0.8**. The final submission kept **Publish
automatically after review** checked. The listing, reviewer instructions and
all nine data-category declarations were saved before submission; the five
approved screenshots, icon and promotional assets are retained.

The first Firefox listed submission validates permanent ID
`lightstreamer-workbench@imom39a`, slug `lightstreamer-workbench`, version ID
**6548853** and file ID **5092992**. Its
[publisher version page](https://addons.mozilla.org/en-US/developers/addon/lightstreamer-workbench/versions/6548853)
confirms **Awaiting Review**, desktop Firefox **140.0+**, Apache-2.0 license,
attached reviewer source and saved reviewer/release notes. Listing description,
privacy disclosure, icon, five shared screenshots/captions, homepage and support
resources were saved. AMO presented no new binding agreement step in this flow;
the maintainer had already confirmed policy/agreement review and account setup.
The planned [public AMO URL](https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/)
is not yet publicly available. Mozilla approval, actual signed-package
provenance and ordinary-user installed verification remain pending.

## Version 2.0.1 Preparation Record

Version 2.0.1 is a Non-UI maintenance release of the verified 2.0.0 extension. It changes the package version metadata only; it does not change extension runtime behavior, permissions, data handling, UI, Capture, Event History, or Local Injection semantics. The post-2.0.0 product-source delta is empty. The only intervening repository change updates the internal feature-opportunity assessment and does not ship in the extension package.

The preparation gate completed on 2026-08-12 from base revision `4022f4a130c219567785ca9a99f57625e2b92862` on Darwin arm64 with Node.js `v25.9.0` and npm `11.12.1`:

- `npm ci` completed with zero reported vulnerabilities.
- `npm run store:assets` completed. All three Store screenshots remained byte-identical; the other generated images remained visually identical and their timestamp-only PNG metadata changes were omitted from the release diff.
- `npm run release:package` passed type checking, the serialized `899/899` test suite, the production build, and the release extension audit.
- `release/lightstreamer-workbench-v2.0.1.zip` is 1,041,359 bytes, 7,217 bytes below the strict 1 MiB budget, with SHA-256 `47de573877f632e1cc2291febce14e7fa4efcd9f4fbb1ab37a862a1c657c7678`.
- Compared with the verified 2.0.0 ZIP, `15/16` archive entries are byte-identical. The only changed entry is root `manifest.json`, and its only change is the version from `2.0.0` to `2.0.1`.
- ZIP integrity passed with `manifest.json` at the archive root. The archive and `dist/` manifests are byte-identical, declare version `2.0.1` and Manifest V3, and add neither a `permissions` key nor `unlimitedStorage`.
- `npm run docs:check` passed, and `npm run test:site` passed the isolated site audit and `4/4` browser tests.

The artifact was uploaded on 2026-08-12 to Chrome Web Store item `kfpgbhfphbhkebglopimjhfnnmbifocf` and saved as the version 2.0.1 draft. The dashboard continues to show version 2.0.0 as the published package. The draft Store listing was updated from the maintained `store-listing/` sources with the current description, first-party homepage and support URLs, icon, three screenshots in the prescribed order, small promo tile, and marquee promo tile. No review submission, rollout, publication, Git tag, commit, or push was performed.

## Version 2.0.2 Preparation Record

Version 2.0.2 packages the current Workbench workspace, including Local Injection Scenarios, the Notifications document, the retained Event-order rail, two-line Scope rows, and the selected-update Fields layout. It keeps the existing Manifest V3 permissions, local-only data handling, temporary Event History, and Local Injection server boundary.

The preparation gate completed on 2026-08-30 from base revision `f3e1c0b3606b07bcd31b240a3a5b66e576e92ede` on Darwin arm64 with Node.js `v25.9.0` and npm `11.12.1`:

- `npm run store:assets` regenerated the maintained Store and documentation images.
- `npm run release:package` passed type checking, `1592` tests with `1` skipped, the production build, and the release extension audit.
- `release/lightstreamer-workbench-v2.0.2.zip` is 442,514 bytes with SHA-256 `fead74c24c766d6eaeed985d90e2eb305d5c87dd225a40fd03fc0a4a008f5c5a`.
- ZIP integrity passed with `manifest.json` at the archive root. The archive, `dist/`, and `public/` manifests are byte-identical, declare version `2.0.2` and Manifest V3, and declare neither `permissions` nor `host_permissions`.
- The package was uploaded to Chrome Web Store item `kfpgbhfphbhkebglopimjhfnnmbifocf`; the dashboard showed draft version `2.0.2` and published version `2.0.1`.
- The publisher manually submitted version 2.0.2 for Chrome Web Store review on 2026-08-30. Review and publication remain Chrome Web Store states; no Git tag, commit, or push was performed by this preparation task.

## Version 2.0.3 Preparation Record

Version 2.0.3 is the next candidate above the published 2.0.2 package. It adds Client Message capture, reviewed Server Injection through the inspected client's current Session, Message Recipes, and limited privacy-controlled usage analytics. The Store copy and public site now distinguish Local Injection from Server Injection, describe rolling Event History accurately, and disclose the analytics boundary and persistent off switch.

The local preparation gate completed on 2026-09-09 from base revision `b0b0c85f358f270632acb598e655c9f4e3da644b` on Darwin arm64 with Node.js `v25.9.0` and npm `11.12.1`:

- `npm run analytics:validate` covered all 15 allowed event types. The collection-debug run sent three synthetic events, and GA4 DebugView showed `panel_opened`, `page_view`, and `feature_used` in the dedicated property.
- `npm run store:assets` generated five 1280 x 800 screenshots plus the icon and promo tiles. The complete Store set and its matching website images were visually inspected, including the Server Injection review state.
- `npm run typecheck`, `npm run docs:check`, and `npm run test:site` passed. The full serialized unit gate passed 136 test files with 1,638 tests passed and 1 skipped.
- `CI=1 npm run test:ui` passed `210/210`. Analytics-specific independent review recorded no open visual, responsive, forced-colors, accessibility, or browser-diagnostic findings; four Darwin Local Injection baselines were normalized for the current deterministic scrollbar reservation.
- `npm run test:ui:extension` passed the shipped unpacked-extension smoke, dual-panel isolation, and panel-disposal cleanup. `npm run fixture:test:browser` passed `9/9` official-client scenarios, including one-send Server Injection and Message Recipes.
- `release/lightstreamer-workbench-v2.0.3.zip` is 461,676 bytes with SHA-256 `a4c83c580a1d7c91bc87bbe235dccba83c4a2957920c858e92cb8b21e425fd3b`, below the strict 1 MiB budget. ZIP integrity passed, and the archive, `dist/`, and `public/` manifests are byte-identical.
- The Manifest V3 package declares version `2.0.3`, `storage` for the analytics preference and random installation identifier, and `https://www.google-analytics.com/*` for fixed service-worker Measurement Protocol events. It does not request `unlimitedStorage`, ship a remote analytics SDK, or expose captured Evidence to analytics.

The Chrome Web Store dashboard was audited and updated from `store-listing/LISTING.md` on 2026-09-09. The verified 2.0.3 ZIP is the unpublished draft, and the listing now has the current description, privacy disclosures, reviewer instructions, icon, five screenshots, and both promo tiles. The dashboard still shows 2.0.2 as the published package. The candidate was not submitted for review or published, and no Git tag or rollout was created.

## Version 2.0.5 Preparation Record

The public Chrome Web Store listing showed 2.0.4 on 2026-09-29, so 2.0.5 is the next extension update. This preparation uses product source revision `c8dd5c6ee56dd4746864c4785b3d0c3aaeec6fd3` plus documentation and site-copy changes that do not enter the extension ZIP. The extension includes automatic Panel Session Agent access through a local MCP companion, scoped and byte-bounded Evidence tools, and reviewed Local Injection. Its Manifest V3 removes the 2.0.4 `nativeMessaging` permission; `storage` and the Google Analytics host permission remain.

The local preparation gate completed on 2026-09-29 on Darwin arm64 with Node.js `v25.9.0` and npm `11.12.1`:

- `npm ci` completed. `npm audit --omit=dev` reported zero production dependency advisories; the full development dependency audit reported two high and three moderate advisories in browser/test tooling and an MCP SDK transitive dependency. `npm run release:package` passed type checking, 1,872 unit tests with one skipped, the configured production build, and the extension audit.
- `npm run agent:test:extension` passed the installed companion proof, same-tab dual-panel isolation, panel disposal, and portable Chrome connection/revocation proof. `npm run agent:test:browser` passed the real MCP-to-official-client app proof and 13 headed fixture scenarios with one intentional skip.
- `npm run store:assets` regenerated all five Store screenshots, icon, promo tiles, and site images; every generated image was pixel-identical to its checked-in counterpart, so timestamp-only PNG differences were omitted. The five Store screenshots were visually reviewed.
- The public homepage now explains Agent/MCP access and its data-sharing boundary. `npm run docs:check` and `npm run test:site` passed; the latter verified site routes, website analytics, desktop and mobile layout, and accessibility.
- The configured Store ZIP is `release/lightstreamer-workbench-v2.0.5.zip`, 506,533 bytes, SHA-256 `5f9e6b17a913256d3f4fbfe891dcf80e18177e4029ae97dfef21c12de8b18328`. ZIP integrity passed. All 26 entries are release assets; the ZIP-root, `dist/`, and `public/` manifests agree on version 2.0.5.

The [verified main-branch companion bundle](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/36547823118) contains `lightstreamer-workbench-agent-0.1.2.tgz` and an analytics-disabled extension ZIP from the same product source. The configured Store ZIP differs only in `extension/background.js`; use the configured ZIP for Store review. The npm publish job was skipped and the npm registry returned 404 after the September 29 unpublish. The exact tested tarball is now also in the [public MCP companion 0.1.2 release](https://github.com/imom39a/lightstreamer-workbench-extension/releases/tag/agent-v0.1.2), tagged at source commit `c8dd5c6ee56dd4746864c4785b3d0c3aaeec6fd3`. An anonymous download matched SHA-256 `6a7a30a0def5838743aa40d732142849673e8977a85cd6eaa5a39688fca84ae1`; installing that tarball and printing a local MCP configuration succeeded. The Store package was uploaded successfully on September 29, 2026 as a 2.0.5 draft; 2.0.4 remains published. The public companion installation path is verified. Reviewer instructions with the public release and setup guide were saved in the dashboard, and the matching public guide deployed from merge `c616c1feed2d81187bd4879b7f52e233f59ed835`.

The draft listing has the 2.0.5 Agent/MCP description and a short release note. Its fourth screenshot now shows the connected Agent access control and setup pane, replacing the Notifications image; the other four screenshots, icon, and promo tiles remain unchanged. The Store confirmed the listing save. The matching Agent setup guide image is live on the public website.

The 2.0.5 revision was submitted through Chrome Web Store API v2 with `DEFAULT_PUBLISH` on September 29, 2026. The API reported `PENDING_REVIEW` at 100% distribution, and the dashboard independently showed “This draft is pending review.” Google has not yet approved or published 2.0.5; the public version remains 2.0.4.

## Version 2.0.6 Preparation Record

Version 2.0.6 is a Non-UI MCP maintenance release based on verified product source `6feda64a28f3d0253f1c48f26f51370a48cd8646`. It removes cached Evidence from operational status, enforces serialized response budgets for every MCP tool, and pages large discovery and diagnostic lists. Companion 0.1.3 supplies the matching response guard and global pagination fixes. Extension permissions, Capture, Local Injection semantics, and the configured analytics boundary are unchanged.

On September 29, 2026 the Store API confirmed 2.0.4 published and 2.0.5 pending review. At the maintainer's request, the pending 2.0.5 submission was canceled before preparing this replacement. npm publication remains disabled during the post-unpublish package-name hold.

The release source is `3d2fed499d6c097eef3a360a033cd40ab77785a0`. `npm run release:package` passed type checking, 1,891 tests with one skipped, the configured production build, and the extension audit. `npm run test:site` passed all eight browser tests and the site/analytics checks; `npm run docs:check` passed.

The configured Store ZIP is `release/lightstreamer-workbench-v2.0.6.zip`, 509,102 bytes, SHA-256 `64928ae2dc4ea543272213180e17a6c7e2d644daceb56276e04aa4ab0815c2b3`. All 26 archive entries passed integrity checking; the ZIP-root, built, and public manifests agree on 2.0.6. The manifest differs from 2.0.5 only by version. The packaged background contains the configured analytics values. The Store API accepted this exact ZIP with `uploadState: SUCCEEDED` and `crxVersion: 2.0.6`.

Companion 0.1.3 passed the [release workflow](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/36630718715), including installed-artifact and response-budget checks on Windows, macOS, and Linux and bundle assembly. A version-specific release-test fixture initially prevented assembly; the final source derives its integration fixtures from package metadata and passes all 12 packaging/preparation tests. Rebuilding from that final source produced the byte-identical Store ZIP above.

The exact tested tarball is published in [MCP companion 0.1.3](https://github.com/imom39a/lightstreamer-workbench-extension/releases/tag/agent-v0.1.3), tagged at the release source commit. Its `gitHead` matches that commit and its SHA-256 is `9d99c852f876399284101c200555ba1260b6144ce9124a75c9985c40a22d31e9`. An anonymous download matched the digest, and installation plus local MCP setup succeeded. The public release also includes the matching bundle, release plan, and `SHA256SUMS`. The bundle SHA-256 is `0f5ce8c1435ed0acb6a200d2f95c114a94156278e9ded5d814c347cc891c899c`. Its extension ZIP has analytics disabled and differs from the configured Store ZIP only in `extension/background.js`.

Version 2.0.6 was submitted on September 29, 2026 through Chrome Web Store API v2 with `DEFAULT_PUBLISH`, blocking on warnings and requesting 100% distribution. A subsequent status read confirmed 2.0.6 `PENDING_REVIEW` and 2.0.4 `PUBLISHED`. Google has not yet approved 2.0.6.

The Mac was locked, so the Store dashboard description and reviewer fields could not be refreshed. The submission retains the existing 2.0.5 feature description and 0.1.2 reviewer link; the public setup guide now identifies 0.1.3, and that older GitHub release starts with a notice directing current setup and Store review to 0.1.3. The maintained 2.0.6 text in [`store-listing/LISTING.md`](store-listing/LISTING.md) is ready for a later dashboard update; it was not saved to the Store during this submission.

## npm companion 0.1.4 Publication Record

Companion 0.1.4 was published to npm on September 30, 2026 after the full-unpublish package-name hold. It contains the same runtime as 0.1.3 and updates the package README with version-pinned npm setup instructions. Source commit `fcdff7d7ba696054484f8d668116abb70ce31a72` passed the [companion workflow](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/36682448324): one tarball, installed-artifact and response-budget checks on Windows, macOS, and Linux, and matching bundle assembly.

The exact tested tarball was published through the authenticated maintainer CLI to recreate the deleted npm package. The first authenticated upload returned an npm processing conflict; retrying the same bytes succeeded. This bootstrap publication has npm registry signatures but no CI provenance attestation. Its SHA-256 is `6f43a9a5564a349d7f6dc0586733445cd5aec303509166c2818aeeda3d4a591b`, size 180,224 bytes. The public registry reports version and `latest` tag 0.1.4 and the matching source `gitHead`. An anonymous tarball download was byte-identical to the CI artifact; installing from npm and running the version-pinned `npx` setup command succeeded.

The GitHub Actions trusted publisher was restored for repository `imom39a/lightstreamer-workbench-extension`, workflow `agent-companion.yml`, and environment `npm`. The repository publication variable remains `false` outside planned releases. A Store API status read on September 30 confirmed extension 2.0.6 `PENDING_REVIEW` and 2.0.4 `PUBLISHED`; npm publication does not change the Store release state.

## Extension 2.0.7 and npm companion 0.1.5 Release Record

Product source is `c0f250cba93d5399553f201d9995cd284be1bd26`, pushed to `main` on September 30, 2026. Extension 2.0.7 and companion 0.1.5 fix COMMAND Clear/replay and exact whitespace-key handling, bound historical bookkeeping and retained runtime ownership, preserve encoded JSON during credential redaction, propagate read cancellation, and validate companion identity before reuse. The new exact-key `query_command_state` and existing-receipt `wait_for_operation` tools return bounded results with certainty and provenance. Server Injection preserves accepted correlation receipts and refuses new sends when that receipt capacity is reached. Capture, Local/Server Injection boundaries, extension permissions, and analytics disclosures retain their existing contract. Active COMMAND state and retained Evidence remain proportional to workload; total Chrome heap attribution remains a measurement gap.

Local verification on Darwin arm64 with Node.js `v25.9.0` and npm `11.12.1`:

- `npm ci`, type checking, and the configured production build passed. The serialized package gate passed 185 files with 1,980 tests and one existing opt-in workload skipped. The complete panel browser suite passed 338 checks without baseline changes; nine affected media checks and independent visual review passed.
- The actual versioned companion-to-Chrome-to-official-Lightstreamer proof passed the new key-state/read-point/provenance/receipt assertions, Local Injection transports, duplicate suppression, ordered Scenario, and revocation. The official extension suite passed 13 checks with one existing opt-in 100k-capacity check skipped. An initial Scenario source-selection timeout was followed by three unchanged isolated passes and a full passing rerun; its cause was not established as a production defect.
- Store assets were regenerated. Ten changed screenshot/site exports passed independent comparison; timestamp-only icon and promo changes were omitted. Site verification passed eight browser checks and four analytics unit checks. Documentation and 17 packaging/version/publication-tooling checks passed.
- The configured Store ZIP, `release/lightstreamer-workbench-v2.0.7.zip`, is 516,955 bytes with SHA-256 `4b88e4ec863fb0881e20925fbbd43bd7fa4a0068b639d5e1b91fbd27a871068d`. All 26 DEFLATE entries passed integrity checking; the root, built, and public manifests agree on 2.0.7. Permissions remain `storage` and the existing Google Analytics host permission. The final configured rebuild produced the same digest.

The same companion tarball passed installed-package and response-budget checks on Windows, macOS, and Linux in [release run 36741764070](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/36741764070). npm trusted publication with signed provenance succeeded at version 0.1.5. The immediate registry-check step returned 404 before the new version became visible, leaving that workflow marked failed. A later registry read independently confirmed `latest: 0.1.5`, the exact source `gitHead`, and SHA-512 integrity against the tested tarball. Publication was not repeated. Future verification retries only temporary 404 visibility within a fixed budget and rejects wrong name, version, source, or digest. The publication guard was restored to `false`.

The [public 0.1.5 release](https://github.com/imom39a/lightstreamer-workbench-extension/releases/tag/agent-v0.1.5) includes the exact 184,037-byte npm tarball, SHA-256 `6f0b546793d2ae4a659b04166215285b94486e50c34394b41cdec5cd0629d430`, and a matching extension bundle, SHA-256 `4840cfeeeeabbe7e479499f200d955136cd60b1c01d5db483815ba8ce84f5fdb`. The 701,712-byte bundle records the clean product source, artifact sizes/digests, and preparation state. Anonymous download matched the bundle digest; the inner companion matches the tested tarball. Its analytics-disabled extension differs from the configured Store ZIP only in `extension/background.js`. Published npm setup succeeded for both Store and unpacked extension IDs with a pinned version, authentication off, and no extra environment configuration.

The broader [fixture run 36741764139](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/36741764139) passed its official-client/MCP proof but exposed a test-runner classification error on Ubuntu and Windows: the new 4,200-update churn regression exceeded the ordinary five-second budget. That regression now uses the existing serialized heavy-work lane. Its workload, assertions, runtime limits, and skips are unchanged; the runner-plan contract verifies all 185 files remain classified exactly once. Follow-up commits change release verification, test classification, and public documentation; they do not change the published companion or configured Store artifact.

Chrome Web Store API accepted the configured 2.0.7 ZIP with `uploadState: SUCCEEDED`. After the maintainer resumed publishing on September 30, 2026, the current description and npm 0.1.5 reviewer instructions were saved and verified. Listing and public-policy wording now distinguish normal Retention Advance from acceptance failure and disclose the existing bounded journal recovery to memory; runtime behavior, permissions, and analytics are unchanged. Existing privacy answers, permission justifications, homepage/support/privacy URLs, and free public distribution were confirmed. The maintainer chose to keep all five current Store screenshots; none was removed or uploaded.

The Store accepted the review submission with `DEFAULT_PUBLISH`, warning blocking, review required, and 100% distribution. A separate API status read and refreshed dashboard confirm 2.0.7 `PENDING_REVIEW`; 2.0.6 remains `PUBLISHED` at 100%. Version 2.0.7 will publish automatically after approval. Approval and actual public availability are still pending. The public site directs 0.1.5 users to the ready-built 2.0.7 download while Google reviews the Store update. The maintained checklist is in [`store-listing/LISTING.md`](store-listing/LISTING.md).

## npm companion 0.1.6 Publication Record

Companion 0.1.6 was published on October 1, 2026 from `d857640c2e54908fe740b464a6e0de83260de239`. This documentation patch replaces the long npm README with a concise overview, direct Chrome Web Store link, version-pinned MCP setup, brief data guidance, and links to the public user guides and GitHub. Package description and homepage now address end users. The runtime is unchanged from 0.1.5 and still pairs with extension 2.0.7; no extension package was uploaded or submitted for this change.

The exact 182,585-byte tarball passed Windows, macOS, and Linux installed-artifact and response-budget checks and bundle assembly in [publication run 36866207287](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/36866207287). npm trusted publication succeeded with signed provenance. Its SHA-256 is `70d3e0775c69c3ede8d5c28b96679b93eba858a08adaa892236e160dfd3032ab`. Comparison with published 0.1.5 confirms that only README and package metadata changed; the CLI's embedded package metadata explains its byte difference, and its executable code is identical.

The workflow's final registry check exhausted its two-minute visibility window, leaving the run failed solely at that step. npm [scans publications before making them available](https://github.blog/changelog/2026-07-28-npm-publish-time-malware-scanning-and-dual-use-metadata/), typically for about five minutes and sometimes fifteen or longer. Publication was not repeated. Subsequent public registry verification confirmed version and `latest` 0.1.6, the exact source and integrity, the reviewed README, and an anonymous tarball download matching the tested artifact. The published `npx` setup command also passed. The verifier now allows fifteen minutes between bounded requests while still retrying only 404 and rejecting mismatched artifacts or other errors immediately; its delayed-visibility regression and existing tooling tests passed. The repository publication guard is `false`.

The site guide uses 0.1.6 for new setup while retaining the existing matching 2.0.7 extension download during Store review. User-facing site checks and documentation checks passed. The complete work and evidence are tracked under ignored `.scratch/npm-readme-cleanup/`.

## Extension 2.0.8 and npm companion 0.1.7 Release Record

The maintainer requested Chrome Web Store and npm publication on October 2, 2026. The publisher API and public Store listing first confirmed extension 2.0.7 published at 100%; npm confirmed companion 0.1.6 as `latest`. This release packages reviewed product revision `22943ba2eb158d2cfb6cc02d7117e0ef7800fdef`: simplified workspace copy, preserved editor focus, bounded deleted COMMAND-key history, and captured-update Scenario composition with paged discovery, explicit atomic batch adds, an ordered queue, and one focused editor. Member switching and Undo preserve reading positions; generic MERGE/DISTINCT Steps use Item update labels.

Release preparation is **Non-UI** relative to that product revision: package versions, matching setup guidance, listing copy, and generated Store/site assets change; no runtime source, panel control, interaction, or visual baseline changes. The accepted product UI, independent reviews, 412-check Darwin browser gate, and official-client/MCP proofs are recorded in [`panel-simplification-evidence.md`](docs/agents/panel-simplification-evidence.md) and [`scenario-capture-workspace-evidence.md`](docs/agents/scenario-capture-workspace-evidence.md). The exact product revision also passed the Windows/macOS/Linux companion workflow [36932983156](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/36932983156) and official-client/fixture workflow [36932983096](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/36932983096).

Fresh local preparation on Darwin arm64 with Node.js `v25.9.0` and npm `11.12.1` passed:

- `npm ci`, type checking, all 188 serialized unit files with 2,025 tests passed and one existing optional workload skipped, production build, and extension audit.
- `npm audit --omit=dev` reported zero advisories. The full audit reported nine development-tooling advisories (six high, three moderate); dependency versions were not changed.
- Store asset regeneration and visual inspection of all five 1280×800 screenshots and the site social card. Pixel-identical icon/promo changes were discarded; current panel and site images are retained.
- Documentation checks, four site analytics unit checks, eight site browser checks, and all 18 publication-planner/verifier/bundle checks.
- `release/lightstreamer-workbench-v2.0.8.zip`: 523,544 bytes, SHA-256 `5224a4de515b0a1c4700adaa1bd812eb461f363c3e0b3e929d66bd1c0ae80667`. All 27 archive entries passed integrity checking; root, built, and public manifests agree on 2.0.8. Manifest V3 permissions remain `storage` and the Google Analytics host permission, with no `unlimitedStorage`.

Release source `d386509d5aca358ce6058aa799e537dc4bbec9af` was pushed to main. The exact 182,586-byte companion tarball passed Windows, macOS, and Linux installed-package and response-budget checks in [release run 36996090617](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/36996090617), then published through npm trusted publishing with signed provenance. The complete workflow passed. npm `latest: 0.1.7`, source `gitHead`, SHA-512 integrity, the reviewed README, and an anonymous tarball download were independently verified. SHA-256 is `fde0c41dc75440d02ab9074812d152f03d41990045c3172e95cadee1fa3db95a`. Fresh published `npx` setup prints the pinned 0.1.7 command with authentication off and no extra environment configuration. The companion's executable runtime is unchanged from 0.1.6; package metadata and README pin the new matching pair. The publication guard was restored to `false` after the package job sealed this run's publication plan.

The [public 0.1.7 release](https://github.com/imom39a/lightstreamer-workbench-extension/releases/tag/agent-v0.1.7) includes the exact tarball, release manifest, checksums, and 706,761-byte matching extension bundle, SHA-256 `ae4741c7c8de8ed181f2439482b247255305afc309f068b97e1d33e8e533b429`. Every inner artifact matches its recorded source, size, and digest; the inner companion matches the tested tarball. Anonymous bundle download matches the digest. The bundled analytics-disabled 2.0.8 extension differs from the configured Store ZIP only in `extension/background.js`. All Windows/Ubuntu fixture jobs and the official-client/MCP proof passed in [fixture run 36996090483](https://github.com/imom39a/lightstreamer-workbench-extension/actions/runs/36996090483).

Chrome Web Store API accepted the configured ZIP with `uploadState: SUCCEEDED`, then accepted review submission using `DEFAULT_PUBLISH`, warnings blocking, review required, and 100% distribution. A separate refreshed API read confirms 2.0.8 `PENDING_REVIEW` and 2.0.7 `PUBLISHED` at 100%. Google approval and actual public availability remain pending; 2.0.8 will publish automatically after approval.

The dashboard required publisher passkey verification. Its existing 2.0.7 listing, screenshots, and privacy answers were retained for submission; no dashboard copy or image changes were made. The refreshed 2.0.8 description, reviewer instructions, and screenshots remain in `store-listing/` for a later authenticated listing update. Manifest permissions and maintained public-policy boundaries are unchanged, but the private privacy questionnaire was not re-audited during this release. Public setup guidance directs 0.1.7 users to the verified 2.0.8 download while Store review is pending. Local evidence is under ignored `.scratch/release-2.0.8/`.

## Usage analytics release contract

[ADR 0015](docs/adr/0015-measure-extension-usage-with-a-closed-analytics-vocabulary.md) records the maintainer-requested replacement of the earlier no-analytics invariant. The candidate enables limited GA4 usage analytics by default with a persistent off switch. Captured Evidence, payloads, inspected URLs, search text, credentials, and raw errors remain outside analytics. This is a Material UI and data-boundary change, not a statement that an existing Store package has changed.

Configure the dedicated stream through ignored `.env.local`, as described in [Usage analytics](docs/USAGE_ANALYTICS.md). Run `npm run analytics:validate` to validate every event type without collecting report data. Automated loaded-extension and fixture verification disable collection themselves. Before publication, build with actual release configuration, verify the control and live ingestion, update Store privacy fields from `store-listing/LISTING.md`, publish the matching policy, and obtain normal release-manager approval. A missing key leaves collection unavailable; validation alone does not prove live ingestion.

The build audit permits Measurement Protocol only in the service worker, rejects remote analytics SDKs, and keeps product analytics out of content scripts. The `storage` and Google Analytics host permissions serve this feature. Earlier preparation records describe their original artifacts and are not rewritten as analytics releases.

## Event History release contract

The delivered Event History implementation has one temporary, Panel Session-owned rolling journal. The normal IndexedDB tier retains up to 100,000 Evidence records or 256 MiB of canonical replay-complete journal bytes; the startup memory tier retains up to 5,000 records or 32 MiB. Reaching either limit advances retention by removing the oldest accepted prefix while Capture continues, and the selected adapter never changes during a Panel Session. Capacity messaging states both dimensions and does not promise 100,000 arbitrary-size payloads.

Complete History means committed Evidence through the current History Interval's Committed Evidence Boundary. Clear is an exact interval cut. Bounded commit recovery and explicit Evidence Gaps keep storage failure separate from Observation Coverage; refused or failed candidates do not silently become Evidence or advance projections. Capture Operation, Observation Coverage, History Capacity, and Live/Frozen state are separate, so startup memory fallback alone does not imply limited Coverage.

Controlled Close attempts erasure and reports the confirmed result. Abnormal termination relies on a later ownership-safe sweep; residual temporary data may remain until Chrome next runs the extension. A new Panel Session starts empty and never replays stale Evidence. Deliberate user exports are the only Capture-derived artifacts intended to outlive the session.

The final frozen release record is for clean product revision `658489b2b1f2d613334b4937b5de41852f1294a3` on Darwin arm64 with headed Chrome for Testing `151.0.7922.71`; the subsequent commit is a documentation record only. The Event History real-Chrome artifact is `REVIEW`, not `PASS`, with zero absolute failures and 16 relative-only findings accepted for cutover under the maintainer/user instruction to use the recommended approach: the JSON report (`/Users/vinothshanmugam/code/history-impl-13-artifacts/final-658489b/event-history-performance.json`, SHA-256 `a559b52d90ea092b47076873c15f5bc9502ce7964a9d39f4cd23d65a6a70dc78`) and Markdown summary (`/Users/vinothshanmugam/code/history-impl-13-artifacts/final-658489b/event-history-performance.md`, SHA-256 `a5bc77dc70f8eb0442309ca70ea1aff5fc0825cc95234111a31da08e5cf5d55d`). The report covers 36/36 cells, 4/4 terminal scenarios, and 4/4 checkpoint scenarios; this is `ACCEPTED REVIEW`, not `PASS`, and any `FAIL` remains a release blocker. The production panel measurement passed (SHA-256 `5eafc968651b48d087f64ae13f827e949c1abd3e55bd4c6434a1144d5d3fc821`): 180 captured events, zero Long Tasks, maximum visible refresh gap 14.4 ms, p95 refresh gap 14.2 ms, 30 recorded lifecycle cycles, non-monotonic lifecycle growth, and 134,068 bytes net retained-heap growth. The final Material UI packet manifest (`test-results/workbench-visual-qa/manifest.json`, SHA-256 `f133bb50a452bce0981a606f733d77eacd95205517ab09c9d3db89fe3dfc285d`) is independently accepted: `17/17` visual scenarios, zero browser diagnostics, and zero serious/critical accessibility findings; the final shipped UI proof is `62/62`, and the final two tracked Darwin baselines are intentionally recorded. The headed official-client fixture passed `3/3`, the shipped unpacked-extension proof passed, and the fresh package remains `release/lightstreamer-workbench-v2.0.0.zip` (SHA-256 `72544b818e2e53851086076532984903a86dcef8e38eceffb4c2c28152de6211`, 1,041,359 bytes). The default `npm test` run passed three consecutive times at `899/899`; the serialized `npm run test:release` run passed `899/899`. All release-record gates are complete for this frozen product revision; no current-HEAD rerun is pending.

The packaged manifest must remain Manifest V3 without `unlimitedStorage`. The analytics candidate's `storage` permission serves analytics preferences and identity, not persistent captured Evidence. Before publication, inspect both `dist/manifest.json` and the ZIP-root `manifest.json`, confirm the package audit passes, and verify that the Store privacy answers, [PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md), and `store-listing/LISTING.md` describe the same data boundaries.

## Store Listing Assets

Source-controlled listing copy, screenshots, icon assets, promo tiles, privacy notes, reviewer instructions, and the dashboard checklist live in:

```text
store-listing/
```

Regenerate the screenshots after UI changes and before each Chrome Web Store release. This also refreshes the real-app images under `docs/assets/` that the static site build copies into its isolated artifact:

```bash
npm run store:assets
```

## GitHub Pages

The public GitHub Pages source lives in `site/`, with policy content sourced from `PRIVACY.md` and `SECURITY.md`. `npm run site:build` writes the isolated, ignored `site-dist/` artifact; `npm run site:check` verifies all stable routes, internal links, local assets, canonical URLs, and the absence of executable tracking code.

Pull requests that change the site run the validation job. A push to `main` affecting site inputs builds and deploys only `site-dist/` through `.github/workflows/pages.yml`; repository documents and source files are never uploaded as public site routes. Manual workflow dispatch uses the same build and check path.

Repository Settings > Pages must use `GitHub Actions` as the build and deployment source. Keep the existing `https://imom39a.github.io/lightstreamer-workbench-extension/` URL; 2.0 does not introduce a custom domain.

## Optional CRX

ZIP is the Web Store package. Use CRX only when you need a locally packed extension artifact:

```bash
npm run release:crx
```

Chrome creates a private key the first time it packs a CRX without `--crx-key`. Keep that key private and reuse it, otherwise the CRX extension ID changes:

```bash
mkdir -p private
mv release/lightstreamer-workbench-v<version>.pem private/lightstreamer-workbench.pem
CRX_KEY_PATH=private/lightstreamer-workbench.pem npm run release:crx
```

Set `CHROME_PATH` if Chrome is not at a standard macOS/Linux path.

## Manual Web Store Upload

For the first item creation or a manual update:

1. Build the ZIP with `npm run release:package`.
2. Open the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).
3. Choose the generated `release/lightstreamer-workbench-v<version>.zip`.
4. Complete listing, privacy, distribution, and test-instructions fields before submission.

The Chrome Web Store docs call for selecting a ZIP package from the dashboard, and their package size limit is 2 GB.

Before submission, verify that [PRIVACY.md](PRIVACY.md), the Chrome Web Store privacy fields, permission justifications, and store listing copy all describe the same behavior.

## API Setup

The local upload CLI targets Chrome Web Store API v2.

Use `.env.release.example` as the template for `.env.release`, then fill:

```bash
CWS_PUBLISHER_ID=...
CWS_EXTENSION_ID=...
CWS_SERVICE_ACCOUNT=...
GOOGLE_CLOUD_PROJECT=...
```

The service account must be added to the Chrome Web Store Developer Dashboard account settings, and the Chrome Web Store API must be enabled in the Google Cloud project.

Generate a short-lived access token:

```bash
set -a
source .env.release
set +a

gcloud auth login --impersonate-service-account="$CWS_SERVICE_ACCOUNT"
gcloud config set project "$GOOGLE_CLOUD_PROJECT"
export CWS_ACCESS_TOKEN="$(gcloud auth print-access-token --impersonate-service-account="$CWS_SERVICE_ACCOUNT" --scopes=https://www.googleapis.com/auth/chromewebstore)"
```

## API Upload And Submission

Upload a selected ZIP:

```bash
npm run release:upload -- --zip release/lightstreamer-workbench-v<version>.zip
```

If `--zip` is omitted, the CLI uses the latest `release/*.zip` matching `package.json` version.

Check status:

```bash
npm run release:status
```

Submit for review with staged publishing. This is the default local publish behavior so an approved release waits for a deliberate publish step:

```bash
npm run release:publish -- --deploy-percent 5
```

Publish automatically after approval, or publish an already approved staged submission:

```bash
npm run release:publish -- --default-publish
```

Increase rollout after publication:

```bash
npm run release:rollout -- --deploy-percent 100
```

Chrome only allows deploy percentage increases for eligible items. If a pending submission needs to be replaced:

```bash
npm run release:cancel
```

## Future CI/CD Shape

The local flow maps directly to CI:

```bash
npm ci
npm run release:package
export CWS_ACCESS_TOKEN="$(gcloud auth print-access-token --impersonate-service-account="$CWS_SERVICE_ACCOUNT" --scopes=https://www.googleapis.com/auth/chromewebstore)"
npm run release:upload
npm run release:publish -- --deploy-percent 5
npm run release:status
```

For GitHub Actions, prefer Workload Identity or another short-lived credential path over committed service account keys. Store `CWS_PUBLISHER_ID`, `CWS_EXTENSION_ID`, `CWS_SERVICE_ACCOUNT`, and `GOOGLE_CLOUD_PROJECT` as repository/environment secrets.

## References

- [Chrome Web Store API v2 reference](https://developer.chrome.com/docs/webstore/api/reference/rest)
- [Chrome Web Store media upload API](https://developer.chrome.com/docs/webstore/api/reference/rest/v2/media/upload)
- [Chrome Web Store publish API](https://developer.chrome.com/docs/webstore/api/reference/rest/v2/publishers.items/publish)
- [Service accounts for Chrome Web Store API](https://developer.chrome.com/docs/webstore/service-accounts)
- [Manual Chrome Web Store publishing](https://developer.chrome.com/docs/webstore/publish)
