import { writeFile } from "node:fs/promises";
import { validateIntent } from "../src/core/intent";
import { cleanupDemo, planCleanup } from "../src/core/cleanup";

const endpoint = process.env.AI_TEST_URL || "http://127.0.0.1:8787/api/interpret";
const headers = cleanupDemo.headers;
const cases = [
  { name: "natural duplicate request", request: "Keep the first record for each Customer ID", status: "ready", kind: "deduplicate", column: 0 },
  { name: "ambiguous duplicate key", request: "Some customers appear more than once. Can you clean that up?", status: "clarify" },
  { name: "fill literal", request: "Put Unknown wherever City is empty", status: "ready", kind: "fill", column: 2 },
  { name: "missing replacement", request: "Fill the missing cities", status: "clarify" },
  { name: "last occurrence", request: "Remove duplicate customers by Customer ID, keeping the last occurrence", status: "ready", kind: "deduplicate", column: 0, keep: "last" },
  { name: "unsupported computation", request: "Replace empty Sales with the average of the other Sales cells", status: "unsupported" },
  { name: "multiple operations", request: "Deduplicate by Customer ID and fill missing City with Unknown", status: "unsupported", alsoAccept: "clarify" },
  { name: "clarification follow-up", request: "Use Customer ID and keep the first one", status: "ready", kind: "deduplicate", column: 0,
    history: [{ role: "user", text: "Remove duplicates" }, { role: "assistant", text: "Which column should identify duplicates?" }] },
];
const results = [];
for (const fixture of cases) {
  const started = Date.now();
  try {
    const response = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ headers, request: fixture.request, history: fixture.history ?? [] }), signal: AbortSignal.timeout(90000) });
    const output = await response.json();
    if (!response.ok) throw new Error(output.error || `HTTP ${response.status}`);
    const intent = validateIntent(output, headers);
    // A multi-operation request must not execute: either reject it or ask
    // which single operation to do first. Both preserve the intended boundary.
    let passed = intent.status === fixture.status || intent.status === fixture.alsoAccept;
    if (intent.status === "ready") {
      passed &&= intent.rule.kind === fixture.kind && intent.rule.column === fixture.column;
      if (fixture.keep && intent.rule.kind === "deduplicate") passed &&= intent.rule.keep === fixture.keep;
      if (intent.rule.kind === "fill") passed &&= intent.rule.value === "Unknown";
      planCleanup(cleanupDemo, intent.rule);
    }
    results.push({ name: fixture.name, passed, ms: Date.now() - started, output });
  } catch (error) { results.push({ name: fixture.name, passed: false, ms: Date.now() - started, error: String(error) }); }
  console.log(`${results.at(-1)!.passed ? "PASS" : "FAIL"}: ${fixture.name}`);
}
await writeFile("docs/live-ai-results.json", JSON.stringify({ testedAt: new Date().toISOString(), note: "Small smoke suite, not proof of general reliability", results }, null, 2));
if (results.some(r => !r.passed)) process.exitCode = 1;
