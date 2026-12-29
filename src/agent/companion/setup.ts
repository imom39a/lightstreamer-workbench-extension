import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { lstatSync, mkdirSync, readFileSync, renameSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir, platform } from "node:os";
import { dirname, isAbsolute, join, relative, sep } from "node:path";

export type Browser = "chrome" | "edge" | "firefox";
const chromeId = "kfpgbhfphbhkebglopimjhfnnmbifocf";
const firefoxId = "lightstreamer-workbench@imom39a";

// Edge also searches Chrome's registry on Windows. A distinct name prevents
// a missing Edge registration from quietly connecting to the Chrome host.
function hostName(browser: Browser) {
  return browser === "edge" ? "com.lightstreamer.workbench.edge" : "com.lightstreamer.workbench";
}

function checkBrowser(browser: string): asserts browser is Browser {
  if (browser !== "chrome" && browser !== "edge" && browser !== "firefox") throw new Error("Unknown browser.");
}

export function installDir(browser: string): string {
  checkBrowser(browser);
  if (!isAbsolute(homedir())) throw new Error("An absolute home directory is required.");
  return join(homedir(), ".lightstreamer-workbench", browser);
}

function trustedId(browser: Browser, id?: string): string {
  if (browser === "firefox") {
    if (id === undefined || id === firefoxId) return firefoxId;
    throw new Error("Firefox requires the Workbench add-on ID.");
  }
  if (id === undefined && browser === "chrome") return chromeId;
  if (typeof id !== "string" || !/^[a-p]{32}$/.test(id)) {
    throw new Error(`Pass --extension-id with the exact extension ID from ${browser}://extensions.`);
  }
  return id;
}

function manifestPath(browser: Browser): string {
  const file = `${hostName(browser)}.json`;
  switch (platform()) {
    case "win32":
      return join(installDir(browser), file);
    case "darwin": {
      const product = { chrome: "Google/Chrome", edge: "Microsoft Edge", firefox: "Mozilla" }[browser];
      return join(homedir(), "Library/Application Support", product, "NativeMessagingHosts", file);
    }
    case "linux":
      if (browser === "firefox") return join(homedir(), ".mozilla/native-messaging-hosts", file);
      return join(homedir(), ".config", browser === "chrome" ? "google-chrome" : "microsoft-edge", "NativeMessagingHosts", file);
    default:
      throw new Error("Native Messaging setup supports Windows, macOS and Linux.");
  }
}

function launcher(browser: Browser, cli: string): string {
  if (platform() !== "win32") {
    const quote = (path: string) => "'" + path.replaceAll("'", "'\\''") + "'";
    return `#!/bin/sh\nexec ${quote(process.execPath)} ${quote(cli)} native --browser ${browser} "$@"\n`;
  }

  // Browser launches .bat hosts through cmd. Never paste raw %* into a command.
  // Batch parameters can split Chromium's unquoted --parent-window=0 at "=".
  const node = process.execPath.replaceAll("%", "%%");
  const run = `"${node}" "%~dp0cli.mjs" native --browser ${browser} "%~1"`;
  return [
    "@echo off",
    "setlocal DisableDelayedExpansion",
    ...(browser === "firefox" ? [
      'if not "%~3"=="" exit /b 1'
    ] : [
      'if not "%~4"=="" exit /b 1',
      'if "%~3"=="" goto normal',
      `${run} "%~2=%~3"`,
      "exit /b %errorlevel%",
      ":normal"
    ]),
    `${run} "%~2"`, ""
  ].join("\r\n");
}

// Use the registry API rather than parsing localized reg.exe output. Paths
// travel as data, never as PowerShell source. Preserve sibling values/subkeys.
function windowsRegistration(browser: Browser, command: "setup" | "uninstall" | "doctor", manifest: string) {
  const vendor = { chrome: "Google\\Chrome", edge: "Microsoft\\Edge", firefox: "Mozilla" }[browser];
  const systemRoot = process.env.SystemRoot;
  if (!systemRoot || !isAbsolute(systemRoot)) throw new Error("Cannot locate Windows PowerShell.");
  const script = `
    $ErrorActionPreference = 'Stop'
    $root = [Microsoft.Win32.Registry]::CurrentUser
    $name = $env:LSEW_NATIVE_KEY` + (command === "doctor" ? `
    $key = $root.OpenSubKey($name, $false)
    if (!$key -or !($key.GetValueNames() -contains '')) { 'missing' }
    elseif ($key.GetValueKind('') -eq 'String' -and $key.GetValue('') -ceq $env:LSEW_NATIVE_PATH) { 'verified' }
    else { 'changed' }` : `
    $key = $root.OpenSubKey($name, $true)
    if ($key -and ($key.GetValueNames() -contains '')) {
      if ($key.GetValueKind('') -ne 'String' -or $key.GetValue('') -cne $env:LSEW_NATIVE_PATH) {
        throw 'Refusing to replace a different Native Messaging registration.'
      }
      if ($env:LSEW_NATIVE_ACTION -eq 'uninstall') { $key.DeleteValue('') }
    } elseif ($env:LSEW_NATIVE_ACTION -eq 'setup') {
      if (!$key) { $key = $root.CreateSubKey($name) }
      $key.SetValue('', $env:LSEW_NATIVE_PATH, [Microsoft.Win32.RegistryValueKind]::String)
    }`);
  return execFileSync(join(systemRoot, "System32/WindowsPowerShell/v1.0/powershell.exe"),
    ["-NoProfile", "-NonInteractive", "-Command", script], {
      windowsHide: true,
      ...(command === "doctor" ? { timeout: 5000, stdio: "pipe" as const } : {}),
      env: {
        ...process.env,
        LSEW_NATIVE_KEY: `Software\\${vendor}\\NativeMessagingHosts\\${hostName(browser)}`,
        LSEW_NATIVE_PATH: manifest,
        LSEW_NATIVE_ACTION: command
      }
    });
}

function checkDirectory(path: string, create: boolean, privateDir: boolean): void {
  let current = homedir();
  for (const part of relative(current, path).split(sep)) {
    current = join(current, part);
    if (create && !lstatSync(current, { throwIfNoEntry: false })) mkdirSync(current, { mode: 0o700 });
    const stat = lstatSync(current, { throwIfNoEntry: false });
    if (!stat) return;
    if (!stat.isDirectory() || (privateDir && process.getuid &&
      (stat.uid !== process.getuid() || (stat.mode & 0o077) !== 0))) {
      throw new Error(`Unsafe Native Messaging directory: ${current}`);
    }
  }
}

function readOwned(path: string): Buffer | undefined {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat) return;
  if (!stat.isFile() || stat.nlink !== 1 || (process.getuid && stat.uid !== process.getuid())) {
    throw new Error(`Unsafe Native Messaging file: ${path}`);
  }
  return readFileSync(path);
}

const digest = (content: Buffer) => createHash("sha256").update(content).digest("hex");
const json = (value: unknown) => Buffer.from(JSON.stringify(value, null, 2) + "\n");

interface Receipt {
  name: string;
  browser: Browser;
  extensionId: string;
  hashes: string[];
}

function parseReceipt(data: Buffer, browser: Browser): Receipt {
  const receipt: Receipt = JSON.parse(data.toString());
  if (receipt?.name !== hostName(browser) || receipt.browser !== browser || typeof receipt.extensionId !== "string" ||
      !Array.isArray(receipt.hashes) || receipt.hashes.length !== 3 ||
      !receipt.hashes.every(hash => typeof hash === "string" && /^[a-f0-9]{64}$/.test(hash))) {
    throw new Error("Unrecognized Workbench installation.");
  }
  trustedId(browser, receipt.extensionId);
  return receipt;
}

function nativeManifest(browser: Browser, id: string, executable: string) {
  return json({
    name: hostName(browser), description: "Lightstreamer Workbench", type: "stdio", path: executable,
    ...(browser === "firefox" ? { allowed_extensions: [id] } : { allowed_origins: [`chrome-extension://${id}/`] })
  });
}

/** Inspect the same files used by setup. Never execute the installed program. */
export function inspectInstallation(browser: Browser, cliPath: string) {
  const dir = installDir(browser);
  const checks = {
    installation: "unverified", registration: "not-checked",
    extensionId: null as string | null, matchesBuild: null as boolean | null
  };
  try {
    checkDirectory(dir, false, true);
    const receipt = readOwned(join(dir, "install.json"));
    if (!receipt) return { ...checks, installation: "missing" };
    const { extensionId, hashes } = parseReceipt(receipt, browser);
    checks.extensionId = extensionId;
    const cli = join(dir, "cli.mjs");
    const executable = join(dir, platform() === "win32" ? "native-host.bat" : "native-host");
    const installed = readOwned(cli);
    const script = readOwned(executable);
    if (!installed || !script) return { ...checks, installation: "incomplete" };
    if (digest(installed) !== hashes[0] || digest(script) !== hashes[1]) return { ...checks, installation: "changed" };
    checks.matchesBuild = installed.equals(readFileSync(cliPath));
    if (!script.equals(Buffer.from(launcher(browser, cli)))) return { ...checks, installation: "different-launcher" };
    if (platform() !== "win32" && !(lstatSync(executable).mode & 0o100)) return { ...checks, installation: "not-executable" };
    checks.installation = "verified";
    checks.registration = "unverified";
    const manifest = manifestPath(browser);
    checkDirectory(dirname(manifest), false, false);
    const contents = readOwned(manifest);
    if (!contents) return { ...checks, registration: "missing" };
    if (digest(contents) !== hashes[2] || !contents.equals(nativeManifest(browser, extensionId, executable))) {
      return { ...checks, registration: "changed" };
    }
    if (platform() === "win32") {
      const registration = windowsRegistration(browser, "doctor", manifest).toString().trim();
      if (registration === "missing" || registration === "changed") return { ...checks, registration };
      if (registration !== "verified") return checks;
    }
    checks.registration = "verified";
  } catch { /* Report the failing stage without disclosing paths or registry output. */ }
  return checks;
}

export function verifyNativeCaller(browser: string, argv: string[]): void {
  checkBrowser(browser);
  const dir = installDir(browser);
  checkDirectory(dir, false, true);
  const data = readOwned(join(dir, "install.json"));
  if (!data) throw new Error("Run Workbench setup first.");
  const { extensionId, hashes } = parseReceipt(data, browser);
  const path = manifestPath(browser);
  checkDirectory(dirname(path), false, false);
  const manifest = readOwned(path);
  if (!manifest || digest(manifest) !== hashes[2]) throw new Error("Native Messaging registration changed.");
  if (browser === "firefox") {
    if (argv.length === 2 && argv[0] === path && argv[1] === extensionId) return;
  } else if (argv[0] === `chrome-extension://${extensionId}/`) {
    if (platform() === "win32" ? argv.length === 2 && /^--parent-window=\d+$/.test(argv[1]) : argv.length === 1) return;
  }
  throw new Error("Unexpected Native Messaging caller.");
}

// Publish a replacement atomically. A new install never overwrites an existing file.
function publish(path: string, contents: Buffer, mode: number, replace: boolean): void {
  const target = replace ? `${path}.${randomUUID()}.tmp` : path;
  writeFileSync(target, contents, { mode, flag: "wx" });
  if (replace) {
    try { renameSync(target, path); }
    catch (error) { unlinkSync(target); throw error; }
  }
}

export async function setup(
  command: "setup" | "uninstall", browser: Browser, extensionId: string | undefined, cliPath: string
): Promise<void> {
  if (command !== "setup" && command !== "uninstall") throw new Error("Unknown registration command.");
  const dir = installDir(browser);
  const host = hostName(browser);
  const manifest = manifestPath(browser);
  const cli = join(dir, "cli.mjs");
  const executable = join(dir, platform() === "win32" ? "native-host.bat" : "native-host");
  const receipt = join(dir, "install.json");
  const paths = [cli, executable, manifest, receipt];
  const modes = [0o600, 0o700, 0o600, 0o600];
  const installing = command === "setup";
  const id = installing ? trustedId(browser, extensionId) : undefined;
  checkDirectory(dir, false, true);
  const previous = readOwned(receipt);
  if (!installing && !previous) return;
  const installed = previous && parseReceipt(previous, browser);
  checkDirectory(dirname(manifest), false, false);
  const old = [readOwned(cli), readOwned(executable), readOwned(manifest), previous];
  // The receipt records ownership so upgrades and uninstall leave changed
  // files, unrelated data and active IPC endpoints alone.
  for (let i = 0; i < 3; ++i) {
    const bytes = old[i];
    if (bytes && digest(bytes) !== installed?.hashes[i]) {
      throw new Error(`Refusing to replace an unrelated or modified file: ${paths[i]}`);
    }
  }
  if (!installing) {
    if (platform() === "win32") windowsRegistration(browser, command, manifest);
    paths.forEach((path, i) => { if (old[i]) unlinkSync(path); });
    try { rmdirSync(dir); } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOTEMPTY") throw error;
    }
    return;
  }

  if (!isAbsolute(cliPath)) throw new Error("Setup requires an absolute bundled CLI path.");
  const files = [readFileSync(cliPath), Buffer.from(launcher(browser, cli)), nativeManifest(browser, id!, executable)];
  files.push(json({ name: host, browser, extensionId: id, hashes: files.map(digest) }));
  checkDirectory(dir, true, true);
  checkDirectory(dirname(manifest), true, false);
  const changed: number[] = [];
  try {
    // Write the receipt before publishing the registration to the browser.
    for (const i of [0, 1, 3, 2]) {
      if (old[i]?.equals(files[i])) continue;
      publish(paths[i], files[i], modes[i], Boolean(old[i]));
      changed.push(i);
    }
    if (platform() === "win32") windowsRegistration(browser, command, manifest);
  } catch (error) {
    for (const i of changed.reverse()) {
      const bytes = old[i];
      if (bytes) publish(paths[i], bytes, modes[i], true);
      else unlinkSync(paths[i]);
    }
    throw error;
  }
  console.log(JSON.stringify({ mcpServers: {
    [`lightstreamer-workbench-${browser}`]: { command: process.execPath, args: [cli, "mcp", "--browser", browser] }
  } }, null, 2));
}
