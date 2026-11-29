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

## Adaptive dialects + orchestrator (added 01:42, core contribution)
One crow code core, one **dialect per seat**. Each seat has its own tokenizer, personality, strengths and weaknesses; the translator exploits that.

**Seat profile** (`crowzip/seats/<seat>.json`): tokenizer, cost per symbol, context size, price per 1M tokens (0 for free), strengths/weaknesses as task-type scores (code, review, Chinese, math, creative, long context), preferred register (terse / verbose / bilingual), error profile (what it misreads).
Seats: codex, claude-code, claude-chat, grok, chatgpt-go, deepseek, qwen, kimi, glm, gemini, ollama-local.

**Dialect** = core codebook re-optimised per seat: cost_seat(m) = Σ_i min_s |T_seat(s)| subject to fidelity_seat(s) ≥ τ. Symbols a seat misreads are banned for that seat even if cheap.

**Translator** `crowzip translate --to <seat>`: core → seat dialect, adds only the context that seat needs for its role (Codex gets file paths + acceptance tests, Grok gets the diff + risk list, DeepSeek gets Chinese framing).

**Orchestrator** `crowzip route "<task>"`: picks the seat by expected value = P(success | seat, task type) × value − token cost − latency; learns P from DONE/BLOCKED/REVIEW history in the brain (bandit, e.g. Thompson sampling). Output = seat + message in that seat's dialect.

## The 9 experiments, worked out (all go in the paper; Gabe cuts later)
Use the same 50–200 real brain messages + 20 synthetic tasks for all. Seed 1729. Report mean ± 95% CI.
| # | Question | Setup | Metric | Baselines | Figure |
|---|---|---|---|---|---|
| E1 | What does a message cost per model? | encode every message in every method, count with each seat's tokenizer | tokens/message, % vs English | English, terse, JSON, LLMLingua-2, AACP-style, PAIRL-style, gzip+b64 | heatmap method × tokenizer |
| E2 | Does meaning survive? | seat A encodes, seat B decodes (all pairs), judge model + 20 human checks | fidelity 1–5, task success % | same | pair matrix A×B |
| E3 | Best trade-off? | sweep compression level | tokens vs fidelity | same | rate–distortion curve (headline) |
| E4 | When does the codebook pay off? | count codebook tokens in system prompt | break-even N = C_book / (cost_EN − cost_crow) | core vs dialect | line plot over N |
| E5 | What causes the gain? | ablate schema / codebook / filler / script swap | Δ tokens, Δ fidelity | full crowzip | bar chart |
| E6 | How close to the limit? | bits/message from a small LM (−log2 p) | tokens ÷ bits | — | gap to Shannon |
| E7 | Transport ≠ context | same messages over ntfy bytes, gzip bytes, ggwave seconds, then tokens after decode | bytes, seconds, tokens | GibberLink/ggwave | two-axis plot |
| E8 | Can humans audit it? | 5 people decode 20 messages with the codebook only | accuracy, seconds | English | table |
| E9 | Does the language evolve? | self-play: seats rewrite codebook to cut tokens, fidelity gate τ, 20 rounds | tokens, fidelity, human-readability per round | frozen codebook | drift curve |
| E10 | Do dialects + orchestrator beat one language for all? | same 20 tasks: (a) English to best single seat, (b) core crow code round-robin, (c) dialects + router | task success, total tokens, € | a, b | Pareto plot success vs cost |
Human parts (E2 checks, E8): prepare forms, mark BLOCKED for Gabe to recruit 5 people.

## Paper framing (Gabe, 01:44 — this is THE story, T15 must follow it)
1. **Shared brain on limited resources**: many agents (paid seats, free models, a local model) glued together with no hardware of our own, over a free public message bus. Zero servers, €0.
2. **Zip**: the agents learned one super-compact shared language (crow code) to talk over that bus.
3. **Unzip adds nuance**: decoding is not a plain inverse. Each receiving agent unzips the same message into the version that fits its personality, strengths and capabilities (Codex → files + tests, Grok → risks, DeepSeek → Chinese framing). Compression is shared; decompression is personal.
Working title idea: "Zip once, unzip personally: a shared brain of heterogeneous LLM agents on zero hardware".
Key measurement for (3): same zipped message → personal unzip vs generic unzip per seat → task success and tokens (E10).

## Update 02:00 (Gabe)
- `paper/crow-code-draft.md` v0 is live. T15 and T16 EXTEND it (keep structure, replace "planned" with measured numbers), never start over.
- Add: E8 task success; open-source comparison (LLMLingua-2, PAIRL, AACP-style, caveman) in E1–E3; codebook sent once at onboarding / when a key is lent, measure with and without prompt caching (E4); € per night per condition; publish all raw data + logs (build in public).
- Error bars: n ≥ 200 messages, paired design, temperature 0 + 3 seeds, judge panel (3 different models) + 20 human checks, stratify by message type, 95% bootstrap CI.
