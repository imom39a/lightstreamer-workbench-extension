#!/usr/bin/env node
import { fileURLToPath } from "node:url";
import { doctor } from "./doctor";
import { runMcp } from "./mcp";
import { installDir, setup, verifyNativeCaller } from "./setup";
import { runNative } from "./transport";

const usage = "Usage: lightstreamer-workbench-agent <setup|doctor|uninstall|mcp> --browser <chrome|edge|firefox> [--extension-id <id>]";
async function main() {
  const [command, flag, browser, ...args] = process.argv.slice(2);
  if (command === "--help") return console.log(usage);
  if (flag !== "--browser" || (browser !== "chrome" && browser !== "edge" && browser !== "firefox")) throw new Error(usage);
  if (command === "native") {
    const validateCaller = () => verifyNativeCaller(browser, args);
    validateCaller();
    return runNative(installDir(browser), validateCaller);
  }
  if (args.length && !(command === "setup" && args.length === 2 && args[0] === "--extension-id" && args[1])) {
    throw new Error(usage);
  }
  if (command === "setup" || command === "uninstall") {
    return setup(command, browser, args[1], fileURLToPath(import.meta.url));
  }
  if (command === "doctor") {
    const report = await doctor(browser, fileURLToPath(import.meta.url));
    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) process.exitCode = 1;
    return;
  }
  if (command === "mcp") return runMcp(installDir(browser));
  throw new Error(usage);
}

main().catch(error => {
  // stdout carries either MCP, the installer's JSON, or binary browser frames.
  console.error(error instanceof Error ? error.message : "Workbench companion failed.");
  process.exitCode = 1;
});
