export interface WorkbenchContext {
  origin: string;
  uniqueId?: string;
  auxData?: { frameId?: string; type?: string; isDefault?: boolean };
}
export function selectWorkbenchContext(options: {
  contexts: Iterable<WorkbenchContext>;
  frameId: string;
  extensionId: string;
  origin: string;
  tabId: number;
  send(method: "Runtime.evaluate", params: {
    uniqueContextId: string; expression: string; awaitPromise: true; returnByValue: true;
  }): Promise<unknown>;
}): Promise<string | null>;
