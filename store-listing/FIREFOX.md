# Firefox listing

The description, reviewer guidance and [submission metadata](firefox-submission.json)
cover the **2.2.0** candidate with optional Node companion **0.2.0**. See [the release record](../RELEASE.md) for submission
and review status. The package names below identify the matching upload pair.

## Version 2.0.11 submission record

Version **2.0.11** contains reliability fixes for Capture, Event History, and
panel reconnection. Permissions, host access, native data categories, consent
controls, and analytics behavior are unchanged from 2.0.10. Release and reviewer
notes are in the [frozen submission metadata](https://github.com/imom39a/lightstreamer-workbench-extension/blob/b48e7f024e97c9380dc394c2401eac749f62355c/store-listing/firefox-submission.json). Submitted
December 1, 2026, from frozen source `b48e7f024e97c9380dc394c2401eac749f62355c`,
the same as Chrome 2.0.11. Mozilla's public API listed 2.0.11 as public on December 24, 2026.

## Previous release: 2.0.10 publicly available

Version **2.0.10** clarifies the privacy wording while retaining full inspection,
the existing native data categories, analytics consent, and Agent access controls.
Submitted November 3, 2026 (November 4 UTC), from frozen source
`179a6cf9559324e5418c837397a0b5f32388331e`, the same as Chrome 2.0.10.
Version `6661362`, file `5205456`: **publicly available**, confirmed by the
public API and XPI download. The downloaded SHA-256 is
`23b71584f39f8b39a64c2cf21d054f07ce470aef22ba07d57efad91b18bf36e9`.
Paired source is attached;
Apache License 2.0 is retained. The live description and hosted policy explain
the data categories. Public availability remains separate from submission.

## First Firefox release: 2.0.9

This is the manual public Mozilla Add-ons submission. Build from the reviewed
`main` revision used for Chrome 2.0.9. The listed submission completed on
October 6, 2026. Its version ID is `6548853`, file ID `5092992`, and permanent
add-on ID was accepted. On November 3, 2026, the public listing at
<https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/>
offers version **2.0.9** and a package download. Public availability is confirmed;
this listing check does not add signed-install verification evidence.

## Publisher and package

- Mozilla publisher: `imom39a`, owned by the maintainer; 2FA and recovery are set up.
- Permanent add-on ID: `lightstreamer-workbench@imom39a` (an identifier, not an email address).
- Name: **Lightstreamer Workbench**.
- Summary: **Inspect Lightstreamer activity and test Item Updates or Client Messages in Firefox developer tools.**
- Category: **Web Development** (choose the equivalent developer-tools category offered by AMO).
- Language: English (United States).
- License: Apache License 2.0.
- Platform: desktop Firefox 140+ on Windows, macOS, and Linux; private browsing disabled.
- Distribution: public listing on addons.mozilla.org, automatic public availability after approval if offered.
- Extension ZIP: `release/lightstreamer-workbench-firefox-v2.2.0.zip`.
- Reviewer source ZIP: `release/lightstreamer-workbench-firefox-source-v2.2.0.zip`.
- Icon: `public/icons/icon-128.png`.
- Screenshots: the five shared Workbench panel screenshots in `store-listing/screenshots/`, in the order recorded in [LISTING.md](LISTING.md).
- Homepage: <https://imom39a.github.io/lightstreamer-workbench-extension/>.
- Support: <https://imom39a.github.io/lightstreamer-workbench-extension/support/>.
- Privacy: <https://imom39a.github.io/lightstreamer-workbench-extension/privacy/>.

## Description

```text
Lightstreamer Workbench adds a developer-tools panel for applications using the official Lightstreamer Web Client.

The store data categories describe information Workbench can handle inside inspected application payloads. Captured values can contain personal, health, financial, authentication, communication, or location information. Each category may be absent from an individual Panel Session. Workbench does not request access to the browser's history database or device location. Inspected URLs and application location values can still be part of the debugging data. Workbench excludes Evidence from usage analytics and sends none to maintainers.

Inspect clients, Sessions, Subscriptions, listeners, Item Updates, snapshots, COMMAND key lifecycles, and outbound Client Messages. Select Runtime Scope, read Ordered Evidence, and inspect complete Context. Find, Filter, Capture, Coverage, and Live/Frozen investigation work independently.

Create protected Local Injection Drafts from captured updates or live COMMAND targets. Edit and validate raw JSON, then deliver an Item Update locally through the application's normal listeners. Compose ordered Scenarios with Steps and Checkpoints. Local Injection bypasses Lightstreamer Server but can trigger application actions.

Review a Client Message and its arguments before Server Injection sends it once through the client's current Session. Processed does not confirm a downstream business effect. Workbench never retries an Unknown outcome automatically.

Agent access starts off. Choose Allow on this website in the toolbar to authorize every regular tab and path with that scheme, host and port in this profile. Allow sites again after upgrading. An agent can start a session, inspect Evidence and use Local Injection. Stop session keeps the grant. Revoke access ends all website sessions for that origin and removes the grant.

The optional Node companion 0.2.0 connects local MCP clients through Native Messaging with DevTools closed. Programs running under your OS account can use the companion on allowed websites. Requested Evidence may reach your agent's model provider. Revoking the last website disconnects the host.

A trusted agent with existing browser debugging access can use website grants directly. To share an existing DevTools investigation separately, choose Agent access → Use browser agent in that panel. Turn it off or close the panel to end sharing. Each agent-prepared Client Message requires human approval of the exact message and arguments for one send.

Each Panel Session temporarily retains up to 100,000 records or 256 MiB in IndexedDB, or 25,000 records or 128 MiB in memory fallback. Retention removes the oldest accepted prefix while Capture continues. Controlled Close attempts erasure. Abnormal termination may leave residual data until a safe cleanup. A new panel starts empty. JSON and offline HTML exports are deliberate local downloads.

Firefox requires installation consent for sharing application data with an agent and potentially its model provider. This consent leaves website and panel access off. Browser debugging permissions are separate. Grant them only to an agent you trust.

Usage analytics starts Off. It sends fixed Workbench feature names, engagement time, coarse outcomes, version, event time, and a random installation identifier to Google Analytics only after both optional Firefox permission and the Workbench setting allow it. Captured Evidence, inspected URLs, and typed text are excluded. Cancel or Deny leaves analytics Off and Workbench usable. Opt-out or native permission removal stops collection and erases analytics identifiers.

Desktop Firefox 140+ only. Private browsing is disabled. No advertising, account sign-in, remote executable code, or maintainer collection server. Read the privacy policy before sharing application data.
```

## Release notes and reviewer notes

For manual submission, copy the values of `version.release_notes.en-US` and
`version.approval_notes` from [firefox-submission.json](firefox-submission.json)
into the release notes and reviewer notes fields. The following sections
provide additional permission and test details.

## nativeMessaging permission justification

```text
Workbench uses nativeMessaging to exchange website tool calls and results with com.lightstreamer.workbench, a Node host installed separately for the current OS user and extension ID. This lets a local MCP client inspect Lightstreamer activity and test updates with DevTools closed. Setup grants no websites. After the user allows an origin, the browser can start the host on demand or at startup. Other programs under the same OS account can use it for allowed sites. Requested Evidence may reach the agent's model provider. Every agent-prepared Client Message requires human approval for one send. Revoking the last site disconnects the host. The host opens no network port and downloads no code.
```

## Reviewer instructions

No Workbench account, subscription, or paid service is required. Install the
submitted extension in regular desktop Firefox, open a page using the official
Lightstreamer Web Client, open developer tools, and select **Lightstreamer
Workbench**. Reload the page if the client existed before opening the panel.
Check Capture and Coverage, select an Item Update, and inspect its Context.
The public [Lightstreamer Stock List demo](https://demos.lightstreamer.com/StockListDemo/)
can be used for inspection; do not send arbitrary Server Injection messages to
that public service. Local Injection may affect that page's displayed values.

Capture does not alter the application's original updates/messages. Local
Injection delivers a marked local update through captured listeners. Server
Injection needs a developer-authorized test application and its message contract.
The repository contains a deterministic official-client/server fixture for
those checks; its developer procedure is in [Firefox verification](../docs/firefox-testing.md).
The test driver creates disposable profiles and must never be used on a personal
Firefox profile or publisher account.

For the optional [Node companion](../docs/browser-agent.md), use Node 24 and
the matching 2.2.0 [public checkout](https://github.com/imom39a/lightstreamer-workbench-extension)
with companion 0.2.0. Keep DevTools closed and use a fresh profile.

```sh
npm ci
npm run build:agent
node agent/dist/cli.mjs setup --browser firefox
```

Merge the printed entry into a local MCP client and restart it. Check the
toolbar starts with access off. Choose **Allow on this website** and confirm
**Node companion connected.** Call `list_authorized_tabs`, `start_session`
with its exact `tabId` and `origin`, then `get_status` and `stop_session` with
the returned `panelSessionId`. Stop leaves permission in place. Revoke the
last website and confirm disconnection. Remove the MCP entry and run
`node agent/dist/cli.mjs uninstall --browser firefox`.

For optional [direct access](../docs/browser-agent-advanced.md), use a
trusted debugger targeting the installed add-on's background view.
Agent-prepared Server Injection requires human approval in the toolbar
popup. The `activeTab` and `scripting` permissions let the reviewed send
use the packaged page bridge on that tab.

Separately choose **Agent access → Use browser agent** inside DevTools.
Target the add-on's `devtools_panel` view to read `list_panel_sessions`.
Turn access off and confirm the panel API disappears.

For analytics, open **More actions → Help & resources → Usage analytics**.
It starts Off. Selecting On opens a consent window; **Request Firefox permission**
opens Firefox's native optional permission prompt. Cancel or Deny leaves it Off;
Allow enables it only together with the Workbench preference. Turn the control
Off to stop collection and erase analytics identifiers. Removing native
permission also stops collection. Capture remains available without analytics.

The source ZIP includes locked dependencies and exact build instructions. Run
`npm ci` followed by `npm run build:firefox` under the recorded Node 24 version,
then compare all `dist-firefox/` files with the extension ZIP. Its analytics
configuration is only the ingestion configuration already embedded in the
submitted extension, with no publisher or account credentials. Executable code
is bundled locally. Generated React DOM `innerHTML` warnings are framework code;
application data is rendered as text. The Android minimum-version warning is
outside this desktop-only release.

## Data declarations

Required native sharing categories cover `websiteContent`, `browsingActivity`,
`personallyIdentifyingInfo`, `healthInfo`, `financialAndPaymentInfo`,
`authenticationInfo`, `personalCommunications`, and `locationInfo`. Arbitrary
captured fields shared with a browser agent can contain these categories.
Recognized credential redaction does not guarantee their absence. Requested
data can reach the agent and its model provider. Workbench keeps application
data out of analytics and does not send it to the maintainers. Required
installation consent leaves access off until the user allows a website or
shares a panel. Website grants from 2.1.0 do not carry over. Local programs
under the same OS account can use the companion on authorized sites.

Optional `technicalAndInteraction` is exclusively fixed usage analytics sent
to Google Analytics after native consent and the Workbench preference. The
public policy explains recipients, defaults, controls, temporary retention,
abnormal-cleanup limitations, deliberate exports, and reviewed Server Injection.
Use the same disclosure in AMO privacy fields; do not claim all data stays local.

## Manual checklist for 2.0.9 (historical)

- [x] Confirm the reviewed source is on `main` and both browser versions are 2.0.9: `55f9cdee7be1ec02154cb81f929fb5cb17c7981d`.
- [x] Confirm local and CI gates, independent UI review, and maintainer privacy/release authorization.
- [x] Confirm companion 0.1.8 is published and verified on npm and GitHub.
- [x] Build/audit the extension ZIP and reproduce all 30 reviewer-source output files exactly under Node.js 24.19.0.
- [x] Deploy and verify the matching public documentation and privacy policy.
- [x] Sign in to the existing AMO Developer Hub; start a new public add-on submission.
- [x] Account prompts completed; AMO did not present a new binding Distribution Agreement acceptance step in this submission. The maintainer had already confirmed personal policy/agreement review.
- [x] Upload the extension ZIP; inspect every validator result and ID/version: zero errors, three explained warnings, zero notices.
- [x] Upload reviewer source, description, Apache-2.0 license, shared icon/five screenshots with captions, homepage/support/privacy resources, release notes, and reviewer instructions.
- [x] Verify privacy declarations and desktop/private-browsing support match the manifest and policy.
- [x] Complete the public review submission and retain its confirmation.
- [x] Record add-on URL, submitted version, review status, and source/digests in [RELEASE.md](../RELEASE.md).
- [ ] After approval, verify the public signed 2.0.9 package and one installed real-browser smoke test; submission alone does not satisfy this step.
