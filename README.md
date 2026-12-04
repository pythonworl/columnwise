# Rowcraft

**Clean and combine spreadsheets, with changes you can review before applying.**

Rowcraft is a React and TypeScript application for CSV and Excel files. Describe a cleanup task in plain language, inspect the assistant’s proposed rule and highlighted changes, then approve or revise it. Cloudflare Workers AI interprets requests; deterministic browser code performs the actual data operations.

![Rowcraft workspace with the spreadsheet and data assistant side by side](docs/screenshots/rowcraft-workspace.jpg)

## What it does

- **Clean data:** remove duplicates by a chosen column, keep the first or last occurrence, and fill blank cells with a literal replacement.
- **Preview and revise:** inspect affected rows and before/after values, edit the rule, explicitly approve changes, and undo applied operations.
- **Combine files:** align columns across two spreadsheets using editable matching suggestions, append their records, and optionally trim whitespace or normalize dates.
- **Import and export:** open CSV or XLSX files, select Excel worksheets, and download an Excel workbook with data and a processing report. Combined exports also include source lineage and review issues.
- **Choose the interpreter:** use Cloudflare’s `@cf/openai/gpt-oss-120b`, an optional OpenAI development backend, or an explicit offline Local rules mode.

## A quick example

Ask **“Put Unknown wherever City is empty.”** Rowcraft previews the two missing cities in the bundled customer sample. Review the replacement, check the approval box, and select **Apply changes**. Existing city values stay intact; **Undo** restores the previous table.

![Live AI preview showing highlighted missing-city replacements and editable review controls](docs/screenshots/rowcraft-preview.jpg)

For duplicate removal, try **“Keep the first record for each Customer ID.”** Ambiguous requests can trigger a clarification question. The model supports one cleanup operation at a time and cannot execute code or directly edit the spreadsheet.

## Run locally

Requires Node.js 22+ and pnpm.

```sh
git clone https://github.com/pythonworl/columnwise.git
cd columnwise
pnpm install --frozen-lockfile
pnpm dev
```

Open the Vite URL. Select **Settings → Local rules** to use cleanup without credentials; the Combine files workspace also works locally. Local commands include `Remove duplicates by Customer ID` and `Fill missing City with Unknown`.

For the full Cloudflare AI experience:

1. Set your Cloudflare account ID in `wrangler.jsonc`; the account needs Workers AI access.
2. Run `pnpm exec wrangler login`.
3. Run `pnpm dev:cloudflare` and open `http://127.0.0.1:8787/`.

The `AI` binding uses remote inference, including during local development, and counts toward your Cloudflare usage. Alternatively, copy `.env.example` to `.env.local`, set `OPENAI_API_KEY`, and restart `pnpm dev`. Keep credentials server-side. `pnpm preview` serves the static build without an AI endpoint.

## How it works

```text
Request + column headings → server-side LLM → validated intent
                                              ↓
Spreadsheet in browser → editable preview → approval → apply / undo → Excel
```

The server sends column headings, the request, and bounded clarification history to the provider. Spreadsheet rows and filenames are excluded; anything typed into the request is shared. Files and undo snapshots stay in browser memory, and reloading clears the session. There is no database.

**Stack:** React 19, TypeScript, Vite, Cloudflare Workers AI, Web Workers, Papa Parse, SheetJS, and Lucide icons.

## Validation and scope

```sh
pnpm test          # Core and API regression tests
pnpm evaluate      # Hand-authored column-matching fixtures
pnpm build         # TypeScript check and production bundle
pnpm test:live-ai  # Optional: eight real model smoke cases; requires the AI server
```

Recorded [live AI results](docs/live-ai-results.json) cover eight scenarios, including clarification and unsupported requests. These are smoke checks, not a guarantee of general model reliability. No user study has been conducted.

Imports are limited to 5 MB, 50,000 rows, and 150 columns. The cleanup grid displays up to 100 rows while operations affect the full table. Exports preserve values rather than original formatting, formulas, or macros. Cleanup supports literal fills and exact-key deduplication; it does not infer missing facts or join tables by a key.

## Research inspiration

The preview-and-revise workflow draws on research into LLM software assistance and guided copilots by Khurana and colleagues with Parmit Chilana: [IUI 2024](https://arxiv.org/abs/2402.08030) and [CHI 2025](https://arxiv.org/abs/2504.15549). This is an independent portfolio prototype, with no affiliation to the authors or SFU and no claim of validated usability improvement. See the [design rationale](docs/PREVIEW_BEFORE_APPLY.md) for details.

Screenshots use the bundled synthetic sample data. Third-party dependencies retain their respective licences.
