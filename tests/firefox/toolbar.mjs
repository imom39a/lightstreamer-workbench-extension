import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";

// Drive the actual browser action in the disposable Marionette profile.
export function firefoxToolbar(command) {
  const popup = expression => command("evaluate", {target: "popup", expression});
  const extension = expression => command("chrome", {expression: `
    const owner = ChromeUtils.importESModule("resource://gre/modules/ExtensionParent.sys.mjs")
      .ExtensionParent.GlobalManager.getExtension("lightstreamer-workbench@imom39a");
    const views = [...owner.views];
    return (${expression});
  `});
  const views = () => extension("views.map(({viewType}) => viewType)");

  async function wait(check, label) {
    for (let attempt = 0; attempt < 100; attempt++) {
      const result = await check();
      if (result) return result;
      await delay(100);
    }
    throw new Error(`Timed out waiting for ${label}.`);
  }

  async function openPopup(origin) {
    for (const type of ["mousePressed", "mouseReleased"]) {
      await command("mouse", {target: "toolbar", type, x: 0, y: 0});
    }
    await wait(() => extension("views.find(view => view.viewType === 'popup')?.xulBrowser.closest('panel')?.state === 'open'"), "the Firefox toolbar popup");
    await wait(() => popup(`document.querySelector("#origin")?.textContent === ${JSON.stringify(origin)}`), "the current origin in the toolbar");
    assert.equal(await popup("location.pathname"), "/extension/toolbar/index.html");
  }

  async function closePopup() {
    if (!(await views()).includes("popup")) return;
    await command("key", {key: "ESCAPE"});
    await wait(async () => !(await views()).includes("popup"), "the toolbar to close");
  }

  async function press(label) {
    // Headless popup widgets sit outside the pointer viewport. Use a trusted
    // keyboard action on the actual, visible button, without writing grants.
    await extension("views.find(view => view.viewType === 'popup').xulBrowser.focus()");
    await wait(() => popup(`(() => {
      const b = [...document.querySelectorAll("button")].find(button =>
        button.textContent.trim() === ${JSON.stringify(label)} && !button.disabled && button.getClientRects().length);
      if (!b) return false;
      b.focus();
      return document.hasFocus() && document.activeElement === b;
    })()`), label);
    await command("key", {key: "ENTER"});
  }

  return { popup, views, extension, wait, openPopup, closePopup, press };
}
