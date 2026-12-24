import { Browser, Cache } from "@puppeteer/browsers";
import { constants } from "node:fs";
import { access, readFile } from "node:fs/promises";
import { type ChildProcess } from "node:child_process";
import { join } from "node:path";
import WebSocket from "ws";

import { formatTargets, type BrowserTarget } from "./devtools-panel";

type CdpResponse = {
  id?: number;
  method?: string;
  params?: unknown;
  result?: unknown;
  error?: { message?: string };
};

type RuntimeEvaluation = {
  result?: { value?: unknown };
  exceptionDetails?: {
    text?: string;
    exception?: { description?: string };
  };
};

export type ExtensionManifest = {
  manifest_version?: number;
  name?: string;
  version?: string;
  devtools_page?: string;
  background?: {
    service_worker?: string;
    type?: string;
  };
  content_scripts?: unknown[];
  [key: string]: unknown;
};

export type CdpRequestClient = {
  request(method: string, params?: Record<string, unknown>): Promise<unknown>;
};

type CdpEventClient = CdpRequestClient & {
  on(method: string, listener: (params: unknown) => void): () => void;
};

type ExtensionTargetDiscoveryOptions = {
  connect(webSocketUrl: string): Promise<CdpRequestClient & { close(): void }>;
  evaluateByValue<T>(cdp: CdpRequestClient, expression: string): Promise<T>;
};

export type DebuggingEndpoint = {
  port: number;
  browserWebSocketUrl: string;
};

export async function readExtensionManifest(extensionDir: string): Promise<ExtensionManifest> {
  return JSON.parse(await readFile(join(extensionDir, "manifest.json"), "utf8")) as ExtensionManifest;
}

export class CdpClient {
  private nextId = 1;
  private readonly eventListeners = new Map<string, Set<(params: unknown) => void>>();
  private readonly pending = new Map<
    number,
    {
      resolve(value: unknown): void;
      reject(error: Error): void;
      timeout: ReturnType<typeof setTimeout>;
    }
  >();

  private constructor(private readonly socket: WebSocket) {
    socket.on("message", (rawMessage) => {
      const message = JSON.parse(String(rawMessage)) as CdpResponse;
      if (typeof message.id !== "number") {
        if (message.method) {
          for (const listener of this.eventListeners.get(message.method) ?? []) {
            listener(message.params);
          }
        }
        return;
      }
      const pending = this.pending.get(message.id);
      if (!pending) return;
      this.pending.delete(message.id);
      clearTimeout(pending.timeout);
      if (message.error) {
        pending.reject(new Error(message.error.message ?? "Chrome DevTools Protocol error"));
      } else {
        pending.resolve(message.result);
      }
    });
  }

  static async connect(url: string, timeoutMs = 5_000): Promise<CdpClient> {
    const socket = new WebSocket(url);
    await new Promise<void>((resolvePromise, rejectPromise) => {
      const timeout = setTimeout(() => {
        socket.close();
        rejectPromise(new Error(`Timed out connecting to Chrome DevTools Protocol after ${timeoutMs} ms.`));
      }, timeoutMs);
      socket.once("open", () => { clearTimeout(timeout); resolvePromise(); });
      socket.once("error", () => {
        clearTimeout(timeout);
        rejectPromise(new Error("Unable to connect to Chrome DevTools Protocol."));
      });
    });
    return new CdpClient(socket);
  }

  request(method: string, params: Record<string, unknown> = {}): Promise<unknown> {
    const id = this.nextId++;
    return new Promise((resolvePromise, rejectPromise) => {
      const timeout = setTimeout(() => {
        this.pending.delete(id);
        rejectPromise(
          new Error(`Timed out waiting for Chrome DevTools Protocol method ${method}.`)
        );
      }, 15_000);
      this.pending.set(id, { resolve: resolvePromise, reject: rejectPromise, timeout });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method: string, listener: (params: unknown) => void): () => void {
    const listeners = this.eventListeners.get(method) ?? new Set<(params: unknown) => void>();
    listeners.add(listener);
    this.eventListeners.set(method, listeners);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) this.eventListeners.delete(method);
    };
  }

  close(): void {
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timeout);
      pending.reject(new Error("Chrome DevTools Protocol connection closed."));
    }
    this.pending.clear();
    this.eventListeners.clear();
    this.socket.close();
  }
}

export async function evaluateByValue<T>(cdp: CdpClient, expression: string): Promise<T> {
  const evaluation = (await cdp.request("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true
  })) as RuntimeEvaluation;
  if (evaluation.exceptionDetails) {
    throw new Error(
      evaluation.exceptionDetails.exception?.description ??
        evaluation.exceptionDetails.text ??
        "Browser evaluation failed"
    );
  }
  return evaluation.result?.value as T;
}

export async function waitForCondition(
  cdp: CdpRequestClient,
  expression: string,
  description: string,
  timeoutMs = 15_000
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await evaluateRequestByValue<boolean>(cdp, `Boolean(${expression})`)) return;
    await delay(100);
  }
  throw new Error(`Timed out waiting for ${description}.`);
}

export async function evaluateRequestByValue<T>(cdp: CdpRequestClient, expression: string): Promise<T> {
  const evaluation = (await cdp.request("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true
  })) as RuntimeEvaluation;
  if (evaluation.exceptionDetails) {
    throw new Error(
      evaluation.exceptionDetails.exception?.description ??
        evaluation.exceptionDetails.text ??
        "Browser evaluation failed"
    );
  }
  return evaluation.result?.value as T;
}

export async function click(cdp: CdpRequestClient, selector: string, text: string) {
  await waitForCondition(cdp, `(() => {
    const element = [...document.querySelectorAll(${JSON.stringify(selector)})].find(element => element.textContent.trim() === ${JSON.stringify(text)} && !element.disabled && element.getBoundingClientRect().width && element.getBoundingClientRect().height);
    return Boolean(element && !element.disabled && element.getBoundingClientRect().width && element.getBoundingClientRect().height);
  })()`, `available control: ${text}`);
  const point = await evaluateRequestByValue<{ x: number; y: number }>(cdp, `(() => {
    const element = [...document.querySelectorAll(${JSON.stringify(selector)})].find(element => element.textContent.trim() === ${JSON.stringify(text)} && !element.disabled && element.getBoundingClientRect().width && element.getBoundingClientRect().height);
    if (!element) throw new Error('Missing control: ' + ${JSON.stringify(text)});
    element.scrollIntoView({ block: 'center' }); const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) throw new Error('Control is hidden');
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  })()`);
  await cdp.request("Input.dispatchMouseEvent", { type: "mousePressed", ...point, button: "left", clickCount: 1 });
  await cdp.request("Input.dispatchMouseEvent", { type: "mouseReleased", ...point, button: "left", clickCount: 1 });
}

export async function waitForNewLoadedDocument(
  cdp: CdpEventClient,
  options: Readonly<{
    url: string;
    readyExpression: string;
    timeoutMs?: number;
  }>
): Promise<void> {
  const timeoutMs = options.timeoutMs ?? 15_000;
  await cdp.request("Page.enable");
  await cdp.request("Runtime.enable");

  const navigation = new Promise<void>((resolvePromise, rejectPromise) => {
    let settled = false;
    const timeout = setTimeout(() => {
      settle(() => rejectPromise(new Error(`Timed out waiting for a new document at ${options.url}.`)));
    }, timeoutMs);
    const removeListener = cdp.on("Page.frameNavigated", (params) => {
      const frame = readNavigatedFrame(params);
      if (!frame || frame.parentId !== undefined || frame.url !== options.url || !frame.loaderId) {
        return;
      }
      settle(resolvePromise);
    });

    function settle(done: () => void): void {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      removeListener();
      done();
    }
  });

  await cdp.request("Page.reload", { ignoreCache: true });
  await navigation;
  await waitForCondition(
    cdp,
    `document.readyState === "complete" && (${options.readyExpression})`,
    `the new ${options.url} document to finish loading with Workbench readiness`,
    timeoutMs
  );
}

export async function resolveChromeExecutable(rootDir: string): Promise<string> {
  const cacheDir =
    process.env.LSEW_BROWSER_CACHE_DIR?.trim() || join(rootDir, ".cache", "lsew-browsers");
  const installed = new Cache(cacheDir)
    .getInstalledBrowsers()
    .filter((entry) => entry.browser === Browser.CHROME && String(entry.buildId).startsWith("151."))
    .sort((left, right) =>
      right.buildId.localeCompare(left.buildId, undefined, { numeric: true })
    )
    .map((entry) => entry.executablePath);
  for (const candidate of installed) {
    try {
      await access(candidate, constants.X_OK);
      return candidate;
    } catch {
      // Try the next installed browser.
    }
  }
  throw new Error(
    `Chrome for Testing 151 was not found in ${cacheDir}; refusing a system-Chrome fallback.`
  );
}

export async function waitForDebuggingPort(
  profile: string,
  child: ChildProcess,
  timeoutMs = 300_000
): Promise<DebuggingEndpoint> {
  const activePortFile = join(profile, "DevToolsActivePort");
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(
        `Chrome exited before its debugging port opened (${child.exitCode ?? child.signalCode}).`
      );
    }
    try {
      const [rawPort, browserPath] = (await readFile(activePortFile, "utf8"))
        .trim()
        .split(/\r?\n/);
      const port = Number(rawPort);
      if (Number.isInteger(port) && port > 0 && browserPath) {
        return { port, browserWebSocketUrl: `ws://127.0.0.1:${port}${browserPath}` };
      }
    } catch {
      // Chrome creates DevToolsActivePort after the profile has initialized.
    }
    await delay(100);
  }
  throw new Error("Timed out waiting for Chrome's remote debugging port.");
}

export async function listBrowserTargets(port: number): Promise<BrowserTarget[]> {
  const response = await fetch(`http://127.0.0.1:${port}/json/list`);
  if (!response.ok) {
    throw new Error("Chrome target discovery did not respond successfully.");
  }
  return (await response.json()) as BrowserTarget[];
}

export async function findWorkbenchServiceWorkerTarget(
  targets: readonly BrowserTarget[],
  expectedManifest: ExtensionManifest,
  options: ExtensionTargetDiscoveryOptions
): Promise<BrowserTarget | null> {
  const candidates = targets.filter(
    (target) =>
      target.type === "service_worker" &&
      target.url?.startsWith("chrome-extension://") &&
      typeof target.webSocketDebuggerUrl === "string"
  );

  for (const candidate of candidates) {
    let cdp: (CdpRequestClient & { close(): void }) | null = null;
    try {
      cdp = await options.connect(candidate.webSocketDebuggerUrl!);
      await cdp.request("Runtime.enable");
      const runtimeManifest = await options.evaluateByValue<ExtensionManifest>(
        cdp,
        "chrome.runtime.getManifest()"
      );
      if (isWorkbenchManifest(runtimeManifest, expectedManifest)) return candidate;
    } catch {
      // A newly-created or unrelated extension target is not Workbench.
    } finally {
      cdp?.close();
    }
  }
  return null;
}

export function isWorkbenchManifest(
  actualManifest: unknown,
  expectedManifest: ExtensionManifest
): actualManifest is ExtensionManifest {
  if (!isRecord(actualManifest) || !isRecord(actualManifest.background)) return false;
  if (typeof actualManifest.background.service_worker !== "string") return false;
  return (
    actualManifest.manifest_version === expectedManifest.manifest_version &&
    actualManifest.name === expectedManifest.name &&
    actualManifest.version === expectedManifest.version &&
    actualManifest.devtools_page === expectedManifest.devtools_page &&
    stableSerialize(actualManifest.content_scripts ?? []) ===
      stableSerialize(expectedManifest.content_scripts ?? [])
  );
}

export async function waitForBrowserTargets(
  port: number,
  options: {
    requireExtensionDevtools?: boolean;
    timeoutMs?: number;
    workbenchManifest?: ExtensionManifest;
    connect?: ExtensionTargetDiscoveryOptions["connect"];
    evaluateByValue?: ExtensionTargetDiscoveryOptions["evaluateByValue"];
  } = {}
): Promise<BrowserTarget[]> {
  const deadline = Date.now() + (options.timeoutMs ?? 300_000);
  let targets: BrowserTarget[] = [];
  while (Date.now() < deadline) {
    targets = await listBrowserTargets(port);
    const hasPage = targets.some(
      (target) => target.type === "page" && !target.url?.startsWith("devtools://")
    );
    const hasDevtools = targets.some(
      (target) =>
        (target.type === "page" || target.type === "other") &&
        target.url?.startsWith("devtools://")
    );
    const workbenchWorker = options.workbenchManifest
      ? await findWorkbenchServiceWorkerTarget(targets, options.workbenchManifest, {
          connect: options.connect ?? CdpClient.connect,
          evaluateByValue:
            options.evaluateByValue ??
            ((cdp, expression) => evaluateByValue(cdp as CdpClient, expression))
        })
      : null;
    const hasWorkbench = options.requireExtensionDevtools
      ? Boolean(
          workbenchWorker &&
            targets.some(
              (target) =>
                target.type === "iframe" &&
                target.url?.startsWith("chrome-extension://") &&
                target.url.endsWith("/devtools.html") &&
                extensionOrigin(target.url) === extensionOrigin(workbenchWorker.url)
            )
        )
      : Boolean(workbenchWorker);
    if (hasPage && hasDevtools && hasWorkbench) return targets;
    await delay(100);
  }
  throw new Error(`Timed out waiting for DevTools targets. Observed: ${formatTargets(targets)}`);
}

export async function waitForExtensionPanelTarget(
  port: number,
  timeoutMs = 300_000
): Promise<BrowserTarget> {
  const deadline = Date.now() + timeoutMs;
  let targets: BrowserTarget[] = [];
  while (Date.now() < deadline) {
    targets = await listBrowserTargets(port);
    const panel = targets.find(
      (target) =>
        target.type === "iframe" &&
        target.url?.startsWith("chrome-extension://") &&
        target.url.endsWith("/extension/panel/index.html") &&
        typeof target.webSocketDebuggerUrl === "string"
    );
    if (panel) return panel;
    await delay(100);
  }
  throw new Error(
    `Timed out waiting for the Workbench panel target. Observed: ${formatTargets(targets)}`
  );
}

export async function terminateChild(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return;
  child.kill();
  if (await waitForExit(child, 2_000)) return;
  child.kill("SIGKILL");
  await waitForExit(child, 2_000);
}

export function delay(milliseconds: number): Promise<void> {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, milliseconds));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readNavigatedFrame(value: unknown): {
  parentId?: unknown;
  url?: unknown;
  loaderId?: unknown;
} | null {
  if (!isRecord(value) || !isRecord(value.frame)) return null;
  const frame = value.frame;
  return {
    parentId: frame.parentId,
    url: frame.url,
    loaderId: frame.loaderId
  };
}

function stableSerialize(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableSerialize).join(",")}]`;
  if (isRecord(value)) {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableSerialize(value[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

function extensionOrigin(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

function waitForExit(child: ChildProcess, timeoutMs: number): Promise<boolean> {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve(true);
  return new Promise((resolvePromise) => {
    const onExit = () => {
      clearTimeout(timeout);
      resolvePromise(true);
    };
    const timeout = setTimeout(() => {
      child.removeListener("exit", onExit);
      resolvePromise(false);
    }, timeoutMs);
    child.once("exit", onExit);
  });
}
