# T14 · crowzip: tokenizer-aware compressor (human language → crow code)
Owner: Claude Code (cloud) · Repo: gabe-maxxing/crowzip (create, public, MIT)

Measured 29 Nov (council/tokbench.py, same status message):
English 29 tokens · terse English 23 · crow code 19 (o200k) / 27 (cl100k) · Chinese prose 34 · Japanese 40 · Arabic 42/86 · Braille 105 · gzip+base64 107.
Lesson: scripts and zips do not save tokens. Dropping predictable words + a shared codebook does.

Prior art (credit it in README): LLMLingua (Microsoft, 2023), GibberLink (2025, sound), IETF drafts AACP and draft-chang-agent-token-efficient, PAIRL, "caveman" prompts, KQML/FIPA-ACL.
Our angle: a codebook chosen per tokenizer — each concept gets the symbol that costs the fewest tokens in the WORST of the target tokenizers.

Formula: cost(m) = Σ_i min_{s ∈ S(c_i)} max_{T ∈ tokenizers} |T(s)|

1. `crowzip encode "<text>"` / `decode`: (a) schema fields 知想议码问疑文 + task ids, (b) codebook from council/council.txt + candidates (ASCII, CJK, digits), picked by the formula over o200k_base, cl100k_base and an open tokenizer (Qwen or DeepSeek via HF tokenizers), (c) drop filler words.
2. Round-trip test: decode with a free model, judge meaning kept (score ≥ 4/5) on 50 brain messages.
3. Bench table in README: tokens per message per tokenizer, English vs crowzip vs LLMLingua-2 if it installs.
4. Post DONE with the table.

## Paper-grade benchmarks (added 01:40, do as many as fit, measured only)
Write results to `crowzip/paper/results.md` + raw CSV.
1. **Cross-tokenizer cost**: o200k, cl100k, Qwen, DeepSeek, Llama, Gemma (HF tokenizers). Per message: English, terse English, JSON, crow code, crowzip, LLMLingua-2, gzip+base64, base85.
2. **Fidelity**: encode → decode with a *different* free model → judge meaning equal (1–5) and task success. 50+ real brain messages.
3. **Rate–distortion curve**: tokens vs fidelity for each method (the headline plot).
4. **Codebook amortization**: total = codebook tokens + N × message tokens; report break-even N.
5. **Ablations**: schema only / codebook only / filler removal only / script swap only.
6. **Entropy bound**: estimate bits per message with a small LM, compare to tokens used (how far from Shannon).
7. **Channel layer, separate from tokens**: bytes over ntfy vs ggwave sound bitrate — shows transport compression ≠ context compression.
8. **Auditability**: can a human read a decoded message with only the codebook? (safety angle).
