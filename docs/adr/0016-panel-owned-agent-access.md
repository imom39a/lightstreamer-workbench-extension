# ADR 0016: Keep agent access inside the owning Panel Session

## Toolbar-only approval and read-only panel sharing — December 29, 2026

The maintainer selected a status-only header and one place to manage
agent permissions. This supersedes the panel setup and private panel API
described below. Opening DevTools grants nothing. An authorized website
session works independently with DevTools closed.

A developer can share the existing investigation from the toolbar for one
active website session in the same tab. Explicit confirmation covers
retained and incoming Evidence, potentially from earlier origins. The
companion and extension background can discover a separate read-only ID.
The panel and website histories remain independent. This avoids exposing
an existing investigation on every website grant or requiring another
agent setup in DevTools. The tab's isolated content script stays scoped
to its own website session.

Stop sharing, closing the panel, replacing the document, losing the
session or revoking website access invalidates the read ID. A subsequent
share needs fresh approval. Agent Local Injection remains a website
operation. Every agent-requested Client Message requires a separate,
one-use toolbar approval for the exact target, body and options.

## Website sessions over Native Messaging — December 28, 2026

The maintainer requested a companion for local MCP clients that cannot
select an isolated browser context. The [Node companion](../browser-agent.md)
uses the extension's existing website sessions with DevTools closed. This
supersedes the direct-only connection decision below. Direct access remains
available to existing integrations and separately shared DevTools panels.

The browser launches a registered host only while website grants exist.
2.1.0 grants require new consent because other local programs running as
the same OS user can now request tools. A browser-specific MCP server
communicates with a single matching host using authenticated local IPC.
Reject ambiguous profiles and require rediscovery on host changes. No
network listener or debugging flag is needed. All Evidence, operation
receipts, session ownership, grant decisions and human approvals stay in
the extension. A lost MCP connection never automatically repeats a call.

## Original 2.1.0 decision

Use the [browser interface](../browser-agent-advanced.md) for all agent connections.
The extension runs the session, tool router and validation in the browser.
It needs no host process, listener, access code or connection settings.
The user grants access to a website from the extension icon or explicitly
shares an existing DevTools investigation. Both start off. Each grant
controls only its own workflow.

This supersedes the previous automatic loopback connection and Node package.
An agent limited to a traditional MCP server can no longer connect to this
build. A compatible agent must be able to select the Workbench isolated
context in Chrome or the private extension background or panel in its
browser profile. Browser automation remains independently privileged.
The grant reduces what Workbench exposes through its own interface.
It cannot sandbox an agent that has debugging access.

## Sharing a human investigation

A new panel exposes no agent API. Its header shortcut opens **Agent access
and setup** under More actions. Choosing **Use browser agent** publishes the
tool catalog in the private DevTools extension frame and enables inspection
and Local Injection. **On** indicates availability. The header does not
indicate whether an agent is connected. Turning access off or disposing
the panel cancels pending reads, revokes the grant and invalidates cached
handles. A new grant never repeats delivery or resumes a paused Run.

The router keeps no independent Evidence store. Each Panel Session owns
its query cursors, protected documents and bounded operation ledger. Requested
data may reach the agent's model provider. Application-controlled values can
remain sensitive after credential redaction.

## Delivery and approval

Agent mutations reuse the protected Draft/Scenario, exact page and target
validation, immutable Run, serial delivery, Evidence commitment, drift and
hidden-panel pause rules. A human edit invalidates the prepared agent version.
Duplicate request IDs retrieve an existing receipt. Lost outcomes remain
unknown after session loss. No arbitrary page evaluation,
History clearing, backend stream mutation, or agent-callable approval is
exposed. Agent-assisted Server Injection is a separate reviewed capability:
the agent may prepare a Client Message in the existing Server Injection
document, but Local Injection access alone cannot authorize sending. Each
message requires a separate visible human approval bound to the exact current
page, Client, Session, body and send options. The owning session consumes approval
once. Edits, retargeting, Session changes or access revocation clear it.
Execution uses the inspected client's normal `sendMessage` path and the same
request ID for receipt recovery. An Unknown outcome is never resent
automatically. Browser automation separately verifies downstream behavior;
neither Local delivery nor successful Client Message handling proves an
application effect or Server Update attribution.

## Browser identity and Firefox consent

Browser profile, extension origin, tab and session identity are distinct.
A tab ID is meaningful only in its browser. Firefox resolves its own
extension origin. Workbench reads no browser profile files. Release checks use the
installed extension in an isolated test profile.

Firefox requires installation consent for inspected page identity and
application-controlled fields, Item Updates, Client Messages, Drafts and
Scenario results. These may include personal, health, financial,
authentication, communication and location data. The manifest also declares
website content and browsing activity. Consent and optional usage analytics
are independent of website grants and panel sharing. Only regular desktop
browsing is supported. See [ADR 0017](0017-support-firefox-with-shared-workbench-behavior.md).

## Authorization from the extension icon — December 19, 2026

The maintainer requested on-demand agent sessions without an open panel.
The toolbar stores permission for the exact HTTP(S) origin in extension-local
storage. It accepts changes only from the packaged popup. The private
extension background serves the browser interface to trusted debuggers.
A normal website has no API, no ability to select tabs and no authority to
change grants. Browser debugging itself remains privileged.

A grant does not start Capture. An explicit start binds a Workbench runtime
to one live top-level document using its isolated content script. This
runtime owns the same temporary history, agent service, operation receipts
and protected documents as a mounted panel. It uses a distinct Panel Session
identity and stays active independently of panel visibility. A mounted human
panel on the same tab continues to own its own history. Only unscoped live
Capture is shared. Stops, navigation to a new document, disconnection and
revocation end the affected runtime. A new runtime never restores its Evidence,
operations or approvals.

The background exposes no tool to allow a website or approve a Client Message.
The toolbar reviews the exact request. The existing controller checks its
fingerprint, Client and Session before consuming approval. A fixed MAIN-world
call uses temporary active-tab access to invoke the existing Server Injection
bridge once. The connection needs neither loopback networking nor a permanent
scripting host grant.

### Chrome tab discovery

Some browser agents can target a tab's execution contexts but cannot
attach to an extension worker. The existing isolated content script can
relay private calls from that tab to the same worker. The worker derives
the scope from Chrome's sender metadata and rechecks the live document
and grant. A session ID alone conveys no authority. The tab route cannot
enumerate sibling tabs, approve messages or change permissions. A page
script can neither request tools nor receive tool replies. This keeps
website scripts outside the agent interface while allowing a dormant
worker to wake on demand. Debuggers remain trusted independently.
