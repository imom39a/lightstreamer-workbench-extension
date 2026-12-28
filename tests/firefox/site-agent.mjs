// Run with node tests/firefox/site-agent.mjs after an analytics-disabled Firefox build.
// --idle covers an active and a dormant Firefox background. --official also
// exercises the repository's disposable Lightstreamer server fixture.
// --companion runs all tool calls over stdio and real Firefox Native Messaging
// on macOS or Linux. Build the matching companion before running this proof.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { setTimeout as delay } from "node:timers/promises";
import { prepareFirefoxTestInput } from "../../scripts/browser-test-input.mjs";
import { proveOfficialClient } from "../support/site-agent-fixture.mjs";
import { testHome, testMcpClient } from "../support/native-mcp.mjs";

const companion = process.argv.includes("--companion");
if (companion) assert.ok(["darwin", "linux"].includes(process.platform), "This proof never edits the Windows registry.");
const official = process.argv.includes("--official");
const idle = process.argv.includes("--idle");
const artifacts = resolve(process.env.LSEW_FIREFOX_ARTIFACTS ?? "test-results/firefox-site-agent");
await mkdir(artifacts, {recursive: true});
const binary = process.env.LSEW_FIREFOX_BINARY ?? (process.platform === "darwin" ? "/Applications/Firefox.app/Contents/MacOS/firefox" : process.platform === "win32" ? "C:/Program Files/Mozilla Firefox/firefox.exe" : "/usr/bin/firefox");
const python = process.env.LSEW_FIREFOX_PYTHON ?? resolve(".cache/firefox-tools", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const input = await prepareFirefoxTestInput({rootDir: process.cwd()});
// Firefox finds the user Native Messaging registration outside the profile.
const home = await realpath(await mkdtemp(join(tmpdir(), "lsew-firefox-")));
let mcp;
const driver = spawn(python, ["scripts/firefox-driver.py", "--binary", binary,
  "--dist", input.extensionDir,
  "--artifacts", artifacts
], {stdio: ["pipe", "pipe", "inherit"], env: { ...process.env, ...testHome(home) }});
const replies = createInterface({input: driver.stdout})[Symbol.asyncIterator]();
let sequence = 0;

// Marionette processes commands sequentially, so never race multiple evaluations.
async function command(command, args = {}) {
  const id = ++sequence;
  driver.stdin.write(JSON.stringify({id, command, ...args}) + "\n");
  const {value, done} = await replies.next();
  assert.ok(!done, "Firefox automation exited unexpectedly.");
  const response = JSON.parse(value);
  assert.equal(response.id, id);
  if (response.error) throw new Error(response.error);
  return response.value;
}

const evaluate = (target, expression) => command("evaluate", {target, expression});
const background = expression => evaluate("background", expression);
const page = expression => evaluate("page", expression);
const popup = expression => evaluate("popup", expression);
const extension = expression => command("chrome", {expression: `
  const owner = ChromeUtils.importESModule("resource://gre/modules/ExtensionParent.sys.mjs")
    .ExtensionParent.GlobalManager.getExtension("lightstreamer-workbench@imom39a");
  const views = [...owner.views];
  return (${expression});
`});
const views = () => extension("views.map(({viewType}) => viewType)");
const tabs = () => background("browser.tabs.query({}).then(tabs => tabs.map(({id, active}) => ({id, active})))");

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

async function tool(name, args = {}, denied = false) {
  const reply = mcp ? await mcp.callTool({name, arguments: args})
    : await background(`window.lightstreamerWorkbench.callTool(${JSON.stringify(name)}, ${JSON.stringify(args)})`);
  assert.ok(reply?.structuredContent && reply.content[0]?.type === "text", `${name} returns a structured tool reply.`);
  assert.equal(Boolean(reply.isError), denied, `${name}: ${reply.content[0].text.slice(0, 500)}`);
  if (denied) assert.ok(reply.structuredContent.error.code);
  return reply.structuredContent;
}

const servers = [];
async function loopback() {
  const server = createServer((_request, response) => {
    response.writeHead(200, {"Content-Type":"text/html; charset=utf-8"});
    response.end("<!doctype html><title>Firefox toolbar proof</title><h1>Owned test page</h1>");
  });
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  servers.push(server);
  return new URL(`http://127.0.0.1:${server.address().port}/fixture.html?private=hidden#fragment`);
}

async function liveEvidence(panelSessionId, item) {
  const message = {
    namespace: "__LSEW_CAPTURE__", version: 1, kind: "item-update", timestamp: Date.now(),
    payload: {client: {id: "toolbar-client"}, subscription: {id: "toolbar-subscription", mode: "MERGE"},
      item: {name: item, position: 1}, update: {fields: {value: item}, changedFields: {value: item}}}
  };
  await page(`window.postMessage(${JSON.stringify(message)}, "*")`);
  await wait(async () => {
    const {evidence} = await tool("query_evidence", {panelSessionId, within: "page", text: item, fields: ["value"], limit: 1});
    return evidence.some(row => row.fields.value?.value === item);
  }, "live Evidence from the current tab");
}

try {
  if (companion) mcp = await testMcpClient(home, "lightstreamer-workbench@imom39a", "firefox");
  const url = official
    ? new URL(process.env.LSEW_FIREFOX_FIXTURE_URL ?? "http://127.0.0.1:8080/mutate-reinject.html?capture=listener&server-injection=1")
    : await loopback();
  assert.ok(url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname));
  if (official) assert.equal(url.pathname + url.search, "/mutate-reinject.html?capture=listener&server-injection=1");
  const other = await loopback();
  const {version} = await command("start");
  if (companion) {
    const base = await command("chrome", {expression: 'return Services.dirsvc.get("XREUserNativeManifests", Ci.nsIFile).path;'});
    assert.equal(base, join(home, process.platform === "darwin" ? "Library/Application Support/Mozilla" : ".mozilla"),
      "Firefox must look for hosts in the disposable home.");
  }
  if (process.env.LSEW_FROZEN_RELEASE_MANIFEST) {
    await background("browser.storage.local.set({'lsew.usage.enabled.v1': false}).then(() => true)");
    assert.equal(await background("browser.permissions.getAll().then(value => value.data_collection?.includes('technicalAndInteraction') ?? false)"), false);
  }
  const navigate = target => command("navigate", {url: target.href});
  await navigate(url);
  const original = await tabs();
  const tabId = original.find(tab => tab.active).id;
  const target = {tabId, origin: url.origin};
  const wrong = {tabId, origin: other.origin};
  const authorized = async () => (await tool("list_authorized_tabs")).items;
  const checkNoAccess = async () => {
    if (mcp) assert.equal((await tool("list_authorized_tabs", {}, true)).error.code, "ACCESS_REVOKED");
    else assert.deepEqual(await authorized(), []);
  };
  const sessions = async () => (await tool("list_panel_sessions")).items;
  const start = async () => {
    const {panelSessionId} = await tool("start_session", target);
    assert.ok(panelSessionId);
    assert.deepEqual((await sessions()).map(session => session.panelSessionId), [panelSessionId]);
    return panelSessionId;
  };
  const ended = async panelSessionId => {
    await wait(async () => !(await sessions()).length, "session revocation");
    await tool("get_status", {panelSessionId}, true);
  };
  const catalog = await background("window.lightstreamerWorkbench.listTools().map(tool => tool.name)");
  if (mcp) assert.deepEqual((await mcp.listTools()).tools.map(tool => tool.name), catalog);
  for (const name of ["list_authorized_tabs", "list_sessions", "list_panel_sessions", "start_session", "stop_session", "get_status", "query_evidence"]) {
    assert.ok(catalog.includes(name), name);
  }
  assert.deepEqual(await views(), ["background"]);
  assert.equal(await page("typeof window.lightstreamerWorkbench"), "undefined");
  await checkNoAccess();
  await tool("start_session", target, true);
  await openPopup(url.origin);
  await closePopup();
  await checkNoAccess();
  await openPopup(url.origin);
  await press("Allow on this website");
  if (mcp) {
    await wait(() => popup('document.querySelector("#guidance").textContent.startsWith("Node companion connected.")'),
      "the Firefox Native Messaging connection");
  }
  await wait(async () => (await authorized()).length, "explicit website authorization");
  await closePopup();
  assert.deepEqual((await authorized()).map(({tabId, origin}) => ({tabId, origin})), [target]);
  await tool("start_session", wrong, true);
  assert.deepEqual(await sessions(), []);
  const panelSessionId = await start();
  assert.equal(await start(), panelSessionId, "Starting the same document again preserves its active session.");
  assert.equal(await background(`browser.action.getBadgeText({tabId: ${tabId}})`), "ON");
  assert.deepEqual((await tool("list_sessions")).items, await sessions());
  const status = await tool("get_status", {panelSessionId});
  assert.equal(status.inspectedPage.browserTabId, tabId);
  assert.equal(status.inspectedPage.urlWithoutQuery, url.origin + url.pathname);
  assert.equal(await page("typeof window.lightstreamerWorkbench"), "undefined");
  assert.deepEqual(await views(), ["background"]);
  assert.deepEqual(await tabs(), original);
  console.log(`Firefox ${version} started one authorized session without DevTools or an extra tab.`);
  await liveEvidence(panelSessionId, "first-live-value");
  if (official) {
    await proveOfficialClient({panelSessionId, page, tool, wait, browser: "Firefox", async discard(body) {
      await openPopup(url.origin);
      await wait(() => popup(`document.querySelector("#review #message")?.textContent === ${JSON.stringify(body)}`), "the discarded fixture Client Message");
      await press("Discard");
      await wait(() => popup("document.getElementById('review').hidden"), "the message to be discarded");
      await closePopup();
    }, async approve(body) {
      await openPopup(url.origin);
      await wait(() => popup(`document.querySelector("#review #message")?.textContent === ${JSON.stringify(body)}`), "the exact fixture Client Message");
      await press("Approve Client Message");
      await wait(() => popup("document.querySelector('#review-title')?.textContent === 'Client Message approved'"), "fixture approval");
      await closePopup();
    }});
  }
  if (idle) {
    console.log("Leaving the popup closed for 65 seconds.");
    await delay(65_000);
    assert.deepEqual(await views(), ["background"]);
    assert.equal((await sessions())[0]?.panelSessionId, panelSessionId);
    await liveEvidence(panelSessionId, "after-idle");
  }
  await tool("stop_session", {panelSessionId});
  await ended(panelSessionId);
  assert.equal(await background(`browser.action.getBadgeText({tabId: ${tabId}})`), "");
  if (idle && !mcp) {
    // With no active capture Firefox should suspend the event page. An
    // authorized Firefox debugging client can then wake the add-on by ID.
    await delay(35_000);
    assert.deepEqual(await views(), []);
    await extension("void owner.wakeupBackground()");
    await wait(() => extension("owner.backgroundState === 'running'"), "the Firefox background to wake");
    assert.deepEqual(await sessions(), []);
    assert.deepEqual((await authorized()).map(({tabId, origin}) => ({tabId, origin})), [target]);
    console.log("Firefox kept active Capture alive and restored only the website grant after idle suspension.");
  }
  const stopped = await start();
  assert.notEqual(stopped, panelSessionId);
  const fresh = await tool("query_evidence", {panelSessionId: stopped, within: "page", text: "first-live-value"});
  assert.equal(fresh.totals.matching, 0);
  await openPopup(url.origin);
  await press("Stop session");
  await press("Confirm stop");
  await ended(stopped);
  await closePopup();
  const reloaded = await start();
  await background(`browser.tabs.reload(${tabId})`);
  await ended(reloaded);
  await wait(async () => (await authorized()).length, "the same website grant after reload");
  const navigated = await start();
  await navigate(other);
  await ended(navigated);
  assert.deepEqual(await authorized(), []);
  await tool("start_session", target, true);
  await tool("start_session", wrong, true);
  await navigate(url);
  await wait(async () => (await authorized()).length, "the original website grant");
  const revoked = await start();
  await openPopup(url.origin);
  await press("Revoke access");
  await press("Confirm revocation");
  await wait(() => popup('document.querySelector("#status").textContent === "Not allowed"'), "toolbar revocation");
  if (mcp) await tool("get_status", {panelSessionId: revoked}, true);
  else await ended(revoked);
  await closePopup();
  await checkNoAccess();
  await tool("start_session", target, true);
  assert.deepEqual(await tabs(), original);
  assert.deepEqual(await views(), ["background"]);
  await writeFile(resolve(artifacts, "result.json"), JSON.stringify({version, official, idle, companion, result:"PASS"}, null, 2) + "\n");
  if (mcp) console.log("Firefox Native Messaging and stdio MCP passed without DevTools.");
  console.log("Firefox toolbar authorization, exact origin, live Evidence, session stops, navigation and revocation passed.");
} finally {
  if (driver.exitCode === null) await command("quit").catch(() => undefined);
  driver.stdin.end();
  if (driver.exitCode === null && !driver.signalCode) await once(driver, "exit");
  await mcp?.close();
  for (const server of servers) server.close();
  await input.dispose();
  await rm(home, { recursive: true, force: true, maxRetries: 5 });
}
