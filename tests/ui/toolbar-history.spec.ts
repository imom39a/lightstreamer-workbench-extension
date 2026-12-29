import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import axe from "axe-core";
import { buildSync } from "esbuild";
import type { SiteControlsRequest, SiteControlsStatus, SiteReview } from "../../src/extension/site-controls";

declare global {
  interface Window { axe: typeof axe; }
}

// Run the actual popup in Chromium. Only the active tab and the background
// message endpoint are fixtures, so trusted clicks and focus are browser-owned.
const popup = "src/extension/toolbar";
const html = readFileSync(`${popup}/index.html`, "utf8").replace("</head>", '<link rel="stylesheet" href="./index.css"></head>');
const bundle = buildSync({ entryPoints: [`${popup}/index.ts`], bundle: true, outdir: popup, write: false }).outputFiles;
const origin = "https://quotes.example";
const history = { token: "panel-1", shared: false };
const session: SiteControlsStatus = { origin, authorized: true, companion: "connected", sessionId: "website", sites: [origin] };
const share = "Share panel history…";
const control = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function openPopup(page: Page, overrides: Partial<SiteControlsStatus> = {}) {
  const state = { ...session, ...overrides };
  const requests: SiteControlsRequest[] = [];
  await page.route("**/toolbar/*", route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith(".html")) return route.fulfill({ contentType: "text/html", body: html });
    const css = path.endsWith(".css");
    const body = bundle.find(file => file.path.endsWith(css ? ".css" : ".js"))!.text;
    return route.fulfill({ contentType: css ? "text/css" : "text/javascript", body });
  });
  await page.exposeFunction("sendControl", (request: SiteControlsRequest) => {
    if (request.action !== "status") requests.push(request);
    if (request.action === "share-history" || request.action === "unshare-history") {
      state.history = { token: state.history!.token + "-next", shared: request.action === "share-history" };
    }
    return state;
  });
  await page.addInitScript(() => {
    Object.assign(window.chrome, {
      tabs: { query: async () => [{ id: 17 }] },
      runtime: { sendMessage: Reflect.get(window, "sendControl") }
    });
  });
  await page.goto("/toolbar/index.html");
  await expect(page.locator("#origin")).toHaveText(origin);
  return { requests, state };
}

test("toolbar requires a trusted, focused confirmation for this panel and stops sharing directly", async ({ page }) => {
  const { requests } = await openPopup(page, { history });
  const trigger = control(page, share);
  await expect(trigger).toBeVisible({ timeout: 2000 });
  await trigger.press("Enter");
  const confirm = control(page, "Share history");
  await expect(control(page, "Cancel")).toBeFocused();
  for (const text of ["DevTools panel", "read-only", "retained and incoming Evidence", "earlier pages", "websites", "local programs", "Node companion", "model provider", "close the panel", "navigate", "website session"]) {
    await expect(confirm).toHaveAccessibleDescription(new RegExp(text, "i"));
  }
  await confirm.evaluate(button => (button as HTMLButtonElement).click());
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(confirm).toHaveCount(0);
  await trigger.click();
  await control(page, "Cancel").click();
  await expect(trigger).toBeFocused();
  expect(requests).toEqual([]);

  await trigger.click();
  await page.keyboard.press("Tab");
  await expect(confirm).toBeFocused();
  await page.keyboard.press("Enter");
  const stop = control(page, "Stop sharing");
  await expect(stop).toBeVisible();
  await expect(page.getByText(/Panel history shared/)).toBeVisible();
  const target = { type: "lsew:site-controls", tabId: 17, panelSessionId: "website", origin, historyToken: history.token };
  expect(requests).toEqual([{ action: "share-history", ...target }]);
  await stop.click();
  await expect(trigger).toBeVisible();
  await expect(page.locator("#status")).toHaveText("Session active");
  expect(requests).toEqual([{ action: "share-history", ...target }, { action: "unshare-history", ...target, historyToken: "panel-1-next" }]);
});

test("a different panel invalidates consent without losing the exact Client Message review", async ({ page }) => {
  await page.clock.install();
  const review: SiteReview = { requestId: "r1", fingerprint: "first", clientId: "c1", sessionId: "s1", message: "one",
    sequence: "orders", delayTimeout: 12, enqueueWhileDisconnected: false, approved: false };
  const { requests, state } = await openPopup(page, { history, review });
  const approve = control(page, "Approve Client Message");
  const trigger = control(page, share);
  await trigger.click();
  const confirm = control(page, "Share history");
  await expect(confirm).toBeVisible();
  state.review = { ...review, requestId: "r2", fingerprint: "second", message: "two" };
  await page.clock.fastForward(1100);
  await expect(page.locator("#message")).toHaveText("two");
  await expect(control(page, "Cancel")).toBeFocused();
  await confirm.hover();
  await page.mouse.down();
  state.history = { token: "panel-2", shared: false };
  await page.clock.fastForward(1100);
  await expect(confirm).toHaveCount(0);
  await page.mouse.up();
  await expect(page.locator("#status")).toBeFocused();
  await page.keyboard.press("Enter");
  expect(requests).toEqual([]);

  await trigger.click();
  await confirm.click();
  await expect(control(page, "Stop sharing")).toBeVisible();
  expect(requests[0]).toMatchObject({ action: "share-history", historyToken: "panel-2" });
  await approve.focus();
  delete state.history;
  await page.clock.fastForward(1100);
  await expect(control(page, "Stop sharing")).toHaveCount(0);
  await expect(trigger).toHaveCount(0);
  await expect(approve).toBeFocused();
  await approve.press("Enter");
  await expect.poll(() => requests[1]).toEqual({ type: "lsew:site-controls", action: "approve", tabId: 17,
    panelSessionId: "website", origin, requestId: "r2", fingerprint: "second" });
});

test("ending a website session cancels sharing consent even when the panel stays open", async ({ page }) => {
  await page.clock.install();
  const { requests, state } = await openPopup(page, { history });
  await control(page, share).click();
  await expect(control(page, "Cancel")).toBeFocused();
  delete state.sessionId;
  await page.clock.fastForward(1100);
  await expect(page.locator("#status")).toHaveText("Allowed");
  await expect(control(page, "Share history")).toHaveCount(0);
  await expect(control(page, share)).toHaveCount(0);
  expect(requests).toEqual([]);
});

for (const [name, state] of [
  ["no panel", {}],
  ["no permission", { authorized: false, history }],
  ["no website session", { sessionId: undefined, history }],
  ["no token", { history: { token: "", shared: true } }]
] as const) {
  test(`toolbar hides panel controls with ${name}`, async ({ page }) => {
    await openPopup(page, state);
    await expect(control(page, share)).toHaveCount(0);
    await expect(control(page, "Stop sharing")).toHaveCount(0);
  });
}

for (const [name, width, height] of [["compact", 300, 520], ["normal", 388, 600], ["shallow", 388, 320], ["wide", 600, 600]] as const) {
  for (const forced of [false, true]) {
    test(`toolbar history ${name} ${forced ? "forced" : "dark"}`, async ({ page }, info) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ colorScheme: "dark", forcedColors: forced ? "active" : "none" });
      await page.clock.install();
      const { state } = await openPopup(page);
      await page.screenshot({ path: info.outputPath("without-panel.png") });
      state.history = history;
      await page.clock.fastForward(1100);
      await expect(control(page, share)).toBeVisible();
      await page.screenshot({ path: info.outputPath("available.png") });
      await control(page, share).press("Enter");
      const cancel = control(page, "Cancel");
      await expect(cancel).toBeFocused();
      await expect(cancel).toBeInViewport({ ratio: 1 });
      await page.screenshot({ path: info.outputPath("confirmation.png") });
      await page.addScriptTag({ content: axe.source });
      const issues = await page.evaluate(async () => (await window.axe.run()).violations.filter(v => ["serious", "critical"].includes(v.impact ?? "")));
      expect(issues).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.keyboard.press("Tab");
      await expect(control(page, "Share history")).toBeInViewport({ ratio: 1 });
      await page.keyboard.press("Enter");
      await expect(control(page, "Stop sharing")).toBeVisible();
      await page.screenshot({ path: info.outputPath("shared.png") });
    });
  }
}
