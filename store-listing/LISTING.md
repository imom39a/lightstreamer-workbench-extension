# Chrome Web Store Listing Draft

## Basic Listing

Name:

```text
Lightstreamer Workbench
```

Summary, 91 characters:

```text
Inspect Lightstreamer activity and test Item Updates or Client Messages in Chrome DevTools.
```

Category:

```text
Developer Tools
```

Language:

```text
English (United States)
```

Homepage URL:

```text
https://imom39a.github.io/lightstreamer-workbench-extension/
```

Support URL:

```text
https://imom39a.github.io/lightstreamer-workbench-extension/support/
```

Privacy policy URL:

```text
https://imom39a.github.io/lightstreamer-workbench-extension/privacy/
```

## Detailed Description

This copy is for the **2.2.0** candidate with optional Node companion **0.2.0**. See [the release record](../RELEASE.md)
for submission and review status. Historical checklists retain their original
versions.

```text
Lightstreamer Workbench adds a Chrome DevTools panel for applications that use the official Lightstreamer Web Client. Inspect activity as it happens, reproduce Item Updates locally and review Client Messages before sending them.

Inspect a running application

- Select a client, Session, Subscription, item or listener in Runtime Scope. Read ordered events and snapshots, then inspect fields, raw values and diagnostics in Context.
- Trace COMMAND keys through ADD, UPDATE and DELETE. Find and filter Evidence, inspect Coverage and freeze the view while Capture continues.
- Review outgoing Client Messages and their listener outcomes. A Processed result does not confirm a downstream business effect.

Test changes

- Create a Local Injection Draft from captured Evidence or a live COMMAND target. Compare, edit and validate it before delivering an update to the application's listeners. Local Injection can trigger application actions.
- Build Scenarios with ordered Steps and Checkpoints. Review each Run and its results.
- For Server Injection, review the exact client, Session and sendMessage arguments. Workbench sends once through that client's normal connection and never retries an Unknown outcome automatically.

Connect a trusted agent

Agent access starts off. Choose Allow on this website in the toolbar to authorize every regular tab and path with that scheme, host and port in this profile. Allow sites again after upgrading. An agent can start a session, inspect Evidence and use Local Injection. Stop session keeps the grant. Revoke access ends all website sessions for that origin and removes the grant.

The optional Node companion 0.2.0 connects local MCP clients through Native Messaging with DevTools closed. Programs running under your OS account can use the companion on allowed websites. Requested Evidence may reach your agent's model provider. Revoking the last website disconnects the host.

A trusted agent with existing browser debugging access can use website grants directly. To share an existing DevTools investigation separately, choose Agent access → Use browser agent in that panel. Turn it off or close the panel to end sharing. Each agent-prepared Client Message requires human approval of the exact message and arguments for one send.

Privacy and retention

Inspected application data can contain personal, health, financial, authentication, communication or location information. The store categories describe what can occur in that data. Workbench does not request browser-history or device-location access.

Each Panel Session starts with empty temporary Event History. IndexedDB retains up to 100,000 records or 256 MiB. Memory fallback retains up to 25,000 records or 128 MiB. Older records expire as Capture continues. Controlled Close attempts erasure. An abnormal stop can leave residual data until cleanup.

Usage analytics is on by default in configured builds. It sends fixed feature names, engagement time, coarse outcomes, version, event time and a random installation identifier to Google Analytics. It excludes captured Evidence, inspected URLs and typed text. Turn it off in More actions → Help & resources → Usage analytics. Workbench sends no Evidence to maintainers and requires no account.
```

## Screenshot Upload Order

1. `screenshots/01-workspace-context.png`
   - Caption: Select a Runtime Scope. Read events in order. Inspect the selected update Fields in Context.
2. `screenshots/02-ordered-evidence-context.png`
   - Caption: Inspect the complete raw Evidence, Source, and Lightstreamer runtime context for an event.
3. `screenshots/03-local-injection-editor.png`
   - Caption: Compare, edit, validate, and inject one protected Local Injection Draft from the same preview.
4. `screenshots/04-agent-access.png`
   - Caption: Share a DevTools investigation with a trusted browser agent.
5. `screenshots/05-server-injection.png`
   - Caption: Review the exact client, Session, and sendMessage arguments before one deliberate Client Message send.

## Graphic Assets

Store icon:

```text
store-listing/icons/icon-128.png
```

Small promo tile:

```text
store-listing/promo/small-promo-tile.png
```

Marquee promo tile, optional:

```text
store-listing/promo/marquee-promo-tile.png
```

## Release Notes Draft

```text
Connect a local MCP client with the optional Node companion 0.2.0. The new nativeMessaging permission lets Workbench talk to it with DevTools closed. Grant websites again after upgrading. Local programs running under your OS account can use the companion on allowed sites. Requested data may reach your agent's model provider. Direct browser access remains available. Sharing a DevTools panel still requires a separate opt-in.
```

## Privacy Practices Draft

```text
The store data categories describe information present in captured application payloads, not a requirement that every Panel Session contain each type. Workbench processes these values for debugging without determining their business meaning. Usage analytics excludes sensitive application data. Evidence requested by an agent can reach the configured model provider. Workbench does not request browser-history or device-location access.

Lightstreamer Workbench processes inspected-page Lightstreamer event data in the browser extension context. Each Panel Session owns one temporary Event History. IndexedDB can keep 100,000 Evidence records or 256 MiB. The memory fallback can keep 25,000 records or 128 MiB. After bounded journal retries fail, Workbench continues in memory for the rest of the Panel Session and reports the storage change and failure reason. Workbench does not send captured Evidence to maintainers or an analytics service. An agent may share requested Evidence with its model provider. Client Message bodies remain redacted in agent results.

Complete History ends at the current History Interval's Committed Evidence Boundary. Retention removes the oldest accepted prefix while Capture continues and reports a Retention Advance, not an Evidence Gap. An Evidence Gap means captured activity could not be accepted into any canonical Event History segment. Clear makes an exact History Interval cut. A controlled Close tries to erase Event History. An abnormal stop can leave residual data until Chrome runs the extension again. A new Panel Session starts empty and does not load earlier Evidence. Capture, Coverage, History Capacity, and Live or Frozen are independent. The memory fallback does not reduce Coverage by itself.

The analytics candidate sends fixed Workbench feature names, foreground engagement time, coarse outcomes, extension version, event time, and a random installation identifier to Google Analytics 4. Analytics is enabled by default in configured builds. More actions → Help & resources → Usage analytics provides a persistent off switch. Turning it off stops collection and removes the identifier and analytics session. Captured Evidence, payloads, inspected URLs, search text, clipboard/export content, and raw errors are excluded from analytics. Website and panel agent access start off. A website grant saves an exact origin in this profile until revoked. The grant permits inspection and Local Injection in regular tabs on that origin. A panel grant lasts until turned off or the panel closes. Workbench does not sell data, use analytics for advertising, require sign-in, or operate a maintainer collection server.

Workbench uses host and page access to observe the official Lightstreamer Web Client. It also uses this access for Local Injection in the inspected page. Local Injection does not contact the Lightstreamer Server. Workbench creates a JSON or offline HTML export only when the user requests it. Each export excludes credentials and creates a local download. The optional Native Messaging host forwards tool calls and results to local MCP clients. Local programs under the same OS account can access granted websites. The host saves no Evidence and opens no network port. An agent's existing browser debugging privileges can be broader than its Workbench access.
```

Privacy questionnaire note:

```text
Retain the existing nine Chrome data categories for full inspection: personally identifiable information, health information, financial and payment information, authentication information, personal communications, location, web history, user activity, and website content. Arbitrary inspected application fields can contain sensitive categories; recognized credential redaction does not guarantee their absence. Explain that the sensitive categories describe captured application data, while inspected URLs support web-history disclosure and fixed feature events support user-activity disclosure. These are the project's existing disclosures for its current behavior; do not claim Google's general guidance explicitly requires every debugger to select all nine. Google requires disclosure of local processing as well as transmission. Describe the fixed product events, Google Analytics recipient, default-on behavior, and off switch. Captured Evidence, inspected URLs, and typed text are excluded from analytics. Agent access is off by default. An authorized browser agent can request Evidence that may reach its model provider. Explain storage for website grants and analytics preferences, Google's host access for usage events, and activeTab and scripting for in-place connection repair and approved Client Messages. Keep the dashboard, listing, and policy consistent before publishing.
```

Single purpose description:

```text
Help developers debug applications through Chrome DevTools or an authorized browser agent. Workbench observes official Lightstreamer Web Client activity, reconstructs runtime and COMMAND Evidence, and lets developers test Item Updates locally or send reviewed Client Messages through the inspected client's current Session.
```

Storage permission justification:

```text
The storage permission keeps authorized website origins until revoked. It also keeps the user's usage-analytics preference and a random installation identifier. Turning analytics off removes the identifier and analytics session. It is not used for captured Lightstreamer Evidence; each Panel Session owns a temporary Event History in IndexedDB with a bounded memory fallback.
```

Host permission justification:

```text
Page access is required to run packaged instrumentation at document_start before the application creates Lightstreamer clients or Subscriptions. It observes the official Web Client, captures outbound Client Messages, and supports developer-requested Local Injection. https://www.google-analytics.com/* is used only by the packaged service worker to send fixed usage events while enabled. Captured Evidence, payloads, inspected URLs, search text, Drafts, and raw errors are excluded. No remote code is loaded.
```

**activeTab and scripting permission justification**

```text
Opening the toolbar popup grants temporary activeTab access. In Chrome, if the active document has no working bridge, Workbench uses scripting to restore its packaged page and isolated scripts without reloading. This does not authorize a website or start Capture. After a person approves an exact Client Message, Workbench uses scripting to call its packaged page bridge in that tab for the reviewed send. Neither use adds permanent host permissions.
```

### nativeMessaging permission justification

```text
Workbench uses nativeMessaging to exchange website tool calls and results with com.lightstreamer.workbench, a Node host installed separately for the current OS user and extension ID. This lets a local MCP client inspect Lightstreamer activity and test updates with DevTools closed. Setup grants no websites. After the user allows an origin, the browser can start the host on demand or at startup. Other programs under the same OS account can use it for allowed sites. Requested Evidence may reach the agent's model provider. Every agent-prepared Client Message requires human approval for one send. Revoking the last site disconnects the host. The host opens no network port and downloads no code.
```

## Reviewer Test Instructions

Chrome allows 500 characters. The 2.2.0 submission uses this 494-character version.

```text
No login. Open https://demos.lightstreamer.com/StockListDemo/ and inspect updates in Workbench DevTools. Close DevTools. Do not send messages. Optional MCP with Node 24 from https://github.com/imom39a/lightstreamer-workbench-extension at 51812f4
npm ci
npm run build:agent
node agent/dist/cli.mjs setup --browser chrome --extension-id INSTALLED_ID
Merge output in MCP client. Allow on this website in toolbar. Run list_authorized_tabs, start_session, get_status and stop_session. Revoke access.
```

### Extended reviewer walkthrough

```text
No login. Open https://demos.lightstreamer.com/StockListDemo/ and inspect Item Updates in DevTools > Lightstreamer Workbench. Close DevTools. Do not send messages to the demo.

Optional MCP test in a fresh profile. Use Node 24 and the 2.2.0 checkout of https://github.com/imom39a/lightstreamer-workbench-extension (companion 0.2.0). Replace ID with the installed ID from chrome://extensions.
npm ci
npm run build:agent
node agent/dist/cli.mjs setup --browser chrome --extension-id ID

Merge the printed entry into a local MCP client and restart it. In the toolbar check access is off, then choose Allow on this website. Use list_authorized_tabs, start_session with its tabId and origin, then get_status and stop_session with the returned panelSessionId. Stop keeps the grant. Revoking the last site disconnects the host. Remove the MCP entry and run the cleanup command.
node agent/dist/cli.mjs uninstall --browser chrome
```

For optional [direct access](../docs/browser-agent-advanced.md), verify the
isolated extension script with a trusted debugger. Separately enable **Agent
access → Use browser agent** in a panel, verify panel access and turn it off.
Test reviewed sends only on an authorized test application.

## Version 2.0.9 Release Checklist (historical)

- [ ] Land the reviewed Chrome and Firefox support on `main` before Store packaging/submission.
- [ ] Pass local unit, type, panel, loaded-extension, official-client/MCP, and Firefox native-consent gates; record independent UI review.
- [ ] Verify the same companion tarball across Windows, macOS, Linux, Firefox stable, the minimum version, and supported ESR lines.
- [ ] Publish and independently verify companion 0.1.8 and matching ready-built Chrome bundle.
- [ ] Build Chrome and Firefox Store ZIPs at 2.0.9 from the same source; audit manifests, sizes, integrity, and SHA-256.
- [ ] Produce the Firefox reviewer source ZIP and reproduce its build exactly.
- [ ] Publish matching documentation and policy; audit each Store's privacy and permission disclosures.
- [ ] Upload and submit Chrome 2.0.9 with automatic publication after approval.
- [ ] Complete the separate first manual AMO submission using `FIREFOX.md` and its reviewer instructions.
- [ ] Record each Store's verified submission/review/publication status separately.

## Version 2.0.8 Release Checklist (historical)

- [x] Confirm published Store 2.0.7 and npm `latest` 0.1.6 before allocating new versions.
- [x] Pass the complete local release package gate and inspect ZIP integrity, size, digest, and manifests.
- [x] Regenerate and inspect current Store/site screenshots; keep pixel-identical brand assets.
- [x] Prepare current description, release notes, and version-pinned 0.1.7 reviewer instructions.
- [x] Publish the exact companion tarball after Windows, macOS, and Linux checks; verify provenance, source, integrity, and npm `latest`.
- [x] Publish and verify the matching 2.0.8 download and checksums.
- [x] Upload the configured Store ZIP and confirm upload success.
- [ ] Save and verify the refreshed Store description, reviewer instructions, and screenshots after publisher passkey verification.
- [x] Verify unchanged manifest permissions and maintained public-policy boundaries; retain existing privacy answers. The private questionnaire was not re-audited.
- [x] Submit with automatic publication after approval at 100% distribution and verify 2.0.8 `PENDING_REVIEW` through a separate API read.
- [x] Restore the npm publication guard to `false` and update public setup guidance.
- [ ] Verify Google approval and actual public availability of 2.0.8.

## Version 2.0.7 Release Checklist (historical)

- [x] Push reviewed product source `c0f250cba93d5399553f201d9995cd284be1bd26` to `main`.
- [x] Pass the local package, official-client/MCP, panel browser, and asset-review gates.
- [x] Verify the exact npm companion on Windows, macOS, and Linux.
- [x] Publish and verify companion 0.1.5 with source provenance and matching integrity.
- [x] Publish and verify the ready-built 2.0.7 extension bundle and checksums.
- [x] Upload the configured 516,955-byte 2.0.7 ZIP; API upload succeeded.
- [x] Save the detailed description and 0.1.5 reviewer instructions above in the dashboard.
- [x] Retain the existing five Store screenshots as requested by the maintainer; Agent access stays fourth.
- [x] Confirm existing privacy answers and permission justifications agree with this release.
- [x] Submit with automatic publication after approval and 100% distribution.
- [x] Verify 2.0.7 pending review and 2.0.6 published through the API and refreshed dashboard.
- [x] Verify Google approval and actual public availability of 2.0.7; publisher API and public listing confirmed on October 2, 2026.

The maintainer resumed publishing on September 30, 2026 and chose to keep the current Store screenshots. No screenshot was removed or uploaded. Prepared replacement images remain in this directory for a future update. The exact configured Store ZIP, upload, and review submission are recorded in [`RELEASE.md`](../RELEASE.md).

## Version 2.0.2 Release Checklist (historical)

- [x] Confirm `public/manifest.json` version matches `package.json`.
- [x] Run `npm run release:package`.
- [x] Upload `release/lightstreamer-workbench-v2.0.2.zip`.
- [x] Upload `public/icons/icon-128.png` as the store icon.
- [x] Upload all four screenshots in the order listed above.
- [x] Upload `store-listing/promo/small-promo-tile.png`.
- [x] Optionally upload `store-listing/promo/marquee-promo-tile.png`.
- [x] Confirm the package-derived summary and paste the detailed description from this file.
- [x] Review the privacy practices answer before submission.
- [x] Remove the retired product-usage analytics and identifier declarations from the dashboard privacy fields.
- [x] Confirm the packaged build contains no analytics endpoint, configuration, event, or identifier residue.
- [x] Confirm the packaged Manifest V3 has no new storage permission and no `unlimitedStorage` declaration.
- [x] Confirm the final Event History real-Chrome report is `PASS`, or retain the explicit maintainer-accepted `REVIEW` disposition in the internal Project ticket; a `FAIL` blocks publication.
- [x] Confirm the privacy policy URL is `https://imom39a.github.io/lightstreamer-workbench-extension/privacy/`.
- [x] Confirm the support URL is `https://imom39a.github.io/lightstreamer-workbench-extension/support/`.
- [ ] Confirm the homepage URL is `https://imom39a.github.io/lightstreamer-workbench-extension/` and staged publishing remains enabled.

## Version 2.0.3 Preparation Checklist (historical)

- [x] Confirm `public/manifest.json`, `package.json`, and the package lock use version `2.0.3`.
- [x] Run `npm run analytics:validate` with the dedicated production measurement configuration and confirm the DebugView probes.
- [x] Run `npm run store:assets` and inspect all five current screenshots, including Server Injection Review.
- [x] Run `npm run release:package` and record the ZIP size, integrity result, and SHA-256.
- [x] Run `npm run docs:check` and `npm run test:site`.
- [x] Publish the matching website and privacy policy before submitting the Store candidate.
- [x] Upload `release/lightstreamer-workbench-v2.0.3.zip` as a draft.
- [x] Replace the Store description, reviewer instructions, icon, five screenshots, and promo tiles from this directory; keep the release notes above ready for submission.
- [x] Update the privacy questionnaire for usage analytics, the random installation identifier, captured website content, `storage`, and Google's collection host.
- [x] Confirm the homepage, support, and privacy policy URLs.
- [ ] Confirm staged publishing during the later Store review submission.
- [x] Obtain the Material UI visual-QA disposition; maintainer approval is still required before Store review submission.

## Version 2.0.4 Preparation Checklist (historical)

- [x] Include all maintainer-authorized pending changes and the prior capture reliability, filter and dark-mode fixes.
- [x] Confirm package, lockfile and manifest version `2.0.4`, with unchanged permissions.
- [x] Regenerate and independently review all five 1280×800 screenshots from the production component.
- [x] Prepare the matching description and release notes above.
- [x] Verify the full unit suite, official-client journeys, extension reload and 100,500-event rolling-capacity proof.
- [x] Build and audit `release/lightstreamer-workbench-v2.0.4.zip`: 467,424 bytes; ZIP integrity passes.
- [x] Record SHA-256: `ba105d4cf2319ebd787b7a168a025cdb26d712a083fc08693fe9fb61cf896433`.
- [ ] Upload the package through the existing Chrome publisher session.
- [ ] Replace the description and five screenshots, save, and submit for Store review.
- [ ] Verify the Store's actual review/publication status.

The maintainer explicitly authorized this release. The Chrome session currently requires the Mac to be unlocked; version 2.0.4 has not been uploaded or submitted. Detailed verification is recorded in [`key-json-stream-evidence.md`](../docs/agents/key-json-stream-evidence.md).

## Version 2.0.5 Preparation Checklist (historical)

- [x] Prepare the listing and privacy disclosures for the 2.0.5 repository candidate.
- [x] Prepare the MCP reviewer steps using a local companion tarball and matching unpacked extension.
- [x] Verify the configured Store ZIP, release checks, and package provenance recorded in `RELEASE.md`.
- [x] Upload the 2.0.5 package as an unpublished Store draft.
- [x] Replace the fourth Store screenshot with Agent access and save the release note in the description.
- [x] Verify the public MCP companion release download, digest, local installation, and setup guide before Store review.
- [x] Upload the matching extension package.
- [x] Submit the revision for Store review with automatic public publishing after approval.
- [ ] Verify the actual Chrome Web Store review and publication status.

Version-pinned `npx` setup resumed with npm companion 0.1.4 on September 30, 2026. The original public tarball and local setup remain available for this Store submission.

The 2.0.5 submission was canceled on September 29, 2026 while still pending review. Version 2.0.6 supersedes it with the MCP context-budget fixes; 2.0.4 remains the published version.


## Version 2.0.6 Release Checklist (historical)

- [x] Cancel the pending 2.0.5 Store submission after verifying 2.0.4 remains published.
- [x] Build and verify the configured 2.0.6 Store ZIP and matching 0.1.3 companion.
- [x] Pass cross-platform installed-artifact checks and bundle assembly.
- [x] Publish the exact tested companion tarball and bundle, then verify anonymous download and local setup.
- [x] Upload 2.0.6 and submit with automatic public publishing after approval at 100% distribution.
- [x] Verify 2.0.6 `PENDING_REVIEW` and 2.0.4 `PUBLISHED` through the Store API.
- [ ] Refresh the Store description and reviewer fields from the maintained text after the Mac is unlocked. Existing fields remain saved; the public guide and superseded-release notice point to 0.1.3.
- [ ] Verify Google approval and actual public availability of 2.0.6.
