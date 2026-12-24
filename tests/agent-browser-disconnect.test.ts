import { describe, expect, it, vi } from "vitest";
import type { BrowserChannel } from "../src/agent/browser-channel";
import { createBrowserTools } from "../src/extension/panel/browser-agent-tools";

describe("Browser agent disconnect", () => {
  it("returns a structured connection error for an in-flight call before closing the client", async () => {
    let onDisconnect: (() => void) | undefined;
    let sent: Record<string, unknown> | undefined;
    const channel: BrowserChannel = {
      send(value) { if (value.id) sent = value; },
      onMessage() {},
      onClose(callback) { onDisconnect = callback; },
      close() { onDisconnect?.(); }
    };
    const client = createBrowserTools(channel);

    const inFlight = client.callTool("wait_for_evidence", {
      panelSessionId: "panel", pageEpoch: "page", timeoutMs: 20000,
      after: { interval: { id: "interval", ordinal: 1 }, committedEvidenceBoundary: null, retainedRange: null }
    });
    await vi.waitFor(() => expect(sent?.name).toBe("wait_for_evidence"));
    channel.close();

    const result = await inFlight;
    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({
      error: {
        code: "ACCESS_REVOKED",
        automaticRetry: false
      }
    });
    expect((result.structuredContent as any).error.message).toMatch(/may have an unknown outcome/);
  });
});
