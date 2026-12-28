// @vitest-environment node
import { spawn } from "node:child_process";
import { once } from "node:events";
import { chmod, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { build } from "esbuild";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTransport } from "../src/agent/companion/transport";
import { agentToolResult } from "../src/agent/tool-result";

let directory: string;
let native: string;
const cleanups: Array<() => void> = [];

beforeAll(async () => {
  const source = resolve(import.meta.dirname, "../src/agent/companion/transport.ts");
  const bundle = await build({
    stdin: {
      contents: `
        import { runNative } from ${JSON.stringify(source)};
        import { accessSync } from "node:fs";
        await runNative(process.argv[2], () => accessSync(process.argv[3]));
      `,
      resolveDir: import.meta.dirname
    },
    bundle: true, platform: "node", format: "esm", write: false, minify: true
  });
  native = bundle.outputFiles[0].text;
});

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "lsew-ipc-"));
  await writeFile(join(directory, "native.mjs"), native);
  await writeFile(join(directory, "install.json"), "{}");
});
afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  await rm(directory, { force: true, recursive: true, maxRetries: 4 });
});

function transport() {
  const client = createTransport(directory);
  cleanups.push(client.close);
  return client;
}

const markers = async () => (await readdir(directory)).filter(name => name.endsWith(".ipc"));

async function browser() {
  const previous = (await markers()).length;
  const proc = spawn(process.execPath, [join(directory, "native.mjs"), directory, join(directory, "install.json")], { stdio: "pipe" });
  cleanups.push(() => { if (proc.exitCode === null) proc.kill(); });
  let bytes = Buffer.alloc(0);
  let errors = "";
  proc.stderr.on("data", value => { errors += value; });
  proc.stdout.on("data", value => { bytes = Buffer.concat([bytes, value]); });
  await expect.poll(async () => {
    if (proc.exitCode !== null) throw new Error(errors);
    return (await markers()).length;
  }, { timeout: 3000 }).toBe(previous + 1);
  const frameLength = () => new Uint32Array(Uint8Array.from(bytes.subarray(0, 4)).buffer)[0];
  const host = {
    proc,
    remainingBytes: () => bytes.length,
    async next() {
      await expect.poll(() => bytes.length >= 4 && bytes.length >= 4 + frameLength(),
        { timeout: 3000, interval: 10 }).toBe(true);
      const length = frameLength();
      const value = JSON.parse(bytes.subarray(4, 4 + length).toString());
      bytes = bytes.subarray(4 + length);
      return value;
    },
    reply(id: string, value: unknown) {
      const body = Buffer.from(JSON.stringify({ type: "result", id, reply: agentToolResult(value) }));
      const frame = Buffer.concat([Buffer.from(new Uint32Array([body.length]).buffer), body]);
      proc.stdin.write(frame.subarray(0, 2));
      proc.stdin.write(frame.subarray(2));
    },
    async stop() {
      const exited = once(proc, "exit");
      proc.stdin.end();
      expect((await exited)[0], errors).toBe(0);
    }
  };
  expect(await host.next()).toEqual({ type: "ready" });
  return host;
}

describe("native messaging transport", () => {
  it("routes concurrent replies by ID across fragmented and coalesced native frames", async () => {
    const host = await browser();
    const client = transport();
    const { signal } = new AbortController();
    const a = client.call("wait_for_evidence", { text: "Test 😀" }, signal);
    const b = client.call("get_status", {}, signal);
    const requests = [await host.next(), await host.next()];
    expect(requests.find(r => r.name === "wait_for_evidence")).toMatchObject({ type: "call", args: { text: "Test 😀" } });
    for (const request of requests.reverse()) host.reply(request.id, { from: request.name });
    expect(await a).toEqual(agentToolResult({ from: "wait_for_evidence" }));
    expect(await b).toEqual(agentToolResult({ from: "get_status" }));
    await host.stop();
  });

  it("cancels only its own call and ignores a late reply", async () => {
    const host = await browser();
    const client = transport();
    const abort = new AbortController();
    const first = client.call("wait_for_evidence", {}, abort.signal);
    const { id } = await host.next();
    abort.abort();
    await expect(first).rejects.toThrow(/cancel/i);
    expect(await host.next()).toEqual({ type: "cancel", id });
    host.reply(id, { late: true });
    const next = client.call("list_sessions", {}, new AbortController().signal);
    host.reply((await host.next()).id, []);
    expect(await next).toEqual(agentToolResult([]));
    await host.stop();
  });

  it("rejects ambiguous profiles and does not retry delivery after a disconnect", async () => {
    const client = transport();
    const { signal } = new AbortController();
    await expect(client.call("list_authorized_tabs", {}, signal)).rejects.toThrow(/Workbench/i);
    const first = await browser();
    const other = await browser();
    await expect(client.call("list_authorized_tabs", {}, signal)).rejects.toThrow(/multiple/i);
    await other.stop();
    const result = client.call("execute_local_injection", {}, signal);
    expect((await first.next()).name).toBe("execute_local_injection");
    const unknown = expect(result).rejects.toThrow(/DELIVERY_UNKNOWN/);
    await first.stop();
    await unknown;
    const replacement = await browser();
    await expect(client.call("get_status", {}, signal)).rejects.toThrow(/reconnect/i);
    const fresh = client.call("list_authorized_tabs", {}, signal);
    const request = await replacement.next();
    expect(request.name).toBe("list_authorized_tabs");
    replacement.reply(request.id, []);
    await fresh;
    const rebound = client.call("list_sessions", {}, signal);
    replacement.reply((await replacement.next()).id, []);
    expect(await rebound).toEqual(agentToolResult([]));
    await replacement.stop();
  });

  it("rejects oversized requests without sending them and cancels outstanding work on close", async () => {
    const host = await browser();
    const client = transport();
    const { signal } = new AbortController();
    await expect(client.call("prepare_local_injection", { text: "😀".repeat(262144) }, signal)).rejects.toThrow(/1 MiB/);
    const result = client.call("wait_for_evidence", {}, signal);
    const request = await host.next();
    expect(request.name).toBe("wait_for_evidence");
    client.close();
    await expect(result).rejects.toThrow();
    expect(await host.next()).toEqual({ type: "cancel", id: request.id });
    await host.stop();
  });

  it.skipIf(process.platform === "win32")("refuses a directory shared with other users", async () => {
    await chmod(directory, 0o755);
    await expect(transport().call("list_sessions", {}, new AbortController().signal)).rejects.toThrow(/private/i);
  });

  it("rejects an incorrect registry key before sending anything to the browser and reaps a crashed host", async () => {
    const host = await browser();
    const client = transport();
    const { signal } = new AbortController();
    const [name] = await markers();
    const path = join(directory, name);
    const key = await readFile(path);
    await writeFile(path, "0".repeat(64));
    await expect(client.call("start_session", {}, signal)).rejects.toThrow(/verify/);
    await writeFile(path, key);
    const result = client.call("list_sessions", {}, signal);
    const request = await host.next();
    expect(request.name).toBe("list_sessions");
    host.reply(request.id, []);
    await result;
    const exited = once(host.proc, "exit");
    host.proc.kill("SIGKILL");
    await exited;
    await expect(client.call("list_sessions", {}, signal)).rejects.toThrow(/no connected/i);
    expect(await markers()).toEqual([]);
  });

  it("terminates a native connection on an oversized frame header", async () => {
    const host = await browser();
    const exited = once(host.proc, "exit");
    host.proc.stdin.write(Buffer.from(new Uint32Array([0xffffffff]).buffer));
    await exited;
    expect(await markers()).toEqual([]);
  });

  it("retires a connected host before dispatch when its caller is no longer registered", async () => {
    const host = await browser();
    const client = transport();
    const { signal } = new AbortController();
    const first = client.call("list_sessions", {}, signal);
    host.reply((await host.next()).id, []);
    await first;
    await rm(join(directory, "install.json"));
    const exited = once(host.proc, "close");
    await expect(client.call("execute_local_injection", {}, AbortSignal.timeout(1000))).rejects.toThrow(/ACCESS_REVOKED/);
    await exited;
    expect(host.remainingBytes()).toBe(0);
    expect(await markers()).toEqual([]);
  });
});
