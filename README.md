# Lightstreamer Workbench

A developer-tools extension for Chrome and desktop Firefox applications that use the official Lightstreamer Web Client.

Inspect clients, Sessions, Subscriptions, Item Updates, snapshots, COMMAND keys, and outbound Client Messages. Test updates with Local Injection or send reviewed Client Messages with Server Injection.

[Install from Chrome Web Store](https://chromewebstore.google.com/detail/lightstreamer-workbench/kfpgbhfphbhkebglopimjhfnnmbifocf) · [Install for Firefox](https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/) · [Get started](https://imom39a.github.io/lightstreamer-workbench-extension/docs/getting-started/) · [Browser agent guide](docs/browser-agent.md) · [Support](https://imom39a.github.io/lightstreamer-workbench-extension/support/)

## Use Workbench

- [Inspect activity](https://imom39a.github.io/lightstreamer-workbench-extension/docs/developer-guide/) with Scope, Ordered Evidence, and Context.
- [Trace COMMAND lifecycles](https://imom39a.github.io/lightstreamer-workbench-extension/docs/command-state/) for ADD, UPDATE, and DELETE.
- [Test Local Injections and Scenarios](https://imom39a.github.io/lightstreamer-workbench-extension/docs/local-injection/) without a server change.
- [Send a Client Message](https://imom39a.github.io/lightstreamer-workbench-extension/docs/server-injection/) through the inspected client's current Session.
- [Export Evidence](https://imom39a.github.io/lightstreamer-workbench-extension/docs/export-and-privacy/) as JSON or offline HTML.

Capture is observational. Workbench does not create clients or subscribe for the application. It is not a generic WebSocket inspector.

## Agent access

Workbench 2.1.0 and later connect directly to a trusted browser agent.
Access starts off. In a regular tab, click the Workbench icon, check the exact origin and
choose **Allow on this website**. Ask your agent to start a session on that
tab. DevTools can stay closed.

In Chrome, Codex with @Chrome can use Workbench's isolated script when the
existing connection allows it to select that context. Desktop Firefox 140+
requires privileged access to the extension background. Ordinary page controls
cannot discover Workbench. See [how to install the optional skill and verify
the browser connection](docs/browser-agent.md) and the [read contract](docs/agent-reads.md).

Try the [Basic Chat Demo walkthrough](docs/browser-agent.md#try-the-basic-chat-demo)
without posting to the chat. If an update interrupts the Chrome connection,
[reconnect on the existing tab](docs/browser-agent.md#recover-after-a-chrome-extension-update)
before considering a page reload.

**Stop session** keeps permission for that origin in this profile.
**Revoke access** removes it and ends all its website sessions. To share a
separate, existing DevTools investigation, choose **Agent access → Use browser
agent** in that panel.

Check the [release notes](https://imom39a.github.io/lightstreamer-workbench-extension/releases/)
for store availability. Earlier releases use a different connection.

## Data and safety

- Use Workbench only on pages you have permission to inspect.
- Each website session and DevTools panel starts with its own empty, temporary Event History. Abnormal closure can leave residual data until cleanup.
- Local Injection calls application listeners. It does not contact Lightstreamer Server, but listeners can trigger other actions.
- Server Injection sends a real Client Message. Workbench does not automatically repeat an unknown result.
- Agent access allows inspection and Local Injection. The grant does not identify one agent. Requested Evidence can reach your model provider. Agent-prepared Server Injection requires a separate human approval of each exact Client Message.
- Chrome configured builds enable usage analytics by default. Firefox also requires optional native consent, requested through a small permission window. Analytics excludes captured data. Turn it off under **More actions → Help & resources → Usage analytics**.

Read [Privacy](https://imom39a.github.io/lightstreamer-workbench-extension/privacy/) before sharing data.
Report vulnerabilities through [Security](https://imom39a.github.io/lightstreamer-workbench-extension/security/), not a public issue.

## Develop and contribute

Start with [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, tests, and pull requests.

- [Architecture](docs/ARCHITECTURE.md) — runtime, storage, capture, and delivery.
- [Domain model](CONTEXT.md) — terms and behavioral boundaries.
- [UI standard](docs/WORKBENCH_UI_STANDARD.md) — panel design and verification.
- [Release guide](RELEASE.md) and [maintainers](MAINTAINERS.md) — packaging and publication authority.
- [Release notes](https://imom39a.github.io/lightstreamer-workbench-extension/releases/) and [roadmap](https://imom39a.github.io/lightstreamer-workbench-extension/roadmap/).

Keep application-specific interpretation outside the generic Lightstreamer core.

## License and distribution

Source and documentation use the [Apache License 2.0](LICENSE), unless a file states otherwise.
The license does not grant access to the official Store listing, release credentials, or maintainer-controlled branding.
See [MAINTAINERS.md](MAINTAINERS.md) for distribution rules.

This independent project is not affiliated with Lightstreamer.
