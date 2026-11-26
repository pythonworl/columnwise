import type {
  ColumnMatcher,
  Match,
  MatchResult,
  Profile,
  Table,
} from "./model";

const groups = [
  [
    "student id",
    "student no",
    "registration no",
    "registration id",
    "roll number",
    "roll no",
  ],
  ["full name", "student name", "name"],
  ["date of birth", "dob", "birth date", "birthday"],
  ["email", "email address", "e mail"],
  ["phone", "phone number", "mobile", "contact number"],
  ["postcode", "postal code", "zip code", "zip"],
  ["city", "town"],
  ["address", "street address"],
];

export function normalize(name: string): string {
  return name
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/[_\-./]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function profile(table: Table, index: number): Profile {
  const values = table.rows.map((row) => row[index]?.trim() ?? "");
  const present = values.filter(Boolean);
  const sample = present.slice(0, 500);
  const ratio = (pattern: RegExp) =>
    sample.filter((value) => pattern.test(value)).length / sample.length;
  let kind: Profile["kind"] = "text";
  if (!present.length) kind = "empty";
  else if (
    /\b(id|identifier|no|number|code)\b/.test(normalize(table.headers[index]))
  )
    kind = "identifier";
  else if (ratio(/^[^\s@]+@[^\s@]+\.[^\s@]+$/) > 0.8) kind = "email";
  else if (ratio(/^\d{1,4}[-/]\d{1,2}[-/]\d{1,4}(?:\s.*)?$/) > 0.8)
    kind = "date";
  else if (ratio(/^[+-]?(?:\d+\.?\d*|\.\d+)$/) > 0.8) kind = "number";
  return {
    kind,
    missing: values.length - present.length,
    uniqueRatio: present.length ? new Set(present).size / present.length : 0,
    examples: [...new Set(sample)].slice(0, 3),
  };
}

function scorePair(
  a: string,
  b: string,
  pa: Profile,
  pb: Profile,
  target: number,
  source: number,
): Match {
  const left = normalize(a);
  const right = normalize(b);
  const reasons: string[] = [];
  let score = 0;
  if (left === right) {
    score = 0.98;
    reasons.push("Same normalized heading");
  } else if (
    groups.some((group) => group.includes(left) && group.includes(right))
  ) {
    score = 0.88;
    reasons.push("Known heading synonyms");
  } else {
    const tokens = new Set(left.split(" "));
    const other = new Set(right.split(" "));
    const overlap = [...tokens].filter((token) => other.has(token)).length;
    score = (overlap / new Set([...tokens, ...other]).size) * 0.72;
    if (overlap) reasons.push("Shared heading words");
  }
  if (pa.kind !== "empty" && pb.kind !== "empty") {
    if (pa.kind === pb.kind) {
      score += 0.06;
      reasons.push(`Both contain ${pa.kind} values`);
    } else {
      score -= 0.18;
      reasons.push("Different detected value types");
    }
  }
  return { source, target, score: Math.max(0, Math.min(0.99, score)), reasons };
}

export const baselineMatcher: ColumnMatcher = {
  id: "heading-profile-v1",
  match(a, b): MatchResult {
    const profilesA = a.headers.map((_, i) => profile(a, i));
    const profilesB = b.headers.map((_, i) => profile(b, i));
    const candidates = a.headers.map((name, target) =>
      b.headers
        .map((other, source) =>
          scorePair(
            name,
            other,
            profilesA[target],
            profilesB[source],
            target,
            source,
          ),
        )
        .sort((x, y) => y.score - x.score || x.source - y.source),
    );
    const mapping = a.headers.map(() => -1);
    const used = new Set<number>();
    const pairs = candidates
      .flat()
      .sort(
        (x, y) =>
          y.score - x.score || x.target - y.target || x.source - y.source,
      );
    for (const pair of pairs) {
      const alternatives = candidates[pair.target].filter(
        (item) => item.source !== pair.source,
      );
      const ambiguous = alternatives.some(
        (item) => Math.abs(item.score - pair.score) < 0.08,
      );
      if (
        pair.score >= 0.65 &&
        !ambiguous &&
        mapping[pair.target] === -1 &&
        !used.has(pair.source)
      ) {
        mapping[pair.target] = pair.source;
        used.add(pair.source);
      }
    }
    return { engine: this.id, profilesA, profilesB, candidates, mapping };
  },
};
