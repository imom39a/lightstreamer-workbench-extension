import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
export function testHome(profile: string): Record<string, string>;
export function testMcpClient(profile: string, extensionId: string, browser?: "chrome" | "firefox"): Promise<Client>;
