// Progressive enhancement. Setup commands and all guide sections are in the HTML.
(() => {
  const commands = Array.from(document.querySelectorAll("[data-browser-command] pre code"),
    code => ({ code, template: code.textContent }));
  const selections = new Map();

  function setBrowserParam(url, browser) {
    if (browser === "chrome") url.searchParams.delete("browser");
    else url.searchParams.set("browser", browser);
  }

  function chooseBrowser(browser) {
    for (const { code, template } of commands) {
      code.textContent = template.replaceAll("chrome", browser);
    }
    for (const link of document.querySelectorAll('a[href^="/"][href*="/docs/agent-access/"]')) {
      const url = new URL(link.href);
      setBrowserParam(url, browser);
      link.setAttribute("href", url.pathname + url.search + url.hash);
    }
  }

  for (const group of document.querySelectorAll("[data-tabs]")) {
    const panels = [...group.querySelectorAll(":scope > [data-tab]")];
    const type = group.dataset.tabs;
    const tabs = document.createElement("div");
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", { preview: "Workbench tasks", browser: "Browser", agent: "MCP client" }[type]);

    function select(index) {
      panels.forEach((panel, i) => {
        panel.hidden = i !== index;
        tabs.children[i].setAttribute("aria-selected", String(i === index));
        tabs.children[i].tabIndex = i === index ? 0 : -1;
      });
      if (type === "browser") chooseBrowser(panels[index].dataset.tab.toLowerCase());
    }

    function activate(index) {
      select(index);
      const url = new URL(location.href);
      if (type === "browser") setBrowserParam(url, panels[index].id);
      if (type !== "browser" || panels.some(panel => url.hash === "#" + panel.id)) url.hash = panels[index].id;
      history.replaceState(null, "", url);
    }

    panels.forEach((panel, index) => {
      const heading = panel.querySelector(":scope > :is(h2, h3)");
      const id = heading.id;
      heading.remove();
      panel.id = id;
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", `tab-${id}`);
      panel.tabIndex = 0;
      const button = document.createElement("button");
      button.type = "button";
      button.id = `tab-${id}`;
      button.textContent = panel.dataset.tab;
      button.setAttribute("role", "tab");
      button.setAttribute("aria-controls", id);
      button.addEventListener("click", () => activate(index));
      button.addEventListener("keydown", event => {
        const count = panels.length;
        const target = { ArrowLeft: (index + count - 1) % count, ArrowRight: (index + 1) % count, Home: 0, End: count - 1 }[event.key];
        if (target === undefined) return;
        event.preventDefault();
        activate(target);
        tabs.children[target].focus();
      });
      tabs.append(button);
      selections.set(panel, () => activate(index));
    });
    group.prepend(tabs);
    select(0);
  }

  const preferred = new URLSearchParams(location.search).get("browser");
  const browser = document.getElementById(preferred);
  if (browser?.parentElement.matches('[data-tabs="browser"]')) selections.get(browser)?.();
  else if (preferred === "firefox" || preferred === "edge") chooseBrowser(preferred);

  function followAnchor() {
    if (!location.hash) return;
    const target = document.getElementById(location.hash.slice(1));
    if (!target) return;
    const panel = target.closest("[data-tab]");
    if (panel) selections.get(panel)?.();
    const details = target.closest("details");
    if (details) details.open = true;
    const section = panel?.parentElement ?? target;
    const heading = section.previousElementSibling;
    (panel && heading?.matches("h2") ? heading : section).scrollIntoView();
  }
  window.addEventListener("hashchange", followAnchor);
  followAnchor();

  for (const block of document.querySelectorAll("main pre, main blockquote")) {
    const wrapper = document.createElement("div");
    wrapper.className = "copy-block";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "copy";
    button.setAttribute("aria-label", block.matches("pre") ? "Copy command" : "Copy prompt");
    button.innerHTML = '<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="7" y="7" width="10" height="11" rx="2"/><path d="M4 13H3a1 1 0 0 1-1-1V4a2 2 0 0 1 2-2h8a1 1 0 0 1 1 1v1"/></svg>';
    const status = document.createElement("span");
    status.setAttribute("role", "status");
    block.before(wrapper);
    wrapper.append(block, button, status);
    let clearStatus;
    button.addEventListener("click", async () => {
      clearTimeout(clearStatus);
      try {
        await navigator.clipboard.writeText(block.textContent.trim());
        status.textContent = "Copied";
      } catch {
        const range = document.createRange();
        range.selectNodeContents(block);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        status.textContent = "Selected. Copy manually.";
      }
      clearStatus = setTimeout(() => { status.textContent = ""; }, 2000);
    });
  }

  const dialog = document.querySelector("dialog");
  const trigger = document.querySelector(".search-trigger");
  const input = dialog.querySelector("input");
  const results = [...dialog.querySelectorAll("a")];
  const keywords = {
    "set-up-once": "MCP npm npx node install extension native messaging Windows PowerShell",
    "choose-your-agent": "MCP client configuration server settings JSON stdio",
    "vs-code": "GitHub Copilot",
    edge: "Windows PowerShell",
    "allow-a-website": "permission toolbar grant",
    "remove-the-companion": "uninstall npx MCP"
  };
  function filter() {
    const words = input.value.toLowerCase().trim().split(/\s+/);
    for (const result of results) {
      const terms = keywords[result.hash.slice(1)] ?? "";
      const label = (result.textContent + " " + terms).toLowerCase();
      result.hidden = !words.every(word => label.includes(word));
    }
    dialog.querySelector('[role="status"]').hidden = results.some(result => !result.hidden);
    dialog.querySelector("nav").scrollTop = 0;
  }
  function search() {
    input.value = "";
    filter();
    dialog.showModal();
    input.focus();
  }
  trigger.hidden = false;
  trigger.addEventListener("click", search);
  document.addEventListener("keydown", event => {
    if (dialog.open || event.ctrlKey || event.metaKey || event.altKey || event.key !== "/") return;
    event.preventDefault();
    search();
  });
  input.addEventListener("input", filter);
  input.addEventListener("keydown", event => {
    const first = results.find(result => !result.hidden);
    if (event.key === "Enter") first?.click();
    if (event.key === "ArrowDown") first?.focus();
  });
  dialog.addEventListener("click", event => {
    if (event.target === dialog || event.target.closest("a")) dialog.close();
  });
})();
