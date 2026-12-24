export function proveOfficialClient(options: {
  panelSessionId: string;
  browser: "Firefox" | "Chrome";
  page(expression: string): Promise<unknown>;
  tool(name: string, args?: object, denied?: boolean): Promise<unknown>;
  wait(check: () => Promise<unknown>, label: string): Promise<unknown>;
  discard(body: string): Promise<void>;
  approve(body: string): Promise<void>;
}): Promise<void>;
