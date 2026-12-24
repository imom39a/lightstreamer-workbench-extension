# Browser agent read benchmark

Run `npm run benchmark:agent` from the repository root after `npm ci`.
The benchmark uses Python 3 and `tiktoken==0.9.0` with the `o200k_base`
encoding. Select a Python environment with `LSEW_AGENT_PYTHON`.
The first run may download the public encoding data.

The benchmark calls the in-memory browser channel with a real Workbench
runtime. It compares ways to investigate one COMMAND item at 1,000 and
10,000 retained records using memory and simulated IndexedDB. It measures
serialized replies, token counts, storage reads and elapsed time. It does
not measure browser launch, live network delivery or model latency.

Set `LSEW_AGENT_SAMPLES` to 1–100 for repeated cases. The default is 20.
The 10,000-record IndexedDB stress case runs once. Results go to
`test-results/agent-audit/report.json`. The 35-tool panel catalog keeps
explicit property names for strict browser validators. The benchmark
checks 134 KiB and 36,000 tokens for that catalog. Website discovery adds
four lifecycle tools. The separate reply limit and discovery ceiling are
described in [agent reads](../docs/agent-reads.md).

The [December 18 measurements](../docs/research/mcp-read-performance-2026-12-18.md)
used the retired connection and are historical.
