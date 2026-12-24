import { expect, test, type Page } from "@playwright/test";
import axe from "axe-core";

const frames = [["compact", 563, 700], ["normal", 900, 700], ["shallow", 900, 320], ["wide", 1440, 900]] as const;

async function accessible(page: Page) {
  await page.addScriptTag({ content: axe.source });
  expect(await page.evaluate(async () => (await window.axe.run()).violations.filter(entry => ["serious", "critical"].includes(entry.impact ?? "")))).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test("Agent access starts Off and opening More grants nothing", async ({ page }) => {
  await page.goto("/?scenario=live-selected");
  const header = page.getByRole("button", { name: "Agent access Off", exact: true });
  await expect(header).toBeVisible();
  await page.getByRole("button", { name: "More actions", exact: true }).click();
  const access = page.locator("#workbench-agent-access");
  await access.locator("summary").press("Enter");
  await expect(header).toBeVisible();
  await expect(access.getByRole("button")).toHaveText("Use browser agent");
  await expect(access.getByRole("status")).toContainText("off for this Panel Session");
  await expect(access).toContainText("model provider");
  await expect(access).toContainText("Local Injection can trigger app actions");
  await expect(access).toContainText("approval");
  expect((await access.innerText()).trim().split(/\s+/).length).toBeLessThanOrEqual(70);
  await expect(access.getByRole("link", { name: "Browser agent guide" })).toHaveAttribute("href", "https://imom39a.github.io/lightstreamer-workbench-extension/docs/agent-access/");
  await accessible(page);
});

for (const width of [700, 760, 761, 799, 800, 801, 846]) {
 for (const height of [700, 320]) {
 for (const state of ["ready", "waiting"] as const) {
  test(`Header controls remain reachable at dock transition width ${width} height ${height} ${state}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto(`/?scenario=live-selected&agent=${state}`);
    const label = state === "ready" ? "On" : "Waiting";
    const shortcut = page.getByRole("button", { name: `Agent access ${label}`, exact: true });
    await expect(shortcut).toBeVisible();
    expect(await page.locator(".workbench-react__operating").evaluate(header => [...header.querySelectorAll("button, strong, span")].filter(element => !element.closest("button:disabled")).every(element => {
      const b = element.getBoundingClientRect();
      return b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight &&
        [b.left + 2, b.left + b.width / 2, b.right - 2].every(x => element.contains(document.elementFromPoint(x, b.top + b.height / 2)));
    }))).toBe(true);
    await shortcut.press("Enter");
    await expect(page.getByRole("button", { name: "Turn agent access off" })).toBeFocused();
    await expect(shortcut).toBeVisible();
    await page.getByRole("button", { name: "Back to prior investigation" }).click();
    await expect(shortcut).toBeFocused();
  });
 }
 }
}

for (const [name, width, height] of frames) {
  for (const forced of [false, true]) {
    test(`Browser agent opt-in and revocation: ${name} ${forced ? "forced" : "dark"}`, async ({ page }, info) => {
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ colorScheme: "dark", forcedColors: forced ? "active" : "none" });
      await page.goto("/?scenario=live-selected");
      await expect(page.locator("html")).toHaveAttribute("data-react-scene-ready", "true");
      expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(forced);
      if (forced) expect(await page.locator(".workbench-react").evaluate(root => getComputedStyle(root).forcedColorAdjust)).toBe("none");
      const header = page.locator(".workbench-react__agent-access");
      await expect(header).toHaveText("Agent access Off");
      await expect(header).not.toHaveAttribute("aria-pressed");
      expect(await header.evaluate(button => {
        const view = button.previousElementSibling!;
        const a = view.getBoundingClientRect(), b = button.getBoundingClientRect();
        return view.matches(".workbench-react__operating-view") && b.left >= a.right && b.right <= innerWidth &&
          Math.abs(a.top + a.height / 2 - b.top - b.height / 2) < 2 &&
          document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2) === button;
      })).toBe(true);
      await header.focus();
      await page.screenshot({ path: info.outputPath("header.png") });
      await page.keyboard.press("Enter");
      const settings = page.locator("#workbench-agent-access");
      const enable = settings.getByRole("button", { name: "Use browser agent" });
      const disable = settings.getByRole("button", { name: "Turn agent access off" });
      await expect(enable).toBeFocused();
      await expect(enable).toBeInViewport({ ratio: 1 });
      await expect(settings.getByText("Local Injection can trigger app actions", {exact: false})).toBeInViewport({ratio: 1, timeout: 2000});
      await expect(header).toHaveText("Agent access Off");
      await page.screenshot({ path: info.outputPath("initial.png") });
      await page.keyboard.press("Enter");
      await expect(disable).toBeFocused();
      await expect(disable).toBeInViewport({ ratio: 1 });
      await expect(header).toHaveText("Agent access On");
      await expect(settings.getByRole("status")).toContainText("on in this DevTools panel");
      await expect(settings.getByRole("button")).toHaveCount(1);
      await page.screenshot({ path: info.outputPath("changed.png") });
      await accessible(page);
      await page.keyboard.press("Tab");
      const guide = settings.getByRole("link", { name: "Browser agent guide" });
      await expect(guide).toBeFocused();
      await expect(guide).toBeInViewport();
      await page.getByRole("button", { name: "Back to prior investigation" }).click();
      await expect(header).toBeFocused();
      await expect(header).toHaveText("Agent access On");
      await page.keyboard.press("Enter");
      await expect(disable).toBeFocused();
      await page.keyboard.press("Space");
      await expect(header).toHaveText("Agent access Off");
      await expect(enable).toBeFocused();
      await expect(enable).toBeInViewport({ ratio: 1 });
      expect(errors).toEqual([]);
    });
  }

  test(`Browser access failure stays Off and permits explicit recovery: ${name}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.goto("/?scenario=live-selected&agent=error");
    const header = page.getByRole("button", { name: "Agent access Off", exact: true });
    await header.click();
    const access = page.locator("#workbench-agent-access");
    const retry = access.getByRole("button", { name: "Use browser agent" });
    await retry.press("Enter");
    await expect(access.getByRole("status")).toContainText("unavailable");
    await expect(header).toBeVisible();
    await expect(retry).toBeFocused();
    await page.screenshot({ path: info.outputPath("error.png") });
    await accessible(page);
    await page.emulateMedia({ forcedColors: "active" });
    await expect(retry).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: info.outputPath("error-forced.png") });
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: "Agent access On" })).toBeVisible();
  });
}

for (const scenario of ["empty-scope", "frozen-high-volume"]) {
  test(`Agent access keeps the investigation open: ${scenario}`, async ({ page }) => {
    await page.goto(`/?scenario=${scenario}`);
    const header = page.locator(".workbench-react__agent-access");
    await header.click();
    await page.getByRole("button", { name: "Use browser agent" }).click();
    await page.getByRole("button", { name: "Back to prior investigation" }).click();
    await expect(header).toBeFocused();
    await expect(header).toHaveText("Agent access On");
    await page.reload();
    await expect(header).toHaveText("Agent access Off");
  });
}
