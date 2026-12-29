<div class="intro">
  <a class="release-link" href="{{site}}releases/"><span>v2.3.0</span> Search and compare COMMAND rows <span aria-hidden="true">→</span></a>
  <h1>Debug Lightstreamer<br>with <em>your AI agent</em></h1>
  <p>Inspect live updates with Claude Code, Codex or Kiro. Use Workbench in DevTools to trace subscriptions and test changes yourself.</p>
  <div class="install-links">
    <a class="store-button" href="{{store}}" target="_blank" rel="noopener noreferrer">Add to Chrome</a>
    <a class="store-button secondary" href="https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/" target="_blank" rel="noopener noreferrer">Add to Firefox</a>
    <a class="guide-link" href="{{site}}docs/agent-access/">Set up your agent <span aria-hidden="true">→</span></a>
  </div>
</div>

<section class="showcase" aria-label="Explore the Workbench panel" data-tabs="preview">
  <div data-tab="Inspect activity">
    <h2 id="inspect">Inspect activity</h2>
    <figure>
      <img src="{{site}}assets/app-workspace-context.png" alt="Workbench panel with Runtime Scope on the left, Ordered Evidence in the center and Context on the right." width="960" height="600" fetchpriority="high">
      <figcaption>Follow an Item Update from a Subscription to its fields. <a href="{{site}}docs/developer-guide/">Inspect activity <span aria-hidden="true">→</span></a></figcaption>
    </figure>
  </div>
  <div data-tab="Local Injection">
    <h2 id="local-injection">Local Injection</h2>
    <figure>
      <img src="{{site}}assets/app-local-injection-editor.png" loading="lazy" alt="Workbench Local Injection editor showing a draft beside the captured update." width="960" height="600">
      <figcaption>Test how your page handles a changed Item Update without changing the backend. <a href="{{site}}docs/local-injection/">Try Local Injection <span aria-hidden="true">→</span></a></figcaption>
    </figure>
  </div>
  <div data-tab="Server Injection">
    <h2 id="server-injection">Server Injection</h2>
    <figure>
      <img src="{{site}}assets/app-server-injection.png" loading="lazy" alt="Workbench Server Injection editor for reviewing a Client Message before sending it." width="960" height="600">
      <figcaption>Review a real Client Message and its target before sending it. <a href="{{site}}docs/server-injection/">Review a message <span aria-hidden="true">→</span></a></figcaption>
    </figure>
  </div>
</section>

<section class="walkthrough" aria-labelledby="connect">
  <div class="guide-title">
    <span class="eyebrow">Agent quickstart</span>
    <h2 id="connect">Connect your agent</h2>
    <p>Start with a page that uses the official Lightstreamer Web Client. DevTools can stay closed.</p>
    <a href="{{site}}docs/">Read the docs <span aria-hidden="true">→</span></a>
  </div>
  <ol class="steps">
    <li>
      <h3>Install the extension</h3>
      <p>Get Workbench for <a href="{{store}}" target="_blank" rel="noopener noreferrer">Chrome</a> or <a href="https://addons.mozilla.org/en-US/firefox/addon/lightstreamer-workbench/" target="_blank" rel="noopener noreferrer">desktop Firefox</a>.</p>
    </li>
    <li>
      <h3>Run setup once with npx</h3>
      <p>Install <a href="https://nodejs.org/en/download" target="_blank" rel="noopener noreferrer">Node.js 22.12+</a> on the same computer. Use <code>npx.cmd</code> in Windows PowerShell.</p>
      <p>For Workbench 2.3.0, run the command below to set up companion 0.3.0 from npm. Still on 2.2.0? <a href="{{site}}docs/agent-access/#workbench-220">Use companion 0.2.0</a>.</p>
      {{browser-commands}}
      <p>Save the printed settings. Follow the guide for your agent.</p>
      <div class="agents">
        <a href="{{site}}docs/agent-access/#claude-code">Claude Code</a>
        <a href="{{site}}docs/agent-access/#codex">Codex</a>
        <a href="{{site}}docs/agent-access/#kiro">Kiro</a>
        <a href="{{site}}docs/agent-access/#cursor">Cursor</a>
        <a href="{{site}}docs/agent-access/#vs-code">VS Code</a>
        <a href="{{site}}docs/agent-access/#gemini-cli">Gemini CLI</a>
      </div>
    </li>
    <li>
      <h3>Allow your website</h3>
      <p>Select the Workbench icon. Check the origin and choose <strong>Allow on this website</strong>. Other programs running as your user can access allowed sites. Requested Evidence may reach your model provider.</p>
      <a href="{{site}}docs/agent-access/#check-the-connection">Try your first request <span aria-hidden="true">→</span></a>
    </li>
  </ol>
</section>

<section class="questions" aria-labelledby="questions">
  <div class="guide-title">
    <h2 id="questions">Common questions</h2>
    <a href="{{site}}docs/faq/">All questions <span aria-hidden="true">→</span></a>
  </div>
  <div>
    <details><summary>Can I use Workbench without an agent?</summary><p>Yes. Install the extension and <a href="{{site}}docs/getting-started/">open the DevTools panel</a>. Manual inspection needs only the extension.</p></details>
    <details><summary>Which websites can my agent see?</summary><p>Only sites you allow. Access covers all regular tabs on the same origin in that profile. <a href="{{site}}docs/agent-access/#access-and-data">Revoke access</a> from the toolbar to remove permission.</p></details>
    <details><summary>Why does the popup say there is no active session?</summary><p>Permission lets your agent start a session. Ask it to start Capture, then check for new activity. <a href="{{site}}docs/troubleshooting/#an-agent-cannot-find-workbench">Check your connection</a>.</p></details>
  </div>
</section>
