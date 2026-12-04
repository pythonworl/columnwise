# Preview Before Apply

Rowcraft explores how people can inspect and revise a software assistant’s interpretation before changing spreadsheet data. It is an independent prototype, developed with AI coding assistance, with no affiliation to SFU or Dr. Parmit Chilana’s lab.

## Research inspiration

- Khurana, Subramonyam, and Chilana (IUI 2024), [Why and When LLM-Based Assistants Can Go Wrong](https://arxiv.org/abs/2402.08030): motivates making proposed software operations concrete and inspectable.
- Khurana, Su, Wang, and Chilana (CHI 2025), [Do It For Me vs. Do It With Me](https://arxiv.org/abs/2504.15549): motivates editable rules and explicit user control.

These are design inspirations. The project does not replicate their experiments or establish novelty or improved usability.

## Current implementation

Cloudflare Workers AI interprets natural-language requests using GPT-OSS 120B. An optional OpenAI development backend and an explicit Local rules mode use the same execution layer. The model can propose a single duplicate-removal or literal missing-value fill, request clarification, or reject an unsupported request. Its structured output is validated on the server and client.

A pure local planner computes affected row indices, before/after values, and proposed results without mutating the input. Editable controls recompute the plan; revisions clear approval. Apply saves a snapshot and appends a report entry. Undo restores the previous table and operation log. Pending previews are excluded from exports.

Only headings, the request, and bounded clarification messages go to the model provider. Row values and filenames stay local unless the user types them into a request. Imported data and history remain in session memory; reloading clears them.

## One-minute demonstration

1. Start the application using the [README setup](../README.md#run-locally).
2. Ask “Keep the first record for each Customer ID” and select **Preview**.
3. Inspect the marked duplicate. Revise the key to **Name**: two rows are now marked, including a distinct customer who shares a name.
4. Change the key back to **Customer ID**, review, approve, and apply. Seven rows remain; blank IDs are retained.
5. Use **Undo last change** to restore eight rows.
6. Ask “Put Unknown wherever City is empty” and inspect the two before/after values. Revise the replacement if desired, approve, and apply.
7. Export the current data and applied-operation report.

Local rules mode accepts `Remove duplicates by Customer ID` and `Fill missing City with Unknown`. Import CSV/XLSX files to use your own data. The **Combine files** workspace aligns and appends two files; its result can be loaded into cleanup using **Use combined table**.

## Design choices

- Ask for clarification rather than silently choosing a duplicate key or replacement.
- Expose operation, column, retention policy, and replacement as editable controls.
- Show textual action labels and before/after values alongside semantic colors.
- Require approval and retain reversible snapshots of applied changes.
- Deduplicate exact, case-sensitive keys; surrounding whitespace matters. Blank or whitespace-only keys are retained.
- Treat literal filling as an explicit replacement, not recovery of an unknown fact.

## Validation and limits

Core and API tests cover immutable previews, identifier preservation, blank keys, revised rules, fills, invalid model outputs, provider failures, and payload minimization. Eight live Cloudflare smoke scenarios passed on 3 December 2026; [recorded results](live-ai-results.json) include response timings. A later browser check also exercised a live missing-city fill preview for the README screenshots.

No user study has been conducted. The project does not demonstrate improved trust, learning, error detection, or general model reliability. Imports are limited to 5 MB, 50,000 rows, and 150 columns; the grid displays up to 100 rows. Cleanup planning runs on the main thread and has not been benchmarked at the maximum size. History snapshots consume memory. Repeated keys can hide conflicting records, so choosing the key and retained occurrence matters. Exports do not preserve original formatting, formulas, or macros.

## Application description

“Inspired by research on guided copilots and difficulties with AI-generated software assistance, I built Rowcraft’s preview-and-revise workflow for spreadsheet cleanup. A language model proposes an operation or asks for clarification; the interface exposes editable rules and exact changes before execution. Deterministic validation, explicit review, and undo keep execution separate from language interpretation.”

Adapt this description to your own experience and understanding. Describe it as a working prototype, not a validated research study.
