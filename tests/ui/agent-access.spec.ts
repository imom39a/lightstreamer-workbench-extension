import { expect, test, type Page } from "@playwright/test";
import axe from "axe-core";

const frames = [["compact", 563, 700], ["normal", 900, 700], ["shallow", 900, 320], ["wide", 1440, 900]] as const;
const labels = {
  allowed: "Agent access allowed",
  active: "Agent session active",
  shared: "Panel history shared"
} as const;
type Status = "off" | keyof typeof labels;

async function open(page: Page, agent = "off", scenario = "live-selected") {
  await page.goto(`/?scenario=${scenario}&agent=${agent}`);
  await expect(page.locator("html")).toHaveAttribute("data-react-scene-ready", "true");
}

async function setStatus(page: Page, state: Status) {
  await page.evaluate(value => {
    (window as Window & { __setAgentStatus?: (status: Status) => void }).__setAgentStatus!(value);
  }, state);
}

async function expectHeaderFits(page: Page) {
  const header = page.locator(".workbench-react__operating");
  expect(await header.evaluate(element => {
    const bounds = element.getBoundingClientRect();
    return [...element.querySelectorAll<HTMLElement>("button, strong, span")].filter(item => {
      const rect = item.getBoundingClientRect();
      return rect.left < bounds.left || rect.right > bounds.right || rect.bottom > bounds.bottom ||
        item.scrollWidth > item.clientWidth || [rect.left + 2, rect.left + rect.width / 2, rect.right - 2]
          .some(x => !item.contains(document.elementFromPoint(x, rect.top + rect.height / 2)));
    }).map(item => item.textContent);
  })).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

async function accessible(page: Page) {
  await page.addScriptTag({ content: axe.source });
  expect(await page.evaluate(async () => (await window.axe.run()).violations.filter(entry => ["serious", "critical"].includes(entry.impact ?? "")))).toEqual([]);
}

test("A new panel has no agent indicator or setup controls", async ({ page }) => {
  await open(page);
  const header = page.locator(".workbench-react__operating");
  await expect(header).not.toContainText(/agent|panel history/i);
  await expect(header.getByRole("status")).toHaveCount(0);
  const more = header.getByRole("button", { name: "More actions" });
  await more.press("Enter");
  const operations = page.getByRole("region", { name: "Session operations" });
  await expect(operations).toBeVisible();
  await expect(operations).not.toContainText(/agent/i);
  await expect(page.getByRole("heading", { name: "Session operations" })).toBeFocused();
  await page.getByRole("button", { name: "Back to prior investigation" }).press("Enter");
  await expect(more).toBeFocused();
  await accessible(page);
});

test("Unavailable status leaves the same controls and space as a new panel", async ({ page }) => {
  const positions = () => page.locator(".workbench-react__operating > *").evaluateAll(items =>
    items.map(item => [item.textContent, item.getBoundingClientRect().toJSON()]));
  await open(page);
  const initial = await positions();
  await open(page, "unavailable");
  await expect(page.locator(".workbench-react__operating")).not.toContainText(/agent|panel history/i);
  expect(await positions()).toEqual(initial);
});

for (const [name, width, height] of frames) {
  for (const forced of [false, true]) {
    test(`Agent status is read-only and preserves keyboard focus: ${name} ${forced ? "forced" : "dark"}`, async ({ page }, info) => {
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ colorScheme: "dark", forcedColors: forced ? "active" : "none" });
      await open(page);
      expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(forced);
      const header = page.locator(".workbench-react__operating");
      const status = header.getByRole("status");
      const find = header.getByRole("button", { name: "Find", exact: true });
      await find.focus();
      await page.keyboard.press("Tab");
      const filter = header.getByRole("button", { name: "Filter", exact: true });
      await expect(filter).toBeFocused();
      for (const state of ["allowed", "active", "shared"] as const) {
        await setStatus(page, state);
        await expect(status).toHaveText(labels[state]);
        await expect(status).toHaveAccessibleName(labels[state]);
        await expect(status).toHaveAttribute("title", state === "allowed" ? /revoke.*toolbar/i : /stop.*toolbar/i);
        if (state === "shared") await expect(status).toHaveAccessibleDescription(/active agent session has read-only access/i);
        await expect(status).not.toHaveAttribute("tabindex");
        await expect(header.getByRole("button", { name: /agent|panel history/i })).toHaveCount(0);
        await expect(filter).toBeFocused();
        await expectHeaderFits(page);
        await page.screenshot({ path: info.outputPath(`${state}.png`) });
      }
      await accessible(page);
      await page.keyboard.press("Tab");
      const more = header.getByRole("button", { name: "More actions" });
      await expect(more).toBeFocused();
      await more.press("Enter");
      await expect(page.getByRole("heading", { name: "Session operations" })).toBeFocused();
      await expect(page.getByRole("region", { name: "Session operations" })).not.toContainText(/agent/i);
      await setStatus(page, "off");
      await expect(status).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Session operations" })).toBeFocused();
      await page.getByRole("button", { name: "Back to prior investigation" }).press("Enter");
      await expect(more).toBeFocused();
      expect(errors).toEqual([]);
    });
  }
}

for (const height of [700, 320]) {
  test(`Agent session and header controls fit across dock transitions at height ${height}`, async ({ page }) => {
    await open(page, "active", "frozen-high-volume");
    await expect(page.getByText(labels.active, { exact: true })).toBeVisible();
    for (const width of [320, 563, 699, 700, 760, 761, 799, 800, 801, 846, 850, 851, 900, 1120]) {
      await page.setViewportSize({ width, height });
      await expectHeaderFits(page);
    }
  });
}

for (const scenario of ["empty-scope", "frozen-high-volume"]) {
  test(`Agent status leaves the investigation unchanged: ${scenario}`, async ({ page }) => {
    await open(page, "allowed", scenario);
    const status = page.locator(".workbench-react__operating").getByRole("status");
    const view = page.locator(".workbench-react__operating-view");
    const priorView = await view.innerText();
    await expect(status).toHaveText(labels.allowed);
    await setStatus(page, "shared");
    await expect(status).toHaveText(labels.shared);
    await setStatus(page, "off");
    await expect(status).toHaveCount(0);
    await expect(view).toHaveText(priorView);
    await expect(page.getByRole("region", { name: "Session operations" })).toHaveCount(0);
    await accessible(page);
  });
}
