import { readFileSync, mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { inflateRawSync } from "node:zlib";
import { join, relative } from "node:path";
import { tmpdir as systemTmpdir } from "node:os";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

const projectRoot = process.cwd();
const packageVersion = (JSON.parse(readFileSync(join(projectRoot, "package.json"), "utf8")) as { version: string }).version;
const releaseZipName = `lightstreamer-workbench-v${packageVersion}.zip`;
const packageFixtureRoot = mkdtempSync(join(systemTmpdir(), "lsew-package-dist-"));
const packageFixtureDist = join(packageFixtureRoot, "dist");

function discoverUnitTestFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return discoverUnitTestFiles(path);
    return entry.isFile() && entry.name.endsWith(".test.ts") ? [relative(projectRoot, path).replaceAll("\\", "/")] : [];
  }).sort();
}

describe("release packaging verification gate", () => {
  beforeAll(() => {
    const result = spawnSync(
      process.execPath,
      [join(projectRoot, "scripts/build-extension.mjs"), "--outDir", packageFixtureDist],
      {
        cwd: projectRoot,
        encoding: "utf8",
        env: { ...process.env, NODE_ENV: "production" }
      }
    );
    expect(result.status, [result.stdout, result.stderr].filter(Boolean).join("\n")).toBe(0);
  });

  afterAll(() => {
    rmSync(packageFixtureRoot, { recursive: true, force: true });
  });

  it("isolates the fake-IndexedDB suites while keeping the release gate serial", () => {
    const packageJson = JSON.parse(readFileSync(join(projectRoot, "package.json"), "utf8")) as {
      scripts: Record<string, string>;
    };
    const packageScript = readFileSync(join(projectRoot, "scripts/package-extension.mjs"), "utf8");

    expect(packageJson.scripts.test).toBe("node scripts/test-unit.mjs");
    expect(packageJson.scripts["test:release"]).toBe(
      "node scripts/test-unit.mjs --serial"
    );

    const serialGate = 'run("npm", ["run", "test:release"]);';
    const buildGate = 'run("npm", ["run", "build"]);';
    const serialIndex = packageScript.indexOf(serialGate);
    const buildIndex = packageScript.indexOf(buildGate);

    expect(serialIndex).toBeGreaterThan(-1);
    expect(buildIndex).toBeGreaterThan(serialIndex);
    expect(packageScript).toContain("if (result.status !== 0)");

    const testRunner = readFileSync(join(projectRoot, "scripts/test-unit.mjs"), "utf8");
    expect(testRunner).toContain("discoverTestFiles");
    expect(testRunner).toContain("validatePlan");
    expect(testRunner).toContain('"tests/authoritative-event-history-indexeddb.test.ts"');
    expect(testRunner).toContain('"tests/evidence-facet-discovery-indexeddb.test.ts"');
    expect(testRunner).toContain('"tests/evidence-query-indexeddb-parity.test.ts"');
    expect(testRunner).toContain('"tests/evidence-facet-discovery-indexeddb-workload.test.ts"');
    expect(testRunner).toContain('"tests/event-history-frozen-publications.test.ts"');
    expect(testRunner).toContain('["--maxWorkers=2"]');
    expect(testRunner).toContain('"--no-file-parallelism", "--maxWorkers=1"');
    expect(testRunner).toContain("if (ordinaryStatus !== 0) process.exit(ordinaryStatus);");
    expect(testRunner).toContain("if (isolatedStatus !== 0) process.exit(isolatedStatus);");
    expect(testRunner).toContain('"serialized heavy-work suite"');
    expect(testRunner).toContain("process.exit(heavyWorkStatus);");
  });

  it("discovers a complete disjoint plan with isolated storage and timing-sensitive heavy work", () => {
    const result = spawnSync(process.execPath, [join(projectRoot, "scripts/test-unit.mjs"), "--print-plan"], {
      cwd: projectRoot,
      encoding: "utf8"
    });
    expect(result.status, result.stderr).toBe(0);
    const plan = JSON.parse(result.stdout) as { ordinary: string[]; isolated: string[]; heavyWork: string[] };
    expect(plan.isolated).toEqual(expect.arrayContaining([
      "tests/authoritative-event-history-contract.test.ts",
      "tests/authoritative-event-history-indexeddb.test.ts",
      "tests/event-history-admission-performance.test.ts",
      "tests/event-history-capacity-indexeddb.test.ts",
      "tests/event-history-lifecycle-indexeddb.test.ts",
      "tests/event-history-frozen-publications.test.ts",
      "tests/evidence-facet-postings-failure-cleanup.test.ts",
      "tests/evidence-facet-postings.test.ts",
      "tests/evidence-facet-postings-schema.test.ts",
      "tests/evidence-facet-discovery-indexeddb.test.ts",
      "tests/evidence-query-indexeddb-parity.test.ts",
      "tests/evidence-facet-discovery-indexeddb-workload.test.ts",
      "tests/event-history-keyset-query-indexeddb.test.ts"
    ]));
    expect(plan.heavyWork).toEqual([
      "tests/agent-maximum-history-work.test.ts",
      "tests/agent-browser-efficiency.test.ts",
      "tests/agent-search.test.ts",
      "tests/agent-status-budget.test.ts",
      "tests/activity-timeline-projection.test.ts",
      "tests/command-state-runtime-regressions.test.ts",
      "tests/command-state.test.ts",
      "tests/event-history-performance-harness.test.ts",
      "tests/event-history-performance-runner.test.ts",
      "tests/event-history-performance-script.test.ts",
      "tests/evidence-snapshot-memory-performance.test.ts",
      "tests/evidence-facet-discovery-memory.test.ts",
      "tests/evidence-residual-query-memory-performance.test.ts",
      "tests/local-injection-scenario-assertions.test.ts",
      "tests/production-extension-build.test.ts",
      "tests/release-package-script.test.ts",
      "tests/workbench-runtime-performance.test.ts",
      "tests/workbench-runtime.test.ts"
    ]);
    const discovered = discoverUnitTestFiles(join(projectRoot, "tests"));
    const classified = [...plan.ordinary, ...plan.isolated, ...plan.heavyWork];
    expect(plan.ordinary).toHaveLength(discovered.length - plan.isolated.length - plan.heavyWork.length);
    expect(new Set(classified)).toEqual(new Set(discovered));
    expect(new Set(classified).size).toBe(classified.length);
  });

  it("writes deterministic raw-DEFLATE entries with valid headers and contents", () => {
    const output = mkdtempSync(join(systemTmpdir(), "lsew-package-test-"));
    try {
      const first = spawnSync(process.execPath, [join(projectRoot, "scripts/package-extension.mjs"), "--skip-tests", "--skip-typecheck", "--skip-build", "--dist", packageFixtureDist, "--out-dir", output], {
        cwd: projectRoot,
        encoding: "utf8"
      });
      expect(first.status, first.stderr).toBe(0);
      const zipPath = join(output, releaseZipName);
      const firstBytes = readFileSync(zipPath);
      const second = spawnSync(process.execPath, [join(projectRoot, "scripts/package-extension.mjs"), "--skip-tests", "--skip-typecheck", "--skip-build", "--dist", packageFixtureDist, "--out-dir", output], {
        cwd: projectRoot,
        encoding: "utf8"
      });
      expect(second.status, second.stderr).toBe(0);
      const secondBytes = readFileSync(zipPath);
      expect(createHash("sha256").update(secondBytes).digest("hex")).toBe(createHash("sha256").update(firstBytes).digest("hex"));
      expect(statSync(zipPath).size).toBeLessThan(1_048_576);

      const names: string[] = [];
      let offset = 0;
      let centralOffset = -1;
      while (offset + 4 <= secondBytes.length) {
        const signature = secondBytes.readUInt32LE(offset);
        if (signature === 0x04034b50) {
          expect(secondBytes.readUInt16LE(offset + 8)).toBe(8);
          expect(secondBytes.readUInt16LE(offset + 6)).toBe(0x800);
          const compressedSize = secondBytes.readUInt32LE(offset + 18);
          const uncompressedSize = secondBytes.readUInt32LE(offset + 22);
          const nameLength = secondBytes.readUInt16LE(offset + 26);
          const extraLength = secondBytes.readUInt16LE(offset + 28);
          const name = secondBytes.subarray(offset + 30, offset + 30 + nameLength).toString("utf8");
          const compressed = secondBytes.subarray(offset + 30 + nameLength + extraLength, offset + 30 + nameLength + extraLength + compressedSize);
          const content = inflateRawSync(compressed);
          expect(content.byteLength).toBe(uncompressedSize);
          names.push(name);
          offset += 30 + nameLength + extraLength + compressedSize;
          continue;
        }
        if (signature === 0x02014b50) {
          centralOffset = offset;
          break;
        }
        throw new Error(`Unexpected ZIP signature at ${offset}: ${signature.toString(16)}`);
      }
      expect(centralOffset).toBeGreaterThan(0);
      expect(names).toContain("manifest.json");
      expect(names).toContain("icons/title-icon.svg");
      expect(names).toEqual([...names].sort(compareCodePoints));
      expect(packageScript()).toContain("compareArchiveNames");
    } finally {
      rmSync(output, { recursive: true, force: true });
    }
  });

  it("proves central-directory, EOCD, UTF-8, CRC, path, and local parity", () => {
    const output = mkdtempSync(join(systemTmpdir(), "lsew-package-integrity-"));
    try {
      const result = spawnSync(process.execPath, [join(projectRoot, "scripts/package-extension.mjs"), "--skip-tests", "--skip-typecheck", "--skip-build", "--dist", packageFixtureDist, "--out-dir", output], { cwd: projectRoot, encoding: "utf8" });
      expect(result.status, result.stderr).toBe(0);
      const bytes = readFileSync(join(output, releaseZipName));
      const eocd = bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
      expect(eocd).toBeGreaterThan(0);
      const count = bytes.readUInt16LE(eocd + 10);
      const centralSize = bytes.readUInt32LE(eocd + 12);
      const centralOffset = bytes.readUInt32LE(eocd + 16);
      expect(centralOffset + centralSize).toBe(eocd);
      const central = new Map<string, { crc: number; compressedSize: number; uncompressedSize: number; method: number; flags: number; offset: number }>();
      let cursor = centralOffset;
      for (let index = 0; index < count; index += 1) {
        expect(bytes.readUInt32LE(cursor)).toBe(0x02014b50);
        const nameLength = bytes.readUInt16LE(cursor + 28);
        const extraLength = bytes.readUInt16LE(cursor + 30);
        const commentLength = bytes.readUInt16LE(cursor + 32);
        const name = bytes.subarray(cursor + 46, cursor + 46 + nameLength).toString("utf8");
        expect(bytes.readUInt16LE(cursor + 8) & 0x800).toBe(0x800);
        expect(name).not.toMatch(/(^|\/)\.\.?($|\/)|\.\./u);
        expect(central.has(name)).toBe(false);
        central.set(name, { flags: bytes.readUInt16LE(cursor + 8), method: bytes.readUInt16LE(cursor + 10), crc: bytes.readUInt32LE(cursor + 16), compressedSize: bytes.readUInt32LE(cursor + 20), uncompressedSize: bytes.readUInt32LE(cursor + 24), offset: bytes.readUInt32LE(cursor + 42) });
        cursor += 46 + nameLength + extraLength + commentLength;
      }
      expect(cursor).toBe(eocd);
      for (const [name, entry] of central) {
        expect(bytes.readUInt32LE(entry.offset)).toBe(0x04034b50);
        const localNameLength = bytes.readUInt16LE(entry.offset + 26);
        const localExtraLength = bytes.readUInt16LE(entry.offset + 28);
        expect(bytes.subarray(entry.offset + 30, entry.offset + 30 + localNameLength).toString("utf8")).toBe(name);
        expect(bytes.readUInt16LE(entry.offset + 6)).toBe(entry.flags);
        expect(bytes.readUInt16LE(entry.offset + 8)).toBe(entry.method);
        expect(bytes.readUInt32LE(entry.offset + 14)).toBe(entry.crc);
        expect(bytes.readUInt32LE(entry.offset + 18)).toBe(entry.compressedSize);
        expect(bytes.readUInt32LE(entry.offset + 22)).toBe(entry.uncompressedSize);
        const compressed = bytes.subarray(entry.offset + 30 + localNameLength + localExtraLength, entry.offset + 30 + localNameLength + localExtraLength + entry.compressedSize);
        const content = inflateRawSync(compressed);
        expect(content.byteLength).toBe(entry.uncompressedSize);
        expect(crc32(content)).toBe(entry.crc);
      }
    } finally {
      rmSync(output, { recursive: true, force: true });
    }
  });
});

function compareCodePoints(left: string, right: string): number {
  const a = [...left], b = [...right];
  for (let index = 0; index < Math.min(a.length, b.length); index += 1) {
    const difference = a[index]!.codePointAt(0)! - b[index]!.codePointAt(0)!;
    if (difference !== 0) return difference;
  }
  return a.length - b.length;
}

function packageScript(): string {
  return readFileSync(join(projectRoot, "scripts/package-extension.mjs"), "utf8");
}

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    let value = (crc ^ byte) & 0xff;
    for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
    crc = (crc >>> 8) ^ value;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
