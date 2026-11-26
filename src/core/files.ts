import Papa from "papaparse";
import * as XLSX from "xlsx";
import type { Merged, Row, Table } from "./model";

export const LIMITS = { bytes: 5 * 1024 * 1024, rows: 50000, columns: 150 };

function makeTable(
  name: string,
  sheet: string,
  data: Row[],
  warnings: string[],
): Table {
  const nonempty = data.filter((row) =>
    row.some((value) => value.trim() !== ""),
  );
  if (nonempty.length < 2)
    throw new Error("Include a header row and at least one data row.");
  const headers = nonempty[0].map((value) => value.trim());
  if (headers.length > LIMITS.columns)
    throw new Error(`Use at most ${LIMITS.columns} columns.`);
  if (headers.some((value) => !value))
    throw new Error(
      "Every column needs a heading. Please name blank headers first.",
    );
  if (
    new Set(headers.map((value) => value.toLowerCase())).size !== headers.length
  )
    throw new Error(
      "Duplicate headings found. Give every column a unique name first.",
    );
  if (nonempty.length - 1 > LIMITS.rows)
    throw new Error(
      `Use at most ${LIMITS.rows.toLocaleString()} data rows per file.`,
    );
  if (nonempty.slice(1).some((row) => row.length > headers.length))
    throw new Error(
      "A data row has more fields than the header. Check the delimiter and headings.",
    );
  if (nonempty.length !== data.length)
    warnings.push(`${name}: fully blank rows were skipped.`);
  return {
    name,
    sheet,
    headers,
    warnings,
    rows: nonempty.slice(1).map((row) => headers.map((_, i) => row[i] ?? "")),
  };
}

export function readFile(
  name: string,
  buffer: ArrayBuffer,
  selectedSheet?: string,
): { table: Table; sheets: string[] } {
  if (buffer.byteLength > LIMITS.bytes)
    throw new Error("The demo supports files up to 5 MB each.");
  if (/\.csv$/i.test(name)) {
    const text = new TextDecoder("utf-8", { fatal: true })
      .decode(buffer)
      .replace(/^\uFEFF/, "");
    const parsed = Papa.parse<string[]>(text, {
      dynamicTyping: false,
      skipEmptyLines: false,
    });
    const errors = parsed.errors.filter(
      (error) => error.code !== "UndetectableDelimiter",
    );
    if (errors.length)
      throw new Error(`CSV parsing failed: ${errors[0].message}`);
    return { table: makeTable(name, "CSV", parsed.data, []), sheets: [] };
  }
  if (!/\.xlsx$/i.test(name))
    throw new Error("Please choose a UTF-8 CSV or .xlsx file.");
  const workbook = XLSX.read(buffer, {
    type: "array",
    cellDates: false,
    cellFormula: true,
    sheetRows: LIMITS.rows + 2,
  });
  const sheet = selectedSheet ?? workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheet];
  if (!worksheet) throw new Error("This workbook has no readable sheet.");
  const range = XLSX.utils.decode_range(
    worksheet["!fullref"] ?? worksheet["!ref"] ?? "A1",
  );
  if (
    range.e.r - range.s.r > LIMITS.rows ||
    range.e.c - range.s.c + 1 > LIMITS.columns
  )
    throw new Error(
      "Sheet exceeds the demo limit of 50,000 rows or 150 columns.",
    );
  const warnings = [];
  if (worksheet["!merges"]?.length)
    warnings.push(
      `${name}: merged cells detected. Only the top-left values are imported.`,
    );
  if (
    Object.values(worksheet).some(
      (cell) => cell && typeof cell === "object" && "f" in cell,
    )
  )
    warnings.push(
      `${name}: formula cells use their saved results. Formulas are not recalculated.`,
    );
  const data = XLSX.utils.sheet_to_json<Row>(worksheet, {
    header: 1,
    raw: false,
    defval: "",
    blankrows: true,
  });
  return {
    table: makeTable(
      name,
      sheet,
      data.map((row) => row.map(String)),
      warnings,
    ),
    sheets: workbook.SheetNames,
  };
}

export function exportWorkbook(merged: Merged): ArrayBuffer {
  const workbook = XLSX.utils.book_new();
  const addSheet = (title: string, rows: Row[]) => {
    const sheet = XLSX.utils.aoa_to_sheet(rows);
    sheet["!cols"] = rows[0].map(() => ({ wch: 25 }));
    XLSX.utils.book_append_sheet(workbook, sheet, title);
  };
  // String cells are written as strings, including values beginning with '='.
  addSheet("Combined data", [merged.headers, ...merged.rows]);
  addSheet("Processing report", [["Setting", "Value"], ...merged.report]);
  addSheet("Review issues", [
    ["File", "Sheet", "Data row", "Column", "Original value", "Issue"],
    ...merged.issues,
  ]);
  return XLSX.write(workbook, { bookType: "xlsx", type: "array" });
}
