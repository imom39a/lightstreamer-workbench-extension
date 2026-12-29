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

December 29, 2026. This draft covers Workbench **2.3.0** and the optional npm companion **0.3.0**. Check [the release record](../RELEASE.md) for publication and review status. Use the pinned setup commands once the matching npm package is available. Historical checklists retain their original versions.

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

Use the Workbench toolbar icon to control agent access. Access starts off on a new installation. Allow on this website covers every regular tab and path with that scheme, host and port in this profile. Website grants from 2.2.0 carry over. A trusted agent can start a separate session, inspect Evidence and use Local Injection with DevTools closed. Stop session keeps the grant. Revoke access ends all website sessions for that origin and removes the grant.

Agents can filter nested JSON values, compare COMMAND rows and prepare a local change only if the row still matches. They can check whether a value held or changed again in captured updates. Verify what the application displayed separately.

Use an agent with existing browser debugging access or connect a local MCP client through the optional Node companion 0.3.0. Other programs under your OS account can use the companion on allowed sites. Requested data may reach the agent's model provider. Revoking the last website disconnects the host.

The DevTools header shows agent status. Panel history stays private unless you choose Share panel history… in the toolbar during an active website session on that tab, then confirm Share history. Agents and local programs using the companion can then read retained and incoming Evidence, including earlier websites inspected in this panel. Stop sharing ends future reads and keeps both sessions running. Closing the panel, changing documents or ending the website session also ends sharing. Each agent-prepared Client Message requires separate approval in the toolbar for one exact send.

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
   - Caption: Check the active website session in the panel header. Manage agent access in the toolbar.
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
Workbench 2.3.0 puts agent controls in the toolbar and status in the panel header. Website grants from 2.2.0 carry over. With your separate approval, agents and local programs using the companion can read retained and incoming panel history, including earlier sites. Data may reach the agent's model provider. Each server message needs approval. Compare COMMAND rows, filter nested JSON and verify local changes. Companion 0.3.0 adds connection checks. No new permissions.
```

## Privacy Practices Draft

```text
The store data categories describe information present in captured application payloads, not a requirement that every Panel Session contain each type. Workbench processes these values for debugging without determining their business meaning. Usage analytics excludes sensitive application data. Evidence requested by an agent can reach the configured model provider. Workbench does not request browser-history or device-location access.

Lightstreamer Workbench processes inspected-page Lightstreamer event data in the browser extension context. Each Panel Session owns one temporary Event History. IndexedDB can keep 100,000 Evidence records or 256 MiB. The memory fallback can keep 25,000 records or 128 MiB. After bounded journal retries fail, Workbench continues in memory for the rest of the Panel Session and reports the storage change and failure reason. Workbench does not send captured Evidence to maintainers or an analytics service. An agent may share requested Evidence with its model provider. Client Message bodies remain redacted in agent results.

Complete History ends at the current History Interval's Committed Evidence Boundary. Retention removes the oldest accepted prefix while Capture continues and reports a Retention Advance, not an Evidence Gap. An Evidence Gap means captured activity could not be accepted into any canonical Event History segment. Clear makes an exact History Interval cut. A controlled Close tries to erase Event History. An abnormal stop can leave residual data until Chrome runs the extension again. A new Panel Session starts empty and does not load earlier Evidence. Capture, Coverage, History Capacity, and Live or Frozen are independent. The memory fallback does not reduce Coverage by itself.

The analytics candidate sends fixed Workbench feature names, foreground engagement time, coarse outcomes, extension version, event time, and a random installation identifier to Google Analytics 4. Analytics is enabled by default in configured builds. More actions → Help & resources → Usage analytics provides a persistent off switch. Turning it off stops collection and removes the identifier and analytics session. Captured Evidence, payloads, inspected URLs, search text, clipboard/export content, and raw errors are excluded from analytics. Website and panel access start off on a new installation. A website grant saves the exact origin in this profile until revoked and permits inspection and Local Injection in regular tabs on that origin. A separate toolbar confirmation shares the open panel's retained and incoming Evidence read-only with the active website session on that tab. This can expose earlier websites to agents and other programs under the same OS account using the companion. Stop sharing, close the panel, change documents or end the website session to end further reads. Workbench does not sell data, use analytics for advertising, require sign-in, or operate a maintainer collection server.

Workbench uses host and page access to observe the official Lightstreamer Web Client. It also uses this access for Local Injection in the inspected page. Local Injection does not contact the Lightstreamer Server. Workbench creates a JSON or offline HTML export only when the user requests it. Each export excludes credentials and creates a local download. The optional Native Messaging host forwards tool calls and results between the browser and local MCP clients. Local programs under the same OS account can access granted websites. The host saves no Evidence and opens no network port. An agent's existing browser debugging privileges can be broader than its Workbench access.
```

Privacy questionnaire note:

```text
Retain the existing nine Chrome data categories for full inspection: personally identifiable information, health information, financial and payment information, authentication information, personal communications, location, web history, user activity, and website content. Arbitrary inspected application fields can contain sensitive categories; recognized credential redaction does not guarantee their absence. Explain that the sensitive categories describe captured application data, while inspected URLs support web-history disclosure and fixed feature events support user-activity disclosure. These are the project's existing disclosures for its current behavior; do not claim Google's general guidance explicitly requires every debugger to select all nine. Google requires disclosure of local processing as well as transmission. Describe the fixed product events, Google Analytics recipient, default-on behavior, and off switch. Captured Evidence, inspected URLs, and typed text are excluded from analytics. New installations start with agent access off. Website grants from 2.2.0 persist. Include the separate confirmation for sharing retained and incoming panel Evidence, including other origins. Agents and local programs using the companion can read it, and requested data may reach a model provider. Explain storage for website grants and analytics preferences, Google's host access for usage events, and activeTab and scripting for in-place connection repair and approved Client Messages. Keep the dashboard, listing, and policy consistent before publishing.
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
Workbench uses nativeMessaging to exchange calls and results with com.lightstreamer.workbench, an optional Node host installed for the current OS user and extension ID. A local MCP client can inspect Lightstreamer activity and test updates with DevTools closed. Setup grants no websites. The browser can start the host on demand or at startup when a website is allowed. Programs under the same OS account can use the host on allowed sites. A separate toolbar confirmation permits read-only access to retained and incoming DevTools panel Evidence, including earlier websites, for the active session on that tab. Requested data may reach the agent's model provider. Each agent Client Message requires human approval for one send. Revoking the last site disconnects the host. The host opens no network port and downloads no code.
```

## Reviewer Test Instructions

The 2.3.0 draft uses 477 characters, or 497 of 500 after replacing INSTALLED_ID with the 32-character extension ID from `chrome://extensions`.

```text
No login. Open https://demos.lightstreamer.com/StockListDemo/ and inspect updates in Workbench DevTools. Do not send messages. For MCP, use Node 24.
npx --yes lightstreamer-workbench-agent@0.3.0 setup --browser chrome --extension-id INSTALLED_ID
Merge output into your MCP client. In toolbar choose Allow on this website. Run list_authorized_tabs, start_session, get_status. Confirm Share panel history… and check list_panel_sessions. Stop sharing, stop_session, Revoke access.
```

### Extended reviewer walkthrough

No login is required. Open the [Lightstreamer Stock List demo](https://demos.lightstreamer.com/StockListDemo/) and inspect Item Updates in **DevTools → Lightstreamer Workbench**. Keep the panel open. Do not send messages to the demo.

For the optional MCP test, use Node 24 in a fresh profile. For a store installation, omit the extension ID option. For an unpacked installation, use the exact ID from `chrome://extensions`.

```sh
npx --yes lightstreamer-workbench-agent@0.3.0 setup --browser chrome --extension-id INSTALLED_ID
```

Merge the printed entry into an MCP client and restart it. Choose **Allow on
this website** in the Workbench toolbar popup. Run `list_authorized_tabs`,
then `start_session` with the matching `tabId` and `origin`. Run `get_status`
with the returned website `panelSessionId`. Check that the panel header
shows **Agent session active** and `list_panel_sessions` is empty.

With only the demo in the panel history, choose **Share panel history…**
in the toolbar and confirm **Share history**. Check that the header shows
**Panel history shared**. Use the separate read-only ID from
`list_panel_sessions` for `query_evidence`. Choose **Stop sharing** and check
that this ID no longer works. The website session should still answer
`get_status`. Run `stop_session` with the website ID. Verify that access
remains allowed, then choose **Revoke access**. Revoking the last website
disconnects the host. Remove the MCP entry and uninstall the companion.

```sh
npx --yes lightstreamer-workbench-agent@0.3.0 uninstall --browser chrome
```

For optional [direct access](../docs/browser-agent-advanced.md), use a trusted debugger with the installed extension's background context. Test Server Injection only in an authorized test application. Review the exact target, message and arguments in the toolbar before approving one send.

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
