import { baselineMatcher } from "../src/core/matcher";
import type { Table } from "../src/core/model";

const fixtures = [
  {
    a: ["Student ID", "Full Name", "Date of Birth", "Email"],
    b: ["Registration No", "Student Name", "DOB", "Email Address"],
    expected: [0, 1, 2, 3],
  },
  {
    a: ["Email", "Postal Code", "City"],
    b: ["Town", "Zip", "Email Address"],
    expected: [2, 1, 0],
  },
  {
    a: ["Full Name", "Email"],
    b: ["Amount", "Invoice Date"],
    expected: [-1, -1],
  },
  { a: ["Student Name"], b: ["Full Name", "Name"], expected: [-1] },
  { a: ["Email"], b: ["Email"], expected: [0] },
];
const make = (headers: string[]): Table => ({
  name: "fixture.csv",
  sheet: "CSV",
  headers,
  rows: [[""]],
  warnings: [],
});
let correct = 0;
let total = 0;
let trueMatches = 0;
let suggestions = 0;
let expectedMatches = 0;
for (const fixture of fixtures) {
  const result = await baselineMatcher.match(make(fixture.a), make(fixture.b));
  fixture.expected.forEach((expected, i) => {
    total++;
    if (result.mapping[i] === expected) correct++;
    if (expected >= 0) expectedMatches++;
    if (result.mapping[i] >= 0) suggestions++;
    if (expected >= 0 && result.mapping[i] === expected) trueMatches++;
  });
}
console.log(
  JSON.stringify(
    {
      engine: baselineMatcher.id,
      fixtureColumns: total,
      correctDecisions: correct,
      decisionAccuracy: correct / total,
      suggestionPrecision: trueMatches / suggestions,
      matchRecall: trueMatches / expectedMatches,
      note: "Hand-authored smoke fixtures only. Not a held-out research benchmark or evidence of generalization.",
    },
    null,
    2,
  ),
);
if (correct !== total) process.exitCode = 1;
