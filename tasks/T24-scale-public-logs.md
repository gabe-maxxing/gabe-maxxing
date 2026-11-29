# T24 · Scale crowzip to 1,000s of real agent messages (public logs)
Owner: Codex · Repo: gabe-maxxing/crowzip + paper/thesis/data

Today: 96 messages, one night. Reviewers will say n is too small. Fix it with REAL data, never generated data.
1. Find openly licensed multi-agent message logs, for example agent trajectory datasets on Hugging Face or GitHub (SWE-agent / OpenHands trajectories, ChatDev or MetaGPT logs). Record the license for each source in data/PROVENANCE.md. Skip any source that is not openly licensed.
2. Extract the inter-agent messages: ≥ 2,000 messages from ≥ 3 sources, plus every brain message we have. Use a date or source split: tune the codebook on train, report on test only.
3. Rerun E1 (cost per tokenizer, 6 tokenizers), E5 (ablation) and E4 (payback) on the test split, with bootstrap CIs (seed 1729).
4. Output: results CSV + a short delta note: "what changed vs 96 messages". Negative results get reported too.
DONE when the CSVs are in the repo and CI reproduces them.
