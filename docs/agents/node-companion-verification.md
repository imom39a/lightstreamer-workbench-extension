# Workbench 2.2.0 and Node companion 0.2.0 verification

These are local development checks from December 28, 2026. The browser
tests use disposable homes and profiles. The MCP client uses the stdio
configuration printed by setup. No store build or publication is implied.

## Website session

- Chrome for Testing 151 on macOS passed `npm run agent:test:companion`.
  The harness operated the real toolbar, detached the background debugger
  and exercised the tools over Native Messaging. The grant alone left
  Capture off. A different origin was rejected. Stop and revocation ended
  access to the session. Relaunching Chrome with no debugging port preserved
  the grant and allowed a fresh session without another popup interaction.
- On Linux, terminating Chrome with SIGTERM could restore the prior tab
  alongside the requested one. The test now quits the first browser normally
  and checks its exit code. Chrome for Testing 151.0.7922.34 in an offline
  Linux container and Chrome 151 on macOS each reopened one authorized tab
  and started a fresh session without a debugging port.
- Firefox 161.0.1 on macOS passed
  `npm run agent:test:firefox-site -- --companion --official` with a temporary
  add-on. Its per-user manifest directory was inside the disposable home.
- Both browsers passed the official-client fixture through MCP. A Local
  Injection changed the disposable app and produced one local Evidence
  record. A Scenario Checkpoint passed. A Server Injection was blocked
  until a person could review the exact message in the popup. The test
  harness approved that fixture message and verified one send.
- Both browsers passed the 65-second idle check. Direct browser access
  was also tested separately.
- The npm archive installed offline with Node 22.12.0. Discovery returned
  39 tools. The prompt and read resource worked with the browser closed.
  A tool call without a host returned an access error.

## Agent configuration

With temporary settings on macOS, Claude Code 2.1.332 and Codex CLI 0.160.1
accepted the generated Chrome, Firefox and Edge commands, including paths
with spaces. Both clients listed and removed the entries. Claude Code
reported a connected stdio server. Codex returned the exact command and
arguments in its JSON configuration. These checks used a test Edge ID and
did not start browser sessions from either client.

## Toolbar popup

Bounded UI work updated the heading, consent text and connection status.
The initial Chrome check failed on the previous heading. The production
popup was inspected in its dark theme in the initial, unavailable and
connected states. The Chrome proof saves these states to
`test-results/chrome-site-agent/`. No panel baseline changed.

A separate layout check rendered the built popup with simulated status
replies at 300 and 388 pixels wide. The text wrapped without horizontal
overflow. Keyboard focus stayed on Revoke access across a connection change.
Opening confirmation focused Cancel and cancelling restored the trigger.
Axe reported no serious or critical violations at either width.

## Remaining platform checks

Windows host registration was simulated. Live Windows, Edge and Kiro CLI
remain unverified. Use [the Windows test plan](kiro-edge-verification.md).
