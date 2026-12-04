import type { Table } from "./model";

export type CleanupRule =
  | { kind: "deduplicate"; column: number; keep: "first" | "last" }
  | { kind: "fill"; column: number; value: string };
export interface Change { row: number; column: number; before: string; after: string; reason: string }
export interface CleanupPlan {
  rule: CleanupRule;
  changes: Change[];
  removed: number[];
  rows: string[][];
  summary: string;
}

// Deliberately bounded grammar: unsupported or ambiguous requests are rejected.
// This parser is a local stand-in for an AI intent provider, not a language model.
export function parseRequest(request: string, headers: string[]): CleanupRule {
  const duplicate = /^remove duplicates(?: by (.+))?$/i.exec(request.trim());
  const fill = /^fill missing (.+?) with (.+)$/i.exec(request.trim());
  if (!duplicate && !fill) throw new Error('Try “Remove duplicates by Customer ID” or “Fill missing City with Unknown”. Only one operation per request is supported.');
  const name = (duplicate?.[1] ?? fill?.[1])?.trim();
  if (!name) throw new Error("Choose a column explicitly: people can share a name without being duplicate customers.");
  const column = headers.findIndex(h => h.toLowerCase() === name.toLowerCase());
  if (column < 0) throw new Error(`Column “${name}” was not found. Use an exact column heading.`);
  if (duplicate) return { kind: "deduplicate", column, keep: "first" };
  let value = fill![2].trim();
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
  if (!value.trim()) throw new Error("Enter a nonempty replacement value.");
  return { kind: "fill", column, value };
}

export function planCleanup(table: Table, rule: CleanupRule): CleanupPlan {
  if (!Number.isInteger(rule.column) || rule.column < 0 || rule.column >= table.headers.length) throw new Error("Choose a valid column.");
  const name = table.headers[rule.column];
  const changes: Change[] = [];
  const removed: number[] = [];
  let rows = table.rows.map(row => [...row]);
  if (rule.kind === "fill") {
    if (!rule.value.trim()) throw new Error("Enter a nonempty replacement value.");
    rows.forEach((row, index) => {
      if (!(row[rule.column] ?? "").trim()) {
        changes.push({ row: index, column: rule.column, before: row[rule.column] ?? "", after: rule.value, reason: "Empty or whitespace-only cell" });
        row[rule.column] = rule.value;
      }
    });
    return { rule, changes, removed, rows, summary: `Fill ${changes.length} empty cell(s) in ${name} with “${rule.value}”. Other cells stay unchanged.` };
  }
  const seen = new Set<string>();
  const indices = rows.map((_, index) => index);
  if (rule.keep === "last") indices.reverse();
  for (const index of indices) {
    const value = rows[index][rule.column] ?? "";
    // Missing identifiers are not evidence of duplicate records.
    if (!value.trim()) continue;
    if (seen.has(value)) removed.push(index);
    else seen.add(value);
  }
  removed.sort((a, b) => a - b);
  const excluded = new Set(removed);
  rows = rows.filter((_, index) => !excluded.has(index));
  return { rule, changes, removed, rows, summary: `Remove ${removed.length} row(s) with repeated ${name} values; keep the ${rule.keep} occurrence. Match exact, case-sensitive values. Keep blank keys.` };
}

export const cleanupDemo: Table = {
  name: "Synthetic customers", sheet: "Customers", warnings: [],
  headers: ["Customer ID", "Name", "City", "Sales"],
  rows: [
    ["001", "Sara Khan", "Gilgit", "1200"],
    ["002", "Ali Raza", "", "850"],
    ["001", "Sara Khan", "Gilgit", "1200"],
    ["003", "Sara Khan", "Karachi", "640"],
    ["004", "Noor Ahmed", " ", "900"],
    ["005", "Mina Shah", "Lahore", "1100"],
    ["", "Omar Hassan", "Islamabad", "780"],
    ["", "Zara Ali", "Peshawar", "560"],
  ],
};
