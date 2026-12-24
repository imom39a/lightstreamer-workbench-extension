# Workbench UI Standard

Status: accepted, 2026-08-04; readability and direct standalone Local Injection amendments accepted 2026-08-29

This is the normative entry point for designing, changing, and reviewing the Lightstreamer Workbench Chrome DevTools panel. It keeps the product optimized for developer investigation rather than conventional web-application presentation, and it defines the minimum evidence required before a UI change is treated as ready.

The primary maintainer owns this standard. Contributors may propose amendments through a focused pull request or internal Project ticket, but a change to a mandatory rule, semantic boundary, or accepted interaction model requires explicit maintainer approval.

## Authority and supporting contracts

Workbench domain language and behavioral boundaries remain authoritative in [CONTEXT.md](../CONTEXT.md), the [architecture](ARCHITECTURE.md), and accepted [ADRs](adr/). This standard governs UI decisions within those boundaries.

The following accepted contracts provide detailed rules:

- [Canonical Developer Journeys](CANONICAL_DEVELOPER_JOURNEYS.md) — the operator, journey priority, completion conditions, and degraded paths.
- [Workbench Workspace Information Architecture](WORKBENCH_WORKSPACE_INFORMATION_ARCHITECTURE.md) — Scoped Evidence Workspace.
- [Standalone Local Injection](#local-injection) — one protected target-anchored raw-JSON Injection Draft with direct, deliberate Local delivery; the accepted Scenario Review boundary remains separate.
- [Local Injection Scenario model](adr/0012-run-local-injection-scenarios-as-immutable-single-target-plans.md) — explicit single-target membership, immutable reviewed Run plans, deterministic controls, fail-closed outcomes, assertions, and traceability.
- [Workbench Panel Density and Docked Layout](WORKBENCH_PANEL_DENSITY_AND_DOCKED_LAYOUT.md) — Elastic Triad.
- [Workbench Keyboard and Operation Model](WORKBENCH_KEYBOARD_AND_OPERATION_MODEL.md) — Roving Instrument.
- [Workbench Visual Semantics](WORKBENCH_VISUAL_SEMANTICS.md) — Plain Ledger.
- [Integrated Activity in Evidence](WORKBENCH_INTEGRATED_ACTIVITY.md) — the compact shared timeline, scoped Context summary, and narrow timeline provenance amendment.

The [panel verification procedure](agents/ui-verification.md) and [independent visual-QA procedure](agents/ui-visual-qa.md) explain how to collect evidence. They do not replace this standard or redefine its change classes. Research and disposable prototypes are decision evidence, not normative product contracts.

When two sources appear to conflict, apply them in this order:

1. domain vocabulary, constraints, and ADRs;
2. this standard;
3. accepted detailed UI contracts;
4. verification procedures;
5. prototype and research evidence.

Escalate a real contradiction to the primary maintainer instead of silently choosing the most convenient rule.

## Governing outcome

Workbench is an expert debugging instrument inside Chrome DevTools. Its core operating sequence is:

> compact live-session orientation → focused investigation → deliberate scoped action

The default journey is evidence-backed diagnosis of incorrect application state. Local Injection is the second core journey. Degraded operation appears contextually. Raw capture, complete COMMAND lifecycle analysis, high-volume history, and export remain one interaction away without becoming permanent peer destinations.

A successful UI helps a developer name the boundary where behavior diverged and cite the evidence. It does not attempt to look like a consumer dashboard, prescribe an investigation taxonomy, or hide Lightstreamer semantics behind generic application language.

## Mandatory design rules

### Developer journey and information architecture

- Use the **Scoped Evidence Workspace**. Ordered Evidence is the dominant working surface, structural Topology chooses Scope, and Context explains the active runtime object or selected Evidence.
- Do not reintroduce permanent Timeline, Topology, and COMMAND State peer destinations.
- Keep Scope, Filter, Find, focus, selection, Capture operation, and Live/Frozen Evidence position independent.
- Keep advanced evidence and contextual actions one interaction away while preserving the originating Scope, selection, Filter, scroll anchor, Live/Frozen position, and safe Draft state.
- Do not add or maintain an investigation-step stack, wizard, task taxonomy, or hidden workflow trail.

### Density, panes, and scroll

- Use **Elastic Triad**: Wide Triad, Normal Stack, Shallow Side, then Focused Compact as available width and height change.
- Geometry may relocate or park Scope and Context; it never changes semantic state or reconstructs an investigation.
- Reduce in the accepted order: unpin Scope, relocate Context, focus one surface, overflow low-frequency actions, then preserve the single-line Evidence stream with horizontal scrolling inside its ledger.
- Every visible pane owns at most one content scroll. The Workbench shell and whole panel never scroll horizontally.
- Use bounded horizontal scrolling only for inherently two-dimensional Evidence or raw documents.
- In selected-Evidence Context, keep Activity summary, Filter selected Evidence, and Evidence metadata as stable collapsed native disclosures ahead of Selected update. Fields remain visible by default; each supporting section stays one interaction away. Keep selected provenance visible outside the disclosures, and keep an unavailable Filter disclosure mounted when no typed action can be offered.
- Promote Local Injection and Source comparison to the full canvas. Promote other document-heavy work only when Context cannot remain useful.
- Wide geometry may expose more context but never capabilities unavailable at compact geometry.

### Keyboard, focus, selection, and contextual commands

- Use **Roving Instrument**. Tab and Shift+Tab are the only cross-surface navigation commands.
- Implement the conventional composite keyboard model completely for every tree, grid, tablist, menu, and splitter.
- Keep focus and selection visibly and programmatically distinct. Passive Capture never moves either.
- Evidence Up/Down moves row focus and selection together; Context updates without stealing focus. Enter deliberately opens Context.
- Consume Escape only for the topmost Workbench-owned transient and restore the exact trigger. Unowned Escape remains available to Chrome DevTools.
- Keep Find, Filter, Jump, and Scope distinct. Control/Command+F opens Search scopes while Scope owns focus, Evidence Find from Evidence or other Workbench chrome, and document-local Find in an active document.
- Context menus accelerate object-scoped actions but never provide the only path to a core action.
- Do not add a command palette, leader-key layer, mnemonic pane mode, remapping system, or second command registry without measured evidence of a concrete bottleneck and a standard amendment.

### Actions, Find, and progressive disclosure

- Keep at most one necessary primary action in each decision context. Accent does not imply domain success.
- Separate global/session actions from Scope- or selection-owned actions, and keep destructive actions visually apart from both.
- Use labelled controls for consequential and unfamiliar actions. A familiar compact icon control still requires an accessible name and discoverable purpose.
- Keep active Filters, shown/total counts, and a one-step reset visible. Equal Shown, Matching and In Scope counts may share one concise label; differing counts remain explicitly qualified. Find moves among matches; it never silently changes the visible Evidence set.
- Evidence Find searches retained Evidence within the current Scope and Filter. Keep the query focused while revealing each match below the sticky ledger header, highlight matching text, and explain matches in hidden fields with a bounded field/value excerpt. **Inspect match** deliberately selects the event and opens Context; Find navigation alone does not replace selection.
- Keep Find results at one committed read point while Capture continues. Report newer Evidence for explicit refresh and expired retained results for recovery. Closing Find restores the originating Live/Frozen investigation and available scroll anchor. Next/Previous and match counts cover all results, independently of the bounded rendered window.
- **Search scopes** lives within the existing Scope surface. It searches the complete structural projection, including collapsed branches, and identifies results by type, identity, ancestor path, and lifecycle. Typing and result navigation do not commit Scope; Enter or pointer activation does. Closing restores tree expansion, scroll, and the exact trigger. Search adds no permanent destination or COMMAND-key Topology nodes.
- Use overflow menus and Context for infrequent controls, advanced Evidence, and raw detail.
- Do not progressively hide Capture operation, observation Coverage, current Scope, active Filters, selection, textual provenance, material diagnostics, or the final Local Injection Target and action.
- Preserve a visible route to every core action. Hover, right-click, and shortcuts may accelerate but never exclusively own a capability.

### Visual semantics and text

- Use **Plain Ledger**: explicit text first, stable placement second, typography and limited shape third, and color only as reinforcement.
- Render structural Scope rows as type/state, identity, and captured-facts priority blocks. Render Ordered Evidence as Op / Key or item / Data. Only Op is pinned horizontally; exact keys are single-line and never truncated, and keys plus data share the ledger scroll. Retained order and event identity remain independent in metadata and accessible labels.
- Keep Capture operation, observation Coverage, retained/accepted Evidence and storage tier, Live/Frozen position, runtime lifecycle, provenance, Snapshot/Live phase, COMMAND operation, diagnostics, Injection readiness/outcome, and interaction state independent. Keep the compact History status in the existing footer status line so every Capture, Coverage, and View label stays complete without increasing operating-strip height.
- Keep provenance textual and explicit at every density. In the approved compact Evidence stream, concise annotations may accompany Op instead of repeating full provenance and phase columns; their exact meanings remain in Codes, accessible row labels, and selected Context. Local Injection must retain an explicit visible Local annotation. Do not use provenance colors or treat Local as success, except the explicit shape-and-text-reinforced LOCAL mark within the [integrated Activity timeline](WORKBENCH_INTEGRATED_ACTIVITY.md#narrow-provenance-amendment).
- Keep `ADD`, `UPDATE`, and `DELETE` neutral. A COMMAND verb is not diagnostic severity.
- Reserve generic selection fill plus a leading marker for selection and an independent outline for focus.
- Pair every material diagnostic with severity text, affected Evidence or object, consequence, and one relevant inspection or recovery route.
- Keep raw JSON syntax styling free of Workbench provenance, mutability, validation, and COMMAND meaning. Place those semantics outside the document.
- Keep active operational Capture, History, storage, Activity-aggregation, canonical current-runtime recovery, and runtime-Scope conditions in the global footer until they end or the developer individually dismisses their footer copy. Every dismissible footer condition also belongs in the promoted **Notifications** document; dismissal changes presentation only, never Evidence or its Diagnostic Observation, and resolution clears the dismissal so a later recurrence surfaces again. Recurring Lightstreamer notices belong once in Notifications, with supporting Evidence or affected Scope routes, not in Ordered Evidence or Context banners. Notification filters are independent of Evidence Scope and Filter. At shallow geometry, preserve a complete condition heading, affected identity, Dismiss action, and visible details cue instead of clipping long copy. Keep workflow-local validation and outcomes at their own decision boundary.
- Use sentence case, active voice, Lightstreamer-native terms, and direct recovery guidance. Avoid card dashboards, badge necklaces, hover-only meaning, decorative metrics, and private icon vocabularies.
- Preserve the same meaning in Dark, Light, Follow DevTools, zoom, grayscale, and forced-colors conditions.

### COMMAND lifecycles

- Keep captured `ADD`, `UPDATE`, and `DELETE` operations, key identity, Fields, snapshot/live phase, provenance, and retained Event order directly inspectable.
- Do not expose a general-purpose reconstructed COMMAND-state summary or comparison. Derived COMMAND state remains an internal service for Draft validation, Scenarios, Checkpoints, and diagnostics.
- Surface COMMAND state only at a concrete decision boundary where it provides unique actionable value; a neutral status, duplicate summary, or “inspect state” doorway does not qualify.
- Never present an internal derivation as Authoritative COMMAND State.

### Local Injection

- Never edit Captured Item Update evidence in place. Create a separate Injection Draft from an immutable Injection Source or explicit source-free authoring entry.
- The standalone workflow contains one protected target-anchored Draft. A Scenario is a separate mutually protected temporary document whose membership is always explicit; visible Evidence never joins either document automatically.
- Raw JSON is the primary editor. Keep Subscription instance, Session, item identity, Source, validation, target, and execution boundary protected outside the editable document.
- A captured Draft opens with Compare Source active so the immutable Source-to-Draft difference is the default preview. The developer may close or reopen that comparison; side-by-side comparison uses one synchronized scroll and narrower layouts use inline comparison. A source-free authored Draft shows only the Draft.
- The standalone authoring surface is also its delivery preview. Keep exact target, Source or authored state, validation, Local-only boundary, and expected delivery scope visible, then expose one labelled **Inject locally** action on that same surface. Do not add a second standalone Review document or confirmation step.
- Activating **Inject locally** must atomically freeze, fingerprint, and revalidate the Draft and target before the single delivery attempt. An invalid, changed, or retired target blocks execution in place. This internal preflight is not a second user-visible step.
- There is no Local Injection or Scenario execution keyboard shortcut.
- State that Local Injection delivers one Logical Update locally to current listeners and does not contact Lightstreamer Server.
- Successful Evidence is explicitly Local. Internal local-effective COMMAND state may advance only after that Evidence commits; captured Server Evidence remains unchanged.
- Invalid and stale Drafts say that no Injection was attempted. Failed or uncertain outcomes state only what Workbench can prove and preserve safe recovery.
- Never silently retarget, discard, repeat, or broaden a Local Injection.
- A Local Injection Scenario is a temporary promoted document, never a permanent destination or an implicit interpretation of a Draft Set, selection, Filter, Evidence range, or visual order.
- Scenario Review seals one exact Subscription target and explicit ordered Steps into an immutable Run. Each Step remains one independently identified Local Injection with its own Draft, Outcome, and Evidence correlation.
- Timed Runs remain serial and visible. Pause, Stop, hidden-panel behavior, drift, partial or unknown delivery, Evidence failure, assertions, and deliberate Run-again behavior follow ADR 0012; no control silently retries, loops, rolls back, or executes while hidden.

### Server Injection

- Server Injection always sends one Client Message through the inspected official client's current `sendMessage` path. It never manufactures an inbound Item Update or proves a downstream application effect.
- An agent-prepared Server Injection remains a protected document in the existing Server Injection surface. Its Review shows the exact page, Client, current Session, body, sequence, timeout, and enqueue choice before the approval action.
- Require a separate, visible human **Approve exact Client Message for agent send** action for each agent-prepared message. No agent tool or Local Injection grant can approve it. Approval is one-use and binds the exact reviewed target and arguments; any edit, retarget, Session change, or agent-access revocation clears it.
- After approval, the agent may request one send using the same request ID. Duplicate requests retrieve the existing receipt, and an Unknown outcome remains terminal; never retry automatically. A deliberate Repeat is a new message requiring a new human review and approval.

## Destructive and consequential actions

- Prefer Undo over confirmation when recovery is reliable.
- Require inline confirmation when an action permanently loses session Evidence, discards an edited Injection Draft, or cannot be safely reconstructed.
- For one standalone Local Injection, use the authoring surface as the preview and keep its direct **Inject locally** action adjacent to the exact target, Source/Draft state, Local-only boundary, validation, and expected delivery scope. Scenario Review remains the explicit step that seals an immutable multi-Step Run. Do not add a generic confirmation modal to either workflow.
- Name the verb, object, and scope, such as `Discard draft` or `Clear 12,482 retained events`.
- Separate destructive actions from routine controls. Never make them icon-only, default-focused, or directly executable through a keyboard shortcut.
- Keep the reason beside a disabled consequential action. Confirmation cannot make an invalid or stale target safe.
- Require explicit retargeting when a target retires or becomes incompatible.

## Permanent-surface and shared-component gate

A new permanent surface is justified only when all of the following are true:

1. it serves a recurring, accepted developer journey;
2. it owns independent, persistent state or scroll that cannot remain useful in Scope, Evidence, Context, or a promoted document;
3. contextual disclosure would materially obstruct the journey rather than merely require one deliberate interaction;
4. compact, normal, and relevant shallow/wide scenarios demonstrate useful fit, reachability, restoration, and keyboard behavior;
5. the primary maintainer explicitly approves the new workspace responsibility.

Otherwise use Context, a contextual action or menu, a bounded transient, or a temporary promoted document.

Add a reusable shared component only after the same semantic and interaction contract appears in at least two accepted workflows. A focused module may still own one workflow; it does not enter a generic component library until reuse is proven. Shared components do not invent new semantics or override the composite keyboard, density, visual, and restoration rules above.

## UI change classes

Classify every change in its pull request or internal Project ticket. When multiple classes apply, use the highest class. The primary maintainer resolves uncertainty.

### 1. Non-UI

Use for documentation, internal refactoring, tests, build changes, or other work with no browser-visible behavior or presentation change.

Required evidence:

- review affected links, commands, and claims;
- run the tests and static checks capable of detecting the changed behavior;
- state why no UI scenario or screenshot is affected.

A refactor that changes rendered DOM, accessible state, timing, focus, geometry, or user-visible output is not Non-UI.

### 2. Bounded UI

Use for copy, styling, or a behavior correction that remains entirely inside an accepted surface, interaction, and semantic pattern. It cannot introduce a new control, workflow, permanent surface, keyboard contract, provenance meaning, consequential action, or baseline update.

Required evidence:

- first add or update a failing user-facing test at the lowest capable seam;
- use a deterministic affected scenario;
- exercise the relevant compact and normal geometry when text, reachability, or layout can change;
- inspect affected screenshots in the representative theme, and exercise both Dark and Light when a visual token or semantic treatment changes;
- record keyboard/focus and accessibility checks relevant to the changed control or state;
- run `npm run typecheck`, `npm test`, `npm run test:ui`, and `npm run build`;
- run `npm run test:ui:extension` or the appropriate `fixture:*` proof when the shipped DevTools or inspected-page boundary is affected.

### 3. Material UI

Use for any new control or workflow; workspace, layout, navigation, visual hierarchy, keyboard, focus, selection, semantic, provenance, Local Injection, destructive-action, Export, Ordered Evidence, Scope/Topology, COMMAND lifecycle, or accessibility change; a permanent-surface/shared-component decision; or any visual-baseline creation or update.

Material UI requires all Bounded UI evidence plus:

- deterministic primary, empty/degraded, failure, and high-volume scenarios relevant to the changed journey;
- compact and normal geometry plus relevant shallow and wide geometry;
- representative Dark and Light themes, with forced-colors/non-color inspection when semantic presentation changes;
- keyboard traversal, focus restoration/visibility, accessible names/states, and axe serious/critical results;
- base, changed, and diff artifacts for every affected visual baseline, with an explanation for intentional updates;
- an independent visual-QA packet and recorded outcome under [Independent visual QA](agents/ui-visual-qa.md);
- explicit maintainer approval.

Automated checks, an updated baseline, or implementation rationale alone cannot satisfy Material UI review.

## Review record

The pull request or internal Project ticket records:

- change class and affected developer journey;
- acceptance criteria and changed workflows;
- deterministic scenarios, viewport sizes, and themes;
- exact commands and browser/extension/fixture tests run;
- inspected screenshot and diff artifacts;
- accessibility and keyboard/focus results;
- independent visual-QA findings and outcome when required;
- intentional baseline changes;
- any standard exception or amendment.

Private production Capture data is never required. Use deterministic local fixtures and redact application-controlled values from shared artifacts.

## Exceptions and amendments

There are no silent or permanent waivers.

An exception record identifies:

- the exact rule being bypassed;
- affected workflow and scope;
- reason and alternatives considered;
- verification evidence still collected;
- approving maintainer;
- removal or revisit trigger and follow-up owner.

An exception applies to one change. If the same exception is requested a second time, amend the standard through explicit maintainer approval instead of accumulating local deviations.

An emergency fix may land with reduced evidence only when the omitted checks, risk, follow-up owner, and completion trigger are recorded. Emergency status does not waive domain, privacy, permission, Capture-observational, provenance, or Local Injection safety boundaries.

Update this standard and every directly affected contract in the same focused change. Do not edit a prototype to imply that an accepted product rule changed.

## Vocabulary resolution

UI change class, permanent surface, shared component, visual-QA packet, exception, and amendment are product-process language rather than Lightstreamer domain concepts. No `CONTEXT.md` change is required. Existing Capture, Evidence, Injection, Injection Source, Injection Draft, Injection Outcome, Local Injection Target, Server Update, Injected Update, and internal COMMAND-state language remains authoritative.

## Browser agent access

Each new DevTools panel starts with **Agent access Off**. The compact
header shortcut next to View opens **More actions → Agent access and setup**
without granting access. Focus the action and keep the permission notice
in view, including when the panel is docked at shallow height. Back restores
focus to the shortcut.

**Use browser agent** grants a trusted browser agent inspection and Local
Injection for this Panel Session. Explain that requested data may reach the
model provider, Local Injection can trigger application actions and each
Client Message requires separate human approval. Keep the browser guide
beside these controls.

**Waiting** covers initialization. **On** means the panel API is ready.
It makes no claim about the presence or activity of an agent. **Turn agent
access off** revokes access and removes the API. Closing the panel also
revokes the grant. On failure, show Off and offer an explicit retry.
Reconnecting never repeats an Injection or resumes a Scenario. Panel access
and website grants have independent controls and lifetimes.

This Material UI change supersedes the former automatic panel connection.
See [browser-only panel verification](agents/browser-only-ui-evidence.md).

### Toolbar website authorization

The extension icon is the single management surface for website grants.
Show the exact origin and permission lifetime before allowing access.
Distinguish authorization from an active session. Show an ON badge during
Capture. Support stopping one session and revoking a website from the
saved list. Explain the effect on temporary Evidence and focus Cancel
before either destructive action. Scope each positive message approval
to the displayed Client, Session, message body, sequence, timeout and
enqueue choice. Replacing a review invalidates the old controls. Keep
keyboard navigation, forced colors and long-content scrolling usable
inside the browser popup. See the [verification record](agents/direct-browser-agent-evidence.md).

## Acceptance record

The product owner explicitly approved, one decision at a time:

1. this file as the normative entry point, owned by the primary maintainer;
2. the permanent-surface and shared-component gate;
3. Non-UI, Bounded UI, and Material UI change classes with proportional evidence;
4. the scoped exception and amendment process;
5. the destructive and consequential action contract;
6. this complete policy as the shared understanding for future Workbench UI changes.

## Single-line key and JSON stream amendment — 2026-09-11

The primary maintainer approved the key-first Evidence stream, historical Codes reference and operation mapping, with complete, single-line, horizontally scrollable keys. This supersedes the 2026-08-29 four-column/two-line **Evidence** grammar; the structural Scope priority blocks remain accepted.

The stream uses Op / Key or item / Data with a fixed 30px row rhythm. Only Op is pinned horizontally. Exact COMMAND keys, or the applicable item/subscription/client identity, size their column to content; they never wrap or use ellipsis. The key and captured data scroll together within the existing bounded Evidence window. No event number or repeated Item Update column returns. Exact retained sequence, event identity, timestamp, provenance, phase, and command remain inspectable through accessible labels and Context.

The historical TLCP and Workbench capture codes remain distinct in a bounded **Codes** reference. U means Item Update regardless of COMMAND ADD/UPDATE/DELETE; command, snapshot and Local annotations do not redefine U. Newer Workbench evidence receives explicit additional meanings, without implying literal wire capture. **Readable** shows application field values and labels decoded JSON strings; **Raw fields** preserves captured types. Large previews are explicitly bounded with full evidence available in Context. Captured values, injection boundaries, chronology, Find, Filter, Scope and selection are unchanged.

This is a Material UI change, approved by the maintainer in Codex thread `01a08ba4-a8cb-7e00-91e4-c44ab0337388`. Dark-only including forced colors remains the preceding explicit theme decision. Production evidence and independent review are recorded in [key/JSON stream verification](agents/key-json-stream-evidence.md).


## Contextual search amendment — 2026-09-28

The maintainer approved implementation, testing, and merge of contextual Evidence
Find and Search scopes, including read-only agent access, in Codex thread
`01a0e740-ef84-7932-ba47-acef99639019`. This is a Material UI change within the
existing Evidence, Scope, and Context surfaces. It adds no permanent destination.
The rules above govern complete retained matching, deliberate inspection, explicit
refresh, Scope commitment, and contextual keyboard routing. The existing Dark-only
and forced-colors theme decision remains in effect. Verification and independent
review are recorded with the implementation pull request.


## Panel simplification amendment — 2026-09-30

The maintainer requested removal of the audit's redundant controls and repeated
copy, with implementation and verification through local tickets 01–18. This
Material UI batch retains the accepted workspace, provenance, exact-target
Injection and diagnostic boundaries.

- Park is the standalone Draft return route. Resume preserves its editor and
  investigation; no separate minimized Draft state is maintained.
- Standalone Draft readiness appears once beside Inject locally. Exact target,
  Session, Source, delivery and Local-only boundary remain protected and visible.
- Short captured Source/Draft comparisons show their unchanged payload without
  automatic unchanged-region folding.
- Scope belongs in the workspace Scope strip. Equal Evidence counts share one
  label; differing or range-qualified counts retain their distinct meanings.
- Filter discovery counts describe Scope and the other applied Filter criteria,
  excluding the explored facet's criterion. A value-label search qualifies the
  distinct value count, never the Evidence count.
- Copy and Export lead More actions, with destructive Clear separated last.
  Settings, counters, technical diagnoses and trace identities use the existing
  native Details pattern. Material limitations, drift, unavailable Evidence,
  invalid authoring and delivery outcomes remain visible at their owning boundary.

The earlier Light theme requirements are superseded by the accepted Dark-only
product amendment; forced-colors verification remains required. This batch does
not add a permanent surface or a shared component library.

Implementation, regression and independent-review evidence is recorded in
[panel simplification verification](agents/panel-simplification-evidence.md).

## Captured-update Scenario workspace amendment — 2026-10-01

The maintainer approved the captured-update workspace because composition across
thousands of events needs persistent search and selection beside an ordered
Scenario queue. The maintainer explicitly authorized implementation and thorough
regression and agent verification with Sol 6.1 medium subagents in Codex thread
`01a0f513-11cb-7870-aad6-51697e61b98c`.

This Material UI change replaces the Scenario overlay picker and all-mounted
member editors inside the existing temporary Scenario document. Bounded capture
pages, explicit batch Add, one focused editor, visible refusal/recovery and
compact/shallow surface switching are accepted. Native controls and private
Scenario components introduce no permanent destination or shared component
library. The Dark-only and forced-colors decision remains in effect.

The directly affected workspace, keyboard and ADR 0012 interaction contracts
record the new composition model. Immutable Source, explicit membership, exact
target/Session, Local-only delivery, capacity, Checkpoints, separate reviewed
Run and human/agent execution ownership remain protected. Implementation and
verification are recorded in
[Scenario capture workspace evidence](agents/scenario-capture-workspace-evidence.md).
