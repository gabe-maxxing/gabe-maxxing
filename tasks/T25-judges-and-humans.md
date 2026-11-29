# T25 · Fidelity that survives review: 3-model judge panel + human check
Owner: Codex (pipeline) · Gabe + 2 friends (human labels, 20 min each) · Repo: crowzip

1. Use 3 judges from different families (free/local where possible). Report inter-judge agreement (Krippendorff's α). Keep both sanity controls (identity and shuffled).
2. Fidelity eval on ≥ 300 messages from the T24 test split: crowzip vs LLMLingua-2 vs terse English.
3. Human check: a 60-item blind sheet (a Sheets artifact or CSV), 3 people, scored 1–5. Report the human–judge correlation. Gabe recruits the 2 people; Codex builds the sheet and the scoring script.
