---
status: accepted
---

# Support Firefox with shared Workbench behavior and separate browser packages

Chrome and desktop Firefox share Workbench source and agent behavior.
They have separate manifests and store packages with the same version.
The initial Mozilla Add-ons submission was an independent manual step.

Each Panel Session owns its temporary Evidence and Injection operations.
Browser access stays in the profile that owns the inspected tab. Firefox
uses its extension background and the per-browser Node companion.
The [agent decision](0016-panel-owned-agent-access.md) keeps website
grants, read-only panel sharing and send approvals in the toolbar. Firefox uses the fixed add-on ID for Native
Messaging. Website grants require a fresh user decision for this change.

Firefox supports regular desktop browsing on Windows, macOS and Linux.
Firefox 140 is the minimum for built-in data consent. Usage analytics
requires its optional Firefox grant and the saved Workbench preference
under [ADR 0015](0015-measure-extension-usage-with-a-closed-analytics-vocabulary.md).
Installation consent never enables agent access automatically.

## Original release decision

This direction trades browser integration and separate store review for reuse of the generic Lightstreamer model and accepted runtime contracts. The user confirmed this plan on October 6, 2026. Publisher account readiness, permanent ID approval, and personal policy review are complete. The user called out the ready Chrome source and requested publication to both stores with the same version, after landing completed work on main. That approved source was committed and pushed as `637e20c`; both browser packages target version `2.0.9`. The [GitHub Project execution plan](https://github.com/users/imom39a/projects/2?pane=issue&itemId=263786391) records the dependency-ordered work.

## Website authorization — December 19, 2026

Desktop Firefox uses the same toolbar authorization, document binding and
per-message review as Chrome. See [ADR 0016](0016-panel-owned-agent-access.md).
The direct interface lives in Firefox's background view. Its profile UUID and
the permanent add-on identity remain distinct. The two browsers keep their
own origin permissions and session histories. Firefox's installation consent
remains required and its optional analytics permission is unchanged. Neither
permission automatically authorizes a website.
