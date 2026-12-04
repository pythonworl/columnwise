import { useEffect, useRef } from "react";
import { BookOpen, X } from "lucide-react";

export default function Documentation({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog className="cw-docs-dialog" ref={dialog} onCancel={onClose} onClick={e => { if (e.target === e.currentTarget) onClose(); }} aria-labelledby="docs-title">
    <div className="cw-docs-header"><div><BookOpen size={19}/><h2 id="docs-title">Documentation</h2></div><button className="cw-icon-button" aria-label="Close documentation" onClick={onClose}><X size={19}/></button></div>
    <div className="cw-docs-body"><p className="cw-docs-lead">A short guide to cleaning data with confidence.</p>
      <h3>1. Choose your data</h3><p>Start with the fictional sample, or import a CSV or XLSX file. For an Excel workbook, choose a worksheet. Use Combine files to align and append two spreadsheets, then load the result into Clean data.</p>
      <h3>2. Describe one change</h3><p>The assistant supports duplicate removal and filling blank cells with a value you choose. If the request is ambiguous, it asks for clarification. Calculations, inferred missing facts, and multi-step transformations are outside this prototype’s scope.</p>
      <div className="cw-doc-example">“Keep the first record for each Customer ID”<br/>“Put Unknown wherever City is empty”</div>
      <h3>3. Review, revise, apply</h3><p>Orange rows will be removed. Green cells show their old and new values. Use Changes only to focus the grid. Revise the action, column, replacement, or occurrence to keep in the assistant panel. Check the review box before applying. Nothing changes until you apply.</p>
      <h3>4. Undo or export</h3><p>Undo restores the previous table and removes its operation from the report. Export downloads the current data and applied-operation history as an Excel workbook. Pending previews are excluded. Your original file is never overwritten.</p>
      <h3>How matching works</h3><p>Duplicate keys use exact, case-sensitive values, including surrounding spaces. Blank keys are retained. A shared name does not necessarily mean a shared customer: the sample deliberately includes two customers named Sara Khan with different IDs. Filling missing values changes only empty or whitespace-only cells; your replacement is a chosen label, not a recovered fact.</p>
      <h3>Privacy and session storage</h3><p>Spreadsheet rows and filenames remain in browser memory. AI mode shares column headings, your request, and clarification messages with the provider named in Settings. Anything you type into a request is shared too. Local rules mode makes no model calls. Reloading clears the session, including the undo history. Export the data you want to keep.</p>
      <h3>Local mode</h3><p>Open Settings in the top toolbar and choose Local rules. Use exact column headings and these command templates:</p><div className="cw-doc-example"><code>Remove duplicates by [column]</code><br/><code>Fill missing [column] with [value]</code></div>
      <details><summary>Developer setup</summary><p>Cloudflare: authorize Wrangler once, then run <code>pnpm dev:cloudflare</code> and use port 8787. The backend uses the remote Workers AI binding with GPT-OSS 120B. Inference counts toward Cloudflare usage.</p><p>OpenAI alternative: configure a server-side <code>OPENAI_API_KEY</code> in <code>.env.local</code>, restart <code>pnpm dev</code>, and use port 5173. Never put secrets in browser code or variables prefixed with <code>VITE_</code>.</p></details>
      <h3>Limits</h3><p>Imports support up to 5 MB, 50,000 rows, and 150 columns. The grid shows at most 100 rows, but operations affect the whole table. Formula cells use saved values. Exports do not preserve original workbook styling, formulas, or macros. A model can misunderstand requests; previews and undo support review but do not guarantee correct decisions.</p>
      <h3>Project and research</h3><p>Rowcraft is an independent prototype by Sawera Mushtaq, developed with AI coding assistance. It is inspired by research on software assistance and guided copilots, with no affiliation to SFU or its researchers. No user study or usability improvement is claimed.</p><ul><li><a href="https://arxiv.org/abs/2402.08030" target="_blank" rel="noreferrer">Why and When LLM-Based Assistants Can Go Wrong (2024)</a></li><li><a href="https://arxiv.org/abs/2504.15549" target="_blank" rel="noreferrer">Do It For Me vs. Do It With Me (2025)</a></li></ul>
    </div>
  </dialog>;
}
