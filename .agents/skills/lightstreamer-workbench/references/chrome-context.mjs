// Pass a fresh snapshot of Runtime.executionContextCreated contexts from
// the selected tab. This helper only probes. Never pass page-supplied IDs.
export async function selectWorkbenchContext({ contexts, frameId, extensionId, origin, tabId, send }) {
  if (!/^[a-p]{32}$/.test(extensionId) || !frameId || !/^https?:\/\//.test(origin) ||
      new URL(origin).origin !== origin || !Number.isSafeInteger(tabId) || tabId < 0) {
    throw new Error("Verify the extension ID, top frame, tab ID and HTTP(S) origin first.");
  }
  const candidates = new Set();
  for (const { auxData, origin: source, uniqueId } of contexts) {
    if (source === "chrome-extension://" + extensionId && auxData?.frameId === frameId &&
        auxData.type === "isolated" && auxData.isDefault === false && typeof uniqueId === "string" && uniqueId) {
      candidates.add(uniqueId);
    }
  }

  // Chrome can report retired worlds with the same name, origin and frame.
  // A property left on a global does not mean its runtime is still valid.
  const expression = `(async () => {
    if (globalThis.chrome?.runtime?.id !== ${JSON.stringify(extensionId)} ||
        location.origin !== ${JSON.stringify(origin)} || window !== window.top) return null;
    const api = globalThis.lightstreamerWorkbench;
    if (typeof api?.callTool !== "function" || typeof api.listTools !== "function") return null;
    const reply = await api.callTool("list_authorized_tabs");
    return reply?.isError || reply?.structuredContent?.error ? null : reply?.structuredContent?.items;
  })()`;
  let live = null;
  for (const uniqueContextId of candidates) {
    let response;
    try {
      response = await send("Runtime.evaluate", { uniqueContextId, expression, awaitPromise: true, returnByValue: true });
    } catch (error) {
      if (/uniqueContextId not found|Cannot find context with specified id/i.test(String(error))) continue;
      throw error;
    }
    const tabs = response.result?.value;
    if (response.exceptionDetails || !Array.isArray(tabs)) continue;
    // An empty result is a live bridge without a grant. Never auto-grant.
    if (tabs.length && (tabs.length !== 1 || tabs[0]?.tabId !== tabId || tabs[0]?.origin !== origin)) {
      throw new Error("Workbench returned a different tab or origin.");
    }
    if (live) throw new Error("Multiple live Workbench contexts. Stop and verify the target.");
    live = uniqueContextId;
  }
  return live;
}
