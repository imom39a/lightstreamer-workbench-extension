import type { EvidenceFieldPredicate, EvidenceAggregateRequest, EvidenceAggregateResult, EvidenceFieldEvaluation } from "./evidence-field-analytics";
/** Storage- and renderer-neutral query contracts for Evidence filtering. */

// The canonical algebra is exported from this contract boundary for
// storage/query consumers. EvidenceFilter remains the storage adapter shape;
// it carries the same typed criteria plus retained-read-point metadata.
export {
  FILTER_VERSION,
  applyFilterMutations,
  canonicalizeFilter,
  createFilter,
  createFilterBuilder,
  createTypedFilterValue,
  evaluateFilter,
  filterEquals,
  matchesFilter,
  serializeFilter,
  type Filter,
  type FilterBuilder,
  type FilterAround,
  type FilterEvaluation,
  type FilterInput,
  type FilterMutation,
  type FilterMutationResult,
  type FilterRecord,
  type FilterScalar,
  type FilterValueType,
  type TypedFilterValue,
  type UnsupportedFilterCriterion
} from "./filter-algebra";

export type EvidenceFilterFacet = string;
export type FilterPolarity = "include" | "exclude";

export type TypedFacetValue = Readonly<{ facet: EvidenceFilterFacet; type: string; value: string; label: string; identity: string }>;
export function typedFacetValue(facet: EvidenceFilterFacet, type: string, value: string, label = value): TypedFacetValue {
  return Object.freeze({ facet, type, value, label, identity: JSON.stringify(["v1", facet, type, value]) });
}
export type FilterCriterion = Readonly<{ id: string; facet: EvidenceFilterFacet; polarity: FilterPolarity; value: TypedFacetValue }>;
export type EvidenceFilter = Readonly<{ revision: number; text: string; criteria: Readonly<Partial<Record<EvidenceFilterFacet, Readonly<{ include: readonly TypedFacetValue[]; exclude: readonly TypedFacetValue[] }>>>>; around: AroundEvidence | null; unsupported: readonly UnsupportedCriterion[] }>;
export type AroundEvidence = Readonly<{ intervalId: string; start: number; end: number; anchor?: EvidenceIdentity; anchorSequence?: number; anchorTimestamp?: number }>;
export type UnsupportedCriterion = Readonly<{ id: string; label: string; reason: "UNSUPPORTED_FACET" | "UNSUPPORTED_VALUE" | "UNSUPPORTED_OPERATOR" }>;
export type EvidenceIdentity = Readonly<{ intervalId: string; pageId: string; ownerId: string; sequence: number; eventId: string }>;
export const MAX_EVIDENCE_PAGE_SIZE = 100;
export type EvidenceReadPoint = Readonly<{ interval: Readonly<{ id: string; ordinal: number }>; committedEvidenceBoundary: EvidenceIdentity | null; retainedRange: Readonly<{ first: EvidenceIdentity; last: EvidenceIdentity }> | null }>;
export type EvidencePageMetadata = Pick<EvidenceSnapshot,
  "readPoint" | "totals" | "discoveries" | "evaluation" | "coverage" | "storage" | "fieldEvaluation" | "aggregate">;
export type EvidencePageRequest = Readonly<{
  order: "NEWEST_FIRST" | "OLDEST_FIRST"; size: number; cursor?: string;
  /** Internal byte-budget paging may resize a page while retaining the same keyset anchor. */
  adaptiveSize?: boolean;
  /** Internal empty-scope read. Validate and freeze the boundary without evaluating records. */
  boundaryOnly?: true;
  /** Local to a single read. Stop loading payloads at the first row outside the consumer's budget. */
  payloadFits?: (metadata: EvidencePageMetadata) => (record: DeterministicEvidenceRecord, hasMore: boolean) => boolean;
}>;
export type FacetDiscoveryRequest = Readonly<{
  facet: EvidenceFilterFacet; search?: string; size: number; cursor?: string;
  /** Exact matching values for agent summaries; default UI discovery excludes this facet and pins active values. */
  scopeToFilter?: boolean;
}>;
export type FacetCount = Readonly<{ value: TypedFacetValue; count: number; pinned: boolean }>;
export type FacetDiscoveryResult = Readonly<{ state: "AVAILABLE"; facet: EvidenceFilterFacet; values: readonly FacetCount[]; distinctTotal: number; nextCursor: string | null; resumeCursor?: string | null; baseEvidenceCount: number }> | Readonly<{ state: "UNAVAILABLE"; facet: EvidenceFilterFacet; reason: "ZERO_BASE" | "NO_CONCRETE_VALUES" | "DISCOVERY_FAILED" | "UNSUPPORTED_AT_READ_POINT"; values: readonly []; distinctTotal: null; nextCursor: null; baseEvidenceCount: number | null }>;
export type RevealBlocker = Readonly<{ id: string; criterion: FilterCriterion | UnsupportedCriterion | "free-text" | "around-evidence" }>;
export type DeterministicEvidenceRecord = Readonly<{ identity: EvidenceIdentity; timestamp: number; summary: string; searchText: string; facets: Readonly<Partial<Record<EvidenceFilterFacet, TypedFacetValue>>>; payload?: unknown }>;
export type EvidenceLookupResult = Readonly<{ state: "RETAINED"; evidence: DeterministicEvidenceRecord; inScope: boolean; matchesFilter: boolean; blockingCriteria: readonly RevealBlocker[] }> | Readonly<{ state: "NOT_RETAINED" | "OTHER_INTERVAL"; identity: EvidenceIdentity }>;
export type EvidenceFindRequest = Readonly<{ text: string; current?: EvidenceIdentity; scopeToFilter?: boolean; after?: EvidenceIdentity; size?: number; reveal?: boolean; includeMatchPayload?: boolean }>;
export type EvidenceFindResult = Readonly<{
  text: string;
  total: number;
  current: EvidenceIdentity | null;
  previous: EvidenceIdentity | null;
  next: EvidenceIdentity | null;
  /** Zero-based ordinal of the selected match across the complete result. */
  currentIndex?: number;
  match?: DeterministicEvidenceRecord;
  last?: EvidenceIdentity | null;
  /** Matching records after `after`, separately bounded from the reveal page. */
  results?: readonly DeterministicEvidenceRecord[];
  hasMore?: boolean;
  /** Eligible surrounding rows and their exact offset in the requested order. */
  page?: Readonly<{ evidence: readonly DeterministicEvidenceRecord[]; nextCursor: string | null; offset: number }>;
  /** Optional bounded compatibility window from the same read point. */
  first?: EvidenceIdentity | null;
  window?: readonly DeterministicEvidenceRecord[];
  /** Bounded compatibility identities. Never use these for complete navigation. */
  matches?: readonly EvidenceIdentity[];
  /** Bounded window for the next match, when it is not in `window`. */
  nextWindow?: readonly DeterministicEvidenceRecord[];
}>;
export type EvidenceQueryTelemetry = Readonly<{
  postingReads: number;
  postingCandidates: number;
  /** The single selective facet posting driver, when one was available. */
  postingDriver?: EvidenceFilterFacet | null;
  postingDriverCandidateCount?: number;
  evidenceCursorReads: number;
  payloadHydrations: number;
  lookupPayloadHydrations: number;
  candidateBound: number;
  pageBound: number;
  retainedCount: number;
  cursorWorkBound: number;
  aroundCursorBound: number;
  findCursorBound: number;
  findCursorReads: number;
  fullRetainedScan: boolean;
  shortFindFallback: boolean;
  residualScan: boolean;
  aroundIndexReads: number;
  aroundCandidates: number;
  aroundAnchorValidated: boolean;
  elapsedMs: number;
  /** Total projection value reads for the query, including non-discovery work. */
  projectionReads?: number;
  /** Count/range checks used to validate the committed projection boundary. */
  projectionCoverageReads?: number;
  /** Full replay Evidence values read for lookup or another explicit payload path. */
  fullEvidencePayloadHydrations?: number;
  /** Discovery-only work; these counters exclude the ordinary page query. */
  discoveryProjectionReads?: number;
  discoveryCandidateCount?: number;
  discoveryMaterializedValues?: number;
  discoveryPostingValidationReads?: number;
  discoveryEvidencePayloadHydrations?: number;
  discoveryAggregateReads?: number;
  discoveryAggregateObservationReads?: number;
  discoveryCompactIdentityCount?: number;
  discoveryMaterializedCandidates?: number;
  discoveryMaterializationBound?: number;
}>;
export type EvidenceSnapshot = Readonly<{ readPoint: EvidenceReadPoint; page: Readonly<{ evidence: readonly DeterministicEvidenceRecord[]; nextCursor: string | null; resumeCursor?: string | null }>; totals: Readonly<{ matching: number; inScope: number }>; discoveries: ReadonlyMap<EvidenceFilterFacet, FacetDiscoveryResult>; lookup: EvidenceLookupResult | null; find: EvidenceFindResult | null; evaluation: "COMPLETE" | "UNSUPPORTED_FILTER"; coverage: "COMPLETE" | "LIMITED"; storage: "INDEXED_DB" | "MEMORY_FALLBACK"; telemetry?: EvidenceQueryTelemetry; fieldEvaluation?: EvidenceFieldEvaluation; aggregate?: EvidenceAggregateResult }>;
export type EvidenceSequenceWindow = Readonly<{ after: number; through?: number }>;
export type EvidenceQueryWorkBudget = Readonly<{ maxProjectionReads?: number; maxPayloadHydrations?: number; deadlineMs?: number }>;
export type EvidenceQueryRequest = Readonly<{ at: "LATEST_COMMITTED" | EvidenceReadPoint; page: EvidencePageRequest; filter: EvidenceFilter; discover?: readonly FacetDiscoveryRequest[]; lookup?: EvidenceIdentity; find?: EvidenceFindRequest; includePayload?: boolean; signal?: AbortSignal; workBudget?: EvidenceQueryWorkBudget; sequenceWindow?: EvidenceSequenceWindow; fieldPredicates?: readonly EvidenceFieldPredicate[]; aggregate?: EvidenceAggregateRequest }>;
export interface EvidenceFilterQueryAdapter { query(request: EvidenceQueryRequest): Promise<Readonly<{ ok: true; value: EvidenceSnapshot }> | Readonly<{ ok: false; problem: EvidenceFilterReadProblem }>>; }
export type EvidenceFilterReadProblem = Readonly<{ code: "HISTORY_INTERVAL_UNAVAILABLE" | "READ_POINT_UNAVAILABLE" | "QUERY_FAILED" | "QUERY_WORK_BUDGET_EXCEEDED" | "SEQUENCE_WINDOW_UNAVAILABLE" | "QUERY_CANCELLED" | "HISTORY_TERMINAL" | "AROUND_ANCHOR_UNAVAILABLE"; message: string }>;
export type EvidenceFilterLifecycleState = Readonly<{ phase: "ACTIVE" | "CLEARED" | "TERMINAL"; interval: Readonly<{ id: string; ordinal: number }>; committedEvidenceBoundary: EvidenceIdentity | null; retainedRange: Readonly<{ first: EvidenceIdentity; last: EvidenceIdentity }> | null; coverage: "COMPLETE" | "LIMITED"; storage: "INDEXED_DB" | "MEMORY_FALLBACK" }>;
