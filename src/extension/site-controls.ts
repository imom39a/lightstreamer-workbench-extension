export type SiteReview = {
  requestId: string;
  fingerprint: string;
  clientId: string;
  sessionId: string;
  message: string;
  sequence: string | null;
  delayTimeout: number | null;
  enqueueWhileDisconnected: boolean;
  approved: boolean;
};

export interface SiteControlsStatus {
  origin: string | null;
  authorized: boolean;
  companion?: "connected" | "connecting" | "unavailable";
  sessionId?: string;
  sites: string[];
  review?: SiteReview;
  error?: string;
}

export type SiteControlsRequest = {
  type: "lsew:site-controls";
  action: "status" | "allow" | "revoke" | "stop" | "approve" | "discard";
  /** Only the first status request from an opened toolbar action can repair a stale bridge. */
  reconnect?: true;
  tabId: number;
  origin?: string;
  panelSessionId?: string;
  requestId?: string;
  fingerprint?: string;
};
