import { chromium, expect, test, type BrowserContext } from "@playwright/test";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { chromeTestArguments } from "../../scripts/chrome-test-policy.mjs";
import { resolveChromeExecutable } from "../support/chrome-extension-cdp";
import { createBrowserFailureDiagnostics } from "../support/browser-failure-diagnostics.mjs";
import { CHROME_ANALYTICS_TEST_ARGUMENTS } from "../support/browser-analytics-guard";
import { ANALYTICS_PREFERENCE_KEY } from "../../src/extension/analytics/events";
import { selectWorkbenchContext, type WorkbenchContext } from "../../.agents/skills/lightstreamer-workbench/references/chrome-context.mjs";
import { CONTENT_BRIDGE_READY } from "../../src/bridge/messages";

declare global {
  interface Window { __LSEW_TEST_CONTENT_BRIDGE_READY__?: boolean }
}

// A real extension reload invalidates the old isolated-world Chrome bindings,
// while the already-loaded page and its application updates remain alive.
test("extension reload retires the old content bridge without interrupting page updates", async () => {
  const root = resolve(import.meta.dirname, "../..");
  const diagnostics = createBrowserFailureDiagnostics({ rootDir: root, journey: "extension-content-context-lifecycle", attempt: test.info().retry + 1 });
  const extensionDir = resolve(root, process.env.LSEW_EXTENSION_DIR ?? "dist");
  const server = createServer((_request, response) => {
    response.setHeader("Content-Type", "text/html");
    response.end('<!doctype html><html><head><title>Content bridge lifecycle fixture</title></head><body>Original application<input aria-label="Draft"></body></html>');
  });
  const profile = await mkdtemp(join(tmpdir(), "lsew-context-lifecycle-"));
  let context: BrowserContext | undefined;
  try {
    await new Promise<void>(resolveReady => server.listen(0, "127.0.0.1", resolveReady));
    const port = (server.address() as { port: number }).port;
    context = await chromium.launchPersistentContext(profile, {
      executablePath: await resolveChromeExecutable(root),
      headless: true,
      ignoreDefaultArgs: ["--disable-extensions"],
      args: [...chromeTestArguments({ additional: [...CHROME_ANALYTICS_TEST_ARGUMENTS, `--disable-extensions-except=${extensionDir}`, `--load-extension=${extensionDir}`] })]
    });
    await diagnostics.observeContext(context);
    await diagnostics.step("reload the extension without interrupting original application updates");
    const workerUrl = /\/extension\/background\.js$/;
    const worker = context.serviceWorkers().find(candidate => workerUrl.test(candidate.url())) ??
      await context.waitForEvent("serviceworker", { predicate: candidate => workerUrl.test(candidate.url()) });
    expect(await worker.evaluate(async key => {
      await chrome.storage.local.set({ [key]: false });
      return (await chrome.storage.local.get(key))[key];
    }, ANALYTICS_PREFERENCE_KEY)).toBe(false);
    // Chrome can initially load a command-line extension with developer mode
    // off, then disable that unpacked extension on reload. Enable it only in
    // this disposable test profile, as required for normal unpacked loading.
    const extensionSettings = await context.newPage();
    await extensionSettings.goto("chrome://extensions/");
    const developerMode = extensionSettings.getByRole("button", { name: "Developer mode", exact: true });
    if (await developerMode.getAttribute("aria-pressed") !== "true") await developerMode.click();
    await expect(developerMode).toHaveAttribute("aria-pressed", "true");
    await extensionSettings.close();
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    const errors: string[] = [];
    cdp.on("Runtime.exceptionThrown", event => errors.push(event.exceptionDetails.exception?.description ?? event.exceptionDetails.text));
    await cdp.send("Runtime.enable");
    // The content bridge leaves no DOM marker; observe its transient readiness
    // message from a listener installed before any document script runs.
    await page.addInitScript(readyType => {
      window.addEventListener("message", event => {
        if (event.source === window && event.data?.type === readyType) window.__LSEW_TEST_CONTENT_BRIDGE_READY__ = true;
      });
    }, CONTENT_BRIDGE_READY);
    const contentBridgeReady = () => page.waitForFunction(() => window.__LSEW_TEST_CONTENT_BRIDGE_READY__ === true);
    await page.goto(`http://127.0.0.1:${port}/`);
    await contentBridgeReady();
    const emitUpdates = async () => page.evaluate(() => new Promise<void>(resolveDelivered => {
      window.addEventListener("message", function delivered(event) {
        if (event.data?.lifecycleTestIndex !== 19) return;
        window.removeEventListener("message", delivered);
        resolveDelivered();
      });
      for (let index = 0; index < 20; index++) {
        document.body.dataset.appUpdates = String(Number(document.body.dataset.appUpdates ?? "0") + 1);
        window.postMessage({ namespace: "__LSEW_CAPTURE__", version: 1, kind: "item-update", timestamp: Date.now(), payload: { fields: { value: "unchanged" } }, lifecycleTestIndex: index }, "*");
      }
    }));
    await emitUpdates();
    await expect(page.locator("body")).toHaveAttribute("data-app-updates", "20");
    // Seed the same stored website grant as the toolbar authorization journey.
    const origin = new URL(page.url()).origin;
    const extensionId = new URL(worker.url()).hostname;
    const tabId = await worker.evaluate(async site => {
      await chrome.storage.local.set({ "lsew.agent.allowedOrigins.v2": [site] });
      return (await chrome.tabs.query({ active: true, currentWindow: true }))[0].id!;
    }, origin);
    await page.getByRole("textbox", { name: "Draft" }).fill("Keep my edits");
    const loader = (await cdp.send("Page.getFrameTree")).frameTree.frame.loaderId;
    const retired = worker.waitForEvent("close", { timeout: 10_000 });
    await worker.evaluate(() => chrome.runtime.reload()).catch(error => {
      if (!/closed|destroyed/i.test(String(error))) throw error;
    });
    await retired;
    await emitUpdates();
    await expect(page.locator("body")).toHaveAttribute("data-app-updates", "40");
    expect(errors).toEqual([]);
    // Worker closure marks invalidation, not completion of the extension reload.
    // Wait until Chrome serves the reloaded extension before refreshing the page.
    const extensionProbe = await context.newPage();
    await expect(async () => {
      await extensionProbe.goto(new URL("/manifest.json", worker.url()).href);
      expect(await extensionProbe.locator("body").innerText()).toContain('"manifest_version"');
    }).toPass({ timeout: 15_000 });
    await extensionProbe.close();

    // A full extension reload leaves the invalidated isolated world behind.
    // Open the action once to repair this document, without reloading the page.
    const resolveWorld = async () => {
      const contexts: WorkbenchContext[] = [];
      await cdp.send("Runtime.disable");
      const collect = ({ context }: { context: WorkbenchContext }) => { contexts.push(context); };
      cdp.on("Runtime.executionContextCreated", collect);
      try { await cdp.send("Runtime.enable"); }
      finally { cdp.off("Runtime.executionContextCreated", collect); }
      const { frame } = (await cdp.send("Page.getFrameTree")).frameTree;
      const selected = await selectWorkbenchContext({
        contexts, frameId: frame.id, origin, extensionId, tabId,
        send: (method, params) => cdp.send(method, params)
      });
      return { selected, contexts };
    };
    expect((await resolveWorld()).selected).toBeNull();
    const chromeSession = await context.browser()!.newBrowserCDPSession();
    const { targetInfos } = await chromeSession.send("Target.getTargets", { filter: [{ type: "tab" }] });
    const tab = targetInfos.find(target => target.url === page.url())!;
    await chromeSession.send("Extensions.triggerAction", { id: extensionId, targetId: tab.targetId });
    await expect.poll(async () => (await resolveWorld()).selected, { timeout: 5000 }).toBeTruthy();
    const { selected, contexts } = await resolveWorld();
    expect(contexts.filter(ctx => ctx.origin === "chrome-extension://" + extensionId)).toHaveLength(2);
    expect((await cdp.send("Page.getFrameTree")).frameTree.frame.loaderId).toBe(loader);
    await expect(page.getByRole("textbox", { name: "Draft" })).toHaveValue("Keep my edits");
    expect(await page.evaluate(() => typeof Reflect.get(window, "lightstreamerWorkbench"))).toBe("undefined");
    const invoke = async (name: string, args: object = {}) => {
      const reply = await cdp.send("Runtime.evaluate", {
        uniqueContextId: selected!, awaitPromise: true, returnByValue: true,
        expression: `globalThis.lightstreamerWorkbench.callTool(${JSON.stringify(name)},${JSON.stringify(args)})`
      });
      expect(reply.exceptionDetails).toBeUndefined();
      expect(reply.result.value.isError).not.toBe(true);
      return reply.result.value.structuredContent;
    };
    expect((await invoke("list_sessions")).items).toEqual([]);
    expect((await invoke("list_authorized_tabs")).items).toEqual([{ tabId, origin }]);
    const { panelSessionId } = await invoke("start_session", { tabId, origin });
    expect((await invoke("get_status", { panelSessionId })).inspectedPage.chromeTabId).toBe(tabId);
    await emitUpdates();
    await expect(page.locator("body")).toHaveAttribute("data-app-updates", "60");
    await expect.poll(async () => (await invoke("query_evidence", {
      panelSessionId, within: "page", where: { kind: ["ITEM-UPDATE"] }, limit: 1
    })).totals.matching).toBe(20);
    await invoke("stop_session", { panelSessionId });
    expect((await invoke("list_sessions")).items).toEqual([]);
    await chromeSession.detach();

    // The ordinary navigation case must still work after an in-place repair.
    await page.reload();
    await contentBridgeReady();
    await emitUpdates();
    await expect(page.locator("body")).toHaveAttribute("data-app-updates", "20");
    expect(errors).toEqual([]);
  } catch (error) {
    await diagnostics.captureFailure(error);
    throw error;
  } finally {
    await diagnostics.dispose();
    await context?.close();
    await new Promise<void>(done => server.close(() => done()));
    await rm(profile, { recursive: true });
  }
});
