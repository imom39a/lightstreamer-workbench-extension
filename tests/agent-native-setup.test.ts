// @vitest-environment node
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installDir, setup, verifyNativeCaller } from "../src/agent/companion/setup";

const machine = vi.hoisted(() => ({
  home: "", platform: "linux", registry: vi.fn()
}));
vi.mock("node:os", async importOriginal => ({
  ...await importOriginal<typeof import("node:os")>(),
  homedir: () => machine.home,
  platform: () => machine.platform
}));
vi.mock("node:child_process", async importOriginal => ({
  ...await importOriginal<typeof import("node:child_process")>(),
  execFileSync: machine.registry
}));

const host = "com.lightstreamer.workbench";
const storeId = "kfpgbhfphbhkebglopimjhfnnmbifocf";
const edgeId = "abcdefghiabcdefghiabcdefghiaaaaa";
const firefoxId = "lightstreamer-workbench@imom39a";
const origin = (id: string) => `chrome-extension://${id}/`;
const source = "console.log(JSON.stringify(process.argv.slice(2)))";
let cli: string;
let output: string;

beforeEach(() => {
  machine.home = mkdtempSync(join(tmpdir(), "Workbench's test $()-"));
  machine.platform = "linux";
  machine.registry.mockReset();
  cli = join(machine.home, "source cli.mjs");
  writeFileSync(cli, source);
  expect(installDir("edge")).toBe(join(machine.home, ".lightstreamer-workbench", "edge"));
  output = "";
  vi.spyOn(console, "log").mockImplementation(value => { output = value; });
});

afterEach(() => {
  vi.restoreAllMocks();
  rmSync(machine.home, { recursive: true, force: true });
});

describe("per-user Native Messaging registration", () => {
  it.each([
    ["linux", "chrome", ".config/google-chrome/NativeMessagingHosts"],
    ["linux", "edge", ".config/microsoft-edge/NativeMessagingHosts"],
    ["linux", "firefox", ".mozilla/native-messaging-hosts"],
    ["darwin", "chrome", "Library/Application Support/Google/Chrome/NativeMessagingHosts"],
    ["darwin", "edge", "Library/Application Support/Microsoft Edge/NativeMessagingHosts"],
    ["darwin", "firefox", "Library/Application Support/Mozilla/NativeMessagingHosts"]
  ] as const)("registers just the intended extension on %s for %s", async (platform, browser, path) => {
    machine.platform = platform;
    const name = browser === "edge" ? host + ".edge" : host;
    const manifest = join(machine.home, path, `${name}.json`);
    const id = browser === "edge" ? edgeId : undefined;
    await setup("setup", browser, id, cli);
    const native = JSON.parse(readFileSync(manifest, "utf8"));
    const extension = browser === "firefox" ? { allowed_extensions: [firefoxId] } : { allowed_origins: [origin(id ?? storeId)] };
    expect(native).toEqual({ name, type: "stdio", description: expect.any(String), path: expect.any(String), ...extension });
    const dir = installDir(browser);
    const copy = join(dir, "cli.mjs");
    expect(dirname(native.path)).toBe(dir);
    expect(JSON.parse(output)).toEqual({ mcpServers: {
      [`lightstreamer-workbench-${browser}`]: { command: process.execPath, args: [copy, "mcp", "--browser", browser] }
    } });
    rmSync(cli);
    expect(readFileSync(copy, "utf8")).toBe(source);
    const argv = browser === "firefox" ? [manifest, firefoxId] : [origin(id ?? storeId)];
    verifyNativeCaller(browser, argv);
    if (process.platform !== "win32") {
      expect(statSync(dir).mode & 0o777).toBe(0o700);
      expect(statSync(native.path).mode & 0o777).toBe(0o700);
      expect(statSync(copy).mode & 0o777).toBe(0o600);
      const launched = spawnSync(native.path, argv, { encoding: "utf8" });
      expect(launched.status, launched.stderr).toBe(0);
      expect(JSON.parse(launched.stdout)).toEqual(["native", "--browser", browser, ...argv]);
    }
    expect(() => verifyNativeCaller(browser, [])).toThrow();
    expect(() => verifyNativeCaller(browser, [...argv, "unexpected"])).toThrow();
    expect(() => verifyNativeCaller(browser, ["another", ...argv.slice(1)])).toThrow();
    expect(() => verifyNativeCaller(browser, [argv[0], "another"])).toThrow();
    const unrelated = join(dir, "keep");
    writeFileSync(unrelated, "local");
    await setup("uninstall", browser, undefined, cli);
    expect(existsSync(manifest)).toBe(false);
    expect(existsSync(copy)).toBe(false);
    expect(existsSync(native.path)).toBe(false);
    expect(readFileSync(unrelated, "utf8")).toBe("local");
    expect(() => verifyNativeCaller(browser, argv)).toThrow();
    await setup("uninstall", browser, undefined, cli);
  });

  it("rejects invalid and missing extension IDs before touching registration", async () => {
    await expect(setup("setup", "edge", undefined, cli)).rejects.toThrow();
    await expect(setup("setup", "firefox", edgeId, cli)).rejects.toThrow();
    await expect(setup("setup", "chrome", storeId + "/", cli)).rejects.toThrow();
    await expect(setup("setup", "chrome", "z".repeat(32), cli)).rejects.toThrow();
    expect(() => installDir("../chrome")).toThrow();
    expect(existsSync(join(machine.home, ".lightstreamer-workbench"))).toBe(false);
  });

  it("upgrades owned installs, invalidates prior origins and preserves other browsers", async () => {
    await setup("setup", "chrome", undefined, cli);
    await setup("setup", "edge", edgeId, cli);
    writeFileSync(cli, "updated");
    await setup("setup", "chrome", edgeId, cli);
    expect(readFileSync(join(installDir("chrome"), "cli.mjs"), "utf8")).toBe("updated");
    verifyNativeCaller("chrome", [origin(edgeId)]);
    expect(() => verifyNativeCaller("chrome", [origin(storeId)])).toThrow();
    await setup("uninstall", "chrome", undefined, cli);
    verifyNativeCaller("edge", [origin(edgeId)]);
  });

  it("preserves unrelated manifests and replaced installation files", async () => {
    const name = host;
    const manifest = join(machine.home, ".config/google-chrome/NativeMessagingHosts", `${name}.json`);
    mkdirSync(dirname(manifest), { recursive: true });
    writeFileSync(manifest, JSON.stringify({ name, path: "/another/host" }));
    await expect(setup("setup", "chrome", undefined, cli)).rejects.toThrow();
    await setup("uninstall", "chrome", undefined, cli);
    expect(JSON.parse(readFileSync(manifest, "utf8")).path).toBe("/another/host");
    rmSync(manifest);
    await setup("setup", "chrome", undefined, cli);
    const registration = readFileSync(manifest);
    writeFileSync(manifest, JSON.stringify({ name, path: "/changed/path" }));
    expect(() => verifyNativeCaller("chrome", [origin(storeId)])).toThrow();
    await expect(setup("uninstall", "chrome", undefined, cli)).rejects.toThrow();
    writeFileSync(manifest, registration);
    const copy = join(installDir("chrome"), "cli.mjs");
    writeFileSync(copy, "unrelated");
    await expect(setup("setup", "chrome", undefined, cli)).rejects.toThrow();
    await expect(setup("uninstall", "chrome", undefined, cli)).rejects.toThrow();
    expect(readFileSync(copy, "utf8")).toBe("unrelated");
  });

  it.skipIf(process.platform === "win32")("refuses symbolic links to files and private directories", async () => {
    const base = join(machine.home, ".lightstreamer-workbench");
    symlinkSync(machine.home, base, "dir");
    await expect(setup("setup", "chrome", undefined, cli)).rejects.toThrow();
    rmSync(base);
    await setup("setup", "chrome", undefined, cli);
    const copy = join(installDir("chrome"), "cli.mjs");
    rmSync(copy);
    symlinkSync(cli, copy);
    await expect(setup("uninstall", "chrome", undefined, cli)).rejects.toThrow();
    expect(readFileSync(cli, "utf8")).toBe(source);
  });
});

describe("Windows Native Messaging setup", () => {
  const windows = process.env.SystemRoot;
  beforeEach(() => {
    machine.platform = "win32";
    // Never access a real registry, even if a mock fails on Windows CI.
    vi.stubEnv("SystemRoot", machine.home);
  });
  afterEach(() => { vi.unstubAllEnvs(); });

  it.each([
    ["edge", "Microsoft\\Edge", edgeId],
    ["chrome", "Google\\Chrome", storeId],
    ["firefox", "Mozilla", firefoxId]
  ] as const)("uses the %s per-user registry and a quoted native launcher", async (browser, vendor, id) => {
    await setup("setup", browser, id, cli);
    const name = browser === "edge" ? host + ".edge" : host;
    const manifest = join(installDir(browser), `${name}.json`);
    const executable = JSON.parse(readFileSync(manifest, "utf8")).path;
    expect(executable).toBe(join(installDir(browser), "native-host.bat"));
    const launcher = readFileSync(executable, "utf8");
    expect(launcher).toContain(`"%~dp0cli.mjs" native --browser ${browser} "%~1"`);
    expect(launcher).not.toContain("%*");
    const [powershell, params, options] = machine.registry.mock.calls[0];
    expect(powershell).toBe(join(machine.home, "System32/WindowsPowerShell/v1.0/powershell.exe"));
    expect(params).toEqual(["-NoProfile", "-NonInteractive", "-Command", expect.stringContaining("::CurrentUser")]);
    expect(params[3]).not.toContain(machine.home);
    expect(options.env).toMatchObject({
      LSEW_NATIVE_ACTION: "setup",
      LSEW_NATIVE_KEY: `Software\\${vendor}\\NativeMessagingHosts\\${name}`,
      LSEW_NATIVE_PATH: manifest
    });

    const args = browser === "firefox" ? [manifest, id] : [origin(id), "--parent-window=0"];
    if (process.platform === "win32" && windows) {
      // Exercise real cmd.exe quoting, including the unquoted parent-window
      // switch. The registration command remains mocked even on Windows CI.
      const result = spawnSync(join(windows, "System32/cmd.exe"),
        ["/d", "/s", "/c", `""${executable}" "${args[0]}" ${args[1]}"`],
        { windowsVerbatimArguments: true, encoding: "utf8", env: { ...process.env, SystemRoot: windows } });
      expect(result.status, result.stderr).toBe(0);
      expect(JSON.parse(result.stdout)).toEqual(["native", "--browser", browser, ...args]);
    }
    verifyNativeCaller(browser, args);
    expect(() => verifyNativeCaller(browser, [args[0], "unexpected"])).toThrow();
    expect(() => verifyNativeCaller(browser, [args[0], args[1], "unexpected"])).toThrow();
    expect(() => verifyNativeCaller(browser, [args[0] + "invalid", args[1]])).toThrow();
    await setup("uninstall", browser, undefined, cli);
    expect(machine.registry.mock.calls[1][2].env.LSEW_NATIVE_ACTION).toBe("uninstall");
    expect(existsSync(manifest)).toBe(false);
    expect(existsSync(executable)).toBe(false);
  });

  it("restores the previous install when Windows refuses a registry change", async () => {
    await setup("setup", "edge", edgeId, cli);
    const copy = join(installDir("edge"), "cli.mjs");
    machine.registry.mockImplementation(() => { throw new Error("registry conflict"); });
    writeFileSync(cli, "changed");
    await expect(setup("setup", "edge", storeId, cli)).rejects.toThrow("registry conflict");
    await expect(setup("uninstall", "edge", undefined, cli)).rejects.toThrow("registry conflict");
    expect(readFileSync(copy, "utf8")).toBe(source);
    verifyNativeCaller("edge", [origin(edgeId), "--parent-window=0"]);
    await expect(setup("setup", "chrome", undefined, cli)).rejects.toThrow("registry conflict");
    expect(existsSync(join(installDir("chrome"), "cli.mjs"))).toBe(false);
  });
});
