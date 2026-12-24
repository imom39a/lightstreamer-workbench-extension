import { describe, expect, it, vi } from "vitest";
import { selectWorkbenchContext, type WorkbenchContext } from "../.agents/skills/lightstreamer-workbench/references/chrome-context.mjs";

const extensionId = "abcdefghijklmnopabcdefghijklmnop";
const origin = "https://app.test:1234";
const tabId = 12;
const frameId = "top";
const target = { origin, tabId };
const context = (uniqueId: string): WorkbenchContext => ({
  uniqueId, origin: "chrome-extension://" + extensionId,
  auxData: { frameId, type: "isolated", isDefault: false }
});
const connected = { result: { value: [target] } };
const stale = { result: { value: null } };
const discover = (contexts: WorkbenchContext[], send: Parameters<typeof selectWorkbenchContext>[0]["send"]) =>
  selectWorkbenchContext({ contexts, extensionId, frameId, ...target, send });

describe("Chrome Workbench discovery", () => {
  it.each([["retired", "live"], ["live", "retired"]])("verifies %s and %s independently of order", async (a, b) => {
    const send = vi.fn(async (_method, params) => params.uniqueContextId === "live" ? connected : stale);
    expect(await discover([context(a), context(b), context("live")], send)).toBe("live");
    expect(send).toHaveBeenCalledTimes(2);
    for (const [method, params] of send.mock.calls) {
      expect(method).toBe("Runtime.evaluate");
      expect(params).not.toHaveProperty("contextId");
      expect(params.expression).toContain("list_authorized_tabs");
      expect(params.expression).not.toContain("start_session");
    }
  });

  it("never evaluates in the default world, another extension, a subframe or a context without a unique ID", async () => {
    const base = context("other");
    const send = vi.fn();
    expect(await discover([
      { ...base, auxData: { ...base.auxData, isDefault: true } },
      { ...base, auxData: { ...base.auxData, type: "default" } },
      { ...base, auxData: { ...base.auxData, frameId: "child" } },
      { ...base, auxData: undefined },
      { ...base, origin: "chrome-extension://" + "a".repeat(32) },
      { ...base, origin }, context("")
    ], send)).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });

  it("skips destroyed contexts, handles an ungranted bridge and propagates transport failures", async () => {
    const send = vi.fn().mockRejectedValueOnce(new Error("uniqueContextId not found"))
      .mockResolvedValueOnce({ exceptionDetails: { text: "Extension context invalidated" } })
      .mockResolvedValueOnce({ result: { value: [] } });
    expect(await discover(["gone", "invalid", "ungranted"].map(context), send)).toBe("ungranted");
    await expect(discover([context("timeout")], async () => { throw new Error("transport unavailable"); }))
      .rejects.toThrow("transport unavailable");
  });

  it("refuses ambiguous responses, cross-tab results, and a different port", async () => {
    await expect(discover([context("a"), context("b")], async () => connected)).rejects.toThrow("Multiple live");
    for (const value of [[{ ...target, tabId: 99 }], [{ ...target, origin: "https://app.test" }], [target, target]]) {
      await expect(discover([context("a")], async () => ({ result: { value } }))).rejects.toThrow("different tab or origin");
    }
  });
});
