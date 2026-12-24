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

This draft describes the browser-only source build. It does not describe
a store submission. See [the release record](../RELEASE.md) for the submitted
2.0.11 packages, permissions and review status. Historical checklists retain
their original versions.

```text
Lightstreamer Workbench adds a Chrome DevTools panel for applications that use the official Lightstreamer Web Client.

It captures clients, Sessions, Subscriptions, listeners, Item Updates, snapshots, and COMMAND key lifecycles. The workspace has Runtime Scope, Ordered Evidence, and Context.

Privacy: the store categories describe data Workbench can handle in the inspected application's payloads. Captured values can contain personal, health, financial, authentication, communication, or location information; every category need not occur in a given Panel Session. Workbench keeps temporary Evidence in the browser and excludes it from analytics. Requested Evidence can reach your agent's model provider. Workbench does not request access to the browser's history database or device location.

Key features:

- Select the page, client, Session, Subscription, item, or listener in Runtime Scope. You can inspect retired objects, but you cannot use them as Local Injection targets.
- Read compact operation codes, complete single-line keys, and captured data in retained order. Op stays pinned while keys and data scroll horizontally. Open Codes for the Lightstreamer and Workbench lifecycle reference.
- Read JSON string fields in a clearly marked readable view, or use Raw fields to preserve captured types. Complete data and exact event metadata remain in Context.
- Use a consistent Off / Include / Exclude control for Evidence and notification filters. Workbench uses dark mode in every system appearance.
- Use Find, Filter, selection, Capture, Coverage, and Live or Frozen independently.
- Select an event to inspect its Fields, raw Evidence, Source, COMMAND details, and limits in Context.
- Capture outbound Client Messages and their normal listener outcomes as ordered Evidence.
- Review active conditions and recent Lightstreamer diagnostics in Notifications. Dismiss hides only the footer message.
- Trace COMMAND `ADD`, `UPDATE`, and `DELETE` operations. Use Fields, diagnostics, and Checkpoints for more detail.
- Create one protected Local Injection Draft from captured Evidence or from a live COMMAND Scope.
- Edit raw JSON and validate the Draft. Captured Drafts compare Source and Draft by default, then inject directly from that preview.
- Search captured updates for the exact Scenario target, select a batch, and add it explicitly. Review ordered Steps and Checkpoints in a queue with one focused editor. Scenarios retain immutable reviewed Runs, serial controls, and results for each Step.
- Allow a trusted browser agent to inspect Evidence, query streams, validate candidates and use Local Injection and Scenarios. Agent access starts off. The agent needs existing debugging access to the isolated Workbench script or extension background.
- From the toolbar, choose Allow on this website for one exact origin. This covers every regular tab with the same scheme, host and port in this profile until revoked. The agent starts a session on request. Stop session keeps permission. Revoke access removes it and ends all website sessions on that origin.
- To share a separate DevTools investigation, choose Agent access → Use browser agent in that panel. The agent must be able to select the extension frame. Turn agent access off or close the panel to end sharing.
- Review each agent-prepared Client Message and its send arguments in the toolbar popup or shared panel. Human approval permits one send. Local Injection can trigger application actions.
- Deliver an Item Update to the exact live Subscription in the inspected page. Workbench reports delivered, failed, partial, unknown, and stale-target results.
- Create a protected Server Injection Draft from captured Client Message Evidence, author one for an exact live client and Session, or start from an application-owned Message Recipe.
- Review every LightstreamerClient.sendMessage argument, then send the Client Message once through the inspected application's normal client-to-server path.
- Treat Processed as a Lightstreamer message outcome, not proof of an application business effect or later Server Update. Workbench never retries an Unknown outcome automatically.
- Use WebSocket/TLCP fallback diagnostics when the primary Web Client instrumentation is not available.
- Keep one temporary Event History for each Panel Session. IndexedDB can keep 100,000 records or 256 MiB. The memory fallback can keep 25,000 records or 128 MiB.
- Use the Committed Evidence Boundary to find the end of complete History. Retention removes the oldest accepted prefix while Capture continues and reports the Retention Advance. An Evidence Gap means captured activity could not be accepted into Event History.
- A controlled Close tries to erase Event History. An abnormal stop can leave residual data until Chrome runs the extension again. A new Panel Session starts empty.
- Configured production builds use usage analytics for fixed feature names, engagement time, coarse outcomes, and a random installation identifier. It is on by default and can be turned off in More actions → Help & resources → Usage analytics. Analytics excludes captured Evidence and typed text.
- No advertising, account sign-in, or maintainer-operated collection backend.
- Help links open the project documentation, privacy policy, and support page.

Use this extension to inspect and test Lightstreamer behavior in Chrome DevTools.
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
A trusted browser agent can start a session on an authorized website while DevTools stays closed. Use the extension icon to grant or revoke access, stop Capture or review an agent-prepared Client Message. Each DevTools panel also offers a separate opt-in to share its existing investigation. Agent access starts off. This requires a compatible browser debugging connection.
```

## Privacy Practices Draft

```text
The store data categories describe information present in captured application payloads, not a requirement that every Panel Session contain each type. Workbench processes these values for debugging without determining their business meaning. Usage analytics excludes sensitive application data. Evidence requested by an agent can reach the configured model provider. Workbench does not request browser-history or device-location access.

Lightstreamer Workbench processes inspected-page Lightstreamer event data in the browser extension context. Each Panel Session owns one temporary Event History. IndexedDB can keep 100,000 Evidence records or 256 MiB. The memory fallback can keep 25,000 records or 128 MiB. After bounded journal retries fail, Workbench continues in memory for the rest of the Panel Session and reports the storage change and failure reason. Workbench does not send captured Evidence to maintainers or an analytics service. An agent may share requested Evidence with its model provider. Client Message bodies remain redacted in agent results.

Complete History ends at the current History Interval's Committed Evidence Boundary. Retention removes the oldest accepted prefix while Capture continues and reports a Retention Advance, not an Evidence Gap. An Evidence Gap means captured activity could not be accepted into any canonical Event History segment. Clear makes an exact History Interval cut. A controlled Close tries to erase Event History. An abnormal stop can leave residual data until Chrome runs the extension again. A new Panel Session starts empty and does not load earlier Evidence. Capture, Coverage, History Capacity, and Live or Frozen are independent. The memory fallback does not reduce Coverage by itself.

The analytics candidate sends fixed Workbench feature names, foreground engagement time, coarse outcomes, extension version, event time, and a random installation identifier to Google Analytics 4. Analytics is enabled by default in configured builds. More actions → Help & resources → Usage analytics provides a persistent off switch. Turning it off stops collection and removes the identifier and analytics session. Captured Evidence, payloads, inspected URLs, search text, clipboard/export content, and raw errors are excluded from analytics. Website and panel agent access start off. A website grant saves an exact origin in this profile until revoked. The grant permits inspection and Local Injection in regular tabs on that origin. A panel grant lasts until turned off or the panel closes. Workbench does not sell data, use analytics for advertising, require sign-in, or operate a maintainer collection server.

Workbench uses host and page access to observe the official Lightstreamer Web Client. It also uses this access for Local Injection in the inspected page. Local Injection does not contact the Lightstreamer Server. Workbench creates a JSON or offline HTML export only when the user requests it. Each export excludes credentials and creates a local download. The extension opens no network listener. An agent's existing browser debugging privileges can be broader than its Workbench access.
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

## Reviewer Test Instructions

```text
No account required. On a test page using the official Lightstreamer Web Client, open DevTools → Lightstreamer Workbench. Select Evidence for Local Injection. Check that Agent access starts off. Choose Use browser agent to share that panel with an authorized debugger. Turn agent access off to remove it.
```

For a separate website session, verify the installed ID in `chrome://extensions`.
Use the [browser connection guide](../docs/browser-agent.md) to select the
isolated Workbench script in the top frame of the intended application tab.
Confirm that `list_authorized_tabs` returns no tabs before approval. Use the
toolbar to allow the exact origin. Call `start_session` with the returned
tab ID and origin, then `get_status` with the new `panelSessionId`. Check
a bounded Evidence query. Test Server Injection only against an authorized
test application. A person reviews and approves the exact Client Message in
the toolbar popup before one send. Stop the session and confirm the website
remains allowed. Revoke access and confirm the listing is empty.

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
