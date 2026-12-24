# Lightstreamer Workbench

Language for observing Lightstreamer activity, introducing Item Updates locally, and sending Client Messages through the inspected application's normal server path.

## Language

### Capture

**Capture**:
An observation of Lightstreamer activity that continues along its original application path. Capture does not alter, suppress, replace, or redirect the observed activity.
_Avoid_: Interception, in-flight mutation

**Capture Operation**:
Workbench's current operating state for observing activity and advancing Evidence: `RUNNING`, `IDLE`, or `STOPPED`.
_Avoid_: Capture health, Live view

**Observation Coverage**:
How well Capture can support conclusions about the inspected application's relevant Lightstreamer activity: `USEFUL`, `LIMITED`, or `UNAVAILABLE`. It is independent of Event History completeness and History Capacity.
_Avoid_: Capture Operation, retention completeness, storage health

**Item Update**:
An inbound set of field values for one subscribed item, interpreted under its Subscription mode. In COMMAND mode it applies to one key and carries a command.
_Avoid_: Incoming message, server message

**Logical Update**:
One Item Update before it is fanned out to registered listeners. It is counted once regardless of how many listeners receive it.
_Avoid_: Callback, listener event

**Update Delivery**:
One delivery of a Logical Update to one registered listener. A Logical Update may have multiple Update Deliveries.
_Avoid_: Logical update, duplicate update

**Captured Item Update**:
An immutable record of an Item Update observed as it reaches the inspected application. It may become the Injection Source for a Local Injection.
_Avoid_: Captured message

**Captured Client Message**:
An immutable record of a Client Message submitted by the inspected application. Its original submission proceeds unchanged, while the record may become the Injection Source for a later Server Injection.
_Avoid_: Intercepted message

### Evidence History

**Evidence**:
An immutable event record after it has been accepted into ordered Event History. Only Evidence may influence Topology and COMMAND projections; a captured event awaiting acceptance is not Evidence.
_Avoid_: Pending Evidence, accepted captured event, stored event

**Topology Checkpoint Evidence**:
An Evidence record containing one validated Workbench topology-synchronization outcome at a captured-sequence cutoff. It may rebuild Topology only after acceptance into Event History; staging frames are not Evidence and cannot affect projections.
_Avoid_: Topology sync frame, cached topology, current topology

**Event History**:
The ordered, bounded flight recorder of Evidence for one History Interval. It keeps accepting valid Capture while storage conditions allow any canonical segment to accept it, and rolls its oldest retained prefix when a retention budget is reached.
_Avoid_: Event Store, Timeline history

**Committed Evidence Boundary**:
The greatest Evidence sequence through which acceptance is complete and contiguous. Workbench makes history-completeness claims only through this boundary.
_Avoid_: Latest captured event, storage cursor

**Retained Range**:
The contiguous span of Evidence currently available within a History Interval, bounded by its first and last Evidence sequences. An empty Event History has no Retained Range.
_Avoid_: History completeness, visible window

**Retention Advance**:
The deliberate removal of the oldest accepted Evidence as the bounded Retained Range rolls forward. It limits later replay and export, but is not an Evidence Gap and does not reduce Observation Coverage.
_Avoid_: Dropped event, Capture loss

**Evidence Gap**:
An exact captured ordinal or ordinal range that could not enter any canonical Event History segment before later Evidence acceptance continued. It limits continuity-dependent conclusions until a trustworthy checkpoint or snapshot restores their basis.
_Avoid_: Retention Advance, missing visible row

**Panel Session**:
The lifetime of one Workbench runtime, which owns one Event History and may contain multiple History Intervals separated by Clear. A mounted panel and a toolbar-authorized agent running independently each own a separate Panel Session. Remounting the panel or starting again after an agent session ends creates a fresh Panel Session.
_Avoid_: DevTools session, tab session, browser session

**History Interval**:
The period whose retained Evidence is considered together, beginning when a Panel Session starts or Clear completes and ending when the next Clear completes or the Panel Session ends.
_Avoid_: DevTools session, storage lifetime

**Complete History**:
An Event History with no Evidence Gap from the start of its History Interval through its Committed Evidence Boundary. Complete History and complete retention are different claims: a Retention Advance can make the interval start unavailable without inventing an Evidence Gap.
_Avoid_: Complete session history, all observed activity

**Diagnostic Observation**:
A versioned, renderer-neutral occurrence or condition lifecycle event committed to the Panel Session's Diagnostic Observation journal. Its stable rule code, typed affected identity, severity, monotonic observation boundary, observed fact, limitation, consequence, and route support deterministic queries without using display copy or raw messages as identity.
_Avoid_: Footer entry, diagnostic title, warning row

**Diagnostic Observation Boundary**:
The greatest Panel Session-local Diagnostic Observation sequence committed in one diagnostic interval. It orders Evidence-backed and non-Evidence-backed observations independently of timestamps; range queries use immutable `(after, through]` boundaries.
_Avoid_: Evidence boundary, diagnostic timestamp, footer position

**History Capacity**:
The bounded count, canonical-byte, and pending-work envelope used to keep Event History responsive. Reaching a retained high-water mark rolls the oldest prefix toward a lower target; it does not stop Capture. A lower-capacity or memory-backed segment changes neither Observation Coverage nor the validity of Evidence already accepted.
_Avoid_: Observation Coverage, retained count, storage quota

### Injection

**Injection**:
A single user-requested execution that introduces an Item Update locally or sends a Client Message through the server boundary. It exists regardless of its outcome, and its payload may be unchanged, mutated, or newly authored.
_Avoid_: Replay, reinjection

**Injection Source**:
A Captured Item Update or Captured Client Message selected as the immutable basis for an Injection. It is never changed by drafting, mutation, or injection.
_Avoid_: Replay source, mutable source

**Injection Draft**:
An editable prospective payload copied from an Injection Source or newly authored. It carries an Item Update for Local Injection or a Client Message for Server Injection.
_Avoid_: Replay draft, reinjection draft

**Injection Outcome**:
The result of an Injection at its chosen delivery boundary, such as delivered, accepted, rejected, failed, or unknown. It describes boundary handling, not whether downstream item updates or application effects occurred.
_Avoid_: Business effect, update result

**Unknown Injection Outcome**:
An Injection Outcome in which Workbench cannot determine whether a Server Injection was processed. It is neither a confirmed failure nor evidence that repeating the Injection is safe.
_Avoid_: Failed injection, retryable failure

**Repeat Injection**:
A new Injection that intentionally resubmits the same or an equivalent Client Message after an earlier Injection. It is a separate execution and may duplicate server-side effects.
_Avoid_: Automatic retry, safe resend, continuation

**Mutation**:
A deliberate change to an Injection Draft before delivery. Mutation never changes the Injection Source or the application's original activity.
_Avoid_: Replay edit

**Local Injection**:
An Injection carrying an Item Update to a Local Injection Target within the inspected application's browser runtime. It does not enter Lightstreamer Server's update flow.
_Avoid_: Local replay, synthetic replay, local-session injection

**Local Injection Target**:
The selected Subscription that receives a Local Injection. The Logical Update is delivered to every listener currently registered on that Subscription and to no other matching Subscription.
_Avoid_: Captured listener, page-wide target, matching subscriptions

**Server Injection**:
An Injection carrying a Client Message to the server-side application through the inspected client's normal Session. Any resulting Server Updates follow ordinary Lightstreamer fan-out to every applicable subscriber.
_Avoid_: Remote replay, session-targeted injection

**Client Message**:
An application message sent from a Lightstreamer client to the server-side application in the context of its current Session. It is a request, not an item update.
_Avoid_: Upstream update, injected update

**Message Recipe**:
An optional application-supplied suggestion that prepares an exact Client Message Draft from selected Evidence. It is never an inferred translation or an automatic Injection.
_Avoid_: Inferred Client Message, automatic update translation

**Server Update**:
An item update delivered through the normal Lightstreamer Server subscription flow. It is not distinguishable as injection-caused unless it carries Injection Attribution.
_Avoid_: Injection response

**Injection Attribution**:
Optional application-supported metadata that identifies Workbench as the initiator and correlates a Server Injection with resulting Server Updates. Its absence does not change delivery behavior but prevents reliable causal attribution.
_Avoid_: Synthetic marker

**Injected Update**:
A Logical Update known to have been caused by an Injection. One Injection may cause zero, one, or many Injected Updates; a Server Update qualifies only when Injection Attribution provides the causal link.
_Avoid_: Synthetic update, replayed update

### Local Injection Scenarios

**Local Injection Scenario**:
A Panel Session-scoped, explicitly ordered definition of prospective Local Injections and Scenario Checkpoints that share one Local Injection Target. Membership is deliberate and never inferred from visible or filtered Evidence.
_Avoid_: Batch Injection, replay script, queue, playlist

**Scenario Step**:
One stable Scenario member that owns an independent Injection Draft, optional Injection Source, and relative delay for one prospective Local Injection.
_Avoid_: Batch item, queued Injection, event

**Scenario Checkpoint**:
A named, zero-Injection Scenario position that evaluates Scenario Assertions at an exact Workbench read boundary.
_Avoid_: Application checkpoint, server checkpoint

**Scenario Assertion**:
A claim evaluated against a named Injection Outcome, committed Workbench Evidence, or derived Workbench projection at a Scenario Checkpoint. It is not an assertion about arbitrary application state or Authoritative COMMAND State.
_Avoid_: DOM assertion, server assertion, callback assertion

**Scenario Run**:
One deliberate execution of an immutable reviewed Scenario revision. Each executed Scenario Step creates its own Injection, and running the same Scenario again creates a distinct Scenario Run.
_Avoid_: Batch Injection, loop iteration, automatic retry

**Scenario Clock**:
The monotonic active-time clock that controls a Scenario Run's relative delays and assertion windows. Paused or hidden time does not advance it, and it never derives execution order from wall-clock time.
_Avoid_: Capture clock, wall clock, event timestamp

**Scenario Trace**:
The immutable Panel Session-local record of a Scenario Run's reviews, controls, timing, per-Step Injection Outcomes, assertion results, and related Evidence references.
_Avoid_: Event History, server log, application trace

### COMMAND State

**Observed Server COMMAND State**:
The key and row state reconstructed only from captured Server Updates. It may be incomplete; inconsistencies may produce warnings but must not block a Server Injection.
_Avoid_: Observed COMMAND State, authoritative state, server truth

**Local Effective COMMAND State**:
The key and row state projected from Server Updates and successfully delivered Local Injected Updates, in delivery order, for one Subscription. It represents locally delivered Lightstreamer state, not the server's Authoritative COMMAND State.
_Avoid_: Synthetic COMMAND State, combined COMMAND state, local server state

**Authoritative COMMAND State**:
The server-side application state that determines whether a COMMAND action is valid and which updates it produces. Workbench may observe evidence of this state but does not own it.
_Avoid_: Workbench state, local truth

**COMMAND Snapshot**:
A server-delivered initial sequence sufficient to reconstruct the current COMMAND table when snapshots are supported and requested. It can seed both Workbench projections but does not provide direct access to Authoritative COMMAND State.
_Avoid_: Server query, authoritative-state pull
