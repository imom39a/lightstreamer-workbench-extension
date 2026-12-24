import { prepareChromeTestInput } from "./browser-test-input.mjs";
import { build } from "esbuild";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

// Keep this headless proof independent of the developer's unpacked extension.
const input = await prepareChromeTestInput({ rootDir: process.cwd() });
const directory = input.needsBuild ? resolve(".scratch/site-chrome") : input.extensionDir;
const output = resolve("test-results/chrome-site-agent/proof.mjs");
const env = { ...input.environment, LSEW_EXTENSION_DIR: directory };
function run(args) {
  const result = spawnSync(process.execPath, args, { stdio: "inherit", env });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Chrome site proof exited ${result.status ?? result.signal}.`);
}
try {
  if (input.needsBuild) run(["scripts/build-extension.mjs", "--outDir", directory]);
  await mkdir(resolve("test-results/chrome-site-agent"), { recursive: true });
  await build({ entryPoints: ["tests/chrome-site-agent.browser.ts"], outfile: output,
    bundle: true, platform: "node", format: "esm", packages: "external" });
  run([output, ...process.argv.slice(2)]);
} finally {
  await input.dispose();
}
