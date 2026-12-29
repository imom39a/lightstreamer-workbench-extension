#!/usr/bin/env node

import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { marked, Renderer } from "marked";
import { JSDOM } from "jsdom";

import {
  CHROME_WEB_STORE_URL,
  GITHUB_REPOSITORY_URL,
  SITE_GA_MEASUREMENT_ID,
  SITE_BASE_PATH,
  canonicalUrl,
  sitePath
} from "../site/site.config.mjs";

const projectRoot = resolve(import.meta.dirname, "..");
const outputRoot = resolve(projectRoot, "site-dist");
const contentRoot = resolve(projectRoot, "site/content");
const pages = [
  page("index.md", "index.html", "Lightstreamer Workbench", "Inspect Lightstreamer activity in Chrome or Firefox and test Item Updates or reviewed Client Messages.", "home"),
  page("docs/index.md", "docs/index.html", "Quickstart", "Install Lightstreamer Workbench and learn how to inspect Lightstreamer activity.", "docs"),
  page("docs/developer-guide.md", "docs/developer-guide/index.html", "Inspect activity", "Use Workbench to capture, inspect, diagnose, and test Lightstreamer activity.", "docs"),
  page("docs/getting-started.md", "docs/getting-started/index.html", "Getting started", "Install Workbench, open its DevTools panel, and capture your first Lightstreamer session.", "docs"),
  page("docs/agent-access.md", "docs/agent-access/index.html", "Agent access", "Connect Claude Code, Codex, Kiro or another local MCP client to an authorized website with the Node companion. DevTools can stay closed.", "docs"),
  page("docs/workspace.md", "docs/workspace/index.html", "The Workbench workspace", "Use Runtime Scope, Ordered Evidence, and Context in one workspace.", "docs"),
  page("docs/evidence.md", "docs/evidence/index.html", "Ordered Evidence", "Filter, find, select, freeze, and inspect retained Lightstreamer Evidence.", "docs"),
  page("docs/command-state.md", "docs/command-state/index.html", "Debug COMMAND lifecycles", "Trace COMMAND operations, inspect Fields, and review lifecycle diagnostics.", "docs"),
  page("docs/local-injection.md", "docs/local-injection/index.html", "Local Injection", "Compare, edit, and inject one protected Local Injection Draft without contacting the server.", "docs"),
  page("docs/server-injection.md", "docs/server-injection/index.html", "Server Injection", "Review and send one Client Message through the inspected client's current Lightstreamer Session.", "docs"),
  page("docs/export-and-privacy.md", "docs/export-and-privacy/index.html", "Export and privacy", "Create credential-safe scoped exports and understand Workbench's local data boundary.", "docs"),
  page("docs/troubleshooting.md", "docs/troubleshooting/index.html", "Troubleshooting", "Resolve missing Capture, limited coverage, retired targets, and storage fallback.", "docs"),
  page("docs/faq.md", "docs/faq/index.html", "Frequently asked questions", "Answers about supported clients, Capture, COMMAND state, Local Injection, and storage.", "docs"),
  page("roadmap.md", "roadmap/index.html", "Roadmap", "Planned work for Lightstreamer Workbench.", "page"),
  page("releases.md", "releases/index.html", "Release notes", "Chrome and Firefox release history, features, and installation links.", "page"),
  page("support.md", "support/index.html", "Support", "Get help, report a bug, request a feature, or ask a question.", "page")
];
/** @type {Array<[string, Array<[string, string]>]>} */
const documentationGroups = [
  ["Get started", [
    ["Quickstart", "docs/"],
    ["Agent access", "docs/agent-access/"],
    ["DevTools setup", "docs/getting-started/"]
  ]],
  ["Inspect", [
    ["Inspect activity", "docs/developer-guide/"],
    ["Workspace", "docs/workspace/"],
    ["Evidence", "docs/evidence/"],
    ["COMMAND lifecycles", "docs/command-state/"]
  ]],
  ["Test behavior", [
    ["Local Injection", "docs/local-injection/"],
    ["Server Injection", "docs/server-injection/"]
  ]],
  ["Reference", [
    ["Export and privacy", "docs/export-and-privacy/"],
    ["Troubleshooting", "docs/troubleshooting/"],
    ["FAQ", "docs/faq/"]
  ]]
];

const guideLinks = documentationGroups.flatMap(([, entries]) => entries);
const version = JSON.parse(await readFile(resolve(projectRoot, "agent/package.json"), "utf8")).version;
const searchLinks = [];
const documents = [];

await rm(outputRoot, { recursive: true, force: true });
await mkdir(resolve(outputRoot, "assets"), { recursive: true });

for (const definition of pages) {
  const markdown = await readFile(resolve(contentRoot, definition.source), "utf8");
  preparePage(definition, markdown);
}

preparePage(
  { output: "privacy/index.html", title: "Privacy policy", description: "How Lightstreamer Workbench processes inspected-page data locally.", layout: "page", sourceHeading: true },
  await readFile(resolve(projectRoot, "PRIVACY.md"), "utf8")
);
preparePage(
  { output: "security/index.html", title: "Security policy", description: "Supported versions and private vulnerability-reporting guidance.", layout: "page", sourceHeading: true },
  await readFile(resolve(projectRoot, "SECURITY.md"), "utf8")
);

for (const { definition, body, headings } of documents) {
  const target = resolve(outputRoot, definition.output);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, renderDocument(definition, body, headings));
}

await Promise.all([
  copy("site/assets/site.css", "assets/site.css"),
  copy("site/assets/site-docs.js", "assets/site-docs.js"),
  writeSiteAnalytics(),
  copy("docs/assets/logo.svg", "assets/logo.svg"),
  copy("docs/assets/mascot.png", "assets/mascot.png"),
  copy("docs/assets/app-ordered-evidence-context.png", "assets/app-ordered-evidence-context.png"),
  copy("docs/assets/app-workspace-context.png", "assets/app-workspace-context.png"),
  copy("docs/assets/app-local-injection-editor.png", "assets/app-local-injection-editor.png"),
  copy("docs/assets/app-agent-access.png", "assets/app-agent-access.png"),
  copy("docs/assets/app-server-injection.png", "assets/app-server-injection.png"),
  copy("docs/assets/real-app-gallery.png", "assets/real-app-gallery.png"),
  copy("site/assets/og.png", "assets/og.png")
]);

await writeFile(resolve(outputRoot, ".nojekyll"), "");
await writeFile(resolve(outputRoot, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${canonicalUrl("sitemap.xml")}\n`);
await writeFile(resolve(outputRoot, "sitemap.xml"), renderSitemap());
await writeFile(resolve(outputRoot, "404.html"), renderNotFound());

console.log(`Built ${pages.length + 2} public pages in ${outputRoot}`);

function page(source, output, title, description, layout) {
  return { source, output, title, description, layout, sourceHeading: false };
}

async function copy(source, output) {
  const target = resolve(outputRoot, output);
  await mkdir(dirname(target), { recursive: true });
  await copyFile(resolve(projectRoot, source), target);
}

async function writeSiteAnalytics() {
  const source = await readFile(resolve(projectRoot, "site/assets/site-analytics.js"), "utf8");
  await writeFile(resolve(outputRoot, "assets/site-analytics.js"), source.replaceAll("__SITE_GA_MEASUREMENT_ID__", SITE_GA_MEASUREMENT_ID));
}

function preparePage(definition, source) {
  const normalizedSource = definition.sourceHeading ? stripFirstHeading(source) : source;
  const body = renderMarkdown(replacePlaceholders(normalizedSource));
  const article = JSDOM.fragment(body);
  const headings = [...article.querySelectorAll("h2[id]")].map(node => ({ id: node.id, text: node.textContent.trim() }));
  if (definition.layout === "docs") {
    const path = sitePath(definition.output.replace(/index\.html$/, ""));
    searchLinks.push({ href: path, text: definition.title });
    for (const node of article.querySelectorAll("h2[id], h3[id], details[id] > summary")) {
      const id = node.id || node.parentElement.id;
      searchLinks.push({ href: `${path}#${id}`, text: node.textContent.trim(), guide: definition.title });
    }
  }
  documents.push({ definition, body, headings });
}

function browserCommands() {
  const panels = ["Chrome", "Firefox"].map(name => {
    const browser = name.toLowerCase();
    return `<div data-tab="${name}"><h3 id="${browser}">${name}</h3><pre tabindex="0"><code>npx --yes lightstreamer-workbench-agent@${version} setup --browser ${browser}</code></pre></div>`;
  });
  return `<div data-tabs="browser">${panels.join("")}</div>`;
}

function replacePlaceholders(source) {
  return source
    .replaceAll("{{browser-commands}}", browserCommands())
    .replaceAll("{{site}}", SITE_BASE_PATH)
    .replaceAll("{{store}}", CHROME_WEB_STORE_URL)
    .replaceAll("{{github}}", GITHUB_REPOSITORY_URL);
}

function stripFirstHeading(source) {
  return source.replace(/^#\s+[^\n]+\n+/, "");
}

function renderMarkdown(source) {
  const renderer = new Renderer();
  const renderCode = renderer.code.bind(renderer);
  renderer.code = (token) => renderCode(token).replace("<pre>", '<pre tabindex="0">');
  const usedSlugs = new Map();
  renderer.heading = function ({ tokens, depth }) {
    const text = this.parser.parseInline(tokens);
    const plain = text.replace(/<[^>]+>/g, "").replace(/&[^;]+;/g, " ").trim();
    const base = plain.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";
    const count = usedSlugs.get(base) ?? 0;
    usedSlugs.set(base, count + 1);
    const slug = count === 0 ? base : `${base}-${count + 1}`;
    return `<h${depth} id="${slug}">${text}</h${depth}>\n`;
  };
  renderer.link = function ({ href, title, tokens }) {
    const label = this.parser.parseInline(tokens);
    const titleAttribute = title ? ` title="${escapeHtml(title)}"` : "";
    const external = /^https?:\/\//.test(href);
    const externalAttributes = external ? ' target="_blank" rel="noopener noreferrer"' : "";
    return `<a href="${escapeHtml(href)}"${titleAttribute}${externalAttributes}>${label}</a>`;
  };
  return marked.parse(source, { renderer, gfm: true });
}

function renderDocument(definition, body, headings) {
  const canonical = canonicalUrl(definition.output === "index.html" ? "" : definition.output.replace(/index\.html$/, ""));
  const home = definition.layout === "home";
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(definition.title)}${home ? "" : " · Lightstreamer Workbench"}</title>
    <meta name="description" content="${escapeHtml(definition.description)}">
    <link rel="canonical" href="${canonical}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Lightstreamer Workbench">
    <meta property="og:title" content="${escapeHtml(definition.title)}">
    <meta property="og:description" content="${escapeHtml(definition.description)}">
    <meta property="og:url" content="${canonical}">
    <meta property="og:image" content="${canonicalUrl("assets/og.png")}">
    <meta name="twitter:card" content="summary_large_image">
    <link rel="icon" href="${sitePath("assets/logo.svg")}" type="image/svg+xml">
    <link rel="stylesheet" href="${sitePath("assets/site.css")}">
    <script src="${sitePath("assets/site-analytics.js")}" defer></script>
    <script src="${sitePath("assets/site-docs.js")}" defer></script>
  </head>
  <body class="site-page">
    <a class="a-skip" href="#main-content">Skip to content</a>
    ${renderHeader(definition.output)}
    ${renderMobileNavigation(definition.output)}
    ${home ? `<main id="main-content" class="home">${body}</main>` : renderGuide(definition, body, headings)}
    ${renderFooter()}
    ${renderSearch()}
  </body>
</html>\n`;
}

function renderHeader(currentOutput) {
  return `<header class="site-header">
    <div class="topbar">
      <a class="brand" href="${sitePath()}" aria-label="Lightstreamer Workbench home">
        <img src="${sitePath("assets/logo.svg")}" width="33" height="33" alt="">
        <span>Lightstreamer <strong>Workbench</strong></span>
      </a>
      <nav aria-label="Site">
        <a href="${sitePath("docs/")}"${currentOutput.startsWith("docs/") ? ' aria-current="true"' : ""}>Docs</a>
        ${navLink("Releases", "releases/", currentOutput)}
        <a href="${GITHUB_REPOSITORY_URL}" target="_blank" rel="noopener noreferrer">GitHub <span aria-hidden="true">↗</span></a>
      </nav>
      <button type="button" class="search-trigger" aria-label="Search docs" aria-haspopup="dialog" hidden>
        <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="8.5" cy="8.5" r="6"/><path d="M13 13l5 5"/></svg>
        <span>Search docs</span><kbd>/</kbd>
      </button>
      <a class="store-button" href="${CHROME_WEB_STORE_URL}" target="_blank" rel="noopener noreferrer">Add to Chrome</a>
    </div>
  </header>`;
}

function renderGuide(definition, body, headings) {
  const current = definition.output;
  const group = documentationGroups.find(([, entries]) => entries.some(([, path]) => current === path + "index.html"));
  const index = guideLinks.findIndex(([, path]) => current === path + "index.html");
  const adjacent = (entry, next) => entry ? `<a rel="${next ? "next" : "prev"}" href="${sitePath(entry[1])}"><small>${next ? "Next →" : "← Previous"}</small>${escapeHtml(entry[0])}</a>` : "";
  return `<div class="guide-shell">
    ${renderSidebar(current)}
    <main id="main-content" class="guide">
      <div class="eyebrow">${escapeHtml(group?.[0] ?? "Lightstreamer Workbench")}</div>
      <h1>${escapeHtml(definition.title)}</h1>
      <article class="article-content">${body}</article>
      ${index < 0 ? "" : `<nav class="adjacent" aria-label="More guides">${adjacent(guideLinks[index - 1], false)}${adjacent(guideLinks[index + 1], true)}</nav>`}
    </main>
    ${headings.length < 2 ? "" : `<nav class="contents" aria-label="On this page"><p>On this page</p>${headings.map(({id, text}) => `<a href="#${id}">${escapeHtml(text)}</a>`).join("")}</nav>`}
  </div>`;
}

function navLink(label, path, currentOutput) {
  const output = path ? `${path}index.html` : "index.html";
  return `<a href="${sitePath(path)}"${currentOutput === output ? ' aria-current="page"' : ""}>${escapeHtml(label)}</a>`;
}

function renderSidebar(currentOutput) {
  return `<aside class="a-sidebar"><nav aria-label="Guides">${documentationGroups.map(([group, links]) => `<div class="nav-group"><p>${group}</p>${links.map(([label, path]) => navLink(label, path, currentOutput)).join("")}</div>`).join("")}</nav></aside>`;
}

function renderMobileNavigation(currentOutput) {
  const links = [...guideLinks, ["Release notes", "releases/"], ["Support", "support/"]];
  return `<details class="a-mobile-index"><summary>Browse documentation</summary><nav aria-label="Mobile documentation navigation">${links.map(([label, path]) => navLink(label, path, currentOutput)).join("")}</nav></details>`;
}

function renderSearch() {
  return `<dialog aria-label="Search documentation">
    <div class="search-bar"><input type="search" aria-label="Search guides and sections" placeholder="Search guides and sections…" autocomplete="off" autofocus>
      <form method="dialog"><button>Close</button></form>
    </div>
    <nav aria-label="Search results">${searchLinks.map(({href, text, guide}) => `<a href="${href}">${guide ? `<small>${escapeHtml(guide)}</small> ` : ""}${escapeHtml(text)}</a>`).join("")}</nav>
    <p role="status" hidden>No matching sections. Try a browser, agent or task.</p>
  </dialog>`;
}

function renderFooter() {
  const links = [
    ["Docs", sitePath("docs/")],
    ["Releases", sitePath("releases/")],
    ["Roadmap", sitePath("roadmap/")],
    ["Support", sitePath("support/")],
    ["Privacy", sitePath("privacy/")],
    ["Security", sitePath("security/")],
    ["Source", GITHUB_REPOSITORY_URL]
  ];
  return `<footer class="site-footer"><span>Lightstreamer Workbench</span><nav aria-label="Footer">${links.map(([label, href]) => `<a href="${href}"${String(href).startsWith("http") ? ' target="_blank" rel="noopener noreferrer"' : ""}>${label}</a>`).join("")}</nav></footer>`;
}

function renderSitemap() {
  const urls = pages.map(({ output }) => canonicalUrl(output === "index.html" ? "" : output.replace(/index\.html$/, "")));
  urls.push(canonicalUrl("privacy/"), canonicalUrl("security/"));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((url) => `  <url><loc>${url}</loc></url>`).join("\n")}\n</urlset>\n`;
}

function renderNotFound() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page not found · Lightstreamer Workbench</title><link rel="stylesheet" href="${sitePath("assets/site.css")}"></head><body class="site-page"><a class="a-skip" href="#main-content">Skip to content</a>${renderHeader("404.html")}${renderMobileNavigation("404.html")}<main id="main-content" class="not-found"><p class="eyebrow">404</p><h1>This page does not exist.</h1><p>Open the <a href="${sitePath()}">home page</a> or <a href="${sitePath("docs/")}">browse the guides</a>.</p></main>${renderFooter()}</body></html>`;
}

function escapeHtml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}
