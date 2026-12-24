## Requirements

- Google Chrome or desktop Firefox 140+ on Windows, macOS, or Linux, with permission to install the extension and open developer tools.
- A page that uses the official Lightstreamer Web Client.
- Authorization to inspect the page and any data it displays.

The browser extension is enough for inspection. It uses the application's existing Lightstreamer connection. Workbench does not require an account or a Workbench server. Firefox private browsing is disabled for this release.

For optional [agent access]({{site}}docs/agent-access/), install Workbench 2.1.0 or later. A trusted agent needs access to the Workbench debugging context. You can keep DevTools closed for a website session. The steps below cover manual inspection.

## Install

1. Install Workbench from the [Chrome Web Store]({{store}}) or [Firefox Mozilla Add-ons](https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/). Check [release notes]({{site}}releases/) for version details.
2. Open the application page you want to inspect.
3. Open the browser's developer tools.
4. Select **Lightstreamer Workbench** from the DevTools panels.
5. Check Capture and Coverage. If you need to capture a missing client from startup, save your work before reloading the page.

Firefox requires installation consent because an agent can receive application data. In the browser-only build, website and panel access start off. Usage analytics has separate optional Firefox consent and starts off. See [Export and privacy]({{site}}docs/export-and-privacy/).

## Check Capture and Coverage

The operating strip shows two independent states:

- **Capture** shows whether Workbench accepts activity.
- **Coverage** shows how much of the applicable Lightstreamer runtime Workbench can observe.

If Coverage is LIMITED or UNAVAILABLE, do the displayed recovery action. Do not use missing Evidence as proof until you correct the Coverage problem.

## Inspect your first Session

1. Open **Scope**.
2. Select a client, Session, Subscription, item, or listener.
3. Read the matching events in **Ordered Evidence**.
4. Select one row to show **Context**.
5. Use **Find** to move between matches without changing the visible set.
6. Use **Filter** to change the visible set.
7. Select **Freeze Evidence** when you need a stable historical view. Capture continues.
8. Open **Notifications** when the footer shows a condition or recent diagnostic.
9. Dismiss a footer message if it obstructs the workspace. This action does not delete the notification or Evidence.

Next, use [Inspect activity]({{site}}docs/developer-guide/) or read about the [Workbench workspace]({{site}}docs/workspace/).
