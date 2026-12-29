Inspect your first Item Update in DevTools. You only need the browser extension. To work with an agent instead, follow [Agent access]({{site}}docs/agent-access/).

## Install

Use Chrome or desktop Firefox 140+ on Windows, macOS or Linux.

<div class="install-links">
  <a class="store-button" href="{{store}}" target="_blank" rel="noopener noreferrer">Add to Chrome</a>
  <a class="store-button secondary" href="https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/" target="_blank" rel="noopener noreferrer">Add to Firefox</a>
</div>

Firefox asks for consent to handle application data during installation. Agent access starts off. In Firefox, usage analytics requires [separate permission]({{site}}docs/export-and-privacy/#usage-analytics).

## Open the panel

1. Open a regular tab with an application you have permission to inspect. It must use the official Lightstreamer Web Client.
2. Open your browser's developer tools on that tab.
3. Select **Lightstreamer Workbench** in the panel list.

Need a page to try? Open the [Basic Chat Demo](https://demos.lightstreamer.com/ChatDemo/) after installing Workbench. You can observe incoming messages without posting to the chat.

## Check Capture and Coverage

Read both indicators at the top of the panel.

- **Capture** tells you whether Workbench is recording activity.
- **Coverage** tells you how much of the application's Lightstreamer activity Workbench can observe.

For **LIMITED** or **UNAVAILABLE** Coverage, follow the recovery action in the panel. If the app was open before installation, save your work before reloading to capture clients from startup.

## Inspect your first Session

1. Expand a client in **Scope**.
2. Select a Subscription under its Session. In the chat demo, look for `chat_room`.
3. Wait for a new Item Update in **Ordered Evidence**. A quiet chat can take time.
4. Select the update to see its fields in **Context**.

Use **Freeze Evidence** to keep a row in view. Capture continues. Next, [filter activity and find a value]({{site}}docs/developer-guide/) or [learn the workspace controls]({{site}}docs/workspace/).

Each panel starts with an empty history. [Export the Evidence you need]({{site}}docs/export-and-privacy/#export-evidence) before closing the panel.
