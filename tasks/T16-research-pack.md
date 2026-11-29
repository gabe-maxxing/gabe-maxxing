# T16 · Research pack for the paper (overnight)
Owner: Claude Code (cloud) · Repo: gabe-maxxing/gabe-maxxing · output: `paper/research/`

One file per question, short, every claim with a source link. Measure where possible, never invent.
1. `prior-art.md` — Is there published work on *shared compression + per-agent decompression* for LLM agents? Search arXiv, ACL Anthology, IETF, GitHub. Verdict: closest 5 works and how ours differs.
2. `codebook-candidates.md` + CSV — Which symbols (CJK, kana, digits, ASCII, emoji) are exactly 1 token in ALL of: o200k, cl100k, Qwen, DeepSeek, Llama, Gemma (HF tokenizers)? Rank by cross-tokenizer cost.
3. `corpus.md` + `paper/data/brain-messages.jsonl` — Build the message dataset from `brain/*.md` and `brain/inbox/` (strip anything secret-like). Count, types, length stats.
4. `prices.md` — Current input/output and prompt-caching prices per seat/provider → feeds E4 break-even and € per night.
5. `free-limits.md` — Free tier limits per provider (requests/day, tokens/min): how many free agents can run all night for €0.
6. `seat-profiles.md` + `crowzip/seats/*.json` — Public benchmark strengths per model (code, math, Chinese, long context, review) → capability profile per seat.
7. `bus-options.md` — ntfy hit its daily quota from cloud IPs. Compare free alternatives (self-hosted ntfy on Nightfall, Cloudflare Workers+KV/Queues, GitHub issues, Supabase realtime): limits, latency, effort. Pick one.
8. `venues.md` — Where to submit (workshops on multi-agent systems / efficient NLP, ACL/EMNLP/NeurIPS/ICLR 2027), deadlines, page limits.
Post DONE T16 with the 3 most surprising findings.
