import assert from "node:assert/strict";
import { selectWorkbenchContext, type WorkbenchContext } from "../../.agents/skills/lightstreamer-workbench/references/chrome-context.mjs";
import { CdpClient, click, delay, evaluateByValue, evaluateRequestByValue, listBrowserTargets, waitForCondition, type DebuggingEndpoint } from "./chrome-extension-cdp";
import { proveBrowserAgent } from "./workbench-agent-proof";

export async function until<T>(read: () => Promise<T>, description: string): Promise<NonNullable<T>> {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    const result = await read();
    if (result) return result;
    await delay(100);
  }
  throw new Error(`Timed out waiting for ${description}.`);
}

export async function isolatedWorkbench(client: CdpClient, extensionId: string, tabId: number) {
  const contexts = new Map<number, WorkbenchContext>();
  client.on("Runtime.executionContextsCleared", () => contexts.clear());
  client.on("Runtime.executionContextDestroyed", event => {
    contexts.delete((event as { executionContextId: number }).executionContextId);
  });
  client.on("Runtime.executionContextCreated", event => {
    const { context } = event as { context: WorkbenchContext & { id: number } };
    contexts.set(context.id, context);
  });
  await client.request("Runtime.enable");
  return async <T>(expression: string) => {
    const { frameTree: { frame } } = await client.request("Page.getFrameTree") as {
      frameTree: { frame: { id: string; url: string } };
    };
    const uniqueContextId = await until(() => selectWorkbenchContext({
      contexts: contexts.values(), frameId: frame.id, origin: new URL(frame.url).origin, extensionId, tabId,
      send: (method, params) => client.request(method, params)
    }), "one live Workbench context");
    return evaluateRequestByValue<T>({
      request: (method, params) => client.request(method, { ...params, uniqueContextId })
    }, expression);
  };
}

export async function withChromePopup(
  browser: CdpClient, port: number, extensionId: string, targetId: string, origin: string,
  visit: (popup: CdpClient) => Promise<void>
) {
  const url = `chrome-extension://${extensionId}/extension/toolbar/index.html`;
  const popupTarget = async () => (await listBrowserTargets(port)).find(candidate => candidate.url === url);
  // Trigger the real action on the tab, preserving activeTab and trusted input.
  await browser.request("Extensions.triggerAction", { id: extensionId, targetId });
  const target = await until(popupTarget, "the Workbench popup");
  const popup = await CdpClient.connect(target.webSocketDebuggerUrl!);
  try {
    await waitForCondition(popup, `document.querySelector("#origin")?.textContent === ${JSON.stringify(origin)}`, "the active website in the toolbar");
    await visit(popup);
  } finally {
    if (await popupTarget()) await evaluateByValue(popup, "setTimeout(() => window.close(), 0); true");
    popup.close();
  }
  await until(async () => !await popupTarget(), "the toolbar to close");
}

export async function proveChromeAgent(
  debugging: DebuggingEndpoint, worker: CdpClient, panel: CdpClient, page: CdpClient, fixtureUrl: string, official = false
) {
  const { port, browserWebSocketUrl } = debugging;
  const extensionId = await evaluateByValue<string>(worker, "chrome.runtime.id");
  const tabId = await evaluateByValue<number>(panel, "chrome.devtools.inspectedWindow.tabId");
  const target = (await listBrowserTargets(port)).find(entry => entry.type === "page" && entry.url === fixtureUrl);
  assert.ok(target?.webSocketDebuggerUrl, "The disposable page is the inspected target.");
  // A fresh Runtime.enable delivers the isolated worlds of this exact document.
  const content = await CdpClient.connect(target.webSocketDebuggerUrl);
  const browser = await CdpClient.connect(browserWebSocketUrl);
  try {
    const isolated = await isolatedWorkbench(content, extensionId, tabId);
    const { targetInfos } = await browser.request("Target.getTargets", { filter: [{ type: "tab" }] }) as {
      targetInfos: { targetId: string; url: string }[];
    };
    const tab = targetInfos.length === 1 ? targetInfos[0] : targetInfos.find(row => row.url === fixtureUrl);
    assert.ok(tab, "The disposable inspected tab is the toolbar target.");
    await proveBrowserAgent({
      panel, page, background: worker, fixtureUrl, isolated, official,
      toolbar: visit => withChromePopup(browser, port, extensionId, tab.targetId, new URL(fixtureUrl).origin,
        popup => visit(popup, label => click(popup, "button", label)))
    });
  } finally {
    content.close();
    browser.close();
  }
}
