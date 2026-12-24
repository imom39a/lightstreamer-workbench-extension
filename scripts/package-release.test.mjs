import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inflateRawSync } from "node:zlib";
import { createReleaseBundle, makeReleaseManifest, writeDeterministicZip } from "./package-release.mjs";

const sha = "c".repeat(40);
const extension = { version: "2.0.5", manifestVersion: "2.0.5", file: "extension/lightstreamer-workbench-v2.0.5.zip", size: 18, sha256: "a".repeat(64) };
const firefox = { ...extension, file: "extension/firefox.zip", id: "lightstreamer-workbench@imom39a" };
const candidate = {
  extension, firefox, sourceSha: sha, publicationIntent: { chrome: false, firefox: false },
  firefoxSource: { ...extension, file: "extension/source.zip" },
  firefoxMetadata: { ...extension, file: "metadata/firefox-submission.json" }
};
const sourceExtension = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
const extensionVersion = sourceExtension.version;
const extensionFile = `extension/${sourceExtension.name}-v${extensionVersion}.zip`;
const wrongVersion = version => version === "0.0.0" ? "0.0.1" : "0.0.0";

test("release manifest binds artifact paths, versions and exact source SHA", () => {
  const manifest = makeReleaseManifest(candidate);
  assert.equal(manifest.state, "prepared-unpublished");
  assert.equal(manifest.source.commit, sha);
  assert.equal(manifest.extension.version, "2.0.5");
  assert.equal(manifest.extension.file, extension.file);
  assert.equal(manifest.firefox.file, firefox.file);
  assert.deepEqual(manifest.publicationIntent, { chrome: false, firefox: false });
});

test("release manifest fails closed on mismatched provenance, versions or dirty tracked files", () => {
  assert.throws(() => makeReleaseManifest({ ...candidate, extension: { ...extension, version: "2.0.4" } }), /versions do not match/);
  assert.throws(() => makeReleaseManifest({ ...candidate, sourceSha: "short" }), /source commit/);
  assert.throws(() => makeReleaseManifest({ ...candidate, firefox: { ...firefox, version: "2.0.4" } }), /versions do not match/);
  assert.throws(() => makeReleaseManifest({ ...candidate, dirtyPaths: ["src/extension/background.ts"] }), /uncommitted changes/);
});

test("release manifest accepts only explicit boolean intents for the two browser stores", () => {
  for (const publicationIntent of [{ chrome: true }, { chrome: true, firefox: "false" },
    { chrome: true, firefox: false, other: false }]) {
    assert.throws(() => makeReleaseManifest({ ...candidate, publicationIntent }), /explicit Chrome and Firefox booleans/);
  }
});

test("bundle validates archive metadata and contains checksummed artifacts and instructions", async () => {
  const directory = await mkdtemp(join(tmpdir(), "browser-release-test-"));
  try {
    const extensionZip = makeZip({ "manifest.json": { manifest_version: 3, version: extensionVersion } });
    await writeInputs(directory, extensionZip, sha);
    const { output, manifest } = await createReleaseBundle({ releaseDir: directory, sourceSha: sha });
    const entries = readZipEntries(await readFile(output));
    assert.deepEqual([...entries.keys()].sort(), [
      "README.txt", "SHA256SUMS", extensionFile,
      `extension/${sourceExtension.name}-firefox-v${extensionVersion}.zip`,
      `extension/${sourceExtension.name}-firefox-source-v${extensionVersion}.zip`,
      "metadata/firefox-submission.json", "release-manifest.json"
    ].sort());
    assert.deepEqual(entries.get(extensionFile), extensionZip);
    const emittedManifest = JSON.parse(entries.get("release-manifest.json"));
    assert.equal(emittedManifest.extension.file, extensionFile);
    assert.equal(emittedManifest.extension.size, extensionZip.length);
    assert.equal(emittedManifest.extension.sha256, digest(extensionZip));
    assert.equal(emittedManifest.state, "prepared-unpublished");
    assert.match(entries.get("SHA256SUMS").toString(), /^[a-f0-9]{64} {2}extension\//m);
    assert.match(entries.get("README.txt").toString(), /prepared-unpublished/);
    assert.equal(manifest.source.commit, sha);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("bundle rejects stale ZIP version", async () => {
  const directory = await mkdtemp(join(tmpdir(), "browser-release-invalid-test-"));
  try {
    const staleExtension = makeZip({ "manifest.json": { manifest_version: 3, version: wrongVersion(extensionVersion) } });
    await writeInputs(directory, staleExtension, sha);
    await assert.rejects(createReleaseBundle({ releaseDir: directory, sourceSha: sha }), /Extension ZIP manifest/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("bundle records guarded publication intent without publishing", async () => {
  const directory = await mkdtemp(join(tmpdir(), "browser-release-intent-test-"));
  try {
    const extensionZip = makeZip({ "manifest.json": { manifest_version: 3, version: extensionVersion } });
    await writeInputs(directory, extensionZip, sha);
    const { manifest } = await createReleaseBundle({ releaseDir: directory, sourceSha: sha, publicationIntent:{chrome:true,firefox:true},analytics:"production" });
    assert.equal(manifest.state, "prepared-unpublished");
    assert.deepEqual(manifest.publicationIntent, {chrome:true,firefox:true});
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

async function writeInputs(directory, extensionZip, sourceSha) {
  await writeFile(join(directory, extensionFile.split("/").at(-1)), extensionZip);
  await writeDeterministicZip([{name:"manifest.json",bytes:Buffer.from(JSON.stringify({manifest_version:3,version:extensionVersion,incognito:"not_allowed",background:{scripts:["extension/background.js"]},browser_specific_settings:{gecko:{id:"lightstreamer-workbench@imom39a"}}}))}],join(directory,`${sourceExtension.name}-firefox-v${extensionVersion}.zip`));
  await writeDeterministicZip([
    {name:"package.json",bytes:Buffer.from(JSON.stringify(sourceExtension))},
    {name:"public/manifest.json",bytes:Buffer.from(JSON.stringify({version:extensionVersion}))},
    {name:"README.md",bytes:Buffer.from(`Source commit: ${sourceSha}\n`)}
    ,{name:".env.production",bytes:Buffer.from('VITE_LSEW_GA_MEASUREMENT_ID="G-PRODUCTION123"\nVITE_LSEW_GA_API_SECRET="public-ingestion-example"\nVITE_LSEW_GA_DEBUG="false"\n')}
  ],join(directory,`${sourceExtension.name}-firefox-source-v${extensionVersion}.zip`));
  await writeFile(join(directory,"firefox-submission.json"),JSON.stringify({version:{release_notes:{"en-US":"Synthetic release"},approval_notes:"Synthetic reviewer notes"}}));
}

function makeZip(entries) {
  const locals = [];
  for (const [name, value] of Object.entries(entries)) {
    const nameBytes = Buffer.from(name);
    const data = Buffer.from(JSON.stringify(value));
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0); header.writeUInt16LE(20, 4);
    header.writeUInt32LE(data.length, 18); header.writeUInt32LE(data.length, 22); header.writeUInt16LE(nameBytes.length, 26);
    locals.push(header, nameBytes, data);
  }
  return Buffer.concat([...locals, Buffer.alloc(22)]);
}

function digest(bytes) { return createHash("sha256").update(bytes).digest("hex"); }

function readZipEntries(archive) {
  const files = new Map();
  let cursor = 0;
  while (cursor < archive.length && archive.readUInt32LE(cursor) === 0x04034b50) {
    const method = archive.readUInt16LE(cursor + 8);
    const compressedSize = archive.readUInt32LE(cursor + 18);
    const nameLength = archive.readUInt16LE(cursor + 26);
    const extraLength = archive.readUInt16LE(cursor + 28);
    const nameStart = cursor + 30;
    const name = archive.toString("utf8", nameStart, nameStart + nameLength);
    const dataStart = nameStart + nameLength + extraLength;
    const compressed = archive.subarray(dataStart, dataStart + compressedSize);
    files.set(name, method === 8 ? inflateRawSync(compressed) : compressed);
    cursor = dataStart + compressedSize;
  }
  return files;
}
