export type Row = string[];
export interface Table {
  name: string;
  sheet: string;
  headers: string[];
  rows: Row[];
  warnings: string[];
}
export interface Profile {
  kind: "empty" | "identifier" | "number" | "date" | "email" | "text";
  missing: number;
  uniqueRatio: number;
  examples: string[];
}
export interface Match {
  source: number;
  target: number;
  score: number;
  reasons: string[];
}
export interface MatchResult {
  engine: string;
  profilesA: Profile[];
  profilesB: Profile[];
  candidates: Match[][];
  mapping: number[];
}
// A future trained matcher implements this contract without changing the UI.
export interface ColumnMatcher {
  id: string;
  match(a: Table, b: Table): MatchResult | Promise<MatchResult>;
}
export type DateOrder = "preserve" | "dmy" | "mdy" | "ymd";
export interface MergeOptions {
  keepUnmatched: boolean;
  trim: boolean;
  dateA: DateOrder;
  dateB: DateOrder;
}
export interface Merged {
  headers: string[];
  rows: Row[];
  issues: Row[];
  report: Row[];
}
