# Future work

This roadmap describes planned work. The shipped demo uses the deterministic `heading-profile-v1` matcher. A trained model, independent benchmark, and user study remain future work.

## 1. Build a column-pair dataset

Collect table pairs from several domains, such as registration, inventory, and event attendance. Use public or explicitly consented sources. Document provenance, licence, and collection method, and identify synthetic examples.

Record human-reviewed matching labels and interpretation context. Include difficult negatives such as `Student ID` versus `Course ID`, and ambiguous headings such as `Name` when several entities occur in a table. Use a second reviewer on a subset, resolve disagreements, and retain ambiguous cases separately.

Review exported feedback before treating it as ground truth. Leaving a field unmatched can reflect uncertainty or omission and is not automatically a reliable negative label.

**Completion criterion** — A documented dataset, annotation guide, source permissions, and stable development/test splits.

## 2. Train a custom matcher

Compare three approaches on the same splits.

| Approach | Purpose |
| --- | --- |
| Normalized heading similarity | Simplest comparison |
| Existing heading-and-type baseline | Effect of synonyms and type agreement |
| Supervised column-pair classifier | Learn combinations of name and content features |

Begin with logistic regression or gradient-boosted trees. Candidate features include heading similarity, type agreement, missingness, uniqueness, length distributions, and format patterns. Introduce embeddings as a separately measured addition.

`ColumnMatcher` in `src/core/model.ts` is the integration point. A future model should return candidates and suggestions in the same structure, with a version identifier. Training can live separately from the application. Inference can later use a browser-compatible runtime or API according to measured model size, latency, and privacy requirements.

**Completion criterion** — Reproducible training and evaluation, documented features, and an inference adapter usable by the existing interface.

## 3. Measure generalization and selective suggestions

Split by source organisation or table family before forming pairs. Keep renamed copies and tables derived from the same template in one partition. Reserve the final test data until model selection is complete.

Measure suggestion precision and recall, correct unmatched decisions, suggestion coverage, manual corrections, latency, and memory use. Analyse errors on identifiers, dates, ambiguous headings, and unfamiliar domains. Choose thresholds on development data and allow abstention when evidence is weak.

**Candidate research question** — Does adding column-content information improve matching on unseen table families compared with heading-only methods?

**Second candidate question** — Can selective suggestions reduce manual decisions while keeping incorrect matches below a prespecified rate?

These questions require a literature review and independent evaluation before making novelty or performance claims.

## 4. Extend the workflow

1. Save mapping templates without retaining imported cell data.
2. Add per-column date settings and explicit mixed-format handling.
3. Support more than two files with source lineage.
4. Add an operation chooser for append versus join.
5. Implement joins with key selection, unmatched-record reports, duplicate-key warnings, and cardinality checks.
6. Add optional duplicate-record review with reversible decisions.

**Completion criterion** — Every feature has a complete review/export path and targeted data-preservation checks.

## 5. Test usefulness with users

Invite people who regularly combine spreadsheets. Compare completion time and final-table errors with their usual workflow using fixed, non-sensitive tasks. Separate time spent reviewing correct suggestions from time spent correcting mistakes.

Obtain consent before retaining feedback. Report aggregate outcomes and permitted examples. Describe participant and task limitations.

**Completion criterion** — A study protocol, task outcomes, error analysis, and a documented account of when the tool helps or adds work.

## 6. Consider hosting later

A static Cloudflare configuration is included for future use. Before hosting, measure browser limits, check mobile interaction, review dependencies, and document any external model calls. If inference moves to a server, clearly describe which information leaves the device.

Publishing this GitHub repository does not deploy the application to Cloudflare.
