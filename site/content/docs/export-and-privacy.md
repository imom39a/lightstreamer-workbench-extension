Review downloads and clipboard contents before sharing. Even one field can contain private data.

## Export Evidence

1. Select the smallest useful [Scope]({{site}}docs/workspace/#runtime-scope).
2. Open **More actions → Export Scope…**.
3. Under **Redact sensitive categories**, choose what to hide. Check item names, COMMAND keys and identifiers.
4. Leave **Include complete establishment and COMMAND generation evidence** unchecked unless you need that detail.
5. Choose **Download JSON** for structured data or **Download HTML** for an offline report.

Both formats save a local snapshot. Structural exports exclude connection credentials and Client Message bodies. Other application data can remain visible.

For events matching Scope and Filter, use **Copy retained scoped Evidence**. This bulk copy redacts Client Message bodies, processed responses and denial text. A raw copy of one event can expose those values.

## Store data categories

Store disclosures cover data Workbench can process locally or share with an agent. Depending on the application, values can contain personal, health, financial, authentication, communication or location information.

Workbench sees the inspected page's URL and any location values the app supplies. It requests neither browser history nor device location. Workbench never sends captured Evidence to the maintainers.

## Agent access

Access starts off. Workbench uses Native Messaging to connect the Node companion. **Local programs running as your user** can request Workbench tools for authorized websites. Agents may retain results or send them to their model provider.

**Stop session** keeps the grant. **Revoke access** removes it for every tab on that origin. Neither opening DevTools nor allowing a website shares your panel history. In Workbench 2.3.0, choosing **Share history** in the toolbar grants read-only access to retained and incoming panel Evidence, including earlier websites. **Stop sharing** ends that access. Review [what agents can access]({{site}}docs/agent-access/#access-and-data).

## Temporary storage

Each website or panel session starts with an empty [Event History]({{site}}docs/evidence/#retained-history). Workbench attempts erasure when the session ends. A crash can leave residual data until a later cleanup. Downloads and clipboard copies persist separately.

## Usage analytics

Change **Share usage analytics** under **More actions → Help & resources → Usage analytics**.

- **Chrome** enables analytics by default in configured production builds.
- **Firefox** starts with analytics off. To enable it, turn on the setting, select **Request Firefox permission** when prompted and choose **Allow**. Cancel or Deny leaves analytics off and the panel usable.

When enabled, the extension sends fixed feature names, foreground engagement, coarse outcomes, version, time and a random installation identifier to Google Analytics. It excludes Evidence, payloads, inspected URLs, search text, Drafts and raw errors.

Turning analytics off or removing Firefox's optional technical-and-interaction permission clears the identifier and analytics session. Granting permission later preserves an explicit Workbench opt-out.

This website measures visits separately and can set first-party analytics cookies. It receives no Workbench Evidence. [Turn off website analytics]({{site}}privacy/#website-analytics) in this browser or read the [Privacy policy]({{site}}privacy/).
