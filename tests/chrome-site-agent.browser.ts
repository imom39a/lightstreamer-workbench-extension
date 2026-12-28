import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromeTestArguments } from "../scripts/chrome-test-policy.mjs";
import { CHROME_ANALYTICS_TEST_ARGUMENTS, installChromeAnalyticsGuard } from "./support/browser-analytics-guard";
import { CdpClient, click, delay, evaluateByValue, evaluateRequestByValue, findWorkbenchServiceWorkerTarget, listBrowserTargets,
  readExtensionManifest, resolveChromeExecutable, terminateChild, waitForCondition,
  waitForDebuggingPort, waitForNewLoadedDocument } from "./support/chrome-extension-cdp";
import { selectWorkbenchContext, type WorkbenchContext } from "../.agents/skills/lightstreamer-workbench/references/chrome-context.mjs";
import { proveOfficialClient } from "./support/site-agent-fixture.mjs";
import { testHome, testMcpClient } from "./support/native-mcp.mjs";

const companion = process.argv.includes("--companion");
const official = process.argv.includes("--official");
const idle = process.argv.includes("--idle");
const extensionDir = process.env.LSEW_EXTENSION_DIR!;
const manifest = await readExtensionManifest(extensionDir);
const servers: Server[] = [];

async function loopback() {
  const server = createServer((_request, response) => {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end("<!doctype html><title>Workbench toolbar proof</title><h1>Owned test page</h1>");
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  servers.push(server);
  const address = server.address();
  assert.ok(address && typeof address === "object");
  return new URL(`http://127.0.0.1:${address.port}/app?secret=private#fragment`);
}

async function until<T>(read: () => Promise<T>, description: string): Promise<NonNullable<T>> {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    const result = await read();
    if (result) return result;
    await delay(100);
  }
  throw new Error(`Timed out waiting for ${description}.`);
}

async function isolatedWorkbench(client: CdpClient, extensionId: string, tabId: number) {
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

function toolsIn(evaluate: <T>(expression: string) => Promise<T>) {
  return async (name: string, args: object = {}, denied = false) => {
    const result = await evaluate<any>(`globalThis.lightstreamerWorkbench.callTool(${JSON.stringify(name)}, ${JSON.stringify(args)})`);
    assert.equal(Boolean(result.isError), denied, `${name} returned ${result.content[0].text.slice(0, 500)}`);
    assert.equal(result.content[0].type, "text");
    const parsed = JSON.parse(result.content[0].text);
    assert.deepEqual(result.structuredContent, Array.isArray(parsed) ? {items: parsed} : parsed);
    if (denied) assert.ok(result.structuredContent.error.code);
    return result.structuredContent;
  };
}

const profile = await mkdtemp(join(tmpdir(), "lsew-chrome-site-"));
let chrome: ChildProcess | undefined;
let browser: CdpClient | undefined;
let worker: CdpClient | undefined;
let page: CdpClient | undefined;
let mcp: Awaited<ReturnType<typeof testMcpClient>> | undefined;

async function prove() {
  const url = official
    ? new URL("/mutate-reinject.html?capture=listener&server-injection=1", process.env.LSEW_FIXTURE_URL ?? "http://127.0.0.1:8080/")
    : await loopback();
  assert.ok(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname) && !url.username && !url.password);
  const other = await loopback();
  const executable = await resolveChromeExecutable(process.cwd());
  const launch = (site: string, automation: string[] = []) => spawn(executable, [...chromeTestArguments({
    profile, additional: [...CHROME_ANALYTICS_TEST_ARGUMENTS, ...automation,
      `--disable-extensions-except=${extensionDir}`, `--load-extension=${extensionDir}`]
  }), site], { stdio: "ignore", env: { ...process.env, ...testHome(profile) } });
  chrome = launch("about:blank", ["--remote-debugging-port=0"]);
  const { port, browserWebSocketUrl } = await waitForDebuggingPort(profile, chrome, 20000);
  browser = await CdpClient.connect(browserWebSocketUrl);
  const targets = () => listBrowserTargets(port);
  const workerTarget = await until(async () => findWorkbenchServiceWorkerTarget(await targets(), manifest, {
    connect: CdpClient.connect, evaluateByValue: (client, expression) => evaluateByValue(client as CdpClient, expression)
  }), "the Workbench service worker");
  const extensionId = new URL(workerTarget.url!).host;
  if (companion) mcp = await testMcpClient(profile, extensionId);
  const popupUrl = `chrome-extension://${extensionId}/extension/toolbar/index.html`;
  worker = await CdpClient.connect(workerTarget.webSocketDebuggerUrl!);
  let guard = await installChromeAnalyticsGuard(worker);
  const background = <T>(expression: string) => evaluateByValue<T>(worker!, expression);
  const app = <T>(expression: string) => evaluateByValue<T>(page!, expression);
  const tabTargets = async () => {
    const { targetInfos } = await browser!.request("Target.getTargets", { filter: [{ type: "tab" }] }) as { targetInfos: { targetId: string }[] };
    return targetInfos.map(tab => tab.targetId);
  };
  const tabs = await tabTargets();
  assert.equal(tabs.length, 1);
  const pageTarget = (await targets()).find(target => target.type === "page" && target.url === "about:blank");
  assert.ok(pageTarget?.webSocketDebuggerUrl);
  page = await CdpClient.connect(pageTarget.webSocketDebuggerUrl);
  const navigate = async (to: URL) => {
    await page!.request("Page.navigate", { url: to.href });
    await waitForCondition(page!, `location.href === ${JSON.stringify(to.href)} && document.readyState === 'complete'`, "the owned application page");
  };
  await navigate(url);
  const tabId = await background<number>("chrome.tabs.query({active:true,currentWindow:true}).then(([tab]) => tab.id)");
  assert.ok(Number.isInteger(tabId));
  const target = { tabId, origin: url.origin };
  const wrong = { tabId, origin: other.origin };
  const popupTarget = async () => (await targets()).find(candidate => candidate.url === popupUrl);
  async function toolbar(action?: "Allow on this website" | "Stop session" | "Revoke access" | "Approve Client Message" | "Discard", message?: string) {
    // Trigger Chrome's real toolbar action on its tab target. A page target
    // or direct navigation to the popup would not exercise activeTab.
    await browser!.request("Extensions.triggerAction", { id: extensionId, targetId: tabs[0] });
    const target = await until(popupTarget, "the Workbench popup");
    const popup = await CdpClient.connect(target.webSocketDebuggerUrl!);
    try {
      await waitForCondition(popup, `document.querySelector("#origin")?.textContent === ${JSON.stringify(url.origin)}`, "the active website in the toolbar");
      assert.equal(await evaluateByValue(popup, 'document.querySelector("#access").textContent'), "Agent access");
      assert.match(await evaluateByValue<string>(popup, 'document.querySelector("#privacy").textContent'), /Node companion/);
      if (message) await waitForCondition(popup, `document.querySelector("#message")?.textContent === ${JSON.stringify(message)}`, "review of the exact Client Message");
      if (action) await click(popup, "button", action);
      if (action === "Stop session") await click(popup, "button", "Confirm stop");
      if (action === "Revoke access") await click(popup, "button", "Confirm revocation");
      if (action === "Discard") await waitForCondition(popup, "document.getElementById('review').hidden", "the message to be discarded");
      else if (action === "Approve Client Message") await waitForCondition(popup, "document.getElementById('review-title')?.textContent === 'Client Message approved'", "the approved Client Message");
      else {
        const status = !action || action === "Revoke access" ? "Not allowed" : "Allowed";
        await waitForCondition(popup, `document.getElementById("status")?.textContent === ${JSON.stringify(status)}`, `the toolbar status ${status}`);
      }
      if (action === "Allow on this website") {
        const connection = companion ? "Node companion connected." : "Node companion unavailable.";
        await waitForCondition(popup, `document.querySelector("#guidance").textContent.startsWith(${JSON.stringify(connection)})`, connection);
      }
      if (!action || action === "Allow on this website") {
        const { data } = await popup.request("Page.captureScreenshot") as { data: string };
        await writeFile("test-results/chrome-site-agent/" + (action ? companion ? "connected" : "unavailable" : "permission") + ".png", Buffer.from(data, "base64"));
      }
    } finally {
      if (await popupTarget()) await evaluateByValue(popup, "setTimeout(() => window.close(), 0); true");
      popup.close();
    }
    await until(async () => !await popupTarget(), "the toolbar to close");
  }
  const isolated = await isolatedWorkbench(page, extensionId, tabId);
  const tool = toolsIn(background);
  const tabTool = toolsIn(isolated);
  const officialProof = (panelSessionId: string, route: typeof tool) => proveOfficialClient({
    panelSessionId, page: app, tool: route, wait: until, browser: "Chrome",
    discard: (body: string) => toolbar("Discard", body),
    approve: (body: string) => toolbar("Approve Client Message", body)
  });
  const authorized = async () => (await tool("list_authorized_tabs")).items;
  const sessions = async () => (await tool("list_panel_sessions")).items;
  const start = async (route = tool) => {
    const { panelSessionId } = await route("start_session", target);
    assert.ok(panelSessionId);
    assert.deepEqual((await sessions()).map((entry: { panelSessionId: string }) => entry.panelSessionId), [panelSessionId]);
    return panelSessionId as string;
  };
  const ended = async (panelSessionId: string) => {
    await until(async () => !(await sessions()).length, "the previous session to end");
    await tool("get_status", { panelSessionId }, true);
    await tabTool("get_status", { panelSessionId }, true);
  };
  const capture = async (panelSessionId: string, value: string, route = tool) => {
    const message = { namespace: "__LSEW_CAPTURE__", version: 1, kind: "item-update", timestamp: Date.now(),
      payload: { client: { id: "site-client" }, subscription: { id: "site-subscription", mode: "MERGE" },
        item: { name: "site-item", position: 1 }, update: { fields: { value }, changedFields: { value } } } };
    await app(`window.postMessage(${JSON.stringify(message)}, "*")`);
    await until(async () => (await route("query_evidence", { panelSessionId, within: "page", text: value, fields: ["value"], limit: 1 })).evidence[0]?.fields.value.value === value, "the live Item Update");
  };

  const listTools = "Promise.resolve(globalThis.lightstreamerWorkbench.listTools()).then(tools => tools.map(tool => tool.name))";
  const catalog = await background<string[]>(listTools);
  for (const name of ["list_authorized_tabs", "start_session", "stop_session", "list_sessions", "list_panel_sessions", "get_status", "query_evidence"]) assert.ok(catalog.includes(name), name);
  async function verifyTabDiscovery(allowed: boolean, panelSessionId?: string) {
    assert.equal(await app("typeof window.lightstreamerWorkbench"), "undefined");
    assert.deepEqual(await isolated(listTools), allowed ? catalog : []);
    assert.deepEqual((await tabTool("list_authorized_tabs")).items, allowed ? [target] : []);
    for (const list of ["list_sessions", "list_panel_sessions"]) {
      const { items } = await tabTool(list);
      assert.deepEqual(items.map((item: { panelSessionId: string }) => item.panelSessionId), panelSessionId ? [panelSessionId] : []);
    }
    if (!allowed) await tabTool("start_session", target, true);
  }
  if (mcp) {
    assert.deepEqual((await mcp.listTools()).tools.map(tool => tool.name), catalog);
    const viaMcp: typeof tool = async (name, args = {}, denied = false) => {
      const result = await mcp!.callTool({ name, arguments: { ...args } });
      assert.equal(!!result.isError, denied, name + ": " + JSON.stringify(result.structuredContent).slice(0, 500));
      return result.structuredContent;
    };
    // Release the worker debugger before connecting. Only UI automation
    // and observation of the disposable test page use the test harness.
    guard.assertQuiet();
    guard.dispose();
    worker.close();
    await toolbar();
    await viaMcp("list_authorized_tabs", {}, true);
    await toolbar("Allow on this website");
    assert.deepEqual((await viaMcp("list_authorized_tabs")).items, [target]);
    assert.deepEqual((await viaMcp("list_sessions")).items, []);
    await viaMcp("start_session", wrong, true);
    const { panelSessionId } = await viaMcp("start_session", target);
    assert.equal((await viaMcp("get_status", { panelSessionId })).inspectedPage.chromeTabId, tabId);
    if (official) await officialProof(panelSessionId, viaMcp);
    await capture(panelSessionId, "via-node", viaMcp);
    if (idle) {
      await delay(65000);
      await capture(panelSessionId, "via-node-after-idle", viaMcp);
    }
    await viaMcp("stop_session", { panelSessionId });
    await viaMcp("get_status", { panelSessionId }, true);
    const fresh = await viaMcp("start_session", target);
    assert.notEqual(fresh.panelSessionId, panelSessionId);
    await toolbar("Revoke access");
    await viaMcp("get_status", { panelSessionId: fresh.panelSessionId }, true);
    await until(async () => (await tabTargets()).length === tabs.length, "the popup tab target to close");
    assert.deepEqual(await tabTargets(), tabs);
    assert.ok(!(await targets()).some(entry => entry.url?.startsWith("devtools://") || entry.url?.endsWith("/devtools.html")));
    console.log("Node MCP over Native Messaging passed with DevTools closed and worker debugger detached.");

    // Keep the disposable profile and MCP client. The second browser has no
    // automation endpoint and must reconnect using just the saved grant.
    await toolbar("Allow on this website");
    // Quit normally so Chrome flushes the navigation away from the app.
    // SIGTERM can restore the old tab alongside the new one on Linux.
    await navigate(other);
    assert.deepEqual((await viaMcp("list_authorized_tabs")).items, []);
    page.close();
    await browser.request("Browser.close");
    await until(async () => chrome!.exitCode !== null || chrome!.signalCode !== null, "a clean Chrome shutdown");
    assert.equal(chrome.exitCode, 0);
    browser.close();
    chrome = launch(url.href);
    const restarted = await until(async () => {
      const reply = await mcp!.callTool({ name: "list_authorized_tabs", arguments: {} });
      if (reply.isError) return;
      const { items } = reply.structuredContent as { items: Array<typeof target> };
      assert.ok(items.length <= 1, `Chrome restored an extra authorized tab (${items.length} total).`);
      if (items.length === 1 && items[0].origin === url.origin) return items[0];
    }, "the saved grant after restarting Chrome without a debugging port");
    assert.deepEqual((await viaMcp("list_sessions")).items, []);
    const resumed = await viaMcp("start_session", restarted);
    const status = await viaMcp("get_status", { panelSessionId: resumed.panelSessionId });
    assert.equal(status.inspectedPage.chromeTabId, restarted.tabId);
    await viaMcp("stop_session", { panelSessionId: resumed.panelSessionId });
    console.log("MCP discovered the authorized tab and started a fresh session without a browser debugging port.");
    return;
  }

  await verifyTabDiscovery(false);
  assert.deepEqual(await authorized(), []);
  await tool("start_session", target, true);
  await toolbar();
  assert.deepEqual(await authorized(), [], "Opening the toolbar grants nothing.");
  await toolbar("Allow on this website");
  await until(async () => (await authorized()).length, "explicit authorization");
  await verifyTabDiscovery(true);
  // A page can initiate Capture messages. It must never be a tool caller.
  await app(`window.postMessage({type:"lsew:site-tool-call",name:"start_session",args:${JSON.stringify(target)}}, location.origin)`);
  assert.deepEqual((await authorized()).map(({ tabId, origin }: typeof target) => ({ tabId, origin })), [target]);
  assert.deepEqual(await sessions(), [], "Authorization alone does not start a session.");
  await tool("start_session", wrong, true);
  await tabTool("start_session", wrong, true);
  assert.deepEqual(await sessions(), []);
  const panelSessionId = await start();
  assert.equal(await start(), panelSessionId, "Repeated start reuses the exact active tab session.");
  assert.equal(await start(tabTool), panelSessionId, "Both routes reach the same live session.");
  await verifyTabDiscovery(true, panelSessionId);
  assert.equal(await background(`chrome.action.getBadgeText({ tabId: ${tabId} })`), "ON");
  assert.deepEqual((await tool("list_sessions")).items, await sessions());
  const status = await tool("get_status", { panelSessionId });
  assert.equal(status.inspectedPage.chromeTabId, tabId);
  assert.equal(status.inspectedPage.urlWithoutQuery, url.origin + url.pathname);
  assert.equal(await app("typeof window.lightstreamerWorkbench"), "undefined");
  if (official) await officialProof(panelSessionId, tool);
  await capture(panelSessionId, "first-site-value");
  const lookup = {panelSessionId, within: "page", text: "first-site-value", fields: ["value"], limit: 1};
  assert.equal((await tabTool("query_evidence", lookup)).evidence[0]?.fields.value.value, "first-site-value");
  assert.deepEqual(await tabTargets(), tabs);
  console.log("Chrome started one authorized session and captured Evidence without DevTools or an extra tab.");

  if (!official) {
    // Deliberately add a second same-origin fixture. The global extension
    // API can address both, while the first document must only see itself.
    const siblingId = await background<number>(`chrome.tabs.create({active:false,url:${JSON.stringify(url.href)}}).then(tab => tab.id)`);
    try {
      const sibling = { tabId: siblingId, origin: url.origin };
      await until(async () => (await authorized()).length === 2, "the other authorized test tab");
      await tabTool("start_session", sibling, true);
      const otherSession = await tool("start_session", sibling);
      assert.notEqual(otherSession.panelSessionId, panelSessionId);
      assert.equal((await sessions()).length, 2);
      await verifyTabDiscovery(true, panelSessionId);
      const foreign = {panelSessionId: otherSession.panelSessionId};
      await tabTool("get_status", foreign, true);
      await tabTool("stop_session", foreign, true);
      await tool("stop_session", foreign);
    } finally {
      await background(`chrome.tabs.remove(${siblingId})`);
    }
    await until(async () => (await tabTargets()).length === 1, "the sibling test tab to close");
    console.log("The isolated API could not list, start, inspect or stop another tab's session.");
  }

  await tool("stop_session", { panelSessionId });
  await ended(panelSessionId);
  assert.equal(await background(`chrome.action.getBadgeText({ tabId: ${tabId} })`), "");

  // The isolated tab API must work without first attaching to or explicitly
  // starting a dormant MV3 service worker.
  let versionId: string | undefined;
  const unlisten = page.on("ServiceWorker.workerVersionUpdated", event => {
    const { versions } = event as { versions: { scriptURL: string; versionId: string }[] };
    versionId ??= versions.find(version => version.scriptURL === workerTarget.url)?.versionId;
  });
  await page.request("ServiceWorker.enable");
  const version = await until(async () => versionId, "the active Workbench worker version");
  unlisten();
  guard.assertQuiet();
  guard.dispose();
  worker.close();
  await page.request("ServiceWorker.stopWorker", { versionId: version });
  const currentWorker = async () => (await targets()).find(entry => entry.url === workerTarget.url);
  await until(async () => !await currentWorker(), "the idle service worker to stop");
  assert.deepEqual((await tabTool("list_authorized_tabs")).items, [target]);
  worker = await CdpClient.connect((await until(currentWorker, "the Workbench service worker to wake")).webSocketDebuggerUrl!);
  guard = await installChromeAnalyticsGuard(worker);
  await page.request("ServiceWorker.disable");
  assert.deepEqual(await sessions(), []);
  assert.equal((await authorized())[0]?.tabId, tabId, "The explicit website grant survives a worker restart.");
  console.log("The isolated tab API woke the worker without a popup, a new tab or a restored session.");

  const stopped = await start();
  assert.notEqual(stopped, panelSessionId);
  assert.equal((await tool("query_evidence", { panelSessionId: stopped, within: "page", text: "first-site-value" })).totals.matching, 0);
  await toolbar("Stop session");
  await ended(stopped);

  const tabSession = await start(tabTool);
  await tabTool("stop_session", { panelSessionId: tabSession });
  await ended(tabSession);
  const reloaded = await start();
  // CDP reports the URL fragment separately in Page.frameNavigated.
  await waitForNewLoadedDocument(page, { url: url.origin + url.pathname + url.search, readyExpression: "true" });
  await ended(reloaded);
  await until(async () => (await authorized()).length, "the same website after reload");
  const navigated = await start(tabTool);
  await tabTool("get_status", { panelSessionId: reloaded }, true);
  if (official) await officialProof(navigated, tabTool);
  await navigate(other);
  await ended(navigated);
  await verifyTabDiscovery(false);
  assert.deepEqual(await authorized(), []);
  await tool("start_session", target, true);
  await tool("start_session", wrong, true);
  await navigate(url);
  await until(async () => (await authorized()).length, "the original website grant");
  const revoked = await start();
  await toolbar("Revoke access");
  await ended(revoked);
  await verifyTabDiscovery(false);
  assert.deepEqual(await authorized(), []);
  await tool("start_session", target, true);
  console.log("Chrome exact origin, stop, fresh history, reload, navigation and revocation passed.");

  if (idle) {
    // Use a fresh grant and a fresh session, independent of worker-restart
    // and popup interactions. The extension must stay live on its own.
    await toolbar("Allow on this website");
    const idleSession = await start();
    await capture(idleSession, "before-idle");
    console.log("Detaching from the service worker for 65 seconds.");
    guard.assertQuiet();
    guard.dispose();
    worker.close();
    await delay(65000);
    const idleStatus = await tabTool("get_status", { panelSessionId: idleSession });
    assert.equal(idleStatus.inspectedPage.chromeTabId, tabId);
    const awake = (await targets()).find(candidate => candidate.url === workerTarget.url);
    assert.ok(awake?.webSocketDebuggerUrl, "The active session must remain reachable while the client is idle.");
    worker = await CdpClient.connect(awake.webSocketDebuggerUrl);
    guard = await installChromeAnalyticsGuard(worker);
    assert.equal((await sessions())[0]?.panelSessionId, idleSession);
    await capture(idleSession, "after-idle");
    await tool("stop_session", {panelSessionId: idleSession});
    await ended(idleSession);
    console.log("Chrome resumed the same active session after 65 seconds with the worker debugger detached.");
  }

  assert.deepEqual(await tabTargets(), tabs);
  assert.ok(!(await targets()).some(entry => entry.url?.startsWith("devtools://") || entry.url?.endsWith("/devtools.html")));
  guard.assertQuiet();
  guard.dispose();
}

try {
  await prove();
} finally {
  await mcp?.close();
  page?.close();
  worker?.close();
  browser?.close();
  if (chrome) await terminateChild(chrome);
  for (const server of servers) server.close();
  await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}
