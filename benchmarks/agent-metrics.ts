import { execFileSync } from "node:child_process";

// Tokenize after timing in a single process. Only the synthetic fixture enters
// stdin. Neither raw payloads nor access identifiers go into the report.
export function tokenizer() {
  const texts: string[] = [];
  return {
    add(text: string) { return texts.push(text) - 1; },
    finish(): { version: string; counts: number[] } {
      const python = process.env.LSEW_AGENT_PYTHON || (process.platform === "win32" ? "python" : "python3");
      return JSON.parse(execFileSync(python, ["-c", [
        "import json,sys,tiktoken,importlib.metadata",
        "enc=tiktoken.get_encoding('o200k_base')",
        "counts=[len(enc.encode_ordinary(s)) for s in json.load(sys.stdin)]",
        "print(json.dumps(dict(version=importlib.metadata.version('tiktoken'),counts=counts)))"
      ].join("\n")], { input: JSON.stringify(texts), encoding: "utf8" }));
    }
  };
}

export type Sample = { ms: number; bytes: number; input: number; text: number; envelope: number };
export type Round = Record<string, Sample>;
export function summarize(rounds: Round[], labels: string[], tokens: number[]) {
  const samples = rounds.map(round => labels.reduce((total, name) => {
    const s = round[name];
    total.ms += s.ms;
    total.bytes += s.bytes;
    total.arguments += tokens[s.input];
    total.resultText += tokens[s.text];
    total.resultEnvelope += tokens[s.envelope];
    return total;
  }, { ms: 0, bytes: 0, arguments: 0, resultText: 0, resultEnvelope: 0 }));
  function percentile(field: keyof typeof samples[number], p = 0.5) {
    const values = samples.map(s => s[field]).sort((a, b) => a - b);
    return +values[Math.ceil(p * values.length) - 1].toFixed(2);
  }
  return {
    calls: labels.length, medianMs: percentile("ms"), p95Ms: percentile("ms", 0.95),
    medianBytes: percentile("bytes"), argumentTokens: percentile("arguments"),
    textTokens: percentile("resultText"), envelopeTokens: percentile("resultEnvelope")
  };
}
