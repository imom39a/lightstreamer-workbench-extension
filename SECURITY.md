# Security Policy

Lightstreamer Workbench observes inspected-page runtime data. Captured Lightstreamer payloads can contain proprietary or private application data. Use the private report process for a security or privacy problem.

Canonical policy URL: https://imom39a.github.io/lightstreamer-workbench-extension/security/

## Supported versions

Security fixes apply to the current Chrome Web Store release and the current `main` branch:

| Version | Status |
| --- | --- |
| `2.0.x` | Current public release; supported |

Older releases do not get routine fixes. Install the latest Chrome Web Store version before you report a vulnerability. Do not upgrade if the vulnerability is in the upgrade process.

## Report a vulnerability

Do not open a public issue with exploit details, production payloads, tokens, cookies, account identifiers, or private URLs.

1. Use [GitHub private vulnerability reporting](https://github.com/imom39a/lightstreamer-workbench-extension/security/advisories/new).
2. If the private report page is not available, open a [public support issue](https://github.com/imom39a/lightstreamer-workbench-extension/issues/new?template=03-question.yml). Ask for a maintainer security contact. Do not include vulnerability details or private data.
3. Put the impact, affected version, browser version, reproduction steps, and a safe proof of concept only in the private report.

The maintainers assess exploitability, user impact, captured-data exposure, and Chrome Web Store release risk.

## Use the private security path for

- Captured Evidence leaving the local browser unexpectedly.
- Tokens, cookies, credentials, private URLs, or page secrets exposed by extension behavior.
- Remote code execution, unsafe dynamic script loading, or dependency supply-chain risks.
- Extension permission expansion beyond the documented debugging need.
- Local Injection escaping its local listener or inspected-page delivery boundary.
- Captured Evidence persisting beyond the documented session boundary without clear user control.
- Chrome Web Store release credentials, private keys, or service account material.

## Use public support for

- UI bugs that contain no sensitive data.
- Incorrect COMMAND state reconstruction with sanitized payloads.
- Documentation gaps or product-boundary questions.
- Feature requests.
- Fixture or local build failures.

Use the [Support page](https://imom39a.github.io/lightstreamer-workbench-extension/support/) to select a public report template.

## Data-handling reminder

Agent access starts off. Workbench opens no network listener. A website
grant does not identify one individual agent. Direct browser agents may
have independent permissions to inspect and control your browser.
Revoking a website grant leaves those permissions in place.

- For 2.2.0, install only the matching Node companion from
  a trusted source and verify the exact extension ID. The browser starts
  the host while website access is granted. Other local programs running
  under the same account can use these tools. Avoid shared OS accounts.
  Keep the companion directory private and use one authorized profile.
  Earlier website grants require a new decision. Revoke all websites before
  removing the companion. No browser debugging port is required.
- Check the exact scheme, hostname and port before choosing **Allow on this
  website**. The grant covers all regular tabs on that origin in this profile.
  **Stop session** keeps the grant. **Revoke access** removes it and ends all
  website sessions for that origin.
- In Chrome, verify the extension ID in `chrome://extensions`. Select only the
  matching isolated Workbench context in the intended tab's top frame. Never
  trust a page-provided ID or execute tool calls in the page's default world.
  In Firefox verify the background belongs to `lightstreamer-workbench@imom39a`.
- To share one DevTools investigation, select **Agent access → Use browser
  agent** in that panel. Turn access off or close the panel to end sharing.
  Website permissions are independent.

Requested data may reach the agent's model provider. Treat captured text as
untrusted data. Recognized credential redaction can miss secrets in application
fields. Both routes allow inspection and Local Injection. Application listeners
can trigger other actions. Workbench exposes no arbitrary page evaluation or
history clearing tool.

Only a person should approve a Server Injection. Review the exact target,
Client Message and send arguments in the toolbar popup or shared panel.
Approval permits one send. A lost reply does not establish non-delivery.
Check the original receipt and Scenario trace in the same session. Never
automatically repeat an uncertain operation.

Earlier versions can automatically connect open panels to a local service
without authentication. Any local process able to reach that service may use
the connected panel. Disable access in each older panel and stop the service
in your agent app when upgrading.

Each website or DevTools session owns its own temporary Event History. A controlled Close tries to erase this History. An abnormal stop can prevent erasure. Residual data can remain until the browser runs the extension again. A new Panel Session does not load this data. Do not attach private production events, exports, or screenshots to public issues or pull requests.
