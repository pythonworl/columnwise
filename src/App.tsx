import { useState } from "react";
import {
  FileSpreadsheet,
  Upload,
  ShieldCheck,
  Download,
  Check,
  X,
  FlaskConical,
  RotateCcw,
  AlertTriangle,
  Layers,
  LoaderCircle,
  BookOpen,
} from "lucide-react";
import type {
  DateOrder,
  MatchResult,
  MergeOptions,
  Merged,
  Table,
} from "./core/model";
import { processData } from "./worker-client";
import { demoTables } from "./demo";
import CleanupWorkspace from "./CleanupWorkspace";
import Documentation from "./Documentation";

type Source = { table: Table; sheets: string[]; file?: File };
const defaults: MergeOptions = {
  keepUnmatched: true,
  trim: false,
  dateA: "preserve",
  dateB: "preserve",
};

function download(data: BlobPart, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function DataPreview({
  headers,
  rows,
}: {
  headers: string[];
  rows: string[][];
}) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {headers.map((header, i) => (
              <th key={i}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 6).map((row, i) => (
            <tr key={i}>
              {row.map((value, j) => (
                <td key={j}>{value || <span className="blank">Empty</span>}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function App() {
  const [showDocs, setShowDocs] = useState(false);
  const [workspace, setWorkspace] = useState<"import" | "cleanup">("cleanup");
  const [sources, setSources] = useState<[Source | null, Source | null]>([
    null,
    null,
  ]);
  const [step, setStep] = useState(0);
  const [matches, setMatches] = useState<MatchResult | null>(null);
  const [mapping, setMapping] = useState<number[]>([]);
  const [reviewed, setReviewed] = useState(false);
  const [options, setOptions] = useState(defaults);
  const [merged, setMerged] = useState<Merged | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(0);
  const [showFeedback, setShowFeedback] = useState(false);

  async function run(label: string, operation: () => Promise<void>) {
    setError("");
    setBusy(label);
    try {
      await operation();
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Something went wrong.",
      );
    } finally {
      setBusy("");
    }
  }

  function resetResults() {
    setMatches(null);
    setMerged(null);
    setReviewed(false);
    setShowFeedback(false);
  }

  async function loadFile(index: number, file: File, sheet?: string) {
    await run("Reading file", async () => {
      if (file.size > 5 * 1024 * 1024)
        throw new Error("Choose a file up to 5 MB.");
      const result = await processData<{ table: Table; sheets: string[] }>({
        type: "read",
        name: file.name,
        buffer: await file.arrayBuffer(),
        sheet,
      });
      setSources((previous) => {
        const next: [Source | null, Source | null] = [...previous];
        next[index] = { ...result, file };
        return next;
      });
      resetResults();
    });
  }

  async function suggest() {
    if (!sources[0] || !sources[1]) return;
    await run("Comparing columns", async () => {
      const result = await processData<MatchResult>({
        type: "match",
        a: sources[0]!.table,
        b: sources[1]!.table,
      });
      setMatches(result);
      setMapping(result.mapping);
      setReviewed(false);
      setMerged(null);
      setStep(1);
    });
  }

  async function combine() {
    if (!sources[0] || !sources[1] || !reviewed) return;
    await run("Building combined table", async () => {
      const result = await processData<Merged>({
        type: "merge",
        a: sources[0]!.table,
        b: sources[1]!.table,
        mapping,
        options,
      });
      setMerged(result);
      setStep(2);
    });
  }

  function feedback() {
    if (!matches || !sources[0] || !sources[1]) return;
    const cleanProfile = ({
      examples: _examples,
      ...safe
    }: MatchResult["profilesA"][number]) => safe;
    const pairs = matches.candidates.flat().map((pair) => ({
      columnA: sources[0]!.table.headers[pair.target],
      columnB: sources[1]!.table.headers[pair.source],
      profileA: cleanProfile(matches.profilesA[pair.target]),
      profileB: cleanProfile(matches.profilesB[pair.source]),
      baselineScore: pair.score,
      suggested: matches.mapping[pair.target] === pair.source,
      label: mapping[pair.target] === pair.source ? "match" : "nonmatch",
    }));
    download(
      JSON.stringify(
        {
          schemaVersion: 1,
          engine: matches.engine,
          createdAt: new Date().toISOString(),
          labelSource:
            "user-reviewed column mapping; labels require research quality checks",
          pairs,
        },
        null,
        2,
      ),
      "rowcraft-feedback.json",
      "application/json",
    );
  }

  const a = sources[0]?.table;
  const b = sources[1]?.table;
  const selected = mapping.filter((index) => index >= 0);
  const unmatched = b ? b.headers.filter((_, i) => !selected.includes(i)) : [];
  const complete = sources.every(Boolean);

  return (
    <>
      <header className="topbar">
        <a href="./" className="brand">
          <span className="brand-icon">
            <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <rect x="6" y="6" width="5" height="20" rx="2" fill="currentColor" />
              <path d="M14 8.5H21.5C24 8.5 25.5 10 25.5 12.5C25.5 15 24 16.5 21.5 16.5H14" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
              <path d="M16 21L24 26" stroke="#70B5FF" strokeWidth="5" strokeLinecap="round" />
            </svg>
          </span>
          rowcraft
        </a>
        <div className="cw-topbar-right"><span className="privacy"><ShieldCheck size={14} /> Local data</span><button className="cw-text-button" onClick={() => setShowDocs(true)}><BookOpen size={15}/>Documentation</button></div>
      </header>
      <main>
        <nav className="workspace-switch" aria-label="Workspace">
          <button className={workspace === "cleanup" ? "selected" : ""} aria-pressed={workspace === "cleanup"} onClick={() => setWorkspace("cleanup")}>Clean data</button>
          <button className={workspace === "import" ? "selected" : ""} aria-pressed={workspace === "import"} onClick={() => setWorkspace("import")}>Combine files</button>
        </nav>
        <div hidden={workspace !== "cleanup"}><CleanupWorkspace imported={merged ? { name: "Combined table", sheet: "Combined data", headers: merged.headers, rows: merged.rows, warnings: [] } : undefined} /></div>
        {workspace === "import" && <>
        <section className="intro">
          <div>
            <h1>Combine files</h1>
            <p>
              Match your columns, review the details, and bring your data
              together.
            </p>
          </div>
        </section>
        <nav className="steps" aria-label="Import progress">
          {["Add your files", "Match & review", "Export workbook"].map(
            (label, i) => (
              <div
                key={label}
                className={`step ${step === i ? "active" : ""} ${step > i ? "done" : ""}`}
                aria-current={step === i ? "step" : undefined}
              >
                <span>{step > i ? <Check size={16} /> : i + 1}</span>
                {label}
              </div>
            ),
          )}
        </nav>
        {error && (
          <div className="error" role="alert">
            <AlertTriangle size={18} />
            {error}
            <button aria-label="Dismiss error" onClick={() => setError("")}>
              <X size={16} />
            </button>
          </div>
        )}
        {busy && (
          <div role="status" className="busy">
            <LoaderCircle size={17} className="spin" />
            {busy}…
          </div>
        )}
        <fieldset disabled={Boolean(busy)} className="workspace">
          {step === 0 && (
            <>
              <div className="section-title">
                <div>
                  <h2>Start with two files</h2>
                  <p>The first file provides your output column names.</p>
                </div>
                <button
                  className="secondary"
                  onClick={() => {
                    setSources([
                      { table: demoTables[0], sheets: [] },
                      { table: demoTables[1], sheets: [] },
                    ]);
                    resetResults();
                    setOptions(defaults);
                  }}
                >
                  <FlaskConical size={16} />
                  Try sample data
                </button>
              </div>
              <div className="uploads">
                {sources.map((source, index) => (
                  <section
                    key={index}
                    className={`upload-card ${source ? "loaded" : ""}`}
                  >
                    <div className="card-top">
                      <span className="file-label">
                        FILE {index === 0 ? "A" : "B"}
                      </span>
                      <span>
                        {index === 0 ? "Reference structure" : "Rows to add"}
                      </span>
                    </div>
                    <label
                      className="dropzone"
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => {
                        event.preventDefault();
                        if (!busy && event.dataTransfer.files[0])
                          void loadFile(index, event.dataTransfer.files[0]);
                      }}
                    >
                      <span className="upload-icon">
                        {source ? (
                          <FileSpreadsheet size={28} />
                        ) : (
                          <Upload size={27} />
                        )}
                      </span>
                      <strong>
                        {source ? source.table.name : "Choose a spreadsheet"}
                      </strong>
                      <span>
                        {source
                          ? `${source.table.rows.length.toLocaleString()} rows · ${source.table.headers.length} columns`
                          : "or drop a file here"}
                      </span>
                      <span className="choose">
                        {source ? "Replace file" : "Browse files"}
                      </span>
                      <input
                        aria-label={`Choose file ${index === 0 ? "A" : "B"}`}
                        type="file"
                        accept=".csv,.xlsx"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          event.target.value = "";
                          if (file) void loadFile(index, file);
                        }}
                      />
                    </label>
                    {source && source.sheets.length > 0 && (
                      <label className="sheet-select">
                        Worksheet
                        <select
                          value={source.table.sheet}
                          onChange={(event) => {
                            if (source.file)
                              void loadFile(
                                index,
                                source.file,
                                event.target.value,
                              );
                          }}
                        >
                          {source.sheets.map((sheet) => (
                            <option key={sheet}>{sheet}</option>
                          ))}
                        </select>
                      </label>
                    )}
                    <div className="file-foot">
                      {source
                        ? source.table.headers.join(" · ")
                        : "CSV or XLSX · Up to 5 MB · 50,000 rows"}
                    </div>
                  </section>
                ))}
              </div>
              {complete && (
                <section className="panel preview-panel">
                  <div className="panel-heading">
                    <h3>Take a quick look</h3>
                    <div className="tabs">
                      {["File A", "File B"].map((label, i) => (
                        <button
                          className={preview === i ? "selected" : ""}
                          onClick={() => setPreview(i)}
                          key={label}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <DataPreview
                    headers={sources[preview]!.table.headers}
                    rows={sources[preview]!.table.rows}
                  />
                  <p className="table-caption">
                    First 6 rows · Values are preserved as text, including
                    leading zeros.
                  </p>
                </section>
              )}
              {sources
                .flatMap((source) => source?.table.warnings ?? [])
                .map((warning, i) => (
                  <div className="notice" key={i}>
                    <AlertTriangle size={16} />
                    {warning}
                  </div>
                ))}
              <div className="actionbar">
                <span>
                  <ShieldCheck size={17} />
                  Local processing. No account needed.
                </span>
                <button
                  className="primary"
                  disabled={!complete}
                  onClick={() => void suggest()}
                >
                  Suggest column matches
                </button>
              </div>
            </>
          )}
          {step === 1 && matches && a && b && (
            <>
              <div className="section-title">
                <div>
                  <h2>Give every column a home</h2>
                  <p>
                    Review the suggestions. Similarity scores are heuristics,
                    not probabilities.
                  </p>
                </div>
                <span className="pill">
                  {selected.length} of {a.headers.length} matched
                </span>
              </div>
              <div className="mapping-table panel">
                <div className="mapping-head">
                  <span>OUTPUT COLUMN · FILE A</span>
                  <span>MATCHING COLUMN · FILE B</span>
                  <span>MATCH SIGNAL</span>
                </div>
                {a.headers.map((header, target) => {
                  const source = mapping[target];
                  const pair = matches.candidates[target].find(
                    (candidate) => candidate.source === source,
                  );
                  return (
                    <div className="mapping-row" key={target}>
                      <div>
                        <strong>{header}</strong>
                        <small>
                          {matches.profilesA[target].kind} ·{" "}
                          {matches.profilesA[target].missing} empty
                        </small>
                        <span className="examples">
                          {matches.profilesA[target].examples.join(" · ")}
                        </span>
                      </div>
                      <div>
                        <select
                          aria-label={`Match for ${header}`}
                          value={source}
                          onChange={(event) => {
                            const next = [...mapping];
                            next[target] = Number(event.target.value);
                            setMapping(next);
                            setReviewed(false);
                          }}
                        >
                          <option value={-1}>Leave unmatched</option>
                          {b.headers.map((name, i) => (
                            <option
                              key={i}
                              value={i}
                              disabled={mapping.some(
                                (value, j) => value === i && j !== target,
                              )}
                            >
                              {name}
                            </option>
                          ))}
                        </select>
                        <span className="examples">
                          {source >= 0
                            ? matches.profilesB[source].examples.join(" · ")
                            : "B records will be blank in this column"}
                        </span>
                      </div>
                      <div>
                        {pair ? (
                          <>
                            <span
                              className={`score ${pair.score >= 0.8 ? "strong" : ""}`}
                            >
                              {Math.round(pair.score * 100)} / 100
                            </span>
                            <small>
                              {pair.reasons.join(" · ") || "Manually selected"}
                            </small>
                          </>
                        ) : (
                          <span className="muted">Needs your decision</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="settings-grid">
                <section className="panel settings">
                  <h3>Columns & whitespace</h3>
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={options.keepUnmatched}
                      onChange={(event) => {
                        setOptions({
                          ...options,
                          keepUnmatched: event.target.checked,
                        });
                        setReviewed(false);
                      }}
                    />
                    <span>
                      Keep unmatched File B columns
                      <small>
                        {unmatched.length
                          ? unmatched.join(", ")
                          : "All File B columns have a match"}
                      </small>
                    </span>
                  </label>
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={options.trim}
                      onChange={(event) => {
                        setOptions({ ...options, trim: event.target.checked });
                        setReviewed(false);
                      }}
                    />
                    <span>
                      Trim surrounding whitespace
                      <small>Remove spaces before and after values.</small>
                    </span>
                  </label>
                </section>
                <section className="panel settings">
                  <h3>Date interpretation</h3>
                  <p>
                    Choose the source format for detected date columns. Invalid
                    dates stay unchanged and appear in the issues sheet.
                  </p>
                  <div className="date-settings">
                    {(["dateA", "dateB"] as const).map((key, i) => (
                      <label key={key}>
                        File {i === 0 ? "A" : "B"}
                        <select
                          value={options[key]}
                          onChange={(event) => {
                            setOptions({
                              ...options,
                              [key]: event.target.value as DateOrder,
                            });
                            setReviewed(false);
                          }}
                        >
                          <option value="preserve">Keep original</option>
                          <option value="dmy">Day / Month / Year</option>
                          <option value="mdy">Month / Day / Year</option>
                          <option value="ymd">Year / Month / Day</option>
                        </select>
                      </label>
                    ))}
                  </div>
                </section>
              </div>
              <label className="checkbox approval">
                <input
                  type="checkbox"
                  checked={reviewed}
                  onChange={(event) => setReviewed(event.target.checked)}
                />
                <span>
                  I reviewed the column mappings and conversion settings.
                </span>
              </label>
              <div className="actionbar">
                <button className="text-button" onClick={() => setStep(0)}>
                  Back to files
                </button>
                <button
                  className="primary"
                  disabled={!reviewed}
                  onClick={() => void combine()}
                >
                  Preview combined table
                </button>
              </div>
            </>
          )}
          {step === 2 && merged && (
            <>
              <div className="section-title">
                <div>
                  <div className="success-label">
                    <Check size={16} />
                    READY TO EXPORT
                  </div>
                  <h2>Your data, brought together.</h2>
                  <p>Review the combined values before downloading.</p>
                </div>
                <button
                  className="secondary"
                  onClick={() => {
                    setStep(1);
                    setShowFeedback(false);
                  }}
                >
                  Edit mapping
                </button>
              </div>
              <div className="stats">
                <div>
                  <strong>{merged.rows.length.toLocaleString()}</strong>
                  <span>combined rows</span>
                </div>
                <div>
                  <strong>{merged.headers.length}</strong>
                  <span>output columns</span>
                </div>
                <div>
                  <strong>{merged.issues.length}</strong>
                  <span>values to review</span>
                </div>
                <div>
                  <strong>2</strong>
                  <span>source files</span>
                </div>
              </div>
              {merged.issues.length > 0 && (
                <div className="notice">
                  <AlertTriangle size={18} />
                  {merged.issues.length} date value(s) could not be converted.
                  Original values are retained and listed in the Review issues
                  sheet.
                </div>
              )}
              <section className="panel">
                <DataPreview headers={merged.headers} rows={merged.rows} />
                <p className="table-caption">
                  First 6 of {merged.rows.length.toLocaleString()} rows · Source
                  file recorded for every row · Duplicate rows retained
                </p>
              </section>
              <div className="export-card">
                <div>
                  <FileSpreadsheet size={28} />
                  <div>
                    <h3>One workbook. A clear paper trail.</h3>
                    <p>
                      Combined data, processing report, and review issues.
                      <br />
                      Export contains values, without the source workbook
                      formatting or formulas.
                    </p>
                  </div>
                </div>
                <button
                  className="primary"
                  onClick={() =>
                    void run("Preparing Excel download", async () => {
                      const bytes = await processData<ArrayBuffer>({
                        type: "export",
                        merged,
                      });
                      download(
                        bytes,
                        "rowcraft-combined.xlsx",
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                      );
                    })
                  }
                >
                  <Download size={17} />
                  Download Excel
                </button>
              </div>
              <section className="research">
                <FlaskConical size={20} />
                <div>
                  <h3>Build a better matcher, later.</h3>
                  <p>
                    Export your reviewed matches as labelled examples. Includes
                    headings, aggregate column profiles, and decisions. Headings
                    may contain sensitive information. Row values and filenames
                    are excluded.
                  </p>
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={showFeedback}
                      onChange={(event) =>
                        setShowFeedback(event.target.checked)
                      }
                    />
                    <span>
                      I want to export these column headings and reviewed
                      decisions.
                    </span>
                  </label>
                  <button
                    disabled={!showFeedback}
                    className="secondary"
                    onClick={feedback}
                  >
                    Export matching feedback
                  </button>
                </div>
              </section>
              <div className="actionbar">
                <span>Baseline matcher · {matches?.engine}</span>
                <button
                  className="text-button"
                  onClick={() => {
                    setStep(0);
                    setSources([null, null]);
                    resetResults();
                    setOptions(defaults);
                    setError("");
                  }}
                >
                  <RotateCcw size={15} />
                  Start another import
                </button>
              </div>
            </>
          )}
        </fieldset>
        </>}
        <footer>
          <span>Rowcraft · Spreadsheet workspace</span>
          <button className="cw-text-button" onClick={() => setShowDocs(true)}>Help & documentation</button>
        </footer>
      </main>
      {showDocs && <Documentation onClose={() => setShowDocs(false)}/>}
    </>
  );
}
