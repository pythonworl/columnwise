import { useEffect, useState } from "react";
import { ArrowRight, ArrowUp, ArrowUpRight, Check, Download, FileSpreadsheet, History, Info, LoaderCircle, RotateCcw, Settings2, Sparkles, Table2, Upload } from "lucide-react";
import { cleanupDemo, parseRequest, planCleanup, type CleanupRule } from "./core/cleanup";
import type { Table } from "./core/model";
import { processData } from "./worker-client";
import { validateIntent } from "./core/intent";

type Snapshot = { table: Table; log: string[][] };
function columnLabel(index: number) {
  let label = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) label = String.fromCharCode(65 + (n - 1) % 26) + label;
  return label;
}
function save(data: BlobPart, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const link = document.createElement("a"); link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function CleanupWorkspace({ imported }: { imported?: Table }) {
  const [table, setTable] = useState<Table>(imported ?? cleanupDemo);
  const [request, setRequest] = useState("");
  const [rule, setRule] = useState<CleanupRule | null>(null);
  const [history, setHistory] = useState<Snapshot[]>([]);
  const [log, setLog] = useState<string[][]>([]);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [approved, setApproved] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [sheets, setSheets] = useState<string[]>([]);
  const [mode, setMode] = useState<"llm" | "local">("llm");
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [historyMessages, setHistoryMessages] = useState<{ role: "user" | "assistant"; text: string }[]>([]);
  const [question, setQuestion] = useState("");
  const [interpretation, setInterpretation] = useState("");
  const [engine, setEngine] = useState("Local rules");
  const [provider, setProvider] = useState("LLM provider");
  const [modelName, setModelName] = useState("");
  useEffect(() => { void fetch("/api/interpret").then(r => r.json()).then(data => { setConfigured(data.configured === true); setProvider(data.provider || "LLM provider"); setModelName(data.model || ""); }).catch(() => setConfigured(false)); }, []);
  // Recompute on every revision so the preview and applied rows cannot disagree.
  const plan = rule ? rule.kind === "fill" && !rule.value.trim()
    ? { rule, changes: [], removed: [], rows: table.rows, summary: "Enter a nonempty replacement value to preview changes." }
    : planCleanup(table, rule) : null;
  const affected = plan ? plan.removed.length + plan.changes.length : 0;
  const removed = new Set(plan?.removed ?? []);
  const changes = new Map(plan?.changes.map(c => [c.row, c]) ?? []);
  const [onlyChanges, setOnlyChanges] = useState(false);
  const visible = table.rows.map((row, index) => ({ row, index })).filter(({ index }) => !onlyChanges || removed.has(index) || changes.has(index));

  function clearPreview() { setRule(null); setApproved(false); setOnlyChanges(false); setInterpretation(""); }
  function resetConversation() { setHistoryMessages([]); setQuestion(""); }
  function load(next: Table) { setTable(next); setHistory([]); setLog([]); clearPreview(); resetConversation(); setError(""); setStatus(`Loaded ${next.name}. No changes applied.`); }
  async function preview() {
    setError(""); setStatus(""); clearPreview();
    if (mode === "local") {
      try { setRule(parseRequest(request, table.headers)); setEngine("Local rules"); }
      catch (e) { setError((e as Error).message); }
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/interpret", { method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(35000), body: JSON.stringify({ request, headers: table.headers, history: historyMessages }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The assistant is unavailable.");
      const intent = validateIntent(data, table.headers);
      if (intent.status === "ready") {
        setRule(intent.rule); setInterpretation(intent.message); setEngine(`${data.provider} / ${data.model}`); resetConversation();
      } else if (intent.status === "clarify") {
        // Bound conversation length; the user can explicitly start a fresh request.
        setHistoryMessages([...historyMessages, { role: "user", text: request }, { role: "assistant", text: intent.message }].slice(-8) as typeof historyMessages);
        setQuestion(intent.message); setRequest("");
      } else { resetConversation(); setError(intent.message); }
    } catch (e) { setError(e instanceof Error ? e.message : "The assistant could not interpret this request."); }
    finally { setBusy(false); }
  }
  async function read(next: File, sheet?: string) {
    setBusy(true); setError("");
    try {
      if (next.size > 5 * 1024 * 1024) throw new Error("Choose a file up to 5 MB.");
      const result = await processData<{ table: Table; sheets: string[] }>({ type: "read", name: next.name, buffer: await next.arrayBuffer(), sheet });
      load(result.table); setFile(next); setSheets(result.sheets);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function exportResult() {
    setBusy(true); setError("");
    try {
      const bytes = await processData<ArrayBuffer>({ type: "export", merged: {
        headers: table.headers, rows: table.rows, issues: [],
        report: [["Source", table.name], ["Sheet", table.sheet], ["Execution", "Validated local operations; interpretation provider recorded per operation"], ["Rows", String(table.rows.length)], ...log],
      } });
      save(bytes, "rowcraft-reviewed.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      setStatus("Workbook exported. Pending changes excluded.");
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  function undo() {
    const previous = history[history.length - 1];
    if (!previous) return;
    setTable(previous.table); setLog(previous.log); setHistory(history.slice(0, -1));
    clearPreview(); resetConversation(); setStatus("Last change undone."); setError("");
  }
  const examples = mode === "llm"
    ? [{ label: "Remove duplicates", text: "Keep the first record for each Customer ID" }, { label: "Fill empty cities", text: "Put Unknown wherever City is empty" }, { label: "Ask about duplicates", text: "Some customers appear more than once. Can you clean that up?" }]
    : [{ label: "Remove duplicates", text: "Remove duplicates by Customer ID" }, { label: "Fill empty cities", text: "Fill missing City with Unknown" }];
  return <section className="cleanup-workspace">
    <fieldset disabled={busy} className="workspace">
      <div className="cw-filebar">
        <div className="cw-file-title"><span className="cw-file-icon"><FileSpreadsheet size={22}/></span><div><h1>Spreadsheet Cleanup</h1><p className="cw-workspace-purpose">Remove duplicates and fill missing values.</p><span>{table.name === cleanupDemo.name ? "Customer sample" : table.name} <span className="cw-dot">·</span> {table.rows.length.toLocaleString()} rows <span className="cw-dot">·</span> {table.headers.length} columns</span></div></div>
        <div className="cleanup-buttons">
          <details className="cw-settings cw-settings-top"><summary><Settings2 size={14}/>Settings</summary><div className="cw-settings-menu"><label>Mode<select aria-label="Interpretation mode" value={mode} onChange={e => { setMode(e.target.value as "llm" | "local"); clearPreview(); resetConversation(); setError(""); }}><option value="llm">AI assistant</option><option value="local">Local rules</option></select></label><p>{mode === "llm" ? `${provider} · ${modelName || "Not configured"}` : "Use exact command templates. See documentation."}</p>{mode === "llm" && configured === false && <p>AI is unavailable. Use local mode or see the setup guide in Documentation.</p>}</div></details>
          <button className="cw-icon-button" aria-label="Undo last change" title="Undo last change" disabled={history.length === 0} onClick={undo}><RotateCcw size={17}/></button>
          <label className="secondary cleanup-upload"><Upload size={15}/>Import<input aria-label="Open cleanup spreadsheet" type="file" accept=".csv,.xlsx" onChange={e => { const next = e.target.files?.[0]; e.target.value = ""; if (next) void read(next); }}/></label>
          <button className="primary" onClick={() => void exportResult()}><Download size={15}/>Export</button>
        </div>
      </div>
      <div className="cw-layout">
        <section className="cw-data-panel" aria-label="Spreadsheet">
          <div className="cw-grid-toolbar"><div className="cw-table-label"><Table2 size={15}/>{table.sheet}<span className="cw-tag">{plan ? "Preview" : "Current data"}</span></div>{plan && <label className="cw-filter"><input type="checkbox" checked={onlyChanges} onChange={e => setOnlyChanges(e.target.checked)}/>Changes only <span>{affected}</span></label>}</div>
          {sheets.length > 0 && file && <label className="sheet-select">Worksheet<select value={table.sheet} onChange={e => void read(file, e.target.value)}>{sheets.map(s => <option key={s}>{s}</option>)}</select></label>}
          {table.warnings.length > 0 && <details className="cw-inline-details"><summary>{table.warnings.length} import notice(s)</summary>{table.warnings.map((w, i) => <p key={i}>{w}</p>)}</details>}
          <div className="cw-grid-scroll"><table><thead><tr><th className="cw-row-number">#</th>{table.headers.map((h, i) => <th key={i}><span className="cw-column-type">{columnLabel(i)}</span>{h}</th>)}{plan && <th>Change</th>}</tr></thead><tbody>{visible.slice(0, 100).map(({ row, index }) => <tr key={index} className={removed.has(index) ? "cw-row-removed" : ""}><td className="cw-row-number">{index + 1}</td>{row.map((value, col) => {
            const change = changes.get(index); const changed = change?.column === col;
            return <td key={col} className={changed ? "cw-cell-changed" : ""} title={changed ? `${value || "Empty"} → ${change.after}` : value}>{changed ? <span className="cw-cell-diff"><del>{value.trim() ? value : "Empty"}</del><ArrowRight size={12}/><ins>{change.after}</ins></span> : value.trim() ? value : <span className="cw-empty">—</span>}</td>;
          })}{plan && <td><span className={removed.has(index) ? "cw-change-remove" : changes.has(index) ? "cw-change-fill" : "cw-unchanged"}>{removed.has(index) ? "Remove" : changes.has(index) ? "Fill" : "—"}</span></td>}</tr>)}</tbody></table></div>
          {visible.length === 0 && <div className="cw-empty-view">No affected rows. Your data stays as it is.</div>}
          <div className="cw-grid-footer"><span>{Math.min(100, visible.length)} of {visible.length.toLocaleString()} {onlyChanges ? "affected" : "total"} rows</span><span>{plan ? <><i className="cw-legend-remove"/> Remove <i className="cw-legend-fill"/> Fill</> : "Original files unchanged"}</span></div>
        </section>
        <aside className="cw-assistant" aria-label="Cleanup assistant">
          <div className="cw-assistant-heading"><span className="cw-spark"><Sparkles size={17}/></span><h2>Data assistant</h2><span className={`cw-connection ${mode === "local" || configured ? "online" : ""}`} title={mode === "local" ? "Local rules" : configured ? `${provider} · ${modelName}` : "LLM not configured"}><i/>{mode === "local" ? "Local" : configured === null ? "Connecting" : configured ? "Connected" : "Offline"}</span></div>
          <form className="cw-composer" onSubmit={e => { e.preventDefault(); void preview(); }}>
            {question ? <div className="cw-clarification"><span>One quick question</span><p>{question}</p><button className="cw-text-button" type="button" onClick={() => { resetConversation(); setRequest(""); setError(""); }}>Start over</button></div> : <div className="cw-assistant-intro"><h3>What needs a little cleanup?</h3><p>Remove duplicates or fill missing values.</p></div>}
            <label className="cw-sr-only" htmlFor="cleanup-request">What would you like to change?</label>
            <div className="cw-input-box"><textarea id="cleanup-request" rows={3} maxLength={2000} value={request} onChange={e => { setRequest(e.target.value); clearPreview(); setError(""); }} placeholder={question ? "Your answer…" : "Describe a change to your data…"}/><div><span>{question ? "Reply to the assistant" : "Changes are previewed first"}</span><button className="primary" type="submit" disabled={!request.trim()}><ArrowUp size={15}/>{busy ? "Working…" : question ? "Send" : "Preview"}</button></div></div>
            {!question && !plan && <div className="cw-suggestions">{examples.map(({label,text}) => <button type="button" key={text} onClick={() => { setRequest(text); clearPreview(); resetConversation(); setError(""); setStatus(""); }}>{label}<ArrowUpRight size={13}/></button>)}</div>}
          </form>
          {busy && <p className="cw-working" role="status"><LoaderCircle size={15} className="spin"/>Preparing your preview…</p>}
          {error && <p role="alert" className="cw-error">{error}</p>}
          {!busy && status && <p role="status" className="cw-status"><Check size={14}/>{status}</p>}
          {plan && rule && <section className="cw-review" aria-label="Proposed changes">
            <div className="cw-review-heading"><span className="cw-tag">Pending review</span><span>{affected} {rule.kind === "fill" ? affected === 1 ? "cell" : "cells" : affected === 1 ? "row" : "rows"}</span></div>
            <h3>{rule.kind === "fill" ? "Fill missing values" : "Remove duplicates"}</h3>
            <p className="cw-review-caption">{rule.kind === "fill" ? `Fill blanks in ${table.headers[rule.column]}.` : `Match exact values in ${table.headers[rule.column]}.`}</p>
            <div className="cw-rule-fields"><label>Action<select aria-label="Cleanup operation" value={rule.kind} onChange={e => { setRule(e.target.value === "fill" ? { kind: "fill", column: rule.column, value: "Unknown" } : { kind: "deduplicate", column: rule.column, keep: "first" }); setApproved(false); }}><option value="deduplicate">Remove duplicates</option><option value="fill">Fill missing values</option></select></label>
            <label>{rule.kind === "fill" ? "Column" : "Match by"}<select aria-label="Cleanup column" value={rule.column} onChange={e => { setRule({ ...rule, column: Number(e.target.value) }); setApproved(false); }}>{table.headers.map((h, i) => <option key={i} value={i}>{h}</option>)}</select></label>
            {rule.kind === "deduplicate" ? <label>Keep<select aria-label="Occurrence to keep" value={rule.keep} onChange={e => { setRule({ ...rule, keep: e.target.value as "first" | "last" }); setApproved(false); }}><option value="first">First occurrence</option><option value="last">Last occurrence</option></select></label> : <label>Replace with<input aria-label="Replacement value" value={rule.value} onChange={e => { setRule({ ...rule, value: e.target.value }); setApproved(false); }}/></label>}</div>
            <div className="cw-rule-note"><Info size={13}/><span>{rule.kind === "deduplicate" ? "Same key, different records? Check before removing. Blank keys stay." : rule.value.trim() ? "Only blank cells change. Existing values stay." : "Enter a replacement value."}</span></div>
            {interpretation && <details className="cw-inline-details"><summary>Assistant interpretation</summary><p>{interpretation}</p><p>Your edits above define the final operation.</p></details>}
            <label className="cw-approval"><input type="checkbox" checked={approved} onChange={e => setApproved(e.target.checked)}/>I reviewed the highlighted changes</label>
            <div className="cw-review-actions"><button className="primary" disabled={!approved || affected === 0} onClick={() => {
              setHistory([...history, { table, log }]); setTable({ ...table, rows: plan.rows });
              setLog([...log, [`Operation ${log.length + 1} (${engine})`, plan.summary]]);
              setStatus(`${affected} ${rule.kind === "fill" ? affected === 1 ? "cell updated" : "cells updated" : affected === 1 ? "row removed" : "rows removed"}. Undo is available.`); clearPreview();
            }}><Check size={15}/>Apply changes</button><button className="secondary" onClick={clearPreview}>Cancel</button></div>
          </section>}
          {log.length > 0 && <details className="cw-activity"><summary><History size={14}/>Activity<span>{log.length}</span></summary><ol>{log.map(([label,description]) => <li key={label}>{description}</li>)}</ol><button className="cw-text-button" onClick={undo}><RotateCcw size={13}/>Undo last change</button></details>}

        </aside>
      </div>
      <div className="cw-bottom-bar"><div><span className="cw-dot-green"/>Session only · Changes are not saved on reload</div><div><button className="cw-text-button" onClick={() => { load(cleanupDemo); setFile(null); setSheets([]); }}>Reset sample</button>{imported && <button className="cw-text-button" onClick={() => { load(imported); setFile(null); setSheets([]); }}>Use combined table</button>}</div></div>
    </fieldset>
  </section>;
}
