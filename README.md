# Columnwise

### Smart spreadsheet integration with reviewable column matching

Columnwise is a browser-based TypeScript application that brings two differently structured spreadsheets into one consistent Excel workbook. It suggests column matches, asks the user to review decisions, preserves the source of each record, and documents the transformations applied during an import.

**Status** — Working demo with a deterministic baseline matcher. A custom trained model is planned. File contents are processed in the browser. This source-code repository has no automatic deployment workflow.

[Quick start](#quick-start) · [Demo walkthrough](#demo-walkthrough) · [Architecture](#architecture) · [Evaluation](#evaluation) · [Future work](docs/FUTURE_WORK.md)

## The problem

Two teams can describe the same information in different ways. One registration file might use `Student ID`, `Full Name`, and `Date of Birth`, while another uses `Registration No`, `Student Name`, and `DOB`. Combining the files requires identifying equivalent fields, interpreting dates, preserving identifiers, and accounting for fields present in only one source.

Columnwise makes these decisions visible and reviewable. It is a compact data engineering project with a complete path from file ingestion to a traceable output, and a foundation for research into learned schema matching.

## Project at a glance

| Area | Current implementation |
| --- | --- |
| Inputs | Two UTF-8 CSV files or selected worksheets from `.xlsx` workbooks |
| Operation | Append records after aligning their columns |
| Matching | Normalized headings, an explicit synonym dictionary, and inferred value types |
| Review | Editable assignments and approval before combining |
| Transformations | Optional whitespace cleanup and explicit date conversion |
| Output | Excel workbook with data, processing report, and review issues |
| Record lineage | Source-file field on each output record |
| Research groundwork | Replaceable matcher contract, regression tests, smoke evaluation, and optional feedback export |
| Runtime | React, TypeScript, Vite, and a browser Web Worker |

## Demo walkthrough

All sample people and email addresses are fictional. The screenshots show the actual application using its bundled sample data.

### 1. Add and inspect two files

Choose two files or select **Try sample data**. File A supplies the output column names. Excel workbooks support worksheet selection. The preview shows values before transformations.

![Two registration files loaded into Columnwise with a preview of File A](docs/screenshots/01-upload.png)

### 2. Review matches and formatting

| File A | Suggested File B match |
| --- | --- |
| Student ID | Registration No |
| Full Name | Student Name |
| Date of Birth | DOB |
| Email | Email Address |
| City | Town |

`Programme` appears only in File B. Keeping unmatched columns adds it to the output and leaves it blank for File A records. Users can change assignments or leave columns unmatched. Each File B column can be assigned at most once. Reasons and example values accompany suggestions.

For the sample, choose **Year / Month / Day** for File A and **Day / Month / Year** for File B. Optionally enable whitespace trimming. Approve the settings before generating the preview.

![Column mapping review with suggestions, examples, and date interpretation controls](docs/screenshots/02-review.png)

### 3. Inspect the result and download Excel

The sample produces **8 records and 7 columns**, including `Programme` and source-file lineage. The invalid date `29/02/2003` remains unchanged and is listed for review.

![Combined table with eight records, a date issue notice, and Excel export](docs/screenshots/03-export.png)

| Output worksheet | Contents |
| --- | --- |
| `Combined data` | Aligned records and source-file lineage |
| `Processing report` | Input names and sheets, row counts, approved mappings, settings, and warnings |
| `Review issues` | Original values that could not be converted as requested |

## Quick start

Use Node.js 22 or later and pnpm. The committed lockfile records installed versions. The tested package manager is pnpm 11.25.0.

```sh
git clone https://github.com/pythonworl/columnwise.git
cd columnwise
pnpm install --frozen-lockfile
pnpm dev
```

Open the URL printed by Vite, usually `http://127.0.0.1:5173/`, and select **Try sample data**. No API key, cloud account, database, or model download is required to use the demo.

### Build and preview

```sh
pnpm build
pnpm preview
```

The production build is written to `dist/` and can be served as a static application. `wrangler.jsonc` is included for a possible later Cloudflare deployment. Local builds and GitHub commits do not deploy it.

## Architecture

```mermaid
flowchart LR
    A[CSV or XLSX files] --> B[React review interface]
    B --> C[Browser Web Worker]
    C --> D[Parse and validate]
    D --> E[Profile columns]
    E --> F[Baseline matcher]
    F --> G[User-reviewed mapping]
    G --> H[Approved transformations]
    H --> I[Append aligned records]
    I --> J[Excel workbook]
    G --> K[Optional feedback export]
```

Parsing, matching, combining, and workbook generation run in a browser Web Worker to keep processing off the main UI thread. Imported records remain in session memory.

| Component | Responsibility |
| --- | --- |
| `src/App.tsx` | Uploads, previews, mapping controls, approval, downloads |
| `src/worker-client.ts` | Request/response coordination |
| `src/processing.worker.ts` | Background processing operations |
| `src/core/files.ts` | Parsing, validation, XLSX export |
| `src/core/matcher.ts` | Column profiles and baseline matching |
| `src/core/merge.ts` | Transformations, append, lineage, reporting |
| `src/core/model.ts` | Shared types and `ColumnMatcher` contract |
| `src/demo.ts` | Fictional inputs with deliberate data-quality issues |
| `src/core/core.test.ts` | Regression tests |
| `scripts/evaluate.ts` | Smoke evaluation of matching decisions |

### Technology choices

- **React and TypeScript** provide typed UI state and processing contracts.
- **Vite** provides development and production builds.
- **Papa Parse** reads CSV files.
- **SheetJS Community Edition** handles Excel import and export.
- **Browser Web Workers** run background processing.
- **Lucide** supplies interface icons.
- **Node's test runner and tsx** execute TypeScript tests and evaluation.

## How the baseline works

The `heading-profile-v1` matcher uses inspectable rules.

1. Normalize capitalization, camel case, separators, and whitespace.
2. Score exact normalized names and explicit aliases such as `DOB` and `Date of Birth`.
3. For other headings, calculate shared-word overlap.
4. Adjust scores for agreement or disagreement between detected types.
5. Consider candidates in score order, propose one-to-one assignments above the threshold, and leave close alternatives unassigned.

Profiles contain inferred type, missing-value count, uniqueness ratio, and example values. Type detection examines up to 500 nonempty values. The current score uses detected type agreement. Missingness, uniqueness, and examples support review and future feature development.

Scores are heuristic similarities, not calibrated probabilities. The synonym dictionary has limited coverage. Human review is required before combining files.

## Data handling and limits

| Case | Behavior |
| --- | --- |
| Leading-zero IDs | Retained as strings |
| CSV encoding | UTF-8 |
| Blank or duplicate headings | Rejected with an explanation |
| Fully empty rows | Skipped |
| Duplicate records | Retained |
| Unmatched File A column | Kept, with blanks for File B records |
| Unmatched File B column | Kept by default or excluded explicitly |
| Conflicting output headings | Disambiguated for added columns |
| Dates | Preserved by default, conversion is opt-in |
| Invalid conversion | Original retained and issue recorded |
| XLSX formulas | Saved results imported without recalculation |
| Merged XLSX cells | Top-left values imported with a warning |
| Output | Values exported, source formatting/formulas/macros are not carried over |
| File size | Up to 5 MB per input |
| Table size | Up to 50,000 data rows and 150 columns per input |

Date conversion handles numeric slash/dash dates with four-digit years. Each source should use a consistent date order. Combining currently appends rows after alignment. Joining by key is future work. Practical capacity depends on browser memory and device performance. Large-scale performance has not been benchmarked.

## Privacy and feedback

The application does not upload imported files, persist records, or automatically collect feedback. Reloading clears the import. Google Fonts may be requested for typography.

Users can explicitly download JSON feedback containing column headings, aggregate profiles, baseline scores, and reviewed decisions. It excludes raw cell values, examples, and filenames. Headings can themselves contain sensitive information, so review exports before sharing.

Feedback is candidate training data. An unmatched assignment can reflect uncertainty or an intentional omission, so negative labels require review before research use.

## Evaluation

```sh
pnpm test
pnpm evaluate
pnpm build
```

Eight regression tests cover:

- Leading-zero IDs and quoted delimiters.
- Duplicate headings and inconsistent row widths.
- Synonyms and ambiguous suggestions.
- Record retention, unmatched columns, and lineage.
- Explicit date conversion, trimming, and invalid-date preservation.
- Duplicate assignments and output-heading collisions.
- Excel round-trip export and literal formula-like text.
- Worksheet selection and formatted identifiers.

The smoke evaluation covers **11 decisions across five hand-authored fixtures**. The current baseline produces 11/11 expected decisions. These fixtures are closely related to the rules and test intended behavior. They do not establish accuracy on unfamiliar real-world tables.

The browser walkthrough was exercised through sample loading, matching, approval, conversion, Excel download, and feedback download. The downloaded workbook was checked for eight records, preserved IDs, normalized valid dates, and one retained invalid-date issue.

## Future work

Planned work includes an independently reviewed column-pair dataset, a supervised matcher, comparisons against simpler baselines, held-out table-family evaluation, mapping templates, more than two input files, and explicit joins by key.

The [detailed roadmap](docs/FUTURE_WORK.md) explains proposed experiments, completion criteria, and research questions. Planned features are separate from the capabilities shipped in this demo.

## Project context

Columnwise is an independent portfolio project owned by **Sawera Mushtaq**, developed with AI coding assistance. This repository demonstrates a working data integration workflow and research groundwork. A custom trained model and independently validated performance study are future work.

The project explores schema alignment, data validation, reproducible transformations, provenance, and human review. It has no affiliation with the DEAI programme.

## References and acknowledgements

- [Papa Parse](https://www.papaparse.com/docs)
- [SheetJS Community Edition](https://docs.sheetjs.com/)
- [Vite](https://vite.dev/guide/)
- [Cloudflare Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/)
- [GitTables](https://gittables.github.io/) is a potential future table-understanding resource. Its column-type benchmark would need further annotation for pair matching.

Third-party dependencies retain their respective licences. Screenshots show the fictional sample records included in the repository.
