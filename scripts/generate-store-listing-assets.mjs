#!/usr/bin/env node
import { createServer } from "node:http";
import { copyFile, mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { createReadStream, existsSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "@playwright/test";
import { chromeTestArguments } from "./chrome-test-policy.mjs";

const projectRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const outputDir = resolve(projectRoot, "store-listing/screenshots");
const chromePath = findChrome();
const magickPath = findExecutable(["magick", "convert"]);

const screenshots = [
  {
    file: "01-workspace-context.png",
    scene: "workspace-context"
  },
  {
    file: "02-ordered-evidence-context.png",
    scene: "timeline-detail"
  },
  {
    file: "03-local-injection-editor.png",
    scene: "local-injection"
  },
  {
    file: "04-agent-access.png",
    scene: "agent-access"
  },
  {
    file: "05-server-injection.png",
    scene: "server-injection"
  }
].filter(({ scene }) => !process.env.STORE_SCENE || scene === process.env.STORE_SCENE);

if (!chromePath) {
  fail("Chrome executable not found. Set CHROME_PATH or install Google Chrome.");
}

if (!magickPath) {
  fail("ImageMagick executable not found. Install ImageMagick or ensure magick/convert is on PATH.");
}

const tempDir = await mkdtemp(join(tmpdir(), "lsew-store-assets-"));
const server = createStaticServer(tempDir);

try {
  await generateRasterBrandAssets();
  await mkdir(outputDir, { recursive: true });
  await mkdir(join(tempDir, "icons"), { recursive: true });
  await copyFile(
    resolve(projectRoot, "public/icons/title-icon.svg"),
    join(tempDir, "icons/title-icon.svg")
  );
  await writeFile(join(tempDir, "entry.ts"), screenshotHarnessSource());
  await writeFile(join(tempDir, "index.html"), htmlSource());
  await build({
    absWorkingDir: projectRoot,
    bundle: true,
    entryPoints: [join(tempDir, "entry.ts")],
    format: "esm",
    loader: { ".css": "css" },
    nodePaths: [resolve(projectRoot, "node_modules")],
    outdir: tempDir,
    sourcemap: false,
    target: "chrome120"
  });

  await new Promise((resolveServer) => {
    server.listen(0, "127.0.0.1", () => resolveServer(undefined));
  });
  const { port } = /** @type {import("node:net").AddressInfo} */ (server.address());

  for (const screenshot of screenshots) {
    const url = `http://127.0.0.1:${port}/index.html?scene=${encodeURIComponent(screenshot.scene)}`;
    const outputPath = join(outputDir, screenshot.file);
    await runChromeScreenshot(url, outputPath);
    console.log(`Wrote ${outputPath}`);
  }

  await generateRealAppPreviewAssets();
} finally {
  await new Promise((resolveServer) => server.close(resolveServer));
  await rm(tempDir, { recursive: true, force: true });
}

function screenshotHarnessSource() {
  const source = (path) => JSON.stringify(resolve(projectRoot, path));
  return `
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { createInMemoryEventHistory } from ${source("src/core/event-history-authoritative.ts")};
import { WorkbenchPanel } from ${source("src/extension/panel/react/workbench-panel.tsx")};
import { createWorkbenchRuntime } from ${source("src/extension/panel/workbench-runtime.ts")};
import { getWorkbenchScenario } from ${source("tests/support/workbench-scenarios.ts")};
import { agentConnectionFixture } from ${source("tests/support/agent-connection-fixture.ts")};

const scene = new URLSearchParams(window.location.search).get("scene") ?? "workspace-context";
const scenarioId = {
  "workspace-context": "live-selected",
  "timeline-detail": "local-injection-json",
  "local-injection": "local-injection-large",
  "agent-access": "live-selected",
  "server-injection": "server-injection-review"
}[scene];
if (!scenarioId) throw new Error("Unknown store-listing scenario: " + scene);
const root = document.querySelector("#app");
if (!(root instanceof HTMLElement)) throw new Error("Store-listing scenario requires #app.");

const scenario = getWorkbenchScenario(scenarioId);
const history = createInMemoryEventHistory();
await Promise.all(scenario.initialEvents.map(async (event) => {
  const result = await history.offer(event).settled;
  if (result.outcome !== "BECAME_EVIDENCE") {
    throw new Error("Store-listing scenario could not commit initial Evidence.");
  }
}));
const runtime = createWorkbenchRuntime({
  history,
  captureStatus: scenario.captureStatus,
  capture: scenario.capture,
  theme: "dark",
  localInjectionExecutor: {
    execute(request) {
      return Promise.resolve({
        requestId: request.executionId,
        ok: true,
        status: "success",
        timestamp: 1780872100001,
        attemptedCount: 1,
        deliveredCount: 1,
        failedCount: 0
      });
    }
  }
});
for (const frame of scenario.topologySyncFrames ?? []) {
  runtime.dispatch({ type: "apply-topology-sync-frame", frame });
}
for (const message of scenario.captureMessages ?? []) {
  runtime.dispatch({ type: "ingest-capture-message", message });
}
const reactRoot = createRoot(root);
reactRoot.render(createElement(WorkbenchPanel, { runtime, agentConnection: scene === "agent-access" ? agentConnectionFixture() : undefined }));

await new Promise((resolveFrame) => requestAnimationFrame(() => requestAnimationFrame(resolveFrame)));
if (scenario.selectedScope) {
  const scope = runtime.getSnapshot().scope.nodes.find((node) =>
    node.kind === scenario.selectedScope.kind &&
    node.retired === scenario.selectedScope.retired &&
    node.label === scenario.selectedScope.label
  );
  if (scope) {
    runtime.dispatch({ type: "set-scope", scopeId: scope.id });
    runtime.dispatch({ type: "set-scope-focus", scopeId: scope.id });
  }
}
if (scenario.selectedEventId) runtime.dispatch({ type: "select-evidence", eventId: scenario.selectedEventId });
if (scenario.openRawEvidence && scenario.selectedEventId) {
  runtime.dispatch({ type: "open-raw-evidence", eventId: scenario.selectedEventId });
}
if (scene === "local-injection") {
  runtime.dispatch({ type: "begin-local-injection-from-selection" });
  await new Promise((resolveReady) => setTimeout(resolveReady, 160));
  const rawText = runtime.getSnapshot().localInjection.draft?.rawText;
  if (!rawText) throw new Error("Store-listing Local Injection draft did not open.");
  const edited = JSON.parse(rawText);
  edited.fields.field_001 = "edited-for-local-injection";
  runtime.dispatch({ type: "set-local-injection-json", text: JSON.stringify(edited, null, 2) });
  runtime.dispatch({ type: "set-local-injection-compare", open: true });
  if (runtime.getSnapshot().localInjection.draft?.compareStatus !== "changed") {
    throw new Error("Store-listing Local Injection preview must contain a visible Source-to-Draft change.");
  }
}
if (scene === "server-injection") {
  const deadline = performance.now() + 5_000;
  while (performance.now() < deadline) {
    const availability = runtime.getSnapshot().serverInjection?.availability?.cloneSelected;
    if (availability?.available === true) break;
    await new Promise((resolveFrame) => requestAnimationFrame(resolveFrame));
  }
  runtime.dispatch({ type: "begin-server-injection-from-selection" });
  runtime.dispatch({ type: "set-server-injection-message", message: scenario.serverInjection?.message ?? "publish/order/42 status=ready" });
  runtime.dispatch({ type: "review-server-injection" });
  if (runtime.getSnapshot().serverInjection?.draft?.phase !== "review") {
    const serverState = runtime.getSnapshot().serverInjection;
    throw new Error("Store-listing Server Injection review did not open: " + JSON.stringify(serverState));
  }
}
await new Promise((resolveReady) => setTimeout(resolveReady, 160));
if (scene === "workspace-context") {
  await waitForEvidenceStream();
}
if (scene === "agent-access") {
  const agentControl = document.querySelector(".workbench-react__agent-access");
  if (!(agentControl instanceof HTMLButtonElement) || agentControl.textContent?.trim() !== "Agent access Off") {
    throw new Error("Store-listing Agent access must start off.");
  }
  agentControl.click();
  await new Promise((resolveFrame) => requestAnimationFrame(() => requestAnimationFrame(resolveFrame)));
  const details = document.querySelector("#workbench-agent-access");
  if (!(details instanceof HTMLDetailsElement) || !details.open ||
      details.querySelector("button")?.textContent?.trim() !== "Use browser agent") {
    throw new Error("Store-listing Agent access did not show the browser opt-in.");
  }
  await new Promise((resolveFrame) => requestAnimationFrame(() => requestAnimationFrame(resolveFrame)));
}
document.documentElement.dataset.sceneReady = "true";
async function waitForEvidenceStream() {
  const deadline = performance.now() + 5_000;
  while (performance.now() < deadline) {
    const toolbar = document.querySelector(".workbench-react__evidence-stream-toolbar");
    const rows = document.querySelectorAll(".workbench-react__evidence-row");
    const keys = document.querySelectorAll(".workbench-react__evidence-key");
    if (toolbar instanceof HTMLElement && rows.length > 0 && keys.length === rows.length) return;
    await new Promise((resolveFrame) => requestAnimationFrame(resolveFrame));
  }
  throw new Error("Store-listing workspace scene did not render the production Evidence stream toolbar and rows.");
}
window.addEventListener("pagehide", () => {
  reactRoot.unmount();
  runtime.dispose();
}, { once: true });
`;
}

function htmlSource() {
  return `<!doctype html>
<html data-store-listing-harness="true">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Lightstreamer Workbench Store Listing Screenshot</title>
    <link rel="stylesheet" href="/entry.css">
    <style>
      html, body, #app {
        height: 100%;
        margin: 0;
      }
      body {
        background: #ffffff;
        overflow: hidden;
      }
    </style>
  </head>
  <body>
    <main id="app"></main>
    <script type="module" src="/entry.js"></script>
  </body>
</html>
`;
}

function createStaticServer(root) {
  return createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
    const requested = resolve(root, `.${decodeURIComponent(pathname)}`);
    if ((requested !== root && !requested.startsWith(`${root}/`)) || !existsSync(requested)) {
      response.writeHead(404);
      response.end("Not found");
      return;
    }

    response.writeHead(200, {
      "Content-Type": contentType(requested)
    });
    createReadStream(requested).pipe(response);
  });
}

function contentType(path) {
  switch (extname(path)) {
    case ".css":
      return "text/css; charset=utf-8";
    case ".html":
      return "text/html; charset=utf-8";
    case ".js":
      return "text/javascript; charset=utf-8";
    case ".png":
      return "image/png";
    case ".svg":
      return "image/svg+xml";
    default:
      return "application/octet-stream";
  }
}

async function generateRasterBrandAssets() {
  const iconSource = resolve(projectRoot, "store-listing/source/icon.svg");
  const iconOutputs = [
    ["16x16", resolve(projectRoot, "public/icons/icon-16.png")],
    ["48x48", resolve(projectRoot, "public/icons/icon-48.png")],
    ["128x128", resolve(projectRoot, "public/icons/icon-128.png")],
    ["128x128", resolve(projectRoot, "store-listing/icons/icon-128.png")]
  ];

  await mkdir(resolve(projectRoot, "public/icons"), { recursive: true });
  await mkdir(resolve(projectRoot, "store-listing/icons"), { recursive: true });
  await mkdir(resolve(projectRoot, "store-listing/promo"), { recursive: true });

  for (const [size, outputPath] of iconOutputs) {
    await runImageMagick(["-background", "none", iconSource, "-resize", size, "-depth", "8", outputPath]);
    console.log(`Wrote ${outputPath}`);
  }

  await generatePromoTile({
    width: 440,
    height: 280,
    outputPath: resolve(projectRoot, "store-listing/promo/small-promo-tile.png"),
    iconSize: "64x64",
    iconGeometry: "+26+32",
    gradient: "rgba(9,17,31,0.98)-rgba(9,17,31,0.16)",
    overlaySvg: smallPromoOverlaySvg()
  });
  await generatePromoTile({
    width: 1400,
    height: 560,
    outputPath: resolve(projectRoot, "store-listing/promo/marquee-promo-tile.png"),
    iconSize: "104x104",
    iconGeometry: "+82+82",
    gradient: "rgba(9,17,31,0.98)-rgba(9,17,31,0.02)",
    overlaySvg: marqueePromoOverlaySvg()
  });
}

async function generatePromoTile(options) {
  const heroPath = resolve(projectRoot, "docs/assets/brand-hero-ai.png");
  const iconPath = resolve(projectRoot, "store-listing/icons/icon-128.png");
  const basePath = join(tempDir, `promo-base-${options.width}x${options.height}.png`);
  const iconOutputPath = join(tempDir, `promo-icon-${options.width}x${options.height}.png`);
  const gradientPath = join(tempDir, `promo-gradient-${options.width}x${options.height}.png`);
  const overlayPath = join(tempDir, `promo-overlay-${options.width}x${options.height}.svg`);
  const overlayPngPath = join(tempDir, `promo-overlay-${options.width}x${options.height}.png`);
  const withGradientPath = join(tempDir, `promo-with-gradient-${options.width}x${options.height}.png`);
  const withIconPath = join(tempDir, `promo-icon-composite-${options.width}x${options.height}.png`);

  await writeFile(overlayPath, options.overlaySvg);
  await runImageMagick([heroPath, "-resize", `${options.width}x${options.height}^`, "-gravity", "center", "-extent", `${options.width}x${options.height}`, basePath]);
  await runImageMagick([iconPath, "-resize", options.iconSize, iconOutputPath]);
  await runImageMagick(["-size", `${options.height}x${options.width}`, `gradient:${options.gradient}`, "-rotate", "90", gradientPath]);
  await runImageMagick(["-background", "none", overlayPath, overlayPngPath]);
  await runImageMagick([basePath, gradientPath, "-compose", "over", "-composite", withGradientPath]);
  await runImageMagick([withGradientPath, iconOutputPath, "-geometry", options.iconGeometry, "-compose", "over", "-composite", withIconPath]);
  await runImageMagick([withIconPath, overlayPngPath, "-compose", "over", "-composite", "-depth", "8", options.outputPath]);
  console.log(`Wrote ${options.outputPath}`);
}

async function generateRealAppPreviewAssets() {
  const docsAssetsDir = resolve(projectRoot, "docs/assets");
  const sourceScreenshots = [
    {
      source: resolve(projectRoot, "store-listing/screenshots/01-workspace-context.png"),
      output: resolve(docsAssetsDir, "app-workspace-context.png")
    },
    {
      source: resolve(projectRoot, "store-listing/screenshots/02-ordered-evidence-context.png"),
      output: resolve(docsAssetsDir, "app-ordered-evidence-context.png")
    },
    {
      source: resolve(projectRoot, "store-listing/screenshots/03-local-injection-editor.png"),
      output: resolve(docsAssetsDir, "app-local-injection-editor.png")
    },
    {
      source: resolve(projectRoot, "store-listing/screenshots/04-agent-access.png"),
      output: resolve(docsAssetsDir, "app-agent-access.png")
    },
    {
      source: resolve(projectRoot, "store-listing/screenshots/05-server-injection.png"),
      output: resolve(docsAssetsDir, "app-server-injection.png")
    }
  ];

  await mkdir(docsAssetsDir, { recursive: true });

  for (const screenshot of sourceScreenshots) {
    await runImageMagick([screenshot.source, "-resize", "960x600", "-strip", "-depth", "8", screenshot.output]);
    console.log(`Wrote ${screenshot.output}`);
  }

  await generateRealAppGallery({
    screenshots: sourceScreenshots.map((screenshot) => screenshot.output),
    outputPath: resolve(docsAssetsDir, "real-app-gallery.png")
  });
  const siteSocialCardPath = resolve(projectRoot, "site/assets/og.png");
  await generateGitHubSocialPreviewAsset({
    screenshot: sourceScreenshots[0].output,
    outputPath: siteSocialCardPath
  });
  console.log(`Wrote ${siteSocialCardPath}`);
}

async function generateRealAppGallery(options) {
  const canvasPath = join(tempDir, "real-app-gallery-canvas.png");
  const screenshotFramePath = join(tempDir, "real-app-gallery-workspace-context.png");
  const overlaySvgPath = join(tempDir, "real-app-gallery-overlay.svg");
  const overlayPngPath = join(tempDir, "real-app-gallery-overlay.png");
  const withScreenshotPath = join(tempDir, "real-app-gallery-with-screenshot.png");

  await writeFile(overlaySvgPath, realAppGalleryOverlaySvg());
  await runImageMagick(["-size", "1400x920", "gradient:#09111f-#102134", canvasPath]);
  await runImageMagick([options.screenshots[0], "-resize", "844x528^", "-gravity", "center", "-extent", "844x528", "-bordercolor", "#334155", "-border", "2", screenshotFramePath]);
  await runImageMagick(["-background", "none", overlaySvgPath, overlayPngPath]);
  await runImageMagick([canvasPath, screenshotFramePath, "-geometry", "+72+286", "-compose", "over", "-composite", withScreenshotPath]);
  await runImageMagick([withScreenshotPath, overlayPngPath, "-compose", "over", "-composite", "-depth", "8", options.outputPath]);
  console.log(`Wrote ${options.outputPath}`);
}

async function generateGitHubSocialPreviewAsset(options) {
  const heroPath = resolve(projectRoot, "docs/assets/brand-hero-ai.png");
  const logoPath = resolve(projectRoot, "docs/assets/logo.svg");
  const basePath = join(tempDir, "github-social-preview-base.png");
  const gradientPath = join(tempDir, "github-social-preview-gradient.png");
  const withGradientPath = join(tempDir, "github-social-preview-with-gradient.png");
  const screenshotFramePath = join(tempDir, "github-social-preview-screenshot.png");
  const withScreenshotPath = join(tempDir, "github-social-preview-with-screenshot.png");
  const logoRasterPath = join(tempDir, "github-social-preview-logo.png");
  const withLogoPath = join(tempDir, "github-social-preview-with-logo.png");
  const overlaySvgPath = join(tempDir, "github-social-preview-overlay.svg");
  const overlayPngPath = join(tempDir, "github-social-preview-overlay.png");

  await writeFile(overlaySvgPath, githubSocialPreviewOverlaySvg());
  await runImageMagick([heroPath, "-resize", "1280x640^", "-gravity", "center", "-extent", "1280x640", basePath]);
  await runImageMagick(["-size", "640x1280", "gradient:rgba(9,17,31,0.98)-rgba(9,17,31,0.28)", "-rotate", "90", gradientPath]);
  await runImageMagick([options.screenshot, "-resize", "474x296^", "-gravity", "center", "-extent", "474x296", "-bordercolor", "#334155", "-border", "2", screenshotFramePath]);
  await runImageMagick(["-background", "none", logoPath, "-resize", "92x92", logoRasterPath]);
  await runImageMagick(["-background", "none", overlaySvgPath, overlayPngPath]);
  await runImageMagick([basePath, gradientPath, "-compose", "over", "-composite", withGradientPath]);
  await runImageMagick([withGradientPath, screenshotFramePath, "-geometry", "+706+182", "-compose", "over", "-composite", withScreenshotPath]);
  await runImageMagick([withScreenshotPath, logoRasterPath, "-geometry", "+96+108", "-compose", "over", "-composite", withLogoPath]);
  await runImageMagick([withLogoPath, overlayPngPath, "-compose", "over", "-composite", "-depth", "8", options.outputPath]);
  console.log(`Wrote ${options.outputPath}`);
}

function smallPromoOverlaySvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="440" height="280" viewBox="0 0 440 280">
  <text x="26" y="132" fill="#f8fafc" font-family="Arial, Helvetica, sans-serif" font-size="27" font-weight="800">Lightstreamer</text>
  <text x="26" y="166" fill="#f8fafc" font-family="Arial, Helvetica, sans-serif" font-size="27" font-weight="800">Workbench</text>
  <text x="28" y="204" fill="#d8dee9" font-family="Arial, Helvetica, sans-serif" font-size="16">Debug Lightstreamer</text>
  <text x="28" y="229" fill="#d8dee9" font-family="Arial, Helvetica, sans-serif" font-size="16">in Chrome DevTools.</text>
  <rect x="276" y="214" width="64" height="25" rx="7" fill="#2563eb"/>
  <text x="286" y="232" fill="#eff6ff" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="700">SCOPE</text>
  <rect x="350" y="214" width="74" height="25" rx="7" fill="#0f766e"/>
  <text x="361" y="232" fill="#ecfeff" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="700">LOCAL</text>
</svg>`;
}

function marqueePromoOverlaySvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="560" viewBox="0 0 1400 560">
  <text x="82" y="258" fill="#f8fafc" font-family="Arial, Helvetica, sans-serif" font-size="62" font-weight="800">Lightstreamer</text>
  <text x="82" y="330" fill="#f8fafc" font-family="Arial, Helvetica, sans-serif" font-size="62" font-weight="800">Workbench</text>
  <text x="86" y="394" fill="#d8dee9" font-family="Arial, Helvetica, sans-serif" font-size="30">Inspect clients, Subscriptions, Item Updates,</text>
  <text x="86" y="436" fill="#d8dee9" font-family="Arial, Helvetica, sans-serif" font-size="30">snapshots, and COMMAND lifecycles.</text>
  <rect x="86" y="482" width="158" height="42" rx="8" fill="#2563eb"/>
  <text x="121" y="510" fill="#eff6ff" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="800">Select Scope</text>
  <rect x="266" y="482" width="196" height="42" rx="8" fill="#0f766e"/>
  <text x="301" y="510" fill="#ecfeff" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="800">Read Evidence</text>
  <rect x="484" y="482" width="194" height="42" rx="8" fill="#334155"/>
  <text x="520" y="510" fill="#f8fafc" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="800">Inject locally</text>
</svg>`;
}

function realAppGalleryOverlaySvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="920" viewBox="0 0 1400 920">
  <text x="72" y="112" fill="#f8fafc" font-family="Arial, Helvetica, sans-serif" font-size="58" font-weight="800">Inspect Lightstreamer activity</text>
  <text x="74" y="166" fill="#cbd5e1" font-family="Arial, Helvetica, sans-serif" font-size="26">Use Scope, Ordered Evidence, and Context in one workspace.</text>
  <rect x="72" y="210" width="208" height="42" rx="8" fill="#2563eb"/>
  <text x="104" y="238" fill="#eff6ff" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="800">Select Scope</text>
  <rect x="302" y="210" width="222" height="42" rx="8" fill="#0f766e"/>
  <text x="334" y="238" fill="#ecfeff" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="800">Read Evidence</text>
  <rect x="546" y="210" width="188" height="42" rx="8" fill="#334155"/>
  <text x="579" y="238" fill="#f8fafc" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="800">Inspect Fields</text>
  <text x="72" y="854" fill="#cbd5e1" font-family="Arial, Helvetica, sans-serif" font-size="22">Generated from the current extension before each release.</text>
  <rect x="966" y="286" width="352" height="132" rx="12" fill="#0f172a" stroke="#334155" stroke-width="2"/>
  <text x="996" y="334" fill="#f8fafc" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="800">1. Select a Scope</text>
  <text x="996" y="374" fill="#cbd5e1" font-family="Arial, Helvetica, sans-serif" font-size="20">Select a client, Session,</text>
  <text x="996" y="402" fill="#cbd5e1" font-family="Arial, Helvetica, sans-serif" font-size="20">Subscription, item, or listener.</text>
  <rect x="966" y="446" width="352" height="132" rx="12" fill="#0f172a" stroke="#334155" stroke-width="2"/>
  <text x="996" y="494" fill="#f8fafc" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="800">2. Read Evidence</text>
  <text x="996" y="534" fill="#cbd5e1" font-family="Arial, Helvetica, sans-serif" font-size="20">Read events in retained order.</text>
  <text x="996" y="562" fill="#cbd5e1" font-family="Arial, Helvetica, sans-serif" font-size="20">Check time, Source, and operation.</text>
  <rect x="966" y="606" width="352" height="132" rx="12" fill="#0f172a" stroke="#334155" stroke-width="2"/>
  <text x="996" y="654" fill="#f8fafc" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="800">3. Inspect Context</text>
  <text x="996" y="694" fill="#cbd5e1" font-family="Arial, Helvetica, sans-serif" font-size="20">Select an event to inspect</text>
  <text x="996" y="722" fill="#cbd5e1" font-family="Arial, Helvetica, sans-serif" font-size="20">its Fields and metadata.</text>
</svg>`;
}

function githubSocialPreviewOverlaySvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="640" viewBox="0 0 1280 640">
  <text x="210" y="148" fill="#f8fafc" font-family="Arial, Helvetica, sans-serif" font-size="34" font-weight="800">Lightstreamer Workbench</text>
  <text x="212" y="186" fill="#cbd5e1" font-family="Arial, Helvetica, sans-serif" font-size="22">Chrome DevTools extension</text>
  <text x="96" y="298" fill="#f8fafc" font-family="Arial, Helvetica, sans-serif" font-size="58" font-weight="800">Debug Lightstreamer</text>
  <text x="96" y="365" fill="#f8fafc" font-family="Arial, Helvetica, sans-serif" font-size="58" font-weight="800">in Chrome DevTools</text>
  <text x="100" y="420" fill="#d8dee9" font-family="Arial, Helvetica, sans-serif" font-size="25">Inspect clients, Subscriptions, Item Updates,</text>
  <text x="100" y="456" fill="#d8dee9" font-family="Arial, Helvetica, sans-serif" font-size="25">snapshots, and COMMAND lifecycles.</text>
  <rect x="100" y="502" width="120" height="38" rx="8" fill="#2563eb"/>
  <text x="127" y="527" fill="#eff6ff" font-family="Arial, Helvetica, sans-serif" font-size="18" font-weight="800">SCOPE</text>
  <rect x="238" y="502" width="150" height="38" rx="8" fill="#0f766e"/>
  <text x="266" y="527" fill="#ecfeff" font-family="Arial, Helvetica, sans-serif" font-size="18" font-weight="800">EVIDENCE</text>
  <rect x="406" y="502" width="138" height="38" rx="8" fill="#334155"/>
  <text x="434" y="527" fill="#f8fafc" font-family="Arial, Helvetica, sans-serif" font-size="18" font-weight="800">LOCAL</text>
  <rect x="706" y="502" width="474" height="38" rx="8" fill="rgba(15,23,42,0.74)" stroke="#334155" stroke-width="1"/>
  <text x="728" y="527" fill="#f8fafc" font-family="Arial, Helvetica, sans-serif" font-size="18" font-weight="800">Test Item Updates with Local Injection</text>
</svg>`;
}

async function runImageMagick(args, options = {}) {
  await new Promise((resolveRun, rejectRun) => {
    const child = spawn(magickPath, args, {
      cwd: options.cwd,
      stdio: "pipe"
    });
    let stderr = "";

    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", rejectRun);
    child.on("close", (code) => {
      if (code === 0) {
        resolveRun();
      } else {
        rejectRun(new Error(`ImageMagick failed with exit ${code}:\n${stderr}`));
      }
    });
  });
}

async function runChromeScreenshot(url, outputPath) {
  const profileDir = await mkdtemp(join(tmpdir(), "lsew-chrome-profile-"));
  let context;
  try {
    context = await chromium.launchPersistentContext(profileDir, {
      executablePath: chromePath,
      headless: true,
      args: [...chromeTestArguments({
        headless: true,
        disableNativeOcclusion: true,
        additional: ["--disable-gpu", "--force-device-scale-factor=1", "--run-all-compositor-stages-before-draw"]
      })]
    });
    const page = await context.newPage();
    await page.setViewportSize({ width: 1280, height: 800 });
    const pageErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error));
    await page.goto(url, { waitUntil: "load" });
    await page.locator('html[data-scene-ready="true"]').waitFor({ state: "attached", timeout: 15_000 }).catch((error) => {
      if (pageErrors.length > 0) throw new Error(`Store-listing scene emitted a page error: ${pageErrors[0].message}`, { cause: error });
      throw error;
    });
    if (pageErrors.length > 0) throw new Error(`Store-listing scene emitted a page error: ${pageErrors[0].message}`);
    await page.screenshot({ path: outputPath, animations: "disabled" });
  } finally {
    await context?.close();
    await rm(profileDir, { recursive: true, force: true });
  }
}

function findChrome() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }

  const candidates = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  ];

  return candidates.find((candidate) => existsSync(candidate)) ?? null;
}

function findExecutable(names) {
  const pathDirs = (process.env.PATH ?? "").split(":").filter(Boolean);
  for (const name of names) {
    for (const pathDir of pathDirs) {
      const candidate = join(pathDir, name);
      if (existsSync(candidate)) {
        return candidate;
      }
    }
  }

  return null;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
