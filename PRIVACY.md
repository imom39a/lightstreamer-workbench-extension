# Privacy Policy

Lightstreamer Workbench is a browser developer-tools extension for Chrome and desktop Firefox, for inspecting Lightstreamer Web Client behavior in the currently inspected tab. This policy also covers the public Lightstreamer Workbench website.

Canonical policy URL: https://imom39a.github.io/lightstreamer-workbench-extension/privacy/

## Builds covered

- **December 29, 2026 release candidate** covers Workbench 2.3.0 and the optional Node companion 0.3.0. Configured builds collect the limited product-usage data described below. Check the relevant store and npm for availability.
- **Chrome Web Store builds:** features and analytics behavior depend on the installed version. Check Chrome extension details and the release notes for its version. Do not infer Store availability from this repository candidate.
- **Firefox builds:** version 2.0.9 and later target desktop Firefox 140 and later. Check Mozilla Add-ons and the installed version for availability. Private browsing is disabled for the first Firefox release.
- **Public website:** static pages with one analytics script on the official GitHub Pages origin. It measures page visits with a separate Google Analytics 4 web stream. It has no advertising, account sign-in, or remote error logging.

The 2.3.0 candidate uses the same browser permissions, website access and analytics controls as 2.2.0. It adds optional read-only sharing of an open panel's history through the toolbar.

## Why the stores list sensitive data

The store data categories describe information Workbench can handle while debugging an inspected application. The categories do not mean that every Panel Session contains all of those types of information.

Workbench captures application field values, COMMAND keys, and Client Messages. These values can contain personal information, health data, financial or payment data, authentication information, personal communications, or location information. For example, a captured field containing a patient's diagnosis is health information. Workbench displays and temporarily stores the captured value as Evidence without determining its business meaning. Recognized credential redaction cannot detect every sensitive value.

| Data path | Information handled | Destination |
| --- | --- | --- |
| Capture and inspection | Lightstreamer application data, runtime details, and server addresses | Temporary Event History in the browser; deliberate local exports or copies |
| Agent access | Requested Evidence and the inspected page's origin and path, with the redaction limits described below | Browser agents from 2.1.0 onward. Local MCP clients from 2.2.0 onward and in some 2.0.x builds. Requested data may reach the agent's model provider |
| Extension usage analytics | Fixed Workbench feature names, foreground engagement time, coarse outcomes, version, event time, and a random installation identifier | Google Analytics while analytics is enabled |

The web-history or browsing-activity disclosure includes inspected-page URLs. Workbench does not request access to the browser's history database. It does not request device-location access; location information can occur inside captured application values.

Captured Evidence, application field values, inspected URLs, and typed text are excluded from usage analytics. Workbench does not send captured Evidence to the maintainers. Agent access is a separate sharing path with its own control. See **Usage analytics** and **Agent access** below for defaults, controls, and retention details.

## Usage analytics

Configured production builds use Google Analytics 4 to understand feature adoption, investigation journeys, foreground engagement time, and coarse failure categories. Chrome analytics is on by default. Firefox analytics starts off and sends only after you grant Firefox's optional technical-and-interaction data permission and enable Workbench's analytics setting. Open **More actions → Help & resources → Usage analytics** to change **Share usage analytics**. Turning it on in Firefox opens a short consent window when needed. Select **Request Firefox permission**, then choose **Allow** in Firefox's native prompt; cancelling or declining leaves analytics off and Workbench fully usable. No sign-in is required.

Events contain fixed Workbench action and screen names, coarse Capture and Injection outcomes, extension version, event time, foreground duration, and a random installation identifier. The identifier distinguishes installations and returning use; it is pseudonymous, not a named user account. Workbench does not create a browser fingerprint or join this identifier to Chrome Web Store visitors. Analytics is not used for advertising, and requests deny advertising personalization and advertising user-data use.

The preference and identifier use extension-local storage. The analytics session uses browser-session storage and expires after thirty minutes without reported activity. These records are separate from captured Event History. Opt-out stops sending, aborts an active request where possible, discards queued events, and removes the identifier and analytics session. It does not retract events already received by Google. Enabling analytics later starts fresh without uploading a backlog. No event queue is saved to disk. Missing configuration or unavailable storage pauses collection without blocking Workbench.

Firefox remembers your analytics choice in that browser profile. Reopening
Workbench does not ask again. Cancel or Deny saves Off; another request occurs
only when you explicitly turn analytics on while native permission is missing.

Removing Firefox's optional analytics permission also stops active and queued
sends and removes analytics identifiers. The Workbench setting and native
permission are independent; granting permission does not override a saved
Workbench opt-out. Captured application data is excluded from analytics.

Google receives HTTPS analytics requests and the network IP address used to contact its service. Workbench does not include inspected-page IP addresses or geographic information in those requests. Google processes received analytics data under its [privacy policy](https://policies.google.com/privacy) and the property's retention settings. Workbench does not sell analytics data.

## Website analytics

The published website uses a separate Google Analytics 4 web stream to count page visits. The site loads the Google tag only at `https://imom39a.github.io/lightstreamer-workbench-extension/`. It sends one `page_view` event per page load, with the page path and title and `app_surface=website`. Google Analytics can also collect standard session and engagement information. The site removes query strings and fragments from the reported page URL and does not report a referrer. The website stream has Enhanced Measurement off. The site does not send captured Workbench Evidence, search text, form content, or extension usage events to this stream.

Google's tag can set first-party analytics cookies to distinguish visits. Google also receives the network IP address and ordinary browser and device information when the tag contacts its service. Advertising signals, advertising storage, advertising user data, and advertising personalization are disabled in the site tag. See [Google's data collection description](https://support.google.com/analytics/answer/11593727) and [privacy policy](https://policies.google.com/privacy).

You can turn off website analytics in this browser. The preference is stored in this site's browser storage. Turning it off prevents later site analytics requests and removes the site's analytics cookies where the browser permits. It does not retract data already received by Google. It does not change the extension's separate usage-analytics preference. Local previews, forks, and offline exports do not load the Google tag.

<button type="button" class="button button--secondary" data-site-analytics-toggle hidden>Turn off website analytics</button> <span data-site-analytics-status role="status">Website analytics runs only on the published site.</span>

## Inspected-page data

Workbench processes captured Lightstreamer data in the browser extension context. This data includes clients, Sessions, Subscriptions, Item Updates, field values, COMMAND keys, Client Message bodies and outcomes, diagnostics, Injection Sources, and Local or Server Injection Drafts. The data applies to the current inspected tab and DevTools session.

If the Lightstreamer Web Client provides a client IP address, Workbench masks it before it creates the Capture message. Workbench cannot reverse the mask. The exact address does not cross the inspected-page Capture boundary. The UI cannot restore it.

Workbench does not send captured Evidence to the maintainers or an analytics service. This Evidence includes inspected-page URLs, Lightstreamer Server addresses, adapter sets, runtime identifiers, captured values, search text, Injection Sources, Injection Drafts, errors, stack traces, cookies, and account details.

## Local storage and exports

### Agent access

**Workbench 2.2.0 and later.** The Node MCP companion connects through
the browser's `nativeMessaging` permission. Setup registers a local host
for the selected browser, user account and extension ID. Website grants
from 2.1.0 are discarded. Grants from 2.2.0 carry over to 2.3.0.
After you allow a website, the extension can
start that host on demand and at browser startup. Revoking the last grant
disconnects it. Local programs running under your user account can request
the same website tools, including Local Injection. Use only a trusted account
and only grant access to sites you are willing to share.

The companion forwards tool arguments and results between the browser
and the local MCP client over a Unix socket or Windows named pipe.
Setup stores the program, launcher, registration and installation record
locally. An active host writes a temporary key file for local communication.
A crash may leave this file behind. The companion does not save Evidence
or listen on a network port. The agent may retain results. Companion
0.3.0 adds an optional local connection check. It can report the number
of authorized tabs without displaying their addresses or starting Capture.

**Workbench 2.1.0 and later.** New installations start with website and
panel access off. Only use
a trusted agent. Direct access uses an agent's existing browser debugging access.
A grant does not identify an individual agent. A debugger may also have
independent access to browser data and controls. Revoking access in Workbench
does not remove those privileges.

**Allow on this website** saves the HTTP or HTTPS origin (scheme, hostname
and port) in this profile's extension storage until revoked. All paths on
that origin share the grant. The extension background can show an agent
the IDs and origins of matching regular tabs. An agent can start a session
in any of them. In Chrome a debugger can also reach the isolated Workbench
script on an application tab. That interface only shows the calling tab and
its current document. The website itself cannot call Workbench's tools.

Opening the popup or granting access alone does not start Capture. Each
requested session has its own temporary Event History. **Stop session**
ends that tab's session and keeps the grant. A reload, document change,
tab closure or background restart ends the session. **Revoke access**
ends all website sessions for the origin and removes the grant. Use
**Authorized websites** to manage grants for closed sites.

**Workbench 2.3.0 candidate.** The DevTools panel header shows agent status.
Panel history stays private unless you choose **Share panel history…** in the
toolbar for the same tab during an active website session and confirm
**Share history**. This gives read-only access to the panel's retained
and incoming Evidence. That can include earlier pages and other websites
you inspected in this panel, even if you did not allow those origins for
website sessions. Agents can also inspect runtime Scope, derived COMMAND
state and diagnostics. The read-only ID cannot access Drafts, control
Scenarios or perform Injection. Review the full history before sharing.

Agents using the extension background and local programs under your account
using the Node companion can read this data. Requested data may reach a
model provider. **Stop sharing** removes that access and keeps the panel
and website session running. Closing the panel, navigating to a new
document or ending the website session also ends sharing. Access ends for
future requests. A recipient can retain data already received.

Website sessions allow inspection and Local Injection. This includes
filtering fields inside encoded JSON, comparing COMMAND rows, preparing
conditional changes and checking captured updates after delivery. Results
can include the actual field value and the source of a later change.
Application listeners can trigger actions. An agent can prepare Server Injection. A person must
review the exact Client Message, target and send arguments in the toolbar
popup. Approval allows one send. Revoking access cannot undo a completed action.

**Workbench 2.1.0 and 2.2.0.** **Agent access → Use browser agent** separately
shares the DevTools panel with a debugger that can access its extension frame.
**Turn agent access off** removes the panel API, invalidates pending
approvals and pauses agent Scenarios. Closing the panel ends its session.
Neither action changes website grants. This separate panel route supports
Local Injection and requires approval of each Client Message in the panel.
The 2.2.0 companion cannot use this route.

An agent can request retained Evidence, runtime Scope, diagnostics and
Draft or Scenario outcomes. Requested data may reach its model provider
under that provider's policies. Workbench tool results omit raw transport
text and URL queries and fragments from the inspected-page descriptor.
They redact Client Message bodies, outcome text and recognized credential
fields, including those in parseable JSON. Other field values, identifiers,
diagnostics and URL paths can still contain sensitive data.

**Earlier 2.0.x builds.** In versions that use a local service, the panel can
connect automatically. Any local process that can
reach its unauthenticated service can use the connected panel. Turn Agent
access off in each panel and stop the service in your agent app to prevent
sharing. Newer builds do not start or remove older services.

### Temporary history and exports

Version 2 stores current Panel Session Evidence in one temporary Event History. IndexedDB can retain 100,000 Evidence records or 256 MiB. The memory fallback can retain 25,000 records or 128 MiB. Reaching either limit removes the oldest accepted prefix while later valid Capture continues. This Retention Advance is not an Evidence Gap. A candidate that cannot enter any canonical segment creates an explicit Evidence Gap; later valid activity remains eligible. After bounded IndexedDB journal retries fail, Workbench continues in bounded memory for the rest of the Panel Session and reports the storage change and failure reason. The memory fallback reduces History Capacity. The storage change itself does not create an Evidence Gap or reduce Coverage.

A controlled Close stops intake and commits accepted work. It then tries to erase retained and pending data. Workbench reports whether it confirmed erasure and cleanup. A crash, renderer stop, extension reload, or blocked cleanup can prevent erasure. Residual data can remain until a later safe cleanup. Cleanup removes only recognized unused Workbench data. It does not read, export, derive state from, or load this Evidence. A new Panel Session starts empty.

Workbench creates a versioned JSON or offline HTML export only when the user requests it. Workbench excludes connection credentials. It masks client IP addresses before Capture. Structural exports do not include Client Message bodies. A bulk retained-Evidence clipboard copy always redacts Client Message bodies, processed responses, and denial text. Opening and copying one complete raw event remains a deliberate local action. An export or copy can still contain other selected application data. Review each artifact before you share it.

The extension uses local runtime state to connect the developer-tools panel, background context, content script, and inspected page. It does not use captured data from an earlier Panel Session as application state.

## Network access

Configured builds with usage analytics contact `https://www.google-analytics.com/mp/collect` from the extension background context while analytics is enabled and, in Firefox, optional native consent is granted. No remote analytics script is loaded. Earlier v2 packages without the Usage analytics control do not contact an analytics provider. The inspected page can separately communicate with Lightstreamer servers and application services. This traffic belongs to the inspected page, not to a Workbench maintainer service.

The published website loads `https://www.googletagmanager.com/gtag/js` and sends page-visit data to Google Analytics while website analytics is on. This site behavior is separate from the extension service worker.

Local Injection delivers an Item Update through a captured listener or the inspected page's local delivery path. It does not contact the Lightstreamer Server.

In the repository candidate, Server Injection is an explicit inspected-page network action. After the user reviews the exact message, sequence, timeout, enqueue choice, client, Session, and page target, Workbench makes one call through that client's normal public `sendMessage` path. It does not contact a Data Adapter directly or create an inbound Server Update. A Processed outcome does not prove a downstream business effect. Workbench does not automatically retry an Unknown outcome; a deliberate Repeat is a separate call that may duplicate server-side effects.

## Permissions

Workbench requests page access to observe the official Lightstreamer Web Client before the application creates clients or Subscriptions. Workbench uses this access for developer-controlled inspection in DevTools and in authorized agent sessions.

Workbench uses the `storage` permission for the usage preference and random identifier, and host access to `https://www.google-analytics.com/*` for event submission. Analytics is not added to content scripts or the inspected page. It does not require browser history or account access.

Website permissions also use `storage`. Workbench uses `activeTab` and
`scripting` to invoke its page bridge in the reviewed tab for an approved
Client Message. In Chrome, opening the toolbar popup can also restore the
packaged page and isolated scripts in the active document if the bridge is
missing or stale. This repair does not grant agent access or start a session.
Neither operation adds permanent host permissions. The browser agent
interface does not open a network listener.

Firefox's required installation consent covers sharing website content,
browsing activity and the sensitive application data described above with
an agent and potentially its model provider. Accepting installation consent leaves website and panel access off.
Optional technical-and-interaction consent controls analytics separately.

Document each permission change in the pull request and release notes. Chrome Web Store review includes extension permissions.

## User responsibility

Use Workbench only on pages that you have permission to inspect. Do not attach private data to a public issue or pull request. Private data includes production payloads, exports, screenshots with secrets, customer data, tokens, cookies, and private URLs.

## Changes

A maintainer must review each privacy change before merge. Update this policy, both stores' privacy fields, and the release notes before publication.
