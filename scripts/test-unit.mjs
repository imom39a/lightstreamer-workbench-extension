import { readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const projectRoot = resolve(import.meta.dirname, "..");
const testsRoot = join(projectRoot, "tests");
const vitestCli = join(projectRoot, "node_modules", "vitest", "vitest.mjs");

// fake-indexeddb is process-local, but its event-loop callbacks and the
// deadline used by the journal can be starved when these large suites share
// the host with every other Vitest worker. Keep this allowlist deliberately
// explicit and validate it against discovery below so a listed suite cannot
// silently disappear from the isolation boundary.
const indexedDbFiles = Object.freeze([
  "tests/authoritative-event-history-contract.test.ts",
  "tests/authoritative-event-history-indexeddb.test.ts",
  "tests/event-history-admission-performance.test.ts",
  "tests/event-history-capacity-indexeddb.test.ts",
  "tests/event-history-lifecycle-indexeddb.test.ts",
  "tests/event-history-frozen-publications.test.ts",
  "tests/evidence-facet-postings-failure-cleanup.test.ts",
  "tests/evidence-facet-postings.test.ts",
  "tests/evidence-facet-postings-schema.test.ts",
  "tests/evidence-query-indexeddb.test.ts",
  "tests/evidence-facet-discovery-indexeddb.test.ts",
  "tests/evidence-query-indexeddb-parity.test.ts",
  "tests/evidence-facet-discovery-indexeddb-workload.test.ts",
  "tests/find-exact-index.test.ts",
  "tests/find-query-coverage.test.ts",
  "tests/event-history-keyset-query-indexeddb.test.ts",
  "tests/event-history-replay-indexeddb.test.ts",
  "tests/history-index-block-query.test.ts",
  "tests/history-index-write-amplification.test.ts",
  "tests/scenario-capture-runtime.test.ts",
  "tests/workbench-find.test.ts"
]);

// Real wall-clock assertions and expensive build/React fixtures need a quiet
// host. Their latency assertions remain in the tests; the phase timeout only
// gives setup, teardown and full integration workloads a separate budget.
const heavyWorkFiles = Object.freeze([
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

function discoverTestFiles(directory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true }).sort((left, right) => left.name.localeCompare(right.name))) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...discoverTestFiles(path));
    } else if (entry.isFile() && entry.name.endsWith(".test.ts")) {
      files.push(relative(projectRoot, path).replaceAll("\\", "/"));
    }
  }
  return files;
}

function validatePlan(discovered) {
  const discoveredSet = new Set(discovered);
  const isolatedSet = new Set(indexedDbFiles);
  const heavyWorkSet = new Set(heavyWorkFiles);
  const serializedFiles = [...indexedDbFiles, ...heavyWorkFiles];
  const duplicateAllowlistEntries = serializedFiles.filter((file, index) => serializedFiles.indexOf(file) !== index);
  const missingSerializedFiles = serializedFiles.filter((file) => !discoveredSet.has(file));
  const ordinaryFiles = discovered.filter((file) => !isolatedSet.has(file) && !heavyWorkSet.has(file));
  const classifiedCount = ordinaryFiles.length + isolatedSet.size + heavyWorkSet.size;
  if (duplicateAllowlistEntries.length > 0 || missingSerializedFiles.length > 0 || classifiedCount !== discovered.length) {
    const details = [
      duplicateAllowlistEntries.length > 0 ? `duplicate serialized entries: ${duplicateAllowlistEntries.join(", ")}` : "",
      missingSerializedFiles.length > 0 ? `missing serialized files: ${missingSerializedFiles.join(", ")}` : "",
      classifiedCount !== discovered.length ? `discovery/classification mismatch (${discovered.length} discovered, ${classifiedCount} classified)` : ""
    ].filter(Boolean).join("; ");
    throw new Error(`Refusing to run an incomplete Vitest plan: ${details}`);
  }
  return { ordinary: ordinaryFiles, isolated: [...isolatedSet], heavyWork: [...heavyWorkSet] };
}

function runPhase(label, files, forwardedArgs, isolationArgs = []) {
  console.log(`[test-unit] ${label}: ${files.length} test files`);
  const result = spawnSync(process.execPath, [vitestCli, "run", ...forwardedArgs, ...isolationArgs, ...files], {
    cwd: projectRoot,
    env: process.env,
    stdio: "inherit"
  });
  if (result.error) {
    console.error(`[test-unit] ${label} could not start: ${result.error.message}`);
    return 1;
  }
  if (result.status !== 0) {
    console.error(`[test-unit] ${label} failed with status ${result.status ?? "signal"}; stopping.`);
    return result.status ?? 1;
  }
  return 0;
}

try {
  const discovered = discoverTestFiles(testsRoot).sort();
  const plan = validatePlan(discovered);
  const requestedArgs = process.argv.slice(2);
  const serial = requestedArgs.includes("--serial");
  const forwardedArgs = requestedArgs.filter(arg => arg !== "--serial");
  if (forwardedArgs.includes("--print-plan")) {
    await new Promise(resolve => process.stdout.write(JSON.stringify(plan) + "\n", resolve));
    process.exit(0);
  }
  // Release uses the same complete plan and fresh phase processes, with every
  // file serial. Ordinary development runs retain their bounded parallelism.
  const ordinaryStatus = runPhase(
    serial ? "serialized ordinary suite" : "parallel ordinary suite",
    plan.ordinary,
    forwardedArgs,
    serial ? ["--no-file-parallelism", "--maxWorkers=1"] : ["--maxWorkers=2"]
  );
  if (ordinaryStatus !== 0) process.exit(ordinaryStatus);
  const isolatedStatus = runPhase(
    "serialized IndexedDB suite",
    plan.isolated,
    forwardedArgs,
    ["--no-file-parallelism", "--maxWorkers=1"]
  );
  if (isolatedStatus !== 0) process.exit(isolatedStatus);
  const heavyWorkStatus = runPhase(
    "serialized heavy-work suite",
    plan.heavyWork,
    forwardedArgs,
    ["--no-file-parallelism", "--maxWorkers=1", "--testTimeout=30000", "--hookTimeout=30000"]
  );
  process.exit(heavyWorkStatus);
} catch (error) {
  console.error(`[test-unit] ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
