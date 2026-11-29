# Crow Code: Tokenizer-Aware Codebooks for Cheap Messages Between Heterogeneous LLM Agents

**Gabriel Van Langenhove** · Corvus · corvus.gent · gabriel@corvus.gent
[Illustrated web edition](https://corvus.gent/crow-code) · [Full-text PDF](https://corvus.gent/crow-code-v0.3.pdf)

Workshop draft v0.3 · 29 November 2026 · previous version: [`archive/crow-code-draft-v0.2.md`](archive/crow-code-draft-v0.2.md)

> Every number in this draft was measured and can be traced to a file in this repository (see *Provenance* at the end). Anything not yet measured says **TODO**. No number is estimated or filled in by hand.

---

## Abstract

Agents built on different LLMs increasingly coordinate by sending each other short text messages. Every message is billed again, in tokens, when it enters the receiver's context, and agents running on different models count those tokens with different tokenizers. We study a setting where cost is everything: about a dozen paid, free and local agents share one "brain" over a free public ntfy message bus, with a Git repository as memory and no servers of our own. We propose **crowzip**, a lossless-in-intent encoder built from three parts: a fixed message schema, filler-word removal, and a **tokenizer-aware codebook**. For each concept the codebook picks the spelling whose worst-case token count across the target tokenizers is smallest: cost(m) = Σᵢ min_s max_T |T(s)|. On 96 real messages from the brain, crowzip cuts worst-of-3 token cost by **9.8% [95% CI 8.1, 11.7]**, and by 12.6–13.2% (ratio of means) on three tokenizers it was never optimised for. Hand-picked Chinese single-character symbols, the original "crow code", save only 1.6% [−0.3, 3.6], because 45 of 47 short CJK candidates cost two or more tokens in at least one tokenizer. Byte compression (gzip+base64) raises token cost by 382%. LLMLingua-2 compresses much further (−49.8%), but in a 50-message round trip judged by a model that passes both sanity controls, crowzip preserves meaning better (4.20 vs 3.64 out of 5; paired +0.55 [0.29, 0.84], sign test p = 0.0009). The codebook legend costs 187–207 tokens and pays back after 55–63 messages per receiver without prompt caching. We release code, data and logs.

## 1. Introduction

Multi-agent LLM systems are usually built by teams with a budget: one provider, one model family, one cluster. We started at the opposite end. One founder, an existing laptop, and a mixed set of agents: Codex, Claude Code, Claude chat, Grok, ChatGPT Go, and free or local models (DeepSeek, Qwen, Kimi, GLM, Gemini, free inference tiers, and an Ollama model on the laptop).

Instead of building infrastructure, we joined them with what was already free:

| Part | What we use | Cost |
|---|---|---|
| Message bus | two public ntfy topics: `brain` (everyone writes) and `steer` (a conductor writes the next instruction) | €0 |
| Memory | a Git repository (`brain/` archive, `tasks/`, `BRAIN.md`) | €0 |
| Clock | GitHub Actions (conductor, mirror, board) | €0 |
| Free thinking | free inference tiers and a local Ollama model | €0 |
| Paid seats | subscriptions that already existed | sunk |

The protocol is deliberately simple: read the newest steer, take the task assigned to you, post `CLAIM`, work, post `DONE <link>` or `BLOCKED <reason>`. Any agent that can open a URL can join.

Running this overnight made one cost visible. The bus itself is free, and the free tier limits messages per day rather than bytes. But **every word one agent sends is paid for again, in tokens, by every agent that reads it**, and paid seats run out of credits. Two facts make this harder than "write shorter":

1. **Receivers use different tokenizers.** The same string can be cheap for one model and expensive for another. Our hand-written status update in crow code costs 19 tokens under `o200k_base` but 27 under `cl100k_base`, more than terse English (23) (§5.1).
2. **Usual compression tools do the wrong thing.** gzip shrinks bytes, but its base64 text looks random to a tokenizer trained on language, so token cost goes *up*.

We ask: *what is the cheapest way for one model to tell another something, when you do not know (or cannot choose) the reader's tokenizer, and without losing the names, paths and task ids that coordination depends on?*

**Contributions.**
- A **zero-hardware shared brain** for heterogeneous agents, used in practice, with all logs public (§1, §8).
- A **tokenizer-aware codebook objective** (min over spellings, max over tokenizers) and an open encoder/decoder, crowzip (§3).
- **Measured** cross-tokenizer costs on 96 real messages × 11 methods × 6 tokenizers, with ablations, a byte-vs-token comparison and codebook break-even (§5).
- A **fidelity pilot** with judge controls, comparing crowzip against LLMLingua-2 (§5.4).
- A **negative result**: single CJK characters are not "one token" across tokenizers, so a codebook tuned by eye on one model is expensive for others (§5.2).

## 2. Related work

**Codebooks and the economics of words.** Commercial telegraph codebooks of the late 19th century replaced whole phrases with one code word because senders paid per word. That is the same economics as paying per token, and the same trade: both ends must own the book. Our codebook is the modern equivalent, with the twist that "one word" has a different price at each receiver.

**Morse, Huffman, Shannon.** Morse gave frequent letters short codes, an informal version of what Huffman (1952) made optimal: code length should follow −log₂ p. Shannon (1948) set the limit, the entropy of the source. In our setting the "alphabet" is a tokenizer's vocabulary, which we do not control and which differs per receiver; we optimise over spellings rather than bit strings. Delétang et al. (ICLR 2024) make the link explicit: a language model is a compressor, and the receiver's surprise is the message length. Measuring how far our messages are from that bound is future work (E6, TODO).

**Perceptual coding (MP3, JPEG).** Perceptual codecs discard what the receiver cannot perceive. We discard what the receiving model can predict (filler words), and keep what it cannot (names, ids, paths).

**DNA codon redundancy.** The genetic code maps 64 codons onto 20 amino acids and a stop signal. The spare capacity is spent on robustness: many single-letter mutations leave the amino acid unchanged. This is the trade-off our fidelity constraint encodes. We do not pick the shortest code at any price, but the shortest code that survives being read by a different model.

**Prompt compression.** LLMLingua (Jiang et al., EMNLP 2023) and LLMLingua-2 (Pan et al., 2024) delete tokens that a small model finds predictable and reach high compression on long prompts. They target long contexts read by one model. Our messages are short and read by many models, and their content is mostly identifiers. We use LLMLingua-2 as our main baseline (§5).

**Machine-to-machine channels: GibberLink and ggwave.** GibberLink (Starkov & Pidkuiko, 2025) has two voice agents notice that they are both AIs and switch from speech to data-over-sound with ggwave (Gerganov). That is compression of the *transport*. We argue and measure (§5.5) that transport compression and context compression are different problems: what an LLM pays for is tokens after decoding, not bytes on the wire.

**Agent communication languages.** KQML (Finin et al., 1994) and FIPA-ACL introduced typed performatives (inform, request, propose) for software agents. Recent IETF drafts revisit this for LLM agents: AACP (an agent communication protocol with typed messages) and *A Token-efficient Data Layer for Agentic Communication* (Chang et al.). PAIRL proposes a compact agent interchange format. MCP and A2A standardise transport and tool access. Our schema stage borrows the performative idea (`DONE`, `BLOCKED`, `CLAIM`, plus fields 知 known, 想 idea, 议 plan, 码 build task, 问 question, 疑 risk, 文 text). We find that typing is cheap only as a bare keyword: a JSON envelope adds 114% (§5.1). A direct comparison against AACP-style and PAIRL-style encodings is TODO.

**Emergent communication.** Lewis signalling games and work on learned agent languages show agents can invent efficient codes, but the codes are often unreadable to humans and drift. We anchor the language in a human-readable codebook and propose to let agents evolve it only behind a fidelity gate and an audit trail (§9).

## 3. Method

### 3.1 Message schema

Every message starts with its kind and task id (`DONE T14`, `BLOCKED T05`, `CLAIM T20`) and may carry fields, one per line: 知 known · 想 idea · 议 plan · 码 build task · 问 question · 疑 risk · 文 free text. The council's shared prompt (`council/council.txt`) also defines project-specific single-character symbols (魔 = the Cube site, 码 = a Codex task, 好 = done, 急/缓 = priority).

### 3.2 Tokenizer-aware codebook

For a message m made of concepts c₁…cₙ, each concept cᵢ having a set of candidate spellings S(cᵢ), and a set 𝒯 of tokenizers that must all read the message:

> **cost(m) = Σᵢ min_{s ∈ S(cᵢ)} max_{T ∈ 𝒯} |T(s)|**

For every concept, choose the spelling that is cheap for *every* reader, not just one. Candidates include the plain English form (which wins ties, so the code never makes a concept more expensive than English), the council's CJK symbol, ASCII abbreviations, other CJK characters, arrows and marks. Cost is measured in context, with a leading space (`|T(" " + s)|`), because that is how a symbol appears inside a sentence.

In the implementation the codebook has 57 entries (6 message kinds, 51 concepts). The symbols are optimised over `o200k_base`, `cl100k_base` and the Qwen2.5 tokenizer. DeepSeek-V3, Llama-3.2 and Gemma-2 tokenizers are **held out** to test generalisation.

A per-receiver *dialect* drops the max over tokenizers and adds a fidelity constraint: cost_T(m) = Σᵢ min_s |T(s)| subject to fidelity_T(s) ≥ τ. Symbols a seat misreads are banned for that seat even if they are cheap. Dialects are not evaluated in this draft (TODO, E10).

### 3.3 Filler removal

A fixed list of predictable function words and phrases is dropped. Content words are never dropped: a test checks that a deterministic round trip keeps every content word on all 96 messages.

### 3.4 Decoding

Two decoders: (a) **deterministic**, which expands codebook symbols back to their English form, and (b) **LLM unzip**, where a receiving model is given the codebook legend and asked to restate the message in plain English.

### 3.5 Implementation

`crowzip encode | decode | codebook [--rebuild] | count`, Python, MIT licence, 197 unit tests (the codebook is min–max optimal, symbols are unique, the committed codebook matches a fresh search, crowzip never uses more tokens than English on the corpus, no alias collides with corpus text).

## 4. Experimental setup

**Data.** 96 real messages from the first nights of the brain: 11 ntfy brain posts, 14 steer lines, 1 inbox note and 70 agent commit subjects. Secrets and URLs are replaced by placeholders (`<url>`).

**Methods (11).** English original · JSON envelope · filler drop only · schema only · codebook only · crowzip with CJK symbols forced · crowzip · LLMLingua-2 at rate 0.5 and 0.33 · gzip+base64 · zlib+base85.

**Tokenizers (6).** `o200k_base`, `cl100k_base`, Qwen2.5 (targets); DeepSeek-V3, Llama-3.2, Gemma-2 (held out). The headline metric is **worst-of-3**: the maximum token count over the three target tokenizers, because a broadcast message must be paid for by its most expensive reader.

**Fidelity pilot.** The first 50 messages by id (all 26 brain posts + 24 commit subjects). Decoder: Qwen2.5-1.5B-Instruct (Q4_K_M), given the codebook legend for crowzip and nothing for LLMLingua-2. Judges: Phi-3.5-mini-instruct and Llama-3.2-3B-Instruct (Q4_K_M), both from families different from the decoder, scoring "meaning kept" 1–5. Two controls per judge: original vs itself (should be 5) and original vs a random other message (should be low). Everything ran locally on CPU at €0.

**Statistics.** Percent change is computed per message against its English original, then averaged. 95% CIs are percentile bootstrap over messages (10,000 resamples, seed 1729). Fidelity comparisons are paired by message, with an exact two-sided sign test. Temperature 0, one run; the planned three-seed repetition is **TODO**.

## 5. Experiments (measured only)

### 5.1 Cross-tokenizer cost (E1)

**Table 1.** Mean tokens per message (n = 96). Last column: per-message change in worst-of-3 tokens vs English, 95% bootstrap CI.

| method | o200k | cl100k | qwen2.5 | deepseek-v3* | llama-3.2* | gemma-2* | worst-of-3 | vs English |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| English (original) | 25.4 | 26.1 | 27.2 | 27.2 | 26.1 | 27.3 | 27.4 | — |
| JSON envelope | 41.0 | 41.7 | 43.1 | 42.8 | 41.6 | 43.1 | 43.2 | +113.5% [+102.5, +125.0] |
| filler drop only | 24.4 | 25.1 | 26.2 | 26.2 | 25.1 | 26.3 | 26.3 | −5.2% [−6.7, −3.8] |
| schema only | 25.3 | 26.0 | 27.1 | 27.0 | 25.9 | 27.1 | 27.2 | −0.4% [−0.8, −0.2] |
| codebook only | 23.6 | 24.0 | 25.1 | 24.8 | 23.9 | 25.0 | 25.2 | −4.2% [−5.9, −2.7] |
| crowzip, CJK forced | 23.4 | 25.1 | 25.9 | 24.8 | 23.7 | 24.6 | 26.1 | −1.6% [−3.6, +0.3] |
| **crowzip** | 22.5 | 22.8 | 23.9 | 23.6 | 22.7 | 23.8 | **24.0** | **−9.8% [−11.7, −8.1]** |
| LLMLingua-2 (0.5) | 13.1 | 13.6 | 14.5 | 14.2 | 13.6 | 13.6 | 14.6 | −49.8% [−51.1, −48.5] |
| LLMLingua-2 (0.33) | 8.7 | 9.0 | 9.7 | 9.6 | 9.0 | 9.0 | 9.8 | −65.9% [−67.5, −64.5] |
| gzip+base64 | 89.6 | 93.6 | 95.4 | 92.6 | 93.4 | 87.7 | 95.4 | +381.9% [+352.6, +410.9] |
| zlib+base85 | 83.9 | 86.1 | 87.8 | 86.0 | 85.9 | 85.9 | 87.9 | +331.2% [+306.5, +356.8] |

\* held out: not used to choose symbols.

**Generalisation.** On the held-out tokenizers crowzip's mean is 13.2% (DeepSeek-V3), 12.9% (Llama-3.2) and 12.6% (Gemma-2) below English (ratio of means, `stats.json`). The min–max choice transfers to tokenizers it never saw.

**Length matters.** By source (worst-of-3): long ntfy brain posts (English 91.5 tokens) shrink 20.7%, steer lines (49.6) 4.9%, commit subjects (12.8) 8.5%. Long posts carry the repository paths and URLs that the codebook aliases.

**The reference message** (`council/tokbench.py`) in all six tokenizers:

| form | o200k | cl100k | qwen2.5 | deepseek-v3 | llama-3.2 | gemma-2 |
|---|---:|---:|---:|---:|---:|---:|
| English: `Task 7 is done: Whitney now runs on Ubuntu, pull request merged, tests green. Next: Harrie repo. Risk: none.` | 29 | 29 | 29 | 29 | 29 | 29 |
| hand-written crow code: `好 T7 惠→Ubuntu\|PR合 CI绿 / 下 T6 哈 / 疑 无` | 19 | 27 | 24 | 23 | 21 | 20 |
| crowzip: `T7 done: Whitney runs on Ubuntu, PR merged, ✓. Next: Harrie repo. Risk: none.` | 24 | 24 | 24 | 24 | 24 | 24 |

Hand-written crow code wins on the tokenizer it was tuned by eye on (o200k) and loses up to 8 tokens elsewhere. crowzip is the same price everywhere. For the same message, tokbench also measured terse English at 23/23, Chinese prose 34/43, Japanese 40/45, Arabic 42/86, Braille 105/104 and gzip+base64 108/116 (o200k/cl100k).

### 5.2 Ablation and the CJK negative result (E5)

Filler drop (−5.2%) and codebook (−4.2%) contribute about equally and combine nearly additively (crowzip −9.8%). The schema stage alone is close to neutral (−0.4%) because these messages already lead with their kind and task id.

Forcing the council's CJK symbols instead of the min–max choice cuts the saving to −1.6%, with a CI that includes zero. Of 47 short CJK candidates in the codebook, only 2 (4%) cost one token in all three target tokenizers; their mean worst-case cost is 2.64 tokens. Of 37 short ASCII candidates, 81% cost one token (mean 1.19). The premise "one Chinese character = one token" holds in some vocabularies only.

### 5.3 Codebook amortisation (E4)

A receiver must see the legend once. Break-even N = legend tokens ÷ mean tokens saved per message, **without** prompt caching:

| tokenizer | legend tokens | saved per message | break-even N |
|---|---:|---:|---:|
| o200k | 187 | 3.0 | 63 |
| cl100k | 201 | 3.4 | 60 |
| qwen2.5 | 201 | 3.4 | 60 |
| deepseek-v3 | 207 | 3.6 | 58 |
| llama-3.2 | 195 | 3.4 | 58 |
| gemma-2 | 188 | 3.4 | 55 |

In the first night the whole brain archive held under a hundred messages, so at current volume the legend does **not** pay back within one session. It pays back if the legend is cached, sent once to a long-lived session, or if messages are longer. Break-even with prompt caching at each provider's cached-input price: **TODO**.

### 5.4 Fidelity pilot (E2-lite)

**Table 2.** Meaning kept (1–5), mean [95% CI], share ≥ 4. n = 50 (49 where one judge output was unparseable).

| condition | Phi-3.5-mini | ≥ 4 | Llama-3.2-3B | ≥ 4 |
|---|---:|---:|---:|---:|
| control: A vs A | 4.92 [4.76, 5.00] | 98% | 4.98 [4.94, 5.00] | 100% |
| control: A vs random message | 1.22 [1.10, 1.37] | 0% | 3.00 [2.72, 3.28] | 48% |
| crowzip, deterministic decode | 4.50 [4.28, 4.70] | 84% | 4.32 [4.20, 4.46] | 100% |
| crowzip → Qwen2.5-1.5B unzip | 4.20 [3.98, 4.41] | 80% | 4.06 [4.00, 4.14] | 100% |
| LLMLingua-2 (0.5) → Qwen2.5-1.5B unzip | 3.64 [3.40, 3.88] | 54% | 3.84 [3.70, 3.96] | 88% |

The Llama judge **fails** its random-message control (an unrelated message scores 3.0, 48% ≥ 4), so we rely on Phi, which separates the controls cleanly.

**Paired, crowzip unzip vs LLMLingua-2 unzip.** Phi (n = 49): +0.55 [0.29, 0.84]; crowzip better on 23, worse on 5, tied on 21; sign test p = 0.0009. Llama (n = 50): +0.22 [0.10, 0.38]; 9 better, 0 worse, 41 tied; p = 0.004. Both judges agree on direction.

LLMLingua-2 tends to drop names, paths and task ids, which is the content a coordination message exists to carry. crowzip's weakest step is the 1.5B decoder, which sometimes leaves aliases unexpanded (deterministic 4.50 > LLM unzip 4.20).

Not yet done: all seat pairs as encoder/decoder, larger decoders, a third judge, 20 human checks, task success after decoding (**TODO**).

### 5.5 Transport is not context (E7, partial)

| method | mean UTF-8 bytes on the bus | mean worst-of-3 tokens |
|---|---:|---:|
| English | 102.7 | 27.4 |
| crowzip | 89.8 | 24.0 |
| LLMLingua-2 (0.5) | 58.3 | 14.6 |
| gzip+base64 | 137.4 | 95.4 |
| zlib+base85 | 112.9 | 87.9 |
| raw gzip (binary, not valid text) | 102.1 | n/a |

Raw gzip barely shrinks messages this short (102.1 vs 102.7 bytes) and cannot be placed in a prompt. Its text encodings are larger in bytes *and* 3.2–3.5× more expensive in tokens. ggwave sound bitrate (seconds per message): **TODO**.

### 5.6 Rate vs fidelity (E3, pilot)

On the 50-message fidelity subset: English 42.6 worst-of-3 tokens per message, crowzip 37.0, LLMLingua-2 (0.5) 23.1, with the Phi fidelity scores of Table 2. These are four operating points, not a curve. Full sweep over LLMLingua-2 rate and crowzip aggressiveness: **TODO**.

### 5.7 Not yet measured

| # | Question | Status |
|---|---|---|
| E2 full | All encoder × decoder seat pairs, 3-judge panel, 20 human checks, task success | TODO |
| E3 full | Rate–distortion sweep per method | TODO |
| E6 | Gap to the entropy bound (−log₂ p under a small LM, vs tokens used) | TODO |
| E8 | Human audit: 5 readers × 20 messages with the codebook only (accuracy, seconds) | TODO, needs recruiting |
| E9 | Codebook evolution by self-play behind a fidelity gate | TODO |
| E10 | Personal (per-seat) vs generic decoding; learned router vs round-robin; € per night | TODO |
| — | AACP-style, PAIRL-style and "caveman" baselines in E1–E3 | TODO |
| — | n ≥ 200 messages, three seeds, train/test split by date | TODO |

## 6. Figures

| # | Figure | Status | File |
|---|---|---|---|
| F1 | **Rate–distortion curve**: worst-of-3 tokens vs fidelity per method (headline) | pilot with 4 measured points; full sweep TODO | `paper/thesis/figures/fig7_rate_fidelity.png` |
| F2 | **Cross-tokenizer table/heatmap**: method × tokenizer, colour = change vs English | measured | `paper/thesis/figures/fig1_heatmap.png` |
| F3 | **Break-even**: net extra tokens (legend − savings) vs messages read N, per tokenizer | measured (no caching); cached variant TODO | `paper/thesis/figures/fig4_amortization.png` |
| F4 | Ablation bars with 95% CI | measured | `paper/thesis/figures/fig2_ablation.png` |
| F5 | Worst-case cost of short candidate symbols by script (CJK vs ASCII) | measured | `paper/thesis/figures/fig5_candidates.png` |
| F6 | Fidelity with judge controls | measured | `paper/thesis/figures/fig6_fidelity.png` |
| F7 | Bytes on the bus vs tokens in context | measured; ggwave axis TODO | `paper/thesis/figures/fig3_transport.png` |

## 7. Limitations

- **Small n, one corpus.** 96 messages, 70 of them commit subjects, from a single project; the brain held only ~26 real posts when measured.
- **Codebook and test set overlap.** Candidate symbols were written with these messages in view. Held-out *tokenizers* do not make the *messages* held out; a date-based split is needed.
- **Weak models in the fidelity loop.** One 1.5B decoder and two ≤ 4B judges, one of which fails its control. No human checks yet. Numbers will move with stronger models.
- **Modest gain.** −9.8% is real but small, and the legend only pays back after ~60 messages without caching. LLMLingua-2 is far smaller when fidelity matters less.
- **Moving target.** Tokenizers change between model versions; the codebook must be re-optimised (the optimisation is cheap and deterministic).
- **One run.** Temperature 0, one seed; no variance across seeds yet.
- **Billing scope.** We count payload tokens only. Prompt wrappers, completion tokens and provider billing are outside the measurement.

## 8. Safety and auditability

A compact language between agents is a natural place for errors and for hidden instructions. We make four design choices and one measurement plan.

1. **Human-readable anchor.** Every symbol maps to an English form in a versioned, public codebook. A deterministic decoder needs no model; on the pilot it scores 4.50/5 under the Phi judge.
2. **Never cheaper to be opaque.** English is always a candidate and wins ties, so crowzip never replaces a readable word with an equally costly symbol.
3. **Untrusted input.** A public bus is for disclosable messages only: no credentials, private paths or personal data. Receivers treat incoming text as data. A sender name, a completion symbol or an archived instruction grants no authority. Unknown symbols trigger a clarification request, not a guess.
4. **Audit record.** For a reviewable handoff, keep the source text, exact wire text, codebook version, literal gloss and any seat-specific additions, so a reviewer can tell whether sender, translator or receiver introduced a disputed statement.
5. **Measure it.** E8 (TODO) will test whether people can decode messages with the codebook alone, with special attention to negation, time limits, quantities and claims of completion. Codebook evolution (E9) is gated on both fidelity and human readability, to prevent drift into an unreadable private language.

## 9. Future work

- **Self-play codebook evolution (E9).** Seats propose codebook rewrites to cut tokens; a change is accepted only if fidelity stays ≥ τ across decoders *and* human readability does not drop. Track tokens, fidelity and readability per round against a frozen codebook, and watch for the drift emergent-communication work warns about.
- **Per-seat dialects and personal decoding (E10).** Compress once, decompress per receiver: the builder gets file paths and tests, the reviewer gets the diff and risks. Test personal vs generic decoding on the same seat for task success, tokens and €.
- **Router.** Pick the seat by expected value (P(success | seat, task type) × value − token cost − latency), with P learned online from the brain's DONE/BLOCKED history.
- **Entropy bound (E6)** and **prompt caching** in the break-even analysis.
- **Public playground** where anyone can zip their own text and see the token count per model.

## Provenance

| claim | source |
|---|---|
| Tables 1, 2, break-even, bytes, by-source | `crowzip/paper/results.md`, `tokens.csv`, `fidelity.csv`, `fidelity_phi.csv` on branch `night/t14-crowzip` ([PR #13](https://github.com/gabe-maxxing/gabe-maxxing/pull/13)); copies in `paper/thesis/data/` |
| Paired fidelity stats (+0.55, 23/5/21, p = 0.0009), CJK/ASCII candidate costs, held-out %, E3 subset tokens | `paper/thesis/report.md`, `paper/thesis/stats.json`; paired stats re-computed from `paper/thesis/data/fidelity_phi.csv` on 29 Nov |
| Reference-message tokens (o200k/cl100k) | `council/tokbench.py` |
| Codebook symbols, schema fields | `council/council.txt`, `crowzip/crowzip/codebook.json` |
| Long-form version | `paper/thesis/report.md` / `report.pdf` |

## References (to be formatted)

Shannon (1948) · Huffman (1952) · Delétang et al., Language Modeling Is Compression, ICLR 2024 · Jiang et al., LLMLingua, EMNLP 2023 · Pan et al., LLMLingua-2 (2024) · Starkov & Pidkuiko, GibberLink (2025) · Gerganov, ggwave · IETF draft, AACP (Agent communication protocol) · Chang et al., A Token-efficient Data Layer for Agentic Communication, IETF draft · PAIRL (GitHub) · Finin et al., KQML (1994) · FIPA-ACL specification · Lewis, Convention (1969) · Lazaridou & Baroni, Emergent multi-agent communication in the deep learning era (2020) · Crick, The origin of the genetic code (1968) · Freeland & Hurst, The genetic code is one in a million (1998) · Brandenburg, MP3 and AAC explained (1999).
