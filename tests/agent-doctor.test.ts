// @vitest-environment node
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { build } from "esbuild";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { doctor } from "../src/agent/companion/doctor";
import { installDir, setup } from "../src/agent/companion/setup";
import { agentToolResult } from "../src/agent/tool-result";
import { globalListResult } from "../src/agent/router";
import extension from "../public/manifest.json";

const machine = vi.hoisted(() => ({ home: "", platform: process.platform, registry: vi.fn() }));
vi.mock("node:os", async original => ({ ...await original<typeof import("node:os")>(),
  homedir: () => machine.home, platform: () => machine.platform }));
vi.mock("node:child_process", async original => ({ ...await original<typeof import("node:child_process")>(),
  execFileSync: machine.registry }));

let bundle: string;
let cli: string;
const hosts: ChildProcessWithoutNullStreams[] = [];
const extensionId = "a".repeat(32);
beforeAll(async () => {
  const result = await build({
    entryPoints: [resolve(import.meta.dirname, "../src/agent/companion/cli.ts")],
    banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
    bundle: true, platform: "node", format: "esm", write: false
  });
  bundle = result.outputFiles[0].text;
});
beforeEach(() => {
  machine.home = mkdtempSync(join(tmpdir(), "lsew-doctor-"));
  machine.platform = process.platform;
  machine.registry.mockReset();
  cli = join(machine.home, "cli.mjs");
  writeFileSync(cli, bundle);
  vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(async () => {
  for (const proc of hosts.splice(0)) {
    if (proc.exitCode !== null) continue;
    const exited = once(proc, "exit");
    proc.stdin.end();
    await exited;
  }
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  rmSync(machine.home, { recursive: true, force: true });
});

function launch(command: string, ...args: string[]) {
  return spawn(process.execPath, [cli, command, "--browser", "edge", ...args], {
    env: { ...process.env, HOME: machine.home, USERPROFILE: machine.home }, stdio: "pipe"
  });
}

async function check() {
  const proc = launch("doctor");
  let json = "", errors = "";
  proc.stdout.on("data", data => { json += data; });
  proc.stderr.on("data", data => { errors += data; });
  const [code] = await once(proc, "close");
  expect(json, errors).not.toContain("private.example");
  expect(json).not.toContain(machine.home);
  const report = JSON.parse(json);
  expect(code).toBe(report.ok ? 0 : 1);
  return report;
}

async function host() {
  const proc = launch("native", `chrome-extension://${extensionId}/`, ...(process.platform === "win32" ? ["--parent-window=0"] : []));
  hosts.push(proc);
  let bytes = Buffer.alloc(0);
  const packets: Record<string, unknown>[] = [];
  proc.stdout.on("data", data => {
    bytes = Buffer.concat([bytes, data]);
    while (bytes.length >= 4) {
      const length = new Uint32Array(Uint8Array.from(bytes.subarray(0, 4)).buffer)[0];
      if (bytes.length < 4 + length) return;
      packets.push(JSON.parse(bytes.subarray(4, 4 + length).toString()));
      bytes = bytes.subarray(4 + length);
    }
  });
  await expect.poll(() => packets.shift()?.type).toBe("ready");
  return {
    packets,
    async answer(value: unknown) {
      await expect.poll(() => packets.length).toBe(1);
      const request = packets.shift()!;
      expect(request).toMatchObject({ type: "call", name: "list_authorized_tabs", args: { offset: 0, limit: 1 } });
      const body = Buffer.from(JSON.stringify({ type: "result", id: request.id, reply: agentToolResult(value) }));
      proc.stdin.write(Buffer.concat([Buffer.from(new Uint32Array([body.length]).buffer), body]));
    }
  };
}

describe("read-only companion doctor", () => {
  it("never opens the Windows registry for writes or echoes registry output", async () => {
    machine.platform = "win32";
    vi.stubEnv("SystemRoot", machine.home);
    await setup("setup", "edge", extensionId, cli);
    machine.registry.mockReturnValue(Buffer.from("missing\r\n"));
    expect(await doctor("edge", cli)).toMatchObject({ registration: "missing", connection: "not-checked", ok: false });
    const [, params, options] = machine.registry.mock.calls[1];
    expect(options.env.LSEW_NATIVE_ACTION).toBe("doctor");
    expect(params[3]).toContain("OpenSubKey($name, $false)");
    expect(params[3]).not.toMatch(/DeleteValue|CreateSubKey|SetValue/);
    machine.registry.mockReturnValue(Buffer.from("private.example"));
    expect(JSON.stringify(await doctor("edge", cli))).not.toContain("private.example");
  });

  // The child process has a temporary HOME. On Windows a HOME override
  // cannot isolate HKCU, so only the mocked registry test runs there.
  describe.skipIf(process.platform === "win32")("isolated CLI and local host", () => {
    it("does not install, remove stale IPC markers or repair modified files", async () => {
      expect(await check()).toMatchObject({ installation: "missing", ok: false });
      expect(existsSync(installDir("edge"))).toBe(false);
      await setup("setup", "edge", extensionId, cli);
      const dir = installDir("edge");
      const marker = join(dir, `native-${"1".repeat(24)}.ipc`);
      writeFileSync(marker, "2".repeat(64), { mode: 0o600 });
      const snapshot = () => readdirSync(dir).map(file => [file, createHash("sha256").update(readFileSync(join(dir, file))).digest("hex")]);
      const before = snapshot();
      expect(await check()).toMatchObject({ installation: "verified", registration: "verified", matchesBuild: true, connection: "no-host", ok: false });
      expect(snapshot()).toEqual(before);
      expect(readFileSync(marker, "utf8")).toBe("2".repeat(64));
      writeFileSync(join(dir, "native-host"), "private.example");
      expect(await check()).toMatchObject({ installation: "changed", connection: "not-checked" });
      expect(readFileSync(join(dir, "native-host"), "utf8")).toBe("private.example");
    });

    it("performs a single bounded tab discovery and detects older builds without showing URLs", async () => {
      await setup("setup", "edge", extensionId, cli);
      const browser = await host();
      const tabs = [{ tabId: 1, origin: "https://private.example" }, { tabId: 7, origin: "https://private.example" }];
      const page = globalListResult("list_authorized_tabs", tabs, { offset: 0, limit: 1 }, extension.version);
      expect(globalListResult("list_authorized_tabs", tabs, {}, extension.version)).toEqual(tabs);
      for (const [value, expected] of [
        [page, { ok: true, compatibility: "matched", authorizedTabs: 2, commandReadVersion: 2 }],
        [{ ...page, items: [], total: 0 }, { ok: true, authorizedTabs: 0 }],
        [{ ...page, commandReadVersion: 1 }, { ok: false, compatibility: "different" }],
        [{ items: [tabs[0]], total: 2 }, { ok: false, compatibility: "unknown", extensionVersion: null }]
      ] as const) {
        const report = check();
        await browser.answer(value);
        expect(await report).toMatchObject({ connection: "connected", ...expected });
        expect(browser.packets).toEqual([]);
      }
      const other = await host();
      expect(await check()).toMatchObject({ connection: "multiple-profiles", ok: false, authorizedTabs: null });
      expect(browser.packets).toEqual([]);
      expect(other.packets).toEqual([]);
    }, 15000);
  });
});
