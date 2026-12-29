import type { CommandRowsInput, CommandRowsRead, CommandStateProjection } from "../../core/command-state";
import type { TopologyClient, TopologySession, TopologyState, TopologySubscription } from "../../core/topology-state";
import { createCommandFilter, type CommandPredicate } from "./agent-command-filter";
import { commandReadPoint, readAgentCommandState, type AgentCommandStateContext, type AgentCommandStateInput, type AgentCommandStateResult } from "./agent-command-state";
import { topologyItemKey, type TopologySelectionTarget } from "./topology-view-model";

type ExactTarget = Pick<AgentCommandStateInput, "scopeId" | "item">;
export type AgentCommandRowsInput = Omit<AgentCommandStateInput, "key" | keyof ExactTarget> & Readonly<{
  limit?: number; afterKey?: string; revision?: number; keyContains?: string; compact?: boolean; fieldPredicates?: readonly CommandPredicate[];
}> & ((ExactTarget & { within?: never }) | { within: "page"; afterScopeId?: string });
export type AgentCommandRowsContext = AgentCommandStateContext & Readonly<{
  topology?: TopologyState;
  readRows(projection: CommandStateProjection, input: CommandRowsInput): CommandRowsRead;
}>;
type KeyRead = Extract<AgentCommandStateResult, { status: "ok" }>;
type FailureCode = Extract<AgentCommandStateResult, { status: "error" }>["problem"]["code"] | Extract<CommandRowsRead, { status: "error" }>["code"];
export type AgentCommandRowsResult = Readonly<{
  status: "error"; problem: Readonly<{ code: FailureCode; message: string }>;
}> | Readonly<{
  status: "ok"; revision: number; total: number; nextKey: string | null; projection: CommandStateProjection;
  readPoint: KeyRead["readPoint"]; rows: readonly KeyRead[];
  fieldEvaluation?: ReturnType<typeof createCommandFilter>["evaluation"]; limitations?: readonly string[];
} & ({ target: Omit<KeyRead["target"], "key">; within?: never } | { within: "page"; target?: never })>;

type RowScope = { scope: Extract<TopologySelectionTarget, { kind: "item" | "subscription" }>; scopeId: string; item: ExactTarget["item"] };
function fail(code: FailureCode, message: string): AgentCommandRowsResult { return { status: "error", problem: { code, message } }; }

/** Walk live Topology once. A Subscription ID reused by two live sources
 * cannot be attributed safely because the projection keys by Subscription ID. */
function pageItems(topology: TopologyState): RowScope[] {
  const items: RowScope[] = [];
  const sources = new Set<string>();
  let count = 0, scopeUnits = 0;
  function visit() {
    if (++count > 10_000) throw new Error("QUERY_WORK_BUDGET_EXCEEDED: Too many Topology entries. Use an exact COMMAND item.");
  }
  function collect(client: TopologyClient | null, session: TopologySession | null, subscriptions: TopologySubscription[]) {
    for (const subscription of subscriptions) {
      visit();
      if (subscription.mode !== "COMMAND" || !subscription.active || subscription.historical || !subscription.serverEstablished) continue;
      if (sources.has(subscription.id)) throw new Error("INVALID_TARGET: Ambiguous live COMMAND Subscription ID. Inspect Scope before querying.");
      sources.add(subscription.id);
      for (const item of subscription.items) {
        visit();
        if (item.name === null && item.position === null) continue;
        const scopeId = topologyItemKey(client, session, subscription, item);
        if ((scopeUnits += scopeId.length) > 2 * 1024 * 1024) throw new Error("QUERY_WORK_BUDGET_EXCEEDED: Topology identities exceed the work budget. Use an exact COMMAND item.");
        items.push({ scopeId, item: { name: item.name, position: item.position },
          scope: { kind: "item", client, session, subscription, item } });
      }
    }
  }
  for (const client of topology.clients) {
    visit();
    for (const session of client.sessions) {
      visit();
      if (!session.historical) collect(client, session, session.subscriptions);
    }
    collect(client, null, client.waitingSubscriptions);
  }
  collect(null, null, topology.unassignedSubscriptions);
  return items;
}

/** Share exact-target validation, certainty and provenance with the key read. */
export function readAgentCommandRows(input: AgentCommandRowsInput, context: AgentCommandRowsContext): AgentCommandRowsResult {
  const limit = input.limit ?? 25;
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) return fail("INVALID_ARGUMENT", "Choose a row page limit between 1 and 100.");
  if (context.disposed || input.pageEpoch !== context.pageEpoch) return fail("TARGET_CHANGED", "The inspected page changed. Check get_status.");
  if (!context.projectionReady || context.history.phase === "CLOSED") return fail("PROJECTION_UNAVAILABLE", "Wait for the projection to recover.");
  const acrossPage = input.within === "page";
  let scopes: RowScope[];
  let target: Omit<KeyRead["target"], "key"> | undefined;
  if (acrossPage) {
    if (!input.keyContains && !input.fieldPredicates?.length) return fail("INVALID_ARGUMENT", "Choose keyContains or fieldPredicates to search the page.");
    if (!context.topology) return fail("PROJECTION_UNAVAILABLE", "Page Topology is unavailable.");
    scopes = pageItems(context.topology);
  } else {
    const validation = readAgentCommandState({ ...input, key: "\u0000workbench:row-discovery", fields: input.fields ?? ["key"] }, context);
    if (validation.status === "error") return validation;
    const { key: _key, ...resolved } = validation.target;
    target = resolved;
    scopes = [{ scopeId: resolved.scopeId, item: resolved.item, scope: context.scope as RowScope["scope"] }];
  }
  const filter = acrossPage || input.fieldPredicates?.length ? createCommandFilter(context.history, input.keyContains, input.fieldPredicates) : null;
  const rows: KeyRead[] = [];
  let revision = 0, total = 0, nestedUnits = 0;
  const consumePathBudget = (units: number) => (nestedUnits += units) <= 2 * 1024 * 1024;
  let beforeAnchor = acrossPage && input.afterScopeId !== undefined;
  let more = false;
  for (const { scopeId, scope, item } of scopes) {
    const anchor = !acrossPage || input.afterScopeId === scopeId;
    if (anchor) beforeAnchor = false;
    const page = context.readRows(input.projection, {
      subscriptionId: scope.subscription.id, item, limit: Math.max(1, limit - rows.length),
      ...(filter ? { accept: filter.accept } : { keyContains: input.keyContains }),
      ...(anchor && input.afterKey !== undefined ? { afterKey: input.afterKey } : {}), revision: input.revision
    });
    if (page.status === "error") return fail(page.code, page.code === "PROJECTION_CHANGED"
      ? "The COMMAND projection changed. Restart row discovery at its current revision."
      : page.code === "CURSOR_UNAVAILABLE" ? "The row continuation anchor is unavailable. Restart row discovery."
      : page.code === "QUERY_WORK_BUDGET_EXCEEDED" ? "The COMMAND row scan exceeds the work budget. Use an exact item, exact keys or fewer predicates."
      : page.code === "CREDENTIAL_IDENTITY_UNAVAILABLE" ? "Cannot search an item containing a credential-bearing COMMAND key."
      : "Choose valid exact row pagination arguments.");
    revision = page.revision;
    total += page.total;
    if (beforeAnchor) continue;
    if (page.nextKey !== null) more = true;
    for (const key of page.keys) {
      if (rows.length === limit) { more = true; break; }
      const read = readAgentCommandState({ ...input, scopeId, item, key }, { ...context, scope, consumePathBudget });
      if (read.status === "error") return read;
      rows.push(read);
    }
  }
  if (beforeAnchor) return fail("CURSOR_UNAVAILABLE", "The COMMAND item is no longer available. Restart the search.");
  return { status: "ok", revision, total, nextKey: more ? rows.at(-1)!.target.key : null, projection: input.projection,
    ...(acrossPage ? { within: "page" as const } : { target: target! }), readPoint: commandReadPoint(context), rows,
    ...(filter ? { fieldEvaluation: filter.evaluation, limitations: [
      "Only projected active rows on live COMMAND items are searched. No match does not establish absence on the server.",
      ...(context.history.continuity?.state === "GAPPED" ? ["An Evidence Gap excludes rows or predicate fields without a subsequent observation."] : [])
    ] } : {}) };
}
