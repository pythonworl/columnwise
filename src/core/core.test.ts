import { test } from "node:test";
import assert from "node:assert/strict";
import * as XLSX from "xlsx";
import { readFile, exportWorkbook } from "./files";
import { baselineMatcher } from "./matcher";
import { mergeTables } from "./merge";
import { demoTables } from "../demo";
import type { Table } from "./model";

const settings = {
  keepUnmatched: true,
  trim: false,
  dateA: "preserve",
  dateB: "preserve",
} as const;
function csv(text: string) {
  return readFile("test.csv", new TextEncoder().encode(text).buffer).table;
}

test("CSV retains leading zeros and quoted separators", () => {
  const table = csv('ID,Name\n00123,"Ali, Sana"\n');
  assert.deepEqual(table.rows, [["00123", "Ali, Sana"]]);
});
test("rejects duplicate headings and malformed width", () => {
  assert.throws(() => csv("ID,id\n1,2"), /Duplicate/);
  assert.throws(() => csv("ID,Name\n1,A,extra"), /more fields/);
});
test("synonyms align while ambiguous matches remain unassigned", async () => {
  const result = await baselineMatcher.match(...demoTables);
  assert.deepEqual(result.mapping, [0, 1, 2, 3, 4]);
  const a = csv("Student Name\nSana");
  const b = csv("Full Name,Name\nSana,Ali");
  assert.deepEqual((await baselineMatcher.match(a, b)).mapping, [-1]);
});
test("append retains all records, unmatched columns and source lineage", () => {
  const merged = mergeTables(...demoTables, [0, 1, 2, 3, 4], settings);
  assert.equal(merged.rows.length, 8);
  assert.deepEqual(merged.headers.slice(-2), ["Programme", "_source_file"]);
  assert.equal(merged.rows[0][0], "00101");
  assert.equal(merged.rows[0][5], "");
  assert.equal(merged.rows[4][5], "Computer Science");
  assert.equal(merged.rows[4].at(-1), demoTables[1].name);
});
test("date normalization is explicit and invalid dates stay unchanged with an issue", () => {
  const merged = mergeTables(...demoTables, [0, 1, 2, 3, 4], {
    ...settings,
    dateA: "ymd",
    dateB: "dmy",
    trim: true,
  });
  assert.equal(merged.rows[4][2], "2002-04-03");
  assert.equal(merged.rows[5][1], "Bilal Shah");
  assert.equal(merged.rows[6][2], "29/02/2003");
  assert.equal(merged.issues.length, 1);
});
test("prevents duplicate source mapping and duplicate output headings", () => {
  assert.throws(
    () => mergeTables(...demoTables, [0, 0, 2, 3, 4], settings),
    /only be matched once/,
  );
  const merged = mergeTables(csv("ID\n01"), csv("ID\n02"), [-1], settings);
  assert.equal(new Set(merged.headers).size, merged.headers.length);
});
test("export round-trip preserves literal formula-like strings, identifiers and sheets", () => {
  const a = csv("ID,Note\n00123,=SUM(1)");
  const merged = mergeTables(a, a, [0, 1], settings);
  const bytes = exportWorkbook(merged);
  const workbook = XLSX.read(bytes, { type: "array" });
  assert.deepEqual(workbook.SheetNames, [
    "Combined data",
    "Processing report",
    "Review issues",
  ]);
  assert.equal(workbook.Sheets["Combined data"].A2.v, "00123");
  assert.equal(workbook.Sheets["Combined data"].B2.t, "s");
  assert.equal(workbook.Sheets["Combined data"].B2.f, undefined);
  assert.deepEqual(readFile("out.xlsx", bytes).table.rows[0], merged.rows[0]);
});
test("XLSX sheets can be selected and formatted identifiers survive import", () => {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet([["ID"], ["other"]]),
    "First",
  );
  const sheet = XLSX.utils.aoa_to_sheet([["ID"], [123]]);
  sheet.A2.z = "00000";
  XLSX.utils.book_append_sheet(workbook, sheet, "Second");
  const bytes = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
  const result = readFile("test.xlsx", bytes, "Second");
  assert.deepEqual(result.sheets, ["First", "Second"]);
  assert.equal(result.table.rows[0][0], "00123");
});
