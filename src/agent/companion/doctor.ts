import metadata from "../../../agent/package.json";
import manifest from "../../../public/manifest.json";
import { COMMAND_READ_VERSION } from "../protocol";
import { installDir, inspectInstallation, type Browser } from "./setup";
import { createTransport } from "./transport";

/** Probe an already connected host. Never start Capture or expose origins in diagnostics. */
export async function doctor(browser: Browser, cliPath: string) {
  const [major, minor] = process.versions.node.split(".").map(Number);
  const report = {
    browser,
    node: process.versions.node,
    nodeSupported: major > 22 || (major === 22 && minor >= 12),
    companionVersion: metadata.version,
    ...inspectInstallation(browser, cliPath),
    connection: "not-checked",
    expected: { extensionVersion: manifest.version, commandReadVersion: COMMAND_READ_VERSION },
    extensionVersion: null as string | null,
    commandReadVersion: null as number | null,
    compatibility: "unknown",
    authorizedTabs: null as number | null
  };
  const finish = (next: string, ok = false) => ({ ok, ...report, next });
  if (!report.nodeSupported) return finish("Use Node.js 22.12.0 or later.");
  if (report.installation === "missing") return finish("Run setup for this browser under the same user account.");
  if (report.installation !== "verified") return finish("Check the local installation and the Node executable used for setup. Verify modified files before reinstalling.");
  if (report.registration !== "verified") return finish("Check the per-user Native Messaging registration and browser policy. Verify the installed extension ID.");

  const client = createTransport(installDir(browser), { pruneStale: false });
  try {
    const reply = await client.call("list_authorized_tabs", { offset: 0, limit: 1 }, AbortSignal.timeout(8000));
    report.connection = "connected";
    const { total, items, extensionVersion, commandReadVersion, error } = reply.structuredContent;
    if (reply.isError || error || !Array.isArray(items) || typeof total !== "number" ||
        !Number.isSafeInteger(total) || total < 0 || items.length !== Math.min(1, total)) {
      return finish("Could not verify authorized tabs. Check the Workbench version and reopen the toolbar popup.");
    }
    report.authorizedTabs = total;
    if (typeof extensionVersion === "string" && /^\d{1,5}(?:\.\d{1,5}){0,3}$/.test(extensionVersion)) {
      report.extensionVersion = extensionVersion;
    }
    if (typeof commandReadVersion === "number" && Number.isSafeInteger(commandReadVersion) && commandReadVersion > 0) {
      report.commandReadVersion = commandReadVersion;
    }
    if (!report.matchesBuild) return finish("The installed CLI differs from this build. Run setup with the intended companion and reconnect the MCP client.");
    if (!report.extensionVersion || !report.commandReadVersion) {
      return finish("This extension did not report version details. Check the installed build before using new tool inputs.");
    }
    if (report.extensionVersion !== report.expected.extensionVersion || report.commandReadVersion !== COMMAND_READ_VERSION) {
      report.compatibility = "different";
      return finish("Extension and companion builds differ. Verify the matching versions and feature support.");
    }
    report.compatibility = "matched";
    return finish(total ? "Connection verified. Match the intended tab and origin in your MCP client."
      : "No authorized tabs are open. Open the application in a regular tab and check its toolbar permission.", true);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.startsWith("ACCESS_REVOKED: No connected Workbench host.")) {
      report.connection = "no-host";
      return finish("Open the Workbench toolbar in the intended browser. Check website access, the extension ID and Native Messaging policy.");
    }
    if (message.startsWith("ACCESS_REVOKED: Multiple Workbench profiles")) {
      report.connection = "multiple-profiles";
      return finish("Use one connected browser profile at a time.");
    }
    report.connection = "unverified";
    return finish("Could not verify a browser response. Check the active profile and reopen the Workbench toolbar.");
  } finally {
    client.close();
  }
}
