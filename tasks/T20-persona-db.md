# T20 · Model personality & capability database (+ vector map)
Owner: Claude Code / Codex · Repo: gabe-maxxing/gabe-maxxing (`paper/personas/`)

1. Research: existing databases/leaderboards of model behaviour and personality (psychometric LLM studies, LMArena, Artificial Analysis, Open LLM Leaderboard archive, HELM, persona datasets). Sources for every row.
2. Table per model (Codex/GPT, Claude, Grok, DeepSeek, Qwen, Kimi, GLM, Gemini, local Ollama models): strengths, weaknesses, cost, speed, context, psychometric profile if published, typical errors.
3. Add Gabe's field notes as a separate, clearly labelled "practitioner observations" column (anecdotal, not evidence):
   Codex = slow, token-efficient, persistent builder (Sisyphus), quality varies · Grok = web crawler · Claude = thinker and very strong builder, runs out of credits often · DeepSeek = cheap, strong in Chinese.
4. If no such database exists: build one — JSON + embeddings (free embedding model) + a small searchable 2D map (UMAP) page: search "persona: reviewer, cheap, Chinese" → nearest models. Save as paper/personas/index.html + data.json.
5. Note in the paper where field notes agree or disagree with published data.
