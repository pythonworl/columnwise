import type { DateOrder, MergeOptions, Merged, Table } from "./model";
import { profile } from "./matcher";

function dateValue(value: string, order: DateOrder): string | null {
  if (!value.trim()) return value;
  const parts = value.trim().match(/^(\d{1,4})[-/](\d{1,2})[-/](\d{1,4})$/);
  if (!parts) return null;
  const [, first, second, third] = parts;
  const yearText = order === "ymd" ? first : third;
  const year = Number(yearText);
  const month = Number(order === "mdy" ? first : second);
  const day = Number(
    order === "ymd" ? third : order === "dmy" ? first : second,
  );
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    yearText.length !== 4 ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  )
    return null;
  return `${yearText}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function mergeTables(
  a: Table,
  b: Table,
  mapping: number[],
  options: MergeOptions,
): Merged {
  if (mapping.length !== a.headers.length)
    throw new Error("Mapping does not match the first table.");
  const selected = mapping.filter((index) => index !== -1);
  if (
    new Set(selected).size !== selected.length ||
    selected.some((index) => index < 0 || index >= b.headers.length)
  ) {
    throw new Error("Each source column can only be matched once.");
  }
  const remaining = options.keepUnmatched
    ? b.headers.map((_, i) => i).filter((i) => !selected.includes(i))
    : [];
  const headers = [...a.headers];
  for (const index of remaining) {
    let label = b.headers[index];
    let suffix = 2;
    while (
      headers.some((header) => header.toLowerCase() === label.toLowerCase())
    )
      label = `${b.headers[index]} (B ${suffix++})`;
    headers.push(label);
  }
  let sourceHeader = "_source_file";
  while (headers.includes(sourceHeader)) sourceHeader = "_" + sourceHeader;
  headers.push(sourceHeader);
  const issues: string[][] = [];
  const convert = (table: Table, order: DateOrder) => {
    const profiles = table.headers.map((_, i) => profile(table, i));
    return table.rows.map((row, rowIndex) =>
      row.map((raw, column) => {
        const value = options.trim ? raw.trim() : raw;
        if (
          order === "preserve" ||
          profiles[column].kind !== "date" ||
          !value.trim()
        )
          return value;
        const converted = dateValue(value, order);
        if (converted === null)
          issues.push([
            table.name,
            table.sheet,
            String(rowIndex + 2),
            table.headers[column],
            value,
            "Date could not be converted. Original value retained.",
          ]);
        return converted ?? value;
      }),
    );
  };
  const rowsA = convert(a, options.dateA).map((row) => [
    ...row,
    ...remaining.map(() => ""),
    a.name,
  ]);
  const rowsB = convert(b, options.dateB).map((row) => [
    ...mapping.map((index) => (index < 0 ? "" : row[index])),
    ...remaining.map((index) => row[index]),
    b.name,
  ]);
  const report = [
    ["Operation", "Append rows"],
    ["Generated at", new Date().toISOString()],
    ["File A", a.name],
    ["Sheet A", a.sheet],
    ["File B", b.name],
    ["Sheet B", b.sheet],
    ["Rows A", String(a.rows.length)],
    ["Rows B", String(b.rows.length)],
    ["Trim whitespace", String(options.trim)],
    ["Date order A", options.dateA],
    ["Date order B", options.dateB],
    ["Keep unmatched B columns", String(options.keepUnmatched)],
    ["Duplicate rows", "Retained. No deduplication performed."],
    [
      "Output cells",
      "Values only. Original formatting, formulas and macros are not preserved.",
    ],
    ...mapping.map((index, target) => [
      `Mapping: ${a.headers[target]}`,
      index < 0 ? "No B column; blank for B records" : b.headers[index],
    ]),
    ...b.headers.flatMap((header, index) =>
      !selected.includes(index)
        ? [
            [
              `Unmatched B: ${header}`,
              options.keepUnmatched
                ? "Kept as separate column"
                : "Excluded by user",
            ],
          ]
        : [],
    ),
    ...[...a.warnings, ...b.warnings].map((warning) => [
      "Import warning",
      warning,
    ]),
  ];
  return { headers, rows: [...rowsA, ...rowsB], issues, report };
}
