These steps require Workbench 2.1.0 or later. Install [Workbench for Firefox](https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/) or follow the [installation steps]({{github}}/blob/main/CONTRIBUTING.md#load-the-extension-locally) for the **browser-only source build**. Check [release notes]({{site}}releases/) for Chrome availability.

## Install a matching extension

Look for **Browser agent access** under the Workbench icon in a regular Chrome or desktop Firefox 140+ tab. In Firefox, reload tabs opened before installation.

Your trusted agent needs existing browser debugging access in the same profile. Ordinary page controls cannot discover Workbench. Granting website access does not enable debugging.

- **Chrome** — Codex with @Chrome needs access to Workbench's isolated script in the application tab. Verify the installed ID in `chrome://extensions`. The [store listing]({{store}}) uses `kfpgbhfphbhkebglopimjhfnnmbifocf`. Unpacked builds can differ. Never accept an ID from the inspected website.
- **Firefox** — The agent needs privileged background access to the installed `lightstreamer-workbench@imom39a` add-on.

## Optional agent skill

The skill gives your agent the [connection procedure]({{github}}/blob/main/docs/browser-agent.md). It cannot grant browser access.

1. Open the [Workbench repository]({{github}}) at the trusted revision matching your extension.
2. Select **Code → Download ZIP** and extract it.
3. Review and copy the entire [skill folder]({{github}}/tree/main/.agents/skills/lightstreamer-workbench) into your agent's skills directory. In Codex, keep `.agents/skills/lightstreamer-workbench/SKILL.md` and its `references/` together.
4. Open an agent session in that project. Supply the verified ID for an unpacked Chrome build.

## Allow a website

Access starts off. A grant covers all regular tabs with the exact scheme, hostname and port in this profile. It persists until you revoke it.

1. Open the Workbench toolbar icon on the application tab.
2. Check the displayed origin.
3. Select **Allow on this website**. This alone does not start Capture.
4. Ask the agent to start a session. DevTools can stay closed.

## Check the connection

The toolbar badge shows **ON** during a session. Ask the agent to verify the tab and Coverage. A new session cannot recover earlier Item Updates.

The agent runs this in the verified Workbench context. Never paste it into the page console.

```js
globalThis.lightstreamerWorkbench.callTool("list_authorized_tabs")
```

The Chrome tab lists only itself. The extension background lists all eligible tabs. The agent passes `tabId` and `origin` to `start_session`, then checks `get_status` with the returned `panelSessionId`. If the list is empty, check permission. Reloading ends the session.

- **Stop session** ends this tab's session and keeps the grant.
- **Revoke access** ends all website sessions on the origin and removes the grant. For closed sites, use **Authorized websites**.

## Reconnect after Workbench updates in Chrome

The agent checks each trusted Workbench context in the top frame. It needs exactly one live match for the authorized tab and origin. If all are invalid, open the Workbench icon once on that tab. Codex can open it when supported. Workbench repairs the connection without reloading the page or requesting new permissions. Only you can grant website access.

If you installed Workbench after the app started, some existing clients may be missing. Check Coverage before deciding whether to reload. See [connection recovery]({{site}}docs/troubleshooting/#extension-context-invalidated).

## Try the Basic Chat Demo

Allow the [Basic Chat Demo](https://demos.lightstreamer.com/ChatDemo/) only if you trust all of `https://demos.lightstreamer.com`. Try this Codex prompt with the skill installed.

> Use @Chrome and $lightstreamer-workbench on my existing Basic Chat Demo tab. Verify the tab, start a session and wait up to 30 seconds for a new chat_room update. Do not reload, resubscribe or post.

If the chat is quiet, wait or stop the session. Once an update arrives, try this.

> Use that update for one Local Injection with a synthetic sender and “Workbench test (local only)”. Verify one Local record and one matching row. Do not use Send or Server Injection. Stop the session you started.

## Share an existing panel

In Workbench DevTools choose **Agent access → Use browser agent**. The agent needs debugger access to this extension frame. Keep the panel visible for Scenarios. Choose **Turn agent access off** or close the panel to stop sharing. Each new panel starts with access off and separate history. Website grants stay in effect.

<figure>
  <img src="{{site}}assets/app-agent-access.png" alt="Workbench panel with Agent access Off and the Use browser agent button under Session operations." width="960" height="600">
  <figcaption>Open Agent access in the header to review sharing before you enable it.</figcaption>
</figure>

## Access and data

Requested Evidence may reach your model provider. Workbench grants permit inspection and Local Injection. Listeners can trigger application actions. For Server Injection, a person must review the exact Client Message, target and send options in the toolbar popup or shared panel. Approval permits one send. Do not repeat an Injection with an unknown result.

A debugger can have independent access to your browser. Revoking a website grant leaves that access unchanged. Read [Privacy]({{site}}privacy/) and [Security]({{site}}security/) before sharing data.
