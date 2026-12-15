import {
  type CaptureKind,
  type JsonObject,
  type TopologyCoverageReason,
  type TopologyObservation
} from "../bridge/messages";

export type EventDirection = "inbound" | "outbound";
export type EventSource = "server" | "synthetic" | "application" | "workbench";
export type EventCaptureSource = "listener" | "wire";

/** Keep the same late-delivery window for live Topology and COMMAND replay. */
export const MAX_RETIRED_PAGE_EPOCHS = 16;

export type EventSemanticValueState = {
  state:
    | "requested"
    | "real"
    | "inferred"
    | "unknown"
    | "unavailable"
    | "redacted"
    | "not-applicable";
  reason?: TopologyCoverageReason;
  context?: string;
};

export type EventClient = {
  id: string;
  status?: string;
  serverAddress?: string | null;
  adapterSet?: string | null;
  libraryVersion?: string | null;
  instrumentationSource?: string | null;
  coverageStatus?: string | null;
  sessionId?: string | null;
  serverInstanceAddress?: string | null;
  serverSocketName?: string | null;
  clientIp?: string | null;
  transport?: string | null;
  requestedMaxBandwidth?: string | number | null;
  realMaxBandwidth?: string | number | null;
  keepaliveInterval?: number | null;
  reverseHeartbeatInterval?: number | null;
  pollingInterval?: number | null;
  idleTimeout?: number | null;
  retryDelay?: number | null;
  firstRetryMaxDelay?: number | null;
  stalledTimeout?: number | null;
  reconnectTimeout?: number | null;
  sessionRecoveryTimeout?: number | null;
  forcedTransport?: string | null;
  semanticValueStates?: Record<string, EventSemanticValueState>;
};

export type EventSubscription = {
  id: string;
  mode?: string | null;
  items?: string[];
  itemGroup?: string | null;
  fields?: string[];
  fieldSchema?: string | null;
  dataAdapter?: string | null;
  selector?: string | null;
  requestedSnapshot?: string | boolean | null;
  requestedBufferSize?: string | number | null;
  requestedMaxFrequency?: string | number | null;
  realMaxFrequency?: string | number | null;
  active?: boolean;
  subscribed?: boolean;
  listenerCount?: number | null;
  commandSecondLevelDataAdapter?: string | null;
  commandSecondLevelFields?: string[];
  commandSecondLevelFieldSchema?: string | null;
  keyPosition?: number | string | null;
  commandPosition?: number | string | null;
  semanticValueStates?: Record<string, EventSemanticValueState>;
};

export type EventListener = {
  id: string;
  callbacks?: string[];
  registrationCount?: number;
  metricOwner?: boolean;
};

export type EventItem = {
  name?: string | null;
  position?: number | null;
};

export type EventServerError = {
  code?: number | null;
  message?: string | null;
  messageState: "safe" | "redacted" | "unavailable";
};

export type EventKeepalive = {
  count: number;
  windowId: string;
  firstObservedAt: number;
  lastObservedAt: number;
  aggregate: boolean;
};

export type ClientMessageOutcome =
  | "submitted"
  | "processed"
  | "denied"
  | "discarded"
  | "error"
  | "aborted";

export type EventClientMessage = {
  id: string;
  pageEpoch: string;
  message: string | null;
  messageState: "available" | "unavailable" | "redacted";
  sequence: string;
  delayTimeout: number | null;
  enqueueWhileDisconnected: boolean;
  listenerProvided: boolean;
  outcome: ClientMessageOutcome;
  outcomeAvailability: "pending" | "available" | "unavailable";
  response?: string | null;
  code?: number | null;
  error?: string | null;
  sentOnNetwork?: boolean | null;
  injection?: {
    panelSessionId: string;
    requestId: string;
    sourceEventId: string | null;
  };
};

export const ITEM_UPDATE_FIELD_VALUE_STATES = [
  "concrete",
  "ambiguous-null",
  "redacted",
  "unavailable",
  "unresolved-wire-difference"
] as const;

export type ItemUpdateFieldValueState =
  (typeof ITEM_UPDATE_FIELD_VALUE_STATES)[number];

export type EventUpdate = {
  isSnapshot?: boolean;
  fields?: Record<string, string | number | boolean | null>;
  changedFields?: Record<string, string | number | boolean | null>;
  fieldValueStates?: Record<string, ItemUpdateFieldValueState>;
  changedFieldValueStates?: Record<string, ItemUpdateFieldValueState>;
  jsonPatches?: Record<string, unknown>;
  command?: string | null;
  key?: string | null;
  lostUpdates?: number | null;
};

export type LightstreamerEventEnvelope = {
  id: string;
  timestamp: number;
  direction: EventDirection;
  source: EventSource;
  captureSource?: EventCaptureSource;
  synthetic: boolean;
  kind: CaptureKind;
  logicalEventId?: string;
  client?: EventClient;
  subscription?: EventSubscription;
  listener?: EventListener;
  item?: EventItem;
  update?: EventUpdate;
  serverError?: EventServerError;
  keepalive?: EventKeepalive;
  clientMessage?: EventClientMessage;
  raw?: JsonObject;
  /** Ephemeral semantic evidence for topology reconstruction; never persisted. */
  topology?: TopologyObservation;
};

/** Listener update IDs are allocated within one instrumented page. Only
 * explicit identities prove that two deliveries share a Logical Update. */
export function logicalUpdateIdentity(event: LightstreamerEventEnvelope): string | null {
  if (!event.logicalEventId) return null;
  return JSON.stringify([
    event.topology?.pageEpoch, event.client?.id, event.client?.sessionId,
    event.subscription?.id, event.logicalEventId
  ]);
}

export type PersistableLightstreamerEventEnvelope = Omit<
  LightstreamerEventEnvelope,
  "topology" | "client" | "subscription"
> & {
  client?: Omit<EventClient, "semanticValueStates">;
  subscription?: Omit<EventSubscription, "semanticValueStates">;
};

/** Removes all ephemeral semantic evidence before an event crosses a persistence boundary. */
export function toPersistableEventEnvelope(
  event: LightstreamerEventEnvelope
): PersistableLightstreamerEventEnvelope {
  const {
    topology: _topology,
    client,
    subscription,
    ...persistable
  } = event;
  const { semanticValueStates: _clientSemanticValueStates, ...persistableClient } = client ?? {};
  const {
    semanticValueStates: _subscriptionSemanticValueStates,
    ...persistableSubscription
  } = subscription ?? {};
  return {
    ...persistable,
    ...(client ? { client: persistableClient as Omit<EventClient, "semanticValueStates"> } : {}),
    ...(subscription
      ? {
          subscription: persistableSubscription as Omit<
            EventSubscription,
            "semanticValueStates"
          >
        }
      : {})
  };
}

/**
 * Removes ephemeral evidence and application-controlled Client Message text
 * before an event is placed in a bulk sharing artifact. The complete local
 * Evidence view remains available for deliberate, event-by-event inspection.
 */
export function toBulkShareableEventEnvelope(
  event: LightstreamerEventEnvelope
): PersistableLightstreamerEventEnvelope {
  const persistable = toPersistableEventEnvelope(event);
  const clientMessage = persistable.clientMessage;
  if (!clientMessage) return persistable;
  return {
    ...persistable,
    clientMessage: {
      ...clientMessage,
      ...(clientMessage.message === null
        ? {}
        : {
            message: "[REDACTED:client-message-body]",
            messageState: "redacted" as const
          }),
      ...(clientMessage.response === undefined || clientMessage.response === null
        ? {}
        : { response: "[REDACTED:client-message-response]" }),
      ...(clientMessage.error === undefined || clientMessage.error === null
        ? {}
        : { error: "[REDACTED:client-message-error]" })
    }
  };
}
