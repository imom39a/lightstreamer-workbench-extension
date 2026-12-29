// Verify the packed CLI in a disposable Unix home without using a real browser profile.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

assert.notEqual(process.platform, "win32", "This check requires an isolated Unix home");
const archive = resolve(process.argv[2]);
const { name, version } = JSON.parse(readFileSync(new URL("../agent/package.json", import.meta.url), "utf8"));
const cwd = mkdtempSync(join(tmpdir(), "workbench-standalone-"));
const env = { HOME: cwd, CFFIXED_USER_HOME: cwd, PATH: process.env.PATH };
const client = new Client({ name: "package-check", version: "1" });
const cli = (...args) => execFileSync(join(cwd, "node_modules/.bin", name), args, { cwd, env, encoding: "utf8" });

try {
  execFileSync("npm", ["install", "--prefix", cwd, "--ignore-scripts", "--no-audit", "--no-fund", "--offline", archive], { cwd, env });
  const setup = JSON.parse(cli("setup", "--browser", "chrome"));
  const config = setup.mcpServers["lightstreamer-workbench-chrome"];
  assert.equal(config.command, process.execPath);
  await client.connect(new StdioClientTransport({ ...config, env, cwd }));
  assert.equal(client.getServerVersion().version, version);
  assert.match(client.getInstructions(), /list_authorized_tabs/);
  const { tools } = await client.listTools();
  for (const tool of ["list_authorized_tabs", "start_session", "get_status", "query_evidence", "execute_local_injection", "stop_session"]) {
    assert.ok(tools.some(entry => entry.name === tool), `Missing ${tool}`);
  }
  const result = await client.callTool({ name: "list_authorized_tabs", arguments: {} });
  const content = /** @type {{error?: {code?: string}}} */ (result.structuredContent);
  assert.equal(content?.error?.code, "ACCESS_REVOKED");
  await client.close();
  cli("uninstall", "--browser", "chrome");
  console.log(`Verified ${name}@${version}, ${tools.length} tools, denial without a grant and removal`);
} finally {
  await client.close();
  rmSync(cwd, { recursive: true, force: true });
}
