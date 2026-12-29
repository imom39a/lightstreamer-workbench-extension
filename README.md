# Lightstreamer Workbench

A developer-tools extension for Chrome and desktop Firefox applications that use the official Lightstreamer Web Client.

Inspect clients, Sessions, Subscriptions, Item Updates, snapshots, COMMAND keys, and outbound Client Messages. Test updates with Local Injection or send reviewed Client Messages with Server Injection.

[Add to Chrome](https://chromewebstore.google.com/detail/lightstreamer-workbench/kfpgbhfphbhkebglopimjhfnnmbifocf) · [Add to Firefox](https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/) · [Quickstart](https://imom39a.github.io/lightstreamer-workbench-extension/docs/) · [Agent setup](https://imom39a.github.io/lightstreamer-workbench-extension/docs/agent-access/) · [Support](https://imom39a.github.io/lightstreamer-workbench-extension/support/)

## Use Workbench

- [Inspect activity](https://imom39a.github.io/lightstreamer-workbench-extension/docs/developer-guide/) with Scope, Ordered Evidence, and Context.
- [Trace COMMAND lifecycles](https://imom39a.github.io/lightstreamer-workbench-extension/docs/command-state/) for ADD, UPDATE, and DELETE.
- [Test Local Injections and Scenarios](https://imom39a.github.io/lightstreamer-workbench-extension/docs/local-injection/) without a server change.
- [Send a Client Message](https://imom39a.github.io/lightstreamer-workbench-extension/docs/server-injection/) through the inspected client's current Session.
- [Export Evidence](https://imom39a.github.io/lightstreamer-workbench-extension/docs/export-and-privacy/) as JSON or offline HTML.

Capture is observational. Workbench does not create clients or subscribe for the application. It is not a generic WebSocket inspector.

## Agent access

Check your installed version first. Pair **Workbench 2.3.0** with [MCP companion 0.3.0 from npm](https://www.npmjs.com/package/lightstreamer-workbench-agent/v/0.3.0). See [browser release status](https://imom39a.github.io/lightstreamer-workbench-extension/releases/). If your store still offers 2.2.0, keep companion 0.2.0 for website sessions until the update arrives.

With Node.js 22.12.0 or later, [register the companion](docs/browser-agent.md#install-and-register-the-companion) once per browser. For Chrome Web Store version 2.3.0, run this command.

```sh
npx --yes lightstreamer-workbench-agent@0.3.0 setup --browser chrome
```

For [unpacked Chrome](docs/browser-agent.md#chrome), [desktop Firefox](docs/browser-agent.md#desktop-firefox) or [Kiro on Windows with Edge](docs/agents/kiro-edge-verification.md), use the command for that browser. Edge is unverified. Replace any older Workbench entry in your agent with the printed configuration and reconnect.

[Claude Code](docs/browser-agent.md#claude-code) · [Codex](docs/browser-agent.md#codex) · [Kiro](docs/browser-agent.md#kiro) · [Cursor](docs/browser-agent.md#cursor) · [GitHub Copilot](docs/browser-agent.md#github-copilot-in-vs-code) · [Other MCP clients](docs/browser-agent.md#other-local-clients)

Workbench 2.1.0 cannot use the companion. After setup, click
the Workbench icon on your application tab and choose **Allow on this website**.
Ask your agent to start a session. DevTools can stay closed.

[Workbench 2.3.0 agent workflows](docs/browser-agent.md#ask-about-current-rows) cover searching current rows, comparing selected fields, checking conditions before a patch and verifying whether changes hold.

Access starts off. Allow websites again when upgrading from 2.1.0.
**Stop session** keeps permission for the origin. **Revoke access** removes
it and ends all its website sessions.

In Workbench 2.3.0, with an active website session you can
[share an open panel’s history](docs/browser-agent.md#share-panel-history)
read-only from the toolbar. The panel only shows status. Workbench 2.2.0
does not expose panel history through the companion.

See [release notes](https://imom39a.github.io/lightstreamer-workbench-extension/releases/)
for store builds, the [read contract](docs/agent-reads.md) for Evidence queries
and [advanced browser access](docs/browser-agent-advanced.md) for trusted
browser debuggers.

## Data and safety

- Use Workbench only on pages you have permission to inspect.
- Each website session and DevTools panel starts with its own empty, temporary Event History. Abnormal closure can leave residual data until cleanup.
- Local Injection calls application listeners. It does not contact Lightstreamer Server, but listeners can trigger other actions.
- Server Injection sends a real Client Message. Workbench does not automatically repeat an unknown result.
- Website sessions allow inspection and Local Injection. Local programs running as your user can use the companion for allowed sites. Requested Evidence can reach your model provider. Agent-prepared Server Injection requires a separate human approval of each exact Client Message.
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
