import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

export function testHome(profile) {
  return { HOME: profile, CFFIXED_USER_HOME: profile, XDG_CONFIG_HOME: join(profile, ".config") };
}

export function verifyTestDoctor(profile, browser) {
  const output = execFileSync(process.execPath, [resolve("agent/dist/cli.mjs"), "doctor", "--browser", browser],
    { env: { ...process.env, ...testHome(profile) }, encoding: "utf8", timeout: 15000 });
  const result = JSON.parse(output);
  assert.equal(result.ok, true);
  assert.equal(result.compatibility, "matched");
  assert.equal(result.authorizedTabs, 1);
  assert.equal(result.commandReadVersion, 2);
  assert.ok(!output.includes("127.0.0.1"), "Diagnostics must not expose page origins.");
  console.log("Companion doctor verified one authorized tab without starting a session.");
}

// Exercise the same standalone CLI, user setup and emitted stdio configuration
// as a desktop MCP client. Never modify the operator's registry or profile.
export async function testMcpClient(profile, extensionId, browser = "chrome") {
  assert.ok(["darwin", "linux"].includes(process.platform), "Use an isolated macOS or Linux home for this proof.");
  const env = testHome(profile);
  const setup = execFileSync(process.execPath, [resolve("agent/dist/cli.mjs"), "setup", "--browser", browser,
    "--extension-id", extensionId], { env: { ...process.env, ...env }, encoding: "utf8" });
  const config = JSON.parse(setup).mcpServers["lightstreamer-workbench-" + browser];
  if (browser === "chrome") {
    const product = process.platform === "darwin" ? "Library/Application Support/Google/Chrome" : ".config/google-chrome";
    const file = "com.lightstreamer.workbench.json";
    // Chrome for Testing can look up the manifest relative to its product
    // directory or the explicit user-data-dir, depending on platform.
    for (const base of [profile, join(profile, product + (process.platform === "darwin" ? " for Testing" : "-for-testing"))]) {
      const hosts = join(base, "NativeMessagingHosts");
      await mkdir(hosts, { recursive: true });
      await copyFile(join(profile, product, "NativeMessagingHosts", file), join(hosts, file));
    }
  }
  const client = new Client({ name: "workbench-test", version: "1" });
  await client.connect(new StdioClientTransport({ ...config, env }));
  return client;
}
