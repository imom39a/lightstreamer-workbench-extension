import assert from "node:assert/strict";
import { constants } from "node:fs";
import { access, mkdtemp, rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, type ChildProcess } from "node:child_process";
import { chromeTestArguments } from "../scripts/chrome-test-policy.mjs";
import { createBrowserFailureDiagnostics } from "./support/browser-failure-diagnostics.mjs";
import { CHROME_ANALYTICS_TEST_ARGUMENTS, assertPanelAnalyticsOff, protectWorkbenchAnalytics } from "./support/browser-analytics-guard";

import {
  CdpClient,
  evaluateByValue,
  listBrowserTargets,
  readExtensionManifest,
  resolveChromeExecutable,
  terminateChild,
  waitForBrowserTargets,
  waitForCondition,
  waitForDebuggingPort,
  waitForNewLoadedDocument
} from "./support/chrome-extension-cdp";
import { CONTENT_BRIDGE_READY } from "../src/bridge/messages";
import { click, enableBrowserAgent, verifyBrowserTools } from "./support/workbench-agent-proof";
import {
  formatTargets,
  type BrowserTarget,
  waitForWorkbenchPanel
} from "./support/devtools-panel";

const rootDir = process.env.LSEW_PROJECT_ROOT
  ? resolve(process.env.LSEW_PROJECT_ROOT)
  : resolve(fileURLToPath(new URL("..", import.meta.url)));
const extensionDir = resolve(rootDir, process.env.LSEW_EXTENSION_DIR ?? "dist");
const SMOKE_TIMEOUT_MS = readTimeout(process.env.LSEW_SMOKE_TIMEOUT_MS ?? "300000");

async function runExtensionPanelSmoke(): Promise<void> {
  const diagnostics = createBrowserFailureDiagnostics({ rootDir, journey: "extension-panel-smoke" });
  const profileDir = await mkdtemp(join(tmpdir(), "lsew-extension-panel-smoke-"));
  let latestTargets: BrowserTarget[] = [];
  let chrome: ChildProcess | null = null;
  let inspectedPage: { server: Server; url: string } | null = null;
  let devtoolsFrontendCdp: CdpClient | null = null;
  let extensionDevtoolsCdp: CdpClient | null = null;
  let panelCdp: CdpClient | null = null;
  let pageCdp: CdpClient | null = null;
  const panelCdps: CdpClient[] = [];
  let analyticsGuard: Awaited<ReturnType<typeof protectWorkbenchAnalytics>> | undefined;

  try {
    const chromeExecutable = await resolveChromeExecutable(rootDir);
    await access(extensionDir, constants.R_OK);
    const extensionManifest = await readExtensionManifest(extensionDir);
    inspectedPage = await startInspectedPage();
    const fixtureUrl = inspectedPage.url;
    const chromeArguments = [
      ...chromeTestArguments({
        profile: profileDir,
        headless: true,
        disableNativeOcclusion: true,
        additional: [
          ...CHROME_ANALYTICS_TEST_ARGUMENTS,
          "--auto-open-devtools-for-tabs",
          "--remote-debugging-port=0",
          `--disable-extensions-except=${extensionDir}`,
          `--load-extension=${extensionDir}`,
          "--window-size=1200,900"
        ]
      }),
      fixtureUrl
    ];
    chrome = spawn(chromeExecutable, chromeArguments, {
      cwd: rootDir,
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true
    });
    chrome.stdout?.on("data", (chunk: Buffer) => diagnostics.browserLog(String(chunk)));
    chrome.stderr?.on("data", (chunk: Buffer) => diagnostics.browserLog(String(chunk)));

    const debugging = await waitForDebuggingPort(profileDir, chrome);
    await diagnostics.connect(debugging.browserWebSocketUrl);
    await diagnostics.step("register the production Workbench DevTools panel");
    await waitForBrowserTargets(debugging.port, { workbenchManifest: extensionManifest });
    analyticsGuard = await protectWorkbenchAnalytics({ port: debugging.port, manifest: extensionManifest });
    const panelSelection = await waitForWorkbenchPanel({
      listTargets: () => listBrowserTargets(debugging.port),
      connect: (target) => CdpClient.connect(target.webSocketDebuggerUrl ?? ""),
      evaluateByValue
    });
    latestTargets = panelSelection.targets;
    devtoolsFrontendCdp = panelSelection.cdp;
    const selection = panelSelection.selection;
    assert.ok(
      selection.panelId,
      `DevTools should register the Workbench panel. Available tabs: ${selection.availableTabIds.join(
        ", "
      )}`
    );
    assert.equal(selection.selectedTabId, selection.panelId);

    const inspectedTarget = latestTargets.find(
      (target) => target.type === "page" && target.url === fixtureUrl
    );
    assert.ok(inspectedTarget?.id, "Chrome should expose the inspected page target id.");

    const originalPanelIds = selection.availableTabIds;
    await selectWorkbenchTab(devtoolsFrontendCdp, selection.panelId);
    const primaryPanelTarget = await waitForNewInspectedPanelTarget(
      debugging.port,
      fixtureUrl,
      new Set()
    );
    panelCdps.push(primaryPanelTarget.cdp);
    await diagnostics.observeCdp("primary-panel", primaryPanelTarget.cdp);
    await waitForDatabaseCount(
      primaryPanelTarget.cdp,
      1,
      "the primary real panel session journal to open"
    );

    extensionDevtoolsCdp = await waitForInspectedExtensionDevtools(debugging.port, fixtureUrl);
    const panelCreated = await evaluateByValue<boolean>(
      extensionDevtoolsCdp,
      `(new Promise((resolve) => {
        chrome.devtools.panels.create(
          "Lightstreamer Workbench Secondary",
          "",
          "extension/panel/index.html",
          () => resolve(true)
        );
      }))`
    );
    assert.equal(
      panelCreated,
      true,
      "The loaded extension should create a second Workbench panel."
    );
    const secondPanelId = await waitForAdditionalWorkbenchPanel(
      devtoolsFrontendCdp,
      originalPanelIds
    );
    await selectWorkbenchTab(devtoolsFrontendCdp, secondPanelId);
    const secondaryPanelTarget = await waitForNewInspectedPanelTarget(
      debugging.port,
      fixtureUrl,
      new Set([primaryPanelTarget.id])
    );
    panelCdps.push(secondaryPanelTarget.cdp);
    await diagnostics.observeCdp("secondary-panel", secondaryPanelTarget.cdp);
    assert.notEqual(
      primaryPanelTarget.id,
      secondaryPanelTarget.id,
      "The same inspected tab should expose two distinct real Workbench panel targets."
    );
    panelCdp = panelCdps[0] ?? null;
    assert.equal(
      panelCdps.length,
      2,
      "The same inspected tab should have two panel instances."
    );

    const attachmentProofs = await Promise.all(
      panelCdps.map((connectedPanel) =>
        evaluateByValue<{
          tabId?: unknown;
          inspectedUrl?: unknown;
          exceptionInfo?: unknown;
        }>(
          connectedPanel,
          `(new Promise((resolve) => {
            const inspectedWindow = chrome.devtools?.inspectedWindow;
            if (!inspectedWindow) {
              resolve({});
              return;
            }
            inspectedWindow.eval("location.href", (inspectedUrl, exceptionInfo) =>
              resolve({ tabId: inspectedWindow.tabId, inspectedUrl, exceptionInfo })
            );
          }))`
        )
      )
    );
    assert.equal(attachmentProofs.length, 2);
    for (const attachmentProof of attachmentProofs) {
      assert.equal(attachmentProof.inspectedUrl, fixtureUrl);
      assert.equal(typeof attachmentProof.tabId, "number");
      assert.ok(attachmentProof.exceptionInfo === undefined);
    }
    assert.equal(
      new Set(attachmentProofs.map((attachmentProof) => attachmentProof.tabId)).size,
      1,
      "Both panel instances should inspect the same Chrome tab."
    );

    for (const connectedPanel of panelCdps) {
      await waitForCondition(
        connectedPanel,
        `
document.querySelector('[aria-label="Structural runtime scope"]') &&
          document.querySelector('[aria-label="Ordered Evidence"]') &&
          document.querySelector('[aria-label="Context"]') &&
          document.documentElement.dataset.lsewPanelBridgeStatus === "bridge connected"
        `,
        "the React workspace and content bridge registration to become ready",
        SMOKE_TIMEOUT_MS
      );
    }

    const pageTarget = (await listBrowserTargets(debugging.port)).find(
      (target) => target.id === inspectedTarget.id && typeof target.webSocketDebuggerUrl === "string"
    );
    assert.ok(
      pageTarget?.webSocketDebuggerUrl,
      "Chrome should expose the inspected page CDP target."
    );
    pageCdp = await CdpClient.connect(pageTarget.webSocketDebuggerUrl);
    await diagnostics.observeCdp("inspected-page", pageCdp);
    await diagnostics.step("retain ordered Capture independently in two real panels");
    await pageCdp.request("Runtime.enable");
    await pageCdp.request("Page.addScriptToEvaluateOnNewDocument", {
      source: `window.addEventListener("message", (event) => {
        if (event.source === window && event.data?.type === ${JSON.stringify(CONTENT_BRIDGE_READY)}) {
          window.__LSEW_TEST_CONTENT_BRIDGE_READY__ = true;
        }
      });`
    });
    await waitForNewLoadedDocument(pageCdp, {
      url: fixtureUrl,
      readyExpression: "window.__LSEW_TEST_CONTENT_BRIDGE_READY__ === true"
    });

    const liveCaptures = ["one", "two", "three"].map((suffix, index) => ({
      namespace: "__LSEW_CAPTURE__",
      version: 1,
      kind: "item-update",
      timestamp: 10_000 + index,
      payload: {
        client: { id: "cdp-same-tab-client" },
        subscription: { id: "cdp-same-tab-subscription", mode: "MERGE" },
        item: { name: `cdp-same-tab-${suffix}`, position: 1 },
        update: {
          fields: { value: `cdp-live-${suffix}` },
          changedFields: { value: `cdp-live-${suffix}` }
        }
      }
    }));
    for (const capture of liveCaptures) {
      await evaluateByValue(pageCdp, `window.postMessage(${JSON.stringify(capture)}, "*")`);
    }
    const panelById = new Map<string, CdpClient>([
      [selection.panelId!, primaryPanelTarget.cdp],
      [secondPanelId, secondaryPanelTarget.cdp]
    ]);
    for (const panelId of [selection.panelId, secondPanelId]) {
      await selectWorkbenchTab(devtoolsFrontendCdp, panelId);
      await waitForCondition(
        panelById.get(panelId)!,
        `document.querySelectorAll('[data-evidence-id]').length >= 3 &&
          document.body.innerText.includes('cdp-same-tab-three')`,
        `the selected real panel ${panelId} to retain cdp-same-tab-three`
      );
    }
    assert.equal(panelById.size, 2, "Each real Workbench panel should publish its retained Evidence after selection.");

    const proofs = await Promise.all(
      panelCdps.map((connectedPanel) =>
        evaluateByValue<{
          scope: string;
          rows: string[];
          databases: Array<{ name?: string; version?: number }>;
        }>(
          connectedPanel,
          `(async () => ({
            scope: document.querySelector('[aria-label="Structural runtime scope"]')?.textContent ?? "",
            rows: Array.from(document.querySelectorAll('[data-evidence-id]')).map((row) => row.textContent ?? ""),
            databases: typeof indexedDB.databases === "function" ? await indexedDB.databases() : []
          }))()`
        )
      )
    );
    for (const proof of proofs) {
      const orderedRows = liveCaptures.map((capture) => {
        const marker = capture.payload.item.name;
        return proof.rows.findIndex((row) => row.includes(String(marker)));
      });
      for (const capture of liveCaptures) {
        const marker = capture.payload.item.name;
        assert.equal(
          proof.rows.filter((row) => row.includes(String(marker))).length,
          1,
          `Each panel should retain exactly one row for ${marker}.`
        );
      }
      assert.ok(
        orderedRows.every((index) => index >= 0),
        "Each panel should retain every live Capture row."
      );
      assert.ok(
        orderedRows[0] < orderedRows[1] && orderedRows[1] < orderedRows[2],
        "Each panel should retain Capture order."
      );
      assert.match(proof.scope, /Inspected page/);
      assert.ok(
        proof.databases.some((database) => database.name?.includes("lsew-events-panel-")),
        "Each panel should own a temporary Panel Session journal."
      );
    }
    const panelDatabaseNames = [
      ...new Set(
        proofs
          .flatMap((proof) => proof.databases.map((database) => database.name))
          .filter(
            (name): name is string =>
              name?.startsWith("lsew-events-panel-") ?? false
          )
      )
    ];
    assert.equal(
      panelDatabaseNames.length,
      2,
      "The extension origin should expose two distinct Panel Session journals."
    );
    console.log(
      "Same-tab two-DevTools-panel proof passed: each selected panel retained ordered unique live Capture, shared the inspected-page scope, and exposed two distinct Panel Session journals."
    );

    const panelToClose = panelById.get(secondPanelId);
    await diagnostics.step("close the sibling panel and continue Capture in the surviving Panel Session");
    let survivingPanel = panelById.get(selection.panelId);
    assert.ok(panelToClose, "The secondary real panel should have a retained CDP connection.");
    assert.ok(survivingPanel, "The primary real panel should have a retained CDP connection.");
    await closeWorkbenchTab(devtoolsFrontendCdp, secondPanelId);
    await waitForWorkbenchTabToClose(devtoolsFrontendCdp, secondPanelId);
    // Chrome's DevTools tabbed pane removes a closed panel tab without
    // unloading its extension iframe. Dispatch the production lifecycle seam
    // so this smoke exercises the same mount disposal and ownership-safe close.
    await panelToClose.request("Runtime.evaluate", {
      expression: "window.dispatchEvent(new Event('pagehide'))"
    });
    await selectWorkbenchTab(devtoolsFrontendCdp, selection.panelId);
    const survivingPanelTarget = await waitForNewInspectedPanelTarget(
      debugging.port,
      fixtureUrl,
      new Set([secondaryPanelTarget.id])
    );
    survivingPanel = survivingPanelTarget.cdp;
    panelCdps.push(survivingPanel);
    await diagnostics.observeCdp("surviving-panel", survivingPanel);
    await waitForCondition(
      survivingPanel,
      `document.querySelectorAll('[data-evidence-id]').length >= 3 &&
        document.body.innerText.includes('cdp-same-tab-three')`,
      "the surviving real panel to retain its original Evidence after the other panel closes"
    );
    await waitForDatabaseCount(survivingPanel, 1, "the closed panel's journal cleanup");

    const finalCapture = {
      namespace: "__LSEW_CAPTURE__",
      version: 1,
      kind: "item-update",
      timestamp: 10_004,
      payload: {
        client: { id: "cdp-same-tab-client" },
        subscription: { id: "cdp-same-tab-subscription", mode: "MERGE" },
        item: { name: "cdp-same-tab-four", position: 1 },
        update: {
          fields: { value: "cdp-live-four" },
          changedFields: { value: "cdp-live-four" }
        }
      }
    };
    await evaluateByValue(pageCdp, `window.postMessage(${JSON.stringify(finalCapture)}, "*")`);
    await waitForCondition(
      survivingPanel,
      `document.querySelectorAll('[data-evidence-id]').length >= 4 &&
        document.body.innerText.includes('cdp-same-tab-four')`,
      "the surviving panel to retain a Capture posted after the other panel closes"
    );
    const survivingRows = await evaluateByValue<string[]>(
      survivingPanel,
      `Array.from(document.querySelectorAll('[data-evidence-id]')).map((row) => row.textContent ?? "")`
    );
    for (const marker of ["cdp-same-tab-one", "cdp-same-tab-two", "cdp-same-tab-three", "cdp-same-tab-four"]) {
      assert.equal(
        survivingRows.filter((row) => row.includes(marker)).length,
        1,
        `The surviving panel should retain exactly one row for ${marker} after sibling disposal.`
      );
    }
    console.log(
      "Authentic panel disposal proof passed: the secondary real panel closed and its journal was cleaned up while the primary panel retained its session and accepted later Capture."
    );
    await diagnostics.step("inspect retained Evidence directly in the panel without an extra tab");
    await proveDirectPanelAgent(debugging.port, survivingPanel, pageCdp, fixtureUrl);

    await diagnostics.step("verify the shipped Scope, Evidence and Context workspace");
    const proof = await evaluateByValue<{
      scope: string;
      evidence: string;
      context: string;
      activityTimelineCount: number;
      activitySources: string;
      activityReady: boolean;
      activitySummaryCount: number;
      activitySummaryCollapsed: boolean;
      hasActivityDoorway: boolean;
      hasLegacyViews: boolean;
      panel: { width: number; height: number; viewportWidth: number; viewportHeight: number };
      }>(survivingPanel, `({
        scope: document.querySelector('[aria-label="Structural runtime scope"]')?.textContent ?? "",
        evidence: document.querySelector('[aria-label="Ordered Evidence"]')?.textContent ?? "",
        context: document.querySelector('[aria-label="Context"]')?.textContent ?? "",
        activityTimelineCount: document.querySelectorAll('[aria-label="Activity timeline"]').length,
        activitySources: document.querySelector('[aria-label="Update source legend"]')?.textContent ?? "",
        activityReady: document.querySelector('[aria-label="Activity timeline"]')?.getAttribute('aria-busy') === 'false',
        activitySummaryCount: [...document.querySelectorAll('#workbench-context summary')].filter(element => element.textContent?.startsWith('Activity summary')).length,
        activitySummaryCollapsed: [...document.querySelectorAll('#workbench-context summary')].some(element => element.textContent?.startsWith('Activity summary') && !element.parentElement?.hasAttribute('open')),
        hasActivityDoorway: [...document.querySelectorAll('button')].some(element => element.textContent?.trim() === 'Open Activity'),
        hasLegacyViews: Boolean(document.querySelector(".view-selector")),
        panel: (() => {
          const panel = document.querySelector(".workbench-react")?.getBoundingClientRect();
          return {
            width: panel?.width ?? 0,
            height: panel?.height ?? 0,
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight
          };
        })()
      })`);
      assert.match(proof.scope, /Inspected page/);
      assert.match(proof.evidence, /Ordered Evidence/);
      assert.match(proof.context, /Inspected page/);
      assert.doesNotMatch(proof.context, /COMMAND State|COMMAND projections/);
      assert.equal(proof.activityTimelineCount, 1, "The shipped panel owns one integrated Activity timeline.");
      assert.match(proof.activitySources, /SERVER/);
      assert.match(proof.activitySources, /LOCAL/);
      assert.equal(proof.activityReady, true, "The timeline reaches its coherent retained Evidence boundary.");
      assert.equal(proof.activitySummaryCount, 1, "Activity details have one home in existing Context.");
      assert.equal(proof.activitySummaryCollapsed, true, "The scoped Activity summary starts collapsed.");
      assert.equal(proof.hasActivityDoorway, false, "The separate Activity page is retired.");
      assert.equal(proof.hasLegacyViews, false);
      assert.equal(proof.panel.width, proof.panel.viewportWidth);
      assert.equal(proof.panel.height, proof.panel.viewportHeight);
      await assertPanelAnalyticsOff(survivingPanel, Boolean(process.env.LSEW_FROZEN_RELEASE_MANIFEST));
      analyticsGuard.assertQuiet();
      console.log("Browser analytics proof passed: packaged configuration preserved, saved Off, no analytics requests.");
      console.log(
        "Production extension panel smoke passed: DevTools selected the semantic Scope, Evidence, and Context workspace."
      );
  } catch (error) {
    await diagnostics.captureFailure(error, { targets: latestTargets });
    throw error;
  } finally {
    await diagnostics.dispose();
    analyticsGuard?.dispose();
    pageCdp?.close();
    for (const connectedPanel of panelCdps) connectedPanel.close();
    extensionDevtoolsCdp?.close();
    devtoolsFrontendCdp?.close();
    if (chrome) {
      await terminateChild(chrome);
    }
    if (inspectedPage) {
      const server = inspectedPage.server;
      await new Promise<void>((resolvePromise) => server.close(() => resolvePromise()));
    }
    await rm(profileDir, {
      recursive: true,
      force: true,
      maxRetries: 10,
      retryDelay: 100
    });
  }
}

async function proveDirectPanelAgent(port: number, panel: CdpClient, page: CdpClient, fixtureUrl: string) {
  const tabs = async () => (await listBrowserTargets(port)).filter(target => target.type === "page").map(target => target.id).sort();
  const before = await tabs();
  await enableBrowserAgent(panel, page);
  await verifyBrowserTools(panel, fixtureUrl);
  assert.deepEqual(await tabs(), before, "Direct access must not open a browser tab.");

  await evaluateByValue(panel, "window.savedTools = window.lightstreamerWorkbench; true");
  await click(panel, "button", "Turn agent access off");
  await waitForCondition(panel, "!window.lightstreamerWorkbench", "revocation of the direct panel API");
  assert.equal(await evaluateByValue(panel, "window.savedTools.callTool('list_panel_sessions').then(reply => reply.isError)"), true);
  await click(panel, "button", "Use browser agent");
  await waitForCondition(panel, "typeof window.lightstreamerWorkbench?.callTool === 'function'", "fresh access after re-enable");
  assert.equal(await evaluateByValue(panel, "window.savedTools.callTool('list_panel_sessions').then(reply => reply.isError)"), true);
  await click(panel, "button", "Turn agent access off");
  await click(panel, "button", "Back to prior investigation");
  console.log("Direct Chrome panel agent passed. Verified no extra tab, exact inspected page, retained Evidence and revocation.");
}

async function waitForAdditionalWorkbenchPanel(
  frontendCdp: CdpClient,
  originalPanelIds: readonly string[]
): Promise<string> {
  const deadline = Date.now() + SMOKE_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const panelIds = await evaluateByValue<string[]>(
      frontendCdp,
      `(async () => {
        const UI = await import("devtools://devtools/bundled/ui/legacy/legacy.js");
        return UI.InspectorView.InspectorView.instance().tabbedPane.tabIds();
      })()`
    );
    const added = panelIds.find(
      (panelId) =>
        !originalPanelIds.includes(panelId) && panelId.includes("LightstreamerWorkbench")
    );
    if (added) return added;
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 100));
  }
  throw new Error("Timed out waiting for the second loaded Workbench panel.");
}

async function waitForInspectedExtensionDevtools(
  port: number,
  inspectedUrl: string
): Promise<CdpClient> {
  const deadline = Date.now() + SMOKE_TIMEOUT_MS;
  let latestTargets: BrowserTarget[] = [];
  while (Date.now() < deadline) {
    latestTargets = await listBrowserTargets(port);
    const candidates = latestTargets.filter(
      (target) =>
        target.type === "iframe" &&
        target.url?.startsWith("chrome-extension://") &&
        target.url.endsWith("/devtools.html") &&
        typeof target.webSocketDebuggerUrl === "string"
    );
    for (const candidate of candidates) {
      const cdp = await CdpClient.connect(candidate.webSocketDebuggerUrl!);
      try {
        await cdp.request("Runtime.enable");
        const tabId = await evaluateByValue<number | null>(
          cdp,
          `chrome.devtools?.inspectedWindow?.tabId ?? null`
        );
        const result = await evaluateByValue<{ inspectedUrl?: unknown }>(
          cdp,
          `(new Promise((resolve) => {
            const inspectedWindow = chrome.devtools?.inspectedWindow;
            if (!inspectedWindow) {
              resolve({});
              return;
            }
            inspectedWindow.eval("location.href", (inspectedUrl) => resolve({ inspectedUrl }));
          }))`
        );
        if (typeof tabId === "number" && result.inspectedUrl === inspectedUrl) {
          return cdp;
        }
      } catch {
        // A stale DevTools page may still be discoverable while its host is gone.
      }
      cdp.close();
    }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 100));
  }
  throw new Error(
    `Timed out waiting for an extension DevTools page inspecting ${inspectedUrl}. Observed: ${formatTargets(latestTargets)}`
  );
}

async function selectWorkbenchTab(frontendCdp: CdpClient, panelId: string | null): Promise<void> {
  assert.ok(panelId, "Workbench panel selection should have a tab id.");
  await evaluateByValue(
    frontendCdp,
    `(async () => {
      const UI = await import("devtools://devtools/bundled/ui/legacy/legacy.js");
      await UI.InspectorView.InspectorView.instance().tabbedPane.selectTab(${JSON.stringify(panelId)}, true);
      return true;
    })()`
  );
}

async function closeWorkbenchTab(frontendCdp: CdpClient, panelId: string): Promise<void> {
  await evaluateByValue(
    frontendCdp,
    `(async () => {
      const UI = await import("devtools://devtools/bundled/ui/legacy/legacy.js");
      const tabbedPane = UI.InspectorView.InspectorView.instance().tabbedPane;
      tabbedPane.setCloseableTabs(true);
      tabbedPane.closeTabs([${JSON.stringify(panelId)}]);
      return true;
    })()`
  );
}

async function waitForWorkbenchTabToClose(frontendCdp: CdpClient, panelId: string): Promise<void> {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const remaining = await evaluateByValue<string[]>(
      frontendCdp,
      `(async () => {
        const UI = await import("devtools://devtools/bundled/ui/legacy/legacy.js");
        return UI.InspectorView.InspectorView.instance().tabbedPane.tabIds();
      })()`
    );
    if (!remaining.includes(panelId)) return;
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 100));
  }
  throw new Error(`Timed out waiting for the real DevTools panel ${panelId} to close.`);
}

async function waitForDatabaseCount(
  cdp: CdpClient,
  expectedCount: number,
  description: string
): Promise<void> {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const names = await evaluateByValue<string[]>(
      cdp,
      `(async () => (typeof indexedDB.databases === "function"
        ? (await indexedDB.databases()).map((database) => database.name ?? "")
        : []))()`
    );
    if (names.filter((name) => name.startsWith("lsew-events-panel-")).length === expectedCount) {
      return;
    }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 100));
  }
  throw new Error(`Timed out waiting for ${description} to leave ${expectedCount} journal.`);
}

async function waitForNewInspectedPanelTarget(
  port: number,
  inspectedUrl: string,
  excludedTargetIds: ReadonlySet<string>
): Promise<{ id: string; cdp: CdpClient }> {
  const deadline = Date.now() + SMOKE_TIMEOUT_MS;
  let latestTargets: BrowserTarget[] = [];
  while (Date.now() < deadline) {
    latestTargets = await listBrowserTargets(port);
    const panels = latestTargets.filter(
      (target) =>
        target.type === "iframe" &&
        target.url?.startsWith("chrome-extension://") &&
        target.url.endsWith("/extension/panel/index.html") &&
        typeof target.id === "string" &&
        !excludedTargetIds.has(target.id) &&
        typeof target.webSocketDebuggerUrl === "string"
    );
    for (const panel of panels) {
      const cdp = await CdpClient.connect(panel.webSocketDebuggerUrl!);
      try {
        await cdp.request("Runtime.enable");
        const inspectedTabId = await evaluateByValue<number | null>(
          cdp,
          `chrome.devtools?.inspectedWindow?.tabId ?? null`
        );
        const inspection = await evaluateByValue<{
          result?: unknown;
          exceptionInfo?: unknown;
        }>(
          cdp,
          `(new Promise((resolve) => {
            const inspectedWindow = chrome.devtools?.inspectedWindow;
            if (!inspectedWindow) {
              resolve({});
              return;
            }
            inspectedWindow.eval("location.href", (result, exceptionInfo) =>
              resolve({ tabId: inspectedWindow.tabId, result, exceptionInfo })
            );
          }))`
        );
        if (typeof inspectedTabId === "number" && inspection.result === inspectedUrl) {
          return { id: panel.id!, cdp };
        }
      } catch {
        // A stale or still-initializing panel is not attached to the fixture.
      }
      cdp.close();
    }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 100));
  }
  throw new Error(
    `Timed out waiting for a new Workbench panel inspecting ${inspectedUrl}. Observed: ${formatTargets(latestTargets)}`
  );
}

async function startInspectedPage(): Promise<{ server: Server; url: string }> {
  const server = createServer((_request, response) => {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end(`<!doctype html><title>Lightstreamer Workbench extension smoke</title>`);
  });
  await new Promise<void>((resolvePromise, rejectPromise) => {
    server.once("error", rejectPromise);
    server.listen(0, "127.0.0.1", resolvePromise);
  });
  const address = server.address();
  if (!address || typeof address === "string") {
    server.close();
    throw new Error("Unable to resolve the extension-smoke HTTP port.");
  }
  return { server, url: `http://127.0.0.1:${address.port}/` };
}

function readTimeout(value: string): number {
  const timeout = Number(value);
  if (!Number.isSafeInteger(timeout) || timeout < 10_000) {
    throw new Error("LSEW_SMOKE_TIMEOUT_MS must be an integer timeout of at least 10000 ms.");
  }
  return timeout;
}

await runExtensionPanelSmoke();
