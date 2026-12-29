#!/usr/bin/env node

import { access, readFile, readdir } from "node:fs/promises";
import { extname, relative, resolve } from "node:path";
import { JSDOM } from "jsdom";

import { CHROME_WEB_STORE_URL, GITHUB_REPOSITORY_URL, SITE_BASE_PATH, SITE_GA_MEASUREMENT_ID, SITE_URL } from "../site/site.config.mjs";

const projectRoot = resolve(import.meta.dirname, "..");
const outputRoot = resolve(projectRoot, "site-dist");
const requiredRoutes = [
  "index.html",
  "docs/index.html",
  "docs/developer-guide/index.html",
  "docs/getting-started/index.html",
  "docs/agent-access/index.html",
  "docs/workspace/index.html",
  "docs/evidence/index.html",
  "docs/command-state/index.html",
  "docs/local-injection/index.html",
  "docs/server-injection/index.html",
  "docs/export-and-privacy/index.html",
  "docs/troubleshooting/index.html",
  "docs/faq/index.html",
  "privacy/index.html",
  "security/index.html",
  "support/index.html",
  "releases/index.html",
  "roadmap/index.html"
];
const failures = [];
const companion = JSON.parse(await readFile(resolve(projectRoot, "agent/package.json"), "utf8"));
const pinned = `${companion.name}@${companion.version}`;
const fragments = new Map();
const fragmentLinks = [];
const scriptPaths = ["site-analytics.js", "site-docs.js"].map(name => `${SITE_BASE_PATH}assets/${name}`);
await access(resolve(outputRoot, "assets/site-docs.js"));
if (!/^G-[A-Z0-9]+$/.test(SITE_GA_MEASUREMENT_ID)) failures.push("Website GA4 measurement ID is not configured");
if (/** @type {string} */ (SITE_GA_MEASUREMENT_ID) === "G-SHFQ6R7KZK") failures.push("Website must not use the Chrome extension GA4 stream");
const analyticsAsset = await readFile(resolve(outputRoot, "assets/site-analytics.js"), "utf8").catch(() => "");
if (!analyticsAsset.includes(SITE_GA_MEASUREMENT_ID) || analyticsAsset.includes("__SITE_GA_MEASUREMENT_ID__")) {
  failures.push("Website analytics asset must contain the dedicated measurement ID");
}

try {
  const socialCard = await readFile(resolve(outputRoot, "assets/og.png"));
  const width = socialCard.readUInt32BE(16);
  const height = socialCard.readUInt32BE(20);
  if (width !== 1280 || height !== 640) {
    failures.push(`assets/og.png must be 1280x640 (received ${width}x${height})`);
  }
} catch {
  failures.push("Missing public social card: assets/og.png");
}

for (const route of requiredRoutes) {
  try {
    await access(resolve(outputRoot, route));
  } catch {
    failures.push(`Missing required route: ${route}`);
  }
}

const htmlFiles = (await listFiles(outputRoot)).filter((file) => extname(file) === ".html");
for (const file of htmlFiles) {
  const source = await readFile(file, "utf8");
  const route = relative(outputRoot, file).replaceAll("\\", "/");
  const document = new JSDOM(source).window.document;
  if (document.querySelectorAll("h1").length !== 1) failures.push(`${route} must contain exactly one h1`);
  if (!document.querySelector("main")) failures.push(`${route} is missing a main landmark`);
  if (route !== "404.html" && !document.querySelector("header.site-header")) failures.push(`${route} is missing the site header`);
  if (route !== "404.html" && !document.querySelector("footer.site-footer")) failures.push(`${route} is missing the site footer`);
  if (!document.body.classList.contains("site-page")) failures.push(`${route} is missing the selected documentation layout`);
  if (route !== "index.html" && route !== "404.html" && !document.querySelector("aside.a-sidebar nav[aria-label='Guides']")) failures.push(`${route} is missing the desktop guide index`);
  if (!document.querySelector("details.a-mobile-index > summary")) failures.push(`${route} is missing the mobile guide index`);
  if (!document.querySelector("main#main-content")) failures.push(`${route} is missing the skip-link destination`);
  if (!document.querySelector(`.site-header a.store-button[href="${CHROME_WEB_STORE_URL}"]`)) failures.push(`${route} needs a direct Chrome installation link`);
  const ids = [...document.querySelectorAll("[id]")].map(element => element.id);
  fragments.set(route, new Set(ids));
  if (new Set(ids).size !== ids.length) failures.push(`${route} contains duplicate IDs`);
  if (route === "index.html" && !document.querySelector(`img[src="${SITE_BASE_PATH}assets/app-workspace-context.png"]`)) {
    failures.push("Home must show the real Workbench workspace screenshot");
  }
  if (["index.html", "docs/index.html", "docs/agent-access/index.html", "releases/index.html"].includes(route)) {
    const blocks = [...document.querySelectorAll("main pre code")].map(node => node.textContent.trim());
    for (const browser of ["chrome", "firefox"]) {
      if (!blocks.includes(`npx --yes ${pinned} setup --browser ${browser}`)) {
        failures.push(`${route} needs a copyable npm setup command for ${browser}`);
      }
    }
  }
  if (route.startsWith("docs/")) {
    const currentPath = `${SITE_BASE_PATH}${route.replace(/index\.html$/, "")}`;
    if (!document.querySelector(`aside.a-sidebar a[aria-current="page"][href="${currentPath}"]`)) {
      failures.push(`${route} must mark its current guide link in the desktop index`);
    }
  }
  const scripts = [...document.querySelectorAll("script")];
  const expectedScripts = route === "404.html" ? [] : scriptPaths;
  if (scripts.length !== expectedScripts.length || scripts.some((script, index) =>
    script.getAttribute("src") !== expectedScripts[index] || !script.hasAttribute("defer") || script.textContent.trim())) {
    failures.push(`${route} contains unexpected scripts. Use only the approved deferred local assets.`);
  }
  if (/Lightstreamer Event Workbench|synthetic replay|re-inject/i.test(source)) failures.push(`${route} contains retired product language`);
  if (/agent-v0\.|127\.0\.0\.1:24817|agent\/dist\/cli|npm (?:ci|run (?:build|agent:pack))|lightstreamer-workbench-agent(?:@|\/v\/)(?:0\.[01]\.)/i.test(source)) {
    failures.push(`${route} links to retired agent setup or downloads`);
  }
  if (/<script[^>]+(?:google-analytics\.com|googletagmanager)|dataLayer\s*=/i.test(source)) failures.push(`${route} embeds external analytics or tracking code`);
  const canonical = document.querySelector('link[rel="canonical"]')?.href;
  if (route !== "404.html" && !canonical?.startsWith(SITE_URL)) failures.push(`${route} has an invalid canonical URL`);

  for (const anchor of document.querySelectorAll("a[href]")) {
    const href = anchor.getAttribute("href") ?? "";
    if (href.startsWith(`${GITHUB_REPOSITORY_URL}/blob/`) && /(PRIVACY|SECURITY|README|RELEASE)\.md/i.test(href)) {
      failures.push(`${route} points customer documentation at a repository Markdown file: ${href}`);
    }
    if (href.startsWith("#")) {
      fragmentLinks.push({ route, target: route, id: href.slice(1) });
      continue;
    }
    if (!href.startsWith(SITE_BASE_PATH)) continue;
    const relativeTarget = href.slice(SITE_BASE_PATH.length).split(/[?#]/, 1)[0] ?? "";
    const target = relativeTarget === "" ? "index.html" : relativeTarget.endsWith("/") ? `${relativeTarget}index.html` : relativeTarget;
    if (href.includes("#")) fragmentLinks.push({ route, target, id: href.split("#")[1] });
    try {
      await access(resolve(outputRoot, target));
    } catch {
      failures.push(`${route} contains a broken internal link: ${href}`);
    }
  }

  for (const image of document.querySelectorAll("img[src]")) {
    const src = image.getAttribute("src") ?? "";
    if (!src.startsWith(SITE_BASE_PATH)) continue;
    try {
      await access(resolve(outputRoot, src.slice(SITE_BASE_PATH.length)));
    } catch {
      failures.push(`${route} contains a missing image: ${src}`);
    }
  }
}

for (const { route, target, id } of fragmentLinks) {
  if (!fragments.get(target)?.has(id)) failures.push(`${route} contains a broken anchor to ${target}#${id}`);
}

if (failures.length) {
  throw new Error(`Invalid public site:\n${failures.join("\n")}`);
}

console.log(`Verified ${htmlFiles.length} public pages: documentation layout, isolated routes, local assets, canonical policy links, pinned npm setup, local search and guarded website analytics.`);

async function listFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) files.push(...await listFiles(path));
    else if (entry.isFile()) files.push(path);
  }
  return files;
}
