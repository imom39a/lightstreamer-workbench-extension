import { defineConfig } from "vitest/config";

// Keep tokenizer requirements and repeated timing samples out of the unit suite.
export default defineConfig({
  test: { environment: "jsdom", include: ["benchmarks/agent-audit.ts"], testTimeout: 600_000 }
});
