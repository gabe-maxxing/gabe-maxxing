# T20 · Model persona & capability database

Open `index.html` in a browser (works from `file://`; search loads a 25 MB embedding model from jsdelivr/Hugging Face once, and falls back to keyword matching offline).

| File | What |
|---|---|
| `data.json` | Curated source of truth. One row per model, a `src` list on every claim, `quality` = verbatim or summary, `null` = not found. Gabe's notes live only in `practitioner_observations` (anecdotal, not evidence). |
| `vectors.json` | Generated. Embeddings (`sentence-transformers/all-MiniLM-L6-v2`, local, free), per-model facets, UMAP 2D coordinates. |
| `index.html` | Generated. Static page: 2D map, persona search, full table with citations, field notes vs evidence, sources. |
| `build.py`, `template.html` | Rebuild: `pip install sentence-transformers umap-learn && python3 build.py`. |
| `build-log.txt` | Sample queries and their top 3 results, for the paper. |

## What the research found (accessed 2026-11-29)

- **No public database joins personality with capability, cost and speed for current models.** Artificial Analysis covers capability, cost per task, time per task and context. HELM (2022) covers 7 metrics. The Hugging Face Open LLM Leaderboard is now an "Archive" org whose space shows a build error. Psychometric papers only cover older models (GPT-4, GPT-4o(-mini), Llama 2/3, PaLM, Mistral). Anthropic's persona vectors and assistant axis are measurement methods for open models, not a cross-vendor table. So this folder builds the join.
- **Published personality data does not exist for any current Corvus seat model.** The nearest: GPT-4 and GPT-4o-mini lean Agreeableness (Bhandari et al., 2025). Llama-3.1-8B leans Openness and has unstable Neuroticism scores. Larger instruction-tuned models give more reliable and valid profiles (Serapio-García et al.). Prompted personas do not improve factual accuracy (Zheng et al., EMNLP Findings 2024: 162 roles, 4 model families, 2,410 questions).
- **Search uses facets, not one long text.** Each comma-separated part of a query goes to the closest short facet of each model (vendor line, price tier, capability, sourced strength, field note), and the scores are averaged. Weaknesses are left out of the facets so that "cheap" does not match "highest price". With field notes on, "reviewer, cheap, Chinese" returns DeepSeek-R1 local, DeepSeek V4.1 Flash, DeepSeek V4 Pro, then GLM-5.3. With notes off, the top results are DeepSeek and GLM rows tied on price tier and vendor country. "Reviewer" matches nothing specific, because no source we read rates review ability.

## Field notes vs published data (for the paper)

| Gabe's note | Verdict | Evidence |
|---|---|---|
| Codex slow | disagrees on AA's API run | GPT-6.2 Sol 11.7 min/task, Astra 16.8, vs Claude Opus 5.5 24.7, Sonnet 5.5 31.1. Caveat: Codex adds its own agent loop, and the underlying model is not stated. |
| Codex token-efficient | consistent | Sol and Sonnet 5.5 have the same list price ($2/$10), but AA cost per task is $1.01 vs $10.02. |
| Codex quality varies | no evidence | AA publishes no variance. |
| Grok web crawler | partly consistent | xAI sells server-side Web Search and X Search tools. No crawl-quality benchmark was read. |
| Claude thinker | consistent | Fable 5.2 has the top AA index (65). Opus 5.5 scores 59. |
| Claude strong builder | plausible, unmeasured here | Vendor positioning only. The LMArena coding fetch was refused. |
| Claude runs out of credits | consistent | Highest AA cost per task (Fable $26.54, Opus $10.04). |
| DeepSeek cheap | consistent | deepseek-flash $0.30/$1.20 peak, half off-peak. AA $0.60/task. |
| DeepSeek strong in Chinese | no evidence read | Open item: needs a Chinese benchmark (e.g. C-Eval/CMMLU-style) source. |

## Gaps to fill next
- OpenAI figures rest on a summary of the models page (pricing page fetch refused). Re-verify them.
- Kimi K3.1 Pro prices: the price table was empty in the fetched text.
- LMArena, the 2025 "Distinct Personality Profiles" paper (PMC12183331) and the AIES validity paper were not readable in this unattended run.
- Gemini 4 Argon's price doubles on 2026-12-01. Gemini 3.8 Flash's paid price doubles on 2027-01-01.
