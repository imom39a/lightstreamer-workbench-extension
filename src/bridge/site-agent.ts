// Extension-only messages. No control request is accepted from window.postMessage.
export const SITE_PROBE = "lsew:site-probe";
export const SITE_PORT = "lsew:site-session";
export const SITE_TOOL_CALL = "lsew:site-tool-call";
export const SITE_TOOL_LIST = "lsew:site-tool-list";

export interface SiteDocument {
  origin: string;
  documentKey: string;
}
