import axe from "axe-core";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

const routes = [
  "",
  "docs/",
  "docs/developer-guide/",
  "docs/getting-started/",
  "docs/agent-access/",
  "docs/workspace/",
  "docs/evidence/",
  "docs/command-state/",
  "docs/local-injection/",
  "docs/server-injection/",
  "docs/export-and-privacy/",
  "docs/troubleshooting/",
  "docs/faq/",
  "privacy/",
  "security/",
  "support/",
  "releases/",
  "roadmap/"
] as const;

const browserDiagnostics = new WeakMap<Page, string[]>();

declare global {
  interface Window { axe: typeof axe; }
}

test.beforeEach(async ({ page }) => {
  const diagnostics: string[] = [];
  browserDiagnostics.set(page, diagnostics);
  page.on("console", (message) => {
    if (message.type() === "warning" || message.type() === "error") {
      diagnostics.push(`[console:${message.type()}] ${message.text()}`);
    }
  });
  page.on("pageerror", (error) => diagnostics.push(`[pageerror] ${error.message}`));
});

test.afterEach(async ({ page }, testInfo) => {
  const diagnostics = browserDiagnostics.get(page) ?? [];
  await testInfo.attach("browser-diagnostics.log", {
    body: diagnostics.join("\n"),
    contentType: "text/plain"
  });
  expect(diagnostics, diagnostics.join("\n")).toEqual([]);
});

test("every stable public route is isolated, canonical, and navigable", async ({ page }) => {
  for (const route of routes) {
    const response = await page.goto(route);
    expect(response?.status(), route).toBe(200);
    await expect(page.locator("h1"), route).toHaveCount(1);
    await expect(page.locator("header.site-header"), route).toBeVisible();
    await expect(page.locator("footer.site-footer"), route).toBeVisible();
    await expect(page.locator('link[rel="canonical"]'), route).toHaveAttribute(
      "href",
      new RegExp(`^https://imom39a\\.github\\.io/lightstreamer-workbench-extension/${route.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`)
    );
    expect(await page.locator("script[src]").evaluateAll(scripts => scripts.map(script => script.getAttribute("src")))).toEqual([
      "/lightstreamer-workbench-extension/assets/site-analytics.js",
      "/lightstreamer-workbench-extension/assets/site-docs.js"
    ]);
    await expect(page.getByRole("banner").getByRole("link", { name: "Add to Chrome" })).toHaveAttribute("href", /chromewebstore\.google\.com\/detail\/lightstreamer-workbench\/kfpgbhfphbhkebglopimjhfnnmbifocf$/);
    await expectNoHorizontalOverflow(page);
    await expect(page.locator('a[href*="/blob/main/PRIVACY.md"], a[href*="/blob/main/SECURITY.md"], a[href*="/blob/main/README.md"], a[href*="/blob/main/RELEASE.md"]'), route).toHaveCount(0);
    await expect(page.locator("body"), route).not.toContainText(/coming soon|prelaunch|preview documentation/i);
  }
});

test("home leads from the stores to setup, real screenshots and task guides", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("");
  const main = page.getByRole("main");
  await expect(main.locator("h1")).toContainText("Debug Lightstreamer");
  await expect(main.getByRole("link", { name: "Add to Chrome" }).first()).toBeInViewport();
  await expect(main.getByRole("link", { name: "Add to Firefox" }).first()).toHaveAttribute("href", "https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/");
  await expect(main.getByRole("img", { name: /Runtime Scope.*Ordered Evidence.*Context/ })).toBeVisible();
  await expect(main.getByRole("link", { name: "Set up your agent" })).toHaveAttribute("href", "/lightstreamer-workbench-extension/docs/agent-access/");
  await expect(main).toContainText("npx --yes lightstreamer-workbench-agent@0.3.0 setup --browser chrome");
  await expect(main).toContainText("Requested Evidence may reach your model provider");
  expect((await main.innerText()).trim().split(/\s+/).length).toBeLessThanOrEqual(270);
  await expectNoHorizontalOverflow(page);
  expect(await main.locator("pre").first().evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  await expectNoSeriousAxeViolations(page, testInfo);
  for (const [label, slug] of [["Local Injection", "local-injection"], ["Server Injection", "server-injection"], ["Inspect activity", "developer-guide"]]) {
    await main.getByRole("tab", { name: label }).click();
    const preview = main.getByRole("tabpanel", { name: label });
    const image = preview.getByRole("img");
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);
    await expect(preview.getByRole("link")).toHaveAttribute("href", `/lightstreamer-workbench-extension/docs/${slug}/`);
  }
  await attachScreenshot(page, testInfo, "desktop-home");
});

test("browser and agent tabs synchronize copyable commands and support keyboard navigation", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("docs/agent-access/#kiro");
  await expect(page.getByRole("tabpanel", { name: "Kiro" })).toContainText(".kiro/settings/mcp.json");
  await page.getByRole("tab", { name: "Chrome", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  const firefox = page.getByRole("tabpanel", { name: "Firefox" });
  await firefox.getByRole("button", { name: "Copy command" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("npx --yes lightstreamer-workbench-agent@0.3.0 setup --browser firefox");
  await page.getByRole("tab", { name: "Codex" }).click();
  const codex = page.getByRole("tabpanel", { name: "Codex" });
  await expect(codex).toContainText("codex mcp add lightstreamer-workbench-firefox -- npx --yes lightstreamer-workbench-agent@0.3.0 mcp --browser firefox");
  await page.getByRole("tab", { name: "Edge" }).click();
  await expect(codex).toContainText("mcp --browser edge");
  await expect(page.locator("#connection-diagnostics pre")).toContainText("doctor --browser edge");
  await expect(codex).not.toContainText("--browser chrome");
  await page.getByRole("tab", { name: "Chrome", exact: true }).click();
  await expect(codex).toContainText("mcp --browser chrome");
  await page.goto("docs/agent-access/#remove-the-companion");
  await expect(page.locator("#remove-the-companion pre")).toBeVisible();
});

test("Firefox selection carries from the homepage to an agent command", async ({ page }) => {
  await page.goto("");
  await page.getByRole("tab", { name: "Firefox" }).click();
  await page.getByRole("main").getByRole("link", { name: "Codex", exact: true }).click();
  await expect(page.getByRole("tabpanel", { name: "Codex" })).toContainText("mcp --browser firefox");
  await expect(page.getByRole("tab", { name: "Firefox" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Search docs" }).click();
  await page.getByRole("searchbox").fill("Copilot");
  await page.getByRole("searchbox").press("Enter");
  await expect(page.getByRole("tabpanel", { name: "VS Code" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Firefox" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: "Chrome", exact: true }).click();
  await page.reload();
  await expect(page.getByRole("tab", { name: "Chrome", exact: true })).toHaveAttribute("aria-selected", "true");
});

test("setup remains readable when scripting is disabled", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, baseURL });
  await page.goto("docs/agent-access/");
  for (const name of ["Chrome", "Firefox", "Edge", "Kiro", "Codex", "Claude Code"]) {
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  }
  await expect(page.locator("pre").first()).toContainText("npx --yes");
  await page.close();
});

test("guide search opens sections and the guide index marks the current page", async ({ page }) => {
  await page.goto("docs/");
  await page.getByRole("button", { name: "Search docs" }).click();
  await page.getByRole("searchbox").fill("Allow a website");
  await page.getByRole("dialog").getByRole("link", { name: /Allow a website/i }).first().click();
  await expect(page).toHaveURL(/agent-access\/#allow-a-website$/);
  await expect(page.getByRole("navigation", { name: "Guides" }).locator('[aria-current="page"]')).toHaveText("Agent access");
  await expect(page.getByRole("navigation", { name: "On this page" })).toBeVisible();
});

test("mobile home opens the guide navigation and keeps the article readable", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("");

  await expect(page.locator("h1")).toContainText("Debug Lightstreamer");
  await expect(page.getByText("Browse documentation")).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByText("Browse documentation").click();
  const mobileNavigation = page.getByRole("navigation", { name: "Mobile documentation navigation" });
  await expect(mobileNavigation).toBeVisible();
  await mobileNavigation.getByRole("link", { name: "Inspect activity", exact: true }).click();
  await expect(page).toHaveURL(/\/docs\/developer-guide\/$/);
  await expect(page.getByRole("heading", { name: "Inspect activity", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Keyboard essentials" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await expectNoSeriousAxeViolations(page, testInfo);
  await attachScreenshot(page, testInfo, "mobile-docs");
});

test("Inspect activity is a procedure with keyboard help", async ({ page }) => {
  await page.goto("docs/developer-guide/");
  await expect(page.getByRole("heading", { name: "Inspect Lightstreamer activity" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Keyboard essentials" })).toBeVisible();
  await expect(page.getByRole("main")).not.toContainText("Choose a task");
  expect((await page.locator(".article-content").innerText()).trim().split(/\s+/).length).toBeLessThanOrEqual(300);
  await expectNoHorizontalOverflow(page);
});

test("documentation directory links to all task procedures", async ({ page }) => {
  await page.goto("docs/");
  const main = page.getByRole("main");
  for (const route of ["getting-started", "developer-guide", "local-injection", "server-injection", "agent-access", "evidence", "command-state", "troubleshooting"]) {
    await expect(main.locator(`a[href^="/lightstreamer-workbench-extension/docs/${route}/"]`).first()).toBeVisible();
  }
  await expectNoHorizontalOverflow(page);
});

test("Agent access covers agent installation, connection, website grants and human review", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("docs/agent-access/");
  await expect(page.getByRole("heading", { name: "Agent access" })).toBeVisible();
  const article = page.locator(".article-content");
  for (const [agent, config] of [
    ["Claude Code", "claude mcp add"], ["Codex", "codex mcp add"],
    ["Kiro", ".kiro/settings/mcp.json"], ["Cursor", ".cursor/mcp.json"],
    ["GitHub Copilot", "MCP: List Servers"], ["Gemini CLI", "gemini mcp list"]
  ]) {
    await page.getByRole("tab", { name: agent === "GitHub Copilot" ? "VS Code" : agent, exact: true }).click();
    await expect(article.getByRole("link", { name: agent, exact: true }).first()).toHaveAttribute("href", /^https:\/\//);
    await expect(article).toContainText(config);
  }
  await expect(article).toContainText("--browser chrome");
  await expect(article).toContainText("mcp --browser");
  await expect(article).toContainText("2.3.0");
  await expect(article).toContainText("2.2.0");
  await expect(article).toContainText("0.2.0");
  await expect(article).toContainText("Native Messaging");
  await expect(article).toContainText("Node.js 22.12.0");
  await expect(article).toContainText("npm and npx");
  await expect(article).toContainText("No build is required");
  await expect(article.getByRole("link", { name: "Node MCP companion 0.3.0" })).toHaveAttribute("href",
    "https://www.npmjs.com/package/lightstreamer-workbench-agent");
  await expect(article.getByRole("link", { name: "Setup", exact: true })).toHaveAttribute("href",
    "https://github.com/imom39a/lightstreamer-workbench-extension/blob/main/docs/browser-agent.md#install-and-register-the-companion");
  const npx = "npx --yes lightstreamer-workbench-agent@0.3.0";
  const commands = (await article.locator("pre code").allTextContents()).flatMap(block => block.trim().split("\n"));
  expect(commands).toEqual(expect.arrayContaining([
    `${npx} setup --browser chrome`,
    `${npx} setup --browser firefox`,
    `${npx} doctor --browser chrome`,
    "npx --yes lightstreamer-workbench-agent@0.2.0 setup --browser chrome",
    "npx --yes lightstreamer-workbench-agent@0.2.0 setup --browser firefox",
    "$extensionId = Read-Host 'Workbench ID from edge://extensions'",
    "npx.cmd --yes lightstreamer-workbench-agent@0.3.0 setup --browser edge --extension-id $extensionId",
    `${npx} setup --browser chrome --extension-id YOUR_EXTENSION_ID`,
    `${npx} uninstall --browser chrome`
  ]));
  await expect(article).toContainText("chrome://extensions");
  await expect(article).toContainText("mcpServers");
  await expect(article).toContainText(".kiro/settings/mcp.json");
  await expect(article.getByRole("link", { name: "Kiro on Windows with Edge", includeHidden: true })).toHaveAttribute("href",
    "https://github.com/imom39a/lightstreamer-workbench-extension/blob/main/docs/agents/kiro-edge-verification.md");
  await expect(article).toContainText("Edge is unverified");
  await page.getByRole("tab", { name: "Claude Code" }).click();
  for (const title of ["Optional agent skill", "Try the Basic Chat Demo", "Share an existing panel"]) {
    await article.getByText(title, { exact: true }).click();
  }
  await expect(article).toContainText(".agents/skills/lightstreamer-workbench/SKILL.md");
  await expect(article.getByRole("link", { name: "skill folder" })).toHaveAttribute("href", "https://github.com/imom39a/lightstreamer-workbench-extension/tree/main/.agents/skills/lightstreamer-workbench");
  await expect(article).toContainText("Access starts off");
  await expect(article).toContainText("Allow on this website");
  await expect(article).toContainText("Allow previously approved websites again");
  await expect(article).toContainText("Node companion connected.");
  await expect(article).toContainText("Local programs running as your user");
  await expect(article).toContainText("DevTools can stay closed");
  await expect(article).toContainText("one browser profile");
  for (const tool of ["list_authorized_tabs", "start_session", "get_status", "stop_session"]) {
    await expect(article).toContainText(tool);
  }
  await expect(article.getByRole("link", { name: "Basic Chat Demo" })).toHaveAttribute("href", "https://demos.lightstreamer.com/ChatDemo/");
  await expect(article).toContainText("Stop session");
  await expect(article).toContainText("Revoke access");
  await expect(article).toContainText("uninstall --browser");
  await expect(article.getByRole("link", { name: "advanced browser guide" })).toHaveAttribute("href",
    "https://github.com/imom39a/lightstreamer-workbench-extension/blob/main/docs/browser-agent-advanced.md");
  await expect(article).toContainText("Approval permits one send");
  await expect(article).toContainText("Approve Client Message");
  await expect(article).toContainText("Share panel history…");
  await expect(article).toContainText("Stop sharing");
  await expect(article).toContainText("query_command_rows");
  await expect(article).not.toContainText(/unreleased feature|preview upcoming agent features/i);
  await expect(article).toContainText("Do not repeat an Injection with an unknown result");
  await expect(article).not.toContainText(/globalThis|browser MCP|CDP|agent\/dist|npm ci|npm run build|24817|0\.1\.8|2\.0\.11/i);
  expect((await article.innerText()).trim().split(/\s+/).length).toBeLessThanOrEqual(750);
  await expectNoHorizontalOverflow(page);
  await expectNoSeriousAxeViolations(page, testInfo);
  await attachScreenshot(page, testInfo, "agent-access-desktop");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Agent access" })).toBeVisible();
  const commandBlock = page.locator("pre").first();
  await commandBlock.focus();
  await expect(commandBlock).toBeFocused();
  expect(await commandBlock.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Copy command" }).first()).toBeFocused();
  await expectNoHorizontalOverflow(page);
  await expectNoSeriousAxeViolations(page, testInfo);
  await attachScreenshot(page, testInfo, "agent-access-mobile");
});

test("release notes distinguish companion versions and historical connections", async ({ page }) => {
  await page.goto("releases/");
  const article = page.locator(".article-content");
  await expect(article.getByRole("heading").first()).toContainText("Workbench 2.3.0 and MCP companion 0.3.0");
  await expect(article).toContainText("December 29, 2026");
  await expect(article).toContainText("Keep Workbench 2.2.0 with companion 0.2.0");
  await expect(article.getByRole("link", { name: "Node companion" })).toHaveAttribute("href",
    "/lightstreamer-workbench-extension/docs/agent-access/");
  await expect(article).toContainText("December 24, 2026");
  await expect(article).toContainText("0.1.8 companion worked with Workbench 2.0.11");
  await expect(article).toContainText("Neither that companion nor the new Native Messaging companion connects to 2.1.0");
});

test("customer policy and support routes stay first-party", async ({ page }) => {
  await page.goto("support/");
  await expect(page.getByRole("heading", { name: "Support" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Security policy" })).toHaveAttribute(
    "href",
    "/lightstreamer-workbench-extension/security/"
  );

  await page.goto("privacy/");
  await expect(page.getByRole("heading", { name: "Privacy policy" })).toBeVisible();
  await expect(page.getByText("Chrome Web Store builds:")).toBeVisible();
  await expect(page.getByText("Public website:")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Website analytics" })).toBeVisible();
  await expect(page.locator("[data-site-analytics-toggle]")).toBeHidden();
  await expect(page.locator("[data-site-analytics-status]")).toHaveText("Website analytics runs only on the published site.");
  await expect(page.locator('a[href*="PRIVACY.md"], a[href*="SECURITY.md"]')).toHaveCount(0);
});

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const dimensions = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth
  }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
}

async function expectNoSeriousAxeViolations(page: Page, testInfo: TestInfo): Promise<void> {
  await page.addScriptTag({ content: axe.source });
  const violations = await page.evaluate(async () => {
    const result = await window.axe.run(document, { resultTypes: ["violations"] });
    return result.violations
      .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
      .map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        help: violation.help,
        nodes: violation.nodes.map((node) => node.html)
      }));
  });
  await testInfo.attach("axe-violations.json", {
    body: JSON.stringify(violations, null, 2),
    contentType: "application/json"
  });
  expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
}

async function attachScreenshot(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  const viewportHeight = page.viewportSize()?.height ?? 900;
  for (let offset = 0; offset < pageHeight; offset += Math.max(320, viewportHeight - 120)) {
    await page.evaluate((top) => window.scrollTo({ top }), offset);
    await page.waitForTimeout(40);
  }
  await page.evaluate(() => window.scrollTo({ top: 0 }));
  await page.waitForFunction(() =>
    [...document.images].every((candidate) => candidate.complete && candidate.naturalWidth > 0)
  );
  await testInfo.attach(`${name}.png`, {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png"
  });
}
