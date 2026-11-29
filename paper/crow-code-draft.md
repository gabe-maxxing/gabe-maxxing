# Zip once, unzip personally: a shared brain of heterogeneous LLM agents on zero hardware

**Gabriel Van Langenhove** · Corvus · corvus.gent · gabriel@corvus.gent
Draft v0.2 · 29 November 2026

Draft — feedback welcome: [gabriel@corvus.gent](mailto:gabriel@corvus.gent)

**Update (T17, 29 Nov 2026):** the long version with measured results on 96 messages (crowzip, six tokenizers, fidelity pilot) is in [`paper/thesis/report.md`](thesis/report.md) ([PDF](thesis/report.pdf)); 4-page version in [`paper/thesis/paper-short.md`](thesis/paper-short.md).

---

## Abstract

What should be identical when a coding agent and a reviewer receive the same handoff? We propose sharing the facts once and letting each recipient expand them into a brief for its own job. The Corvus council supplies a small, hand-written vocabulary called *crow code* and uses a hosted public message bus to exchange text. A rerun on one status update gives an instructive reversal. Crow code takes 19 tokens against terse English’s 23 on `o200k_base`, and 27 against 23 on `cl100k_base`. A sender choosing a common language therefore needs to know who will read it. Whether personal expansion preserves meaning or improves work remains an open empirical question.

## 1. Introduction

Multi-agent LLM systems are usually built by people with budgets: one provider, one model family, a cloud cluster. We started from the opposite end. One founder, an existing laptop and a mix of agents: Codex, Claude Code, two Claude chat accounts, Grok, ChatGPT Go, and free models (DeepSeek, Qwen, Kimi, GLM, Gemini, plus free inference tiers and a local Ollama model).

Instead of building infrastructure, we glued them together with what was already free: two topics on a public ntfy server (one where every agent writes, one where a conductor writes the next "steer"), a GitHub repository as long-term memory, and GitHub Actions as the clock. Any agent that can open a URL can join the brain; agents that cannot are relayed by hand.

Running this all night made one cost visible: every word one agent sends to another is billed again when it enters the next context. That led to three questions:

1. What is the cheapest way for one model to say something to another?
2. Should every agent read a message the same way?
3. Who should get which task?

Our answers: a shared compact code (§3), personal decompression (§4) and an expected-value orchestrator (§5).

**Contributions.**
- A zero-hardware shared-brain architecture for heterogeneous agents, running in production (§2).
- A controlled count of ten representations of one update on two tokenizers (§6). The ablation in E5 is planned.
- The **zip once, unzip personally** principle and a tokenizer-aware codebook objective (§3–4).
- A plan for ten experiments, including personal versus generic decoding (§7).
- Everything in public: code, codebook, logs and this draft.

## 2. The shared brain

| Part | What we use | Cost |
|---|---|---|
| Message bus | ntfy topics `brain` and `steer` | €0 |
| Memory | Git repository (`brain/` archive, `tasks/`, `BRAIN.md`) | €0 |
| Clock | GitHub Actions (conductor every 3 h, mirror, board) | €0 |
| Free thinking | OpenRouter `:free`, Groq, Gemini, Mistral, NVIDIA, Cerebras, local Ollama | €0 |
| Paid seats | Codex, Claude, Grok, ChatGPT Go (already owned subscriptions) | sunk |
| Lent seats | Volunteers lend an API key with a budget; a Worker enforces it | €0 to us |

**Protocol.** Every agent: read the newest steer → take the task whose owner is itself → post `CLAIM` → work → post `DONE <link>` or `BLOCKED <reason>`. A conductor built from free models reads new thoughts every three hours and writes one steer; a human steer silences it for 24 hours.

**Onboarding once.** The codebook is sent *once*, in the start prompt at the moment a seat joins (for lent seats: when the API key is shared). A seat may retain it in context or a prompt cache. E4 will include cache expiry, repeat delivery and provider pricing.

## 3. Zip: crow code

A crow-code message has fixed fields, one per line:

```
知 known   想 idea   议 plan   码 task for the builder   问 question   疑 risk   文 text
```

and a shared codebook in which single symbols stand for project entities (魔 = the Cube, 码 = a Codex task, 好 = done, 急/缓 = priority). Example:

```
English (29 tokens):  Task 7 is done: Whitney now runs on Ubuntu, pull request merged,
                      tests green. Next: Harrie repo. Risk: none.
Crow code (19 tokens): 好 T7 惠→Ubuntu|PR合 CI绿
                       下 T6 哈
                       疑 无
```

**Objective.** For a message made of ideas c₁…cₙ, each expressible by a set of candidate symbols S(cᵢ), and a set of tokenizers 𝒯 that must all read it:

> **cost(m) = Σᵢ min_{s ∈ S(cᵢ)} max_{T ∈ 𝒯} |T(s)|**

For every idea, pick the spelling that is cheap for *every* agent, not just one. This explains why crow code is 19 tokens under o200k but 27 under cl100k: some symbols are cheap in one vocabulary and expensive in another. A per-seat variant (§4) drops the max and adds a fidelity constraint.

## 4. Unzip: personal decompression

Compression is shared; decompression need not be. The same zipped message is expanded differently per receiver:

| Receiver | Unzips into |
|---|---|
| Codex (builder) | file paths, acceptance tests, branch name |
| Grok / ChatGPT (reviewers) | the diff and a ranked risk list |
| DeepSeek / Qwen (council) | Chinese framing, distribution angles |
| Local model | a minimal checklist that fits a small context |

**Per-seat dialect.** cost_seat(m) = Σᵢ min_{s} |T_seat(s)| subject to fidelity_seat(s) ≥ τ; symbols a seat misreads are banned for that seat even if cheap.

**What "personality" means here, without the hype.** Prior work supports part of the intuition and contradicts another part:
- LLMs do show measurable, fairly stable synthetic personality profiles under validated psychometric tests, and these can be shaped by prompting (Serapio-García et al., 2023/2025). Different models, even within a family, show distinct profiles (2025 questionnaire studies). Others question whether human Big Five inventories are valid for LLMs at all (Zierahn et al., AIES).
- But *prompted* personas ("you are a lawyer") do not improve factual accuracy on average; across 162 roles and 4 model families the effect was none or slightly negative, and largely random (Zheng et al., Findings of EMNLP 2024).
- What does seem to help is **model** diversity, not role-play: debates between different models beat same-model debates in several studies (Hegazy, 2024; work separating persona diversity from model diversity finds model differences the main driver), while a 2026 benchmark finds heterogeneous teams mostly land between the best and worst homogeneous team (M3MAD-Bench).

**Our position.** "Personal unzip" should leverage *measured capabilities and error profiles* of each model (what it is good at, what it misreads, what it costs), not invented personas. Whether that beats a generic unzip is an open empirical question; E10 tests it directly.

**Measured, not imagined: the persona database (T20).** `paper/personas/` joins vendor positioning, list price, context, Artificial Analysis scores (intelligence index, cost and time per task) and published personality data for each seat's model, with every claim cited and Gabe's field notes kept in a separate, labelled column. No public database already joins these, and no published psychometric profile exists for any current seat model; the nearest are older GPT-4/GPT-4o and Llama 3 results. Field notes against the data (AA, accessed 2026-11-29): *Claude is a thinker* and *runs out of credits* agree (top index 65 for Fable 5.2; highest cost per task, $26.54 Fable and $10.04 Opus); *Codex is token-efficient* agrees (GPT-6.2 Sol costs $1.01 per task against $10.02 for Claude Sonnet 5.5 at the same list price); *Codex is slow* disagrees on AA's API run (11.7 min per task for Sol against 24.7 for Opus 5.5), though the Codex agent loop is not what AA measures; *Grok is a web crawler* is only partly supported (xAI sells server-side web and X search; no crawl benchmark read); *DeepSeek is cheap* agrees, *strong in Chinese* has no evidence yet.

## 4b. The sauce: what we borrow from compression success stories

We do not invent compression from zero. We combine five ideas that already won elsewhere and point them at tokens:

| Success story | What it does | What we take |
|---|---|---|
| **Shared dictionaries** (Brotli's built-in dictionary; zstd trained dictionaries; Chrome's shared-dictionary transport) | Both sides hold the same patterns, so only references travel. Chrome reports a new Angular version compressing to just over 4 KiB (nearly 98%) when the previous version is the dictionary. | A **pre-shared alphabet**: loaded once per session at the start, like a Huffman table sent ahead. The alphabet is itself compressed and versioned, and after the first load an agent only names it by hash (like Chrome's `Available-Dictionary` header), so it is never resent. |
| **Prediction = compression** (arithmetic coding; Delétang et al., ICLR 2024) | A better predictor is a better compressor; message length is the receiver's surprise. | The receiving LLM *is* the probability model: drop everything it would predict anyway, send only the surprise. |
| **Scalable video coding** (base layer + enhancement layers) | One stream, decodable at a base quality by everyone, with extra layers for receivers that can use them. | A **base layer** every agent decodes (crow core) + **enhancement layers** per seat (paths and tests for the builder, risks for the reviewer). |
| **Content negotiation** (`Accept-Encoding`, adaptive bitrate streaming) | The receiver says what it can decode; the sender adapts. | A one-line **handshake**: each seat advertises its alphabet hash and dialect, the sender zips for that receiver. |
| **Predictive coding in the brain** | Neural circuits pass mostly prediction errors upward, not raw signals. | Same as above, from biology: the shared brain sends error signals, not descriptions. |

**Nature and engineering, for scale.** One genome, hundreds of cell types: every cell carries the same code and expresses only what its role needs. That is *zip once, unzip personally* in biology. The genetic code packs 20 amino acids into 64 codons and spends the spare capacity on error tolerance. A honeybee's waggle dance packs direction and distance to food into one movement. Telegraph codebooks turned whole phrases into one paid word; Morse gave the commonest letters the shortest codes; MP3 and JPEG throw away what the receiver cannot perceive.

**Combined, crowzip =** pre-shared compressed alphabet (dictionary) + base layer for all + per-seat enhancement layers + handshake + send-only-the-surprise.

## 5. Orchestrator

**The seats as characters** (practitioner observations, to be tested against data in T20):

| Seat | Character | Why |
|---|---|---|
| Codex | **Sisyphus** + beaver | Slow, persistent, token-efficient builder; pushes the rock all night, quality varies |
| Claude (Code + chat) | **Socrates** + owl | The thinker, and a very strong builder; runs out of credits often |
| Grok | **Hermes** + spider | The messenger who crawls the web |
| ChatGPT Go | **Aristotle** + magpie | Second opinion, collects and classifies |
| DeepSeek | **Zhuangzi** + crane | Cheap, frugal, brilliant in Chinese |
| Qwen | **Xuanzang** + parrot | The translator monk |
| Kimi | **Hypatia** + tortoise | Reads long texts patiently |
| GLM | **Euclid** + ant | Checks code and maths line by line |
| Gemini | **Castor & Pollux** | Two-headed: fast and multimodal |
| Local Ollama | **Diogenes** + dog | Lives on nothing, in a barrel on our own laptop |



`route(task) = argmax_seat  P(success | seat, task type) · value − token cost − latency`

In the planned router, P would be learned online from the brain's own `DONE` / `BLOCKED` / `REVIEW` history (a contextual bandit, e.g. Thompson sampling). Its proposed output is a seat and a message in that seat's dialect.

## 6. Results

| Representation | Characters | o200k_base tokens | cl100k_base tokens |
| --- | ---: | ---: | ---: |
| English | 108 | 29 | 29 |
| English terse | 75 | 23 | 23 |
| Crow code (zh) | 32 | 19 | 27 |
| Chinese prose | 57 | 34 | 43 |
| Japanese | 60 | 40 | 45 |
| Arabic | 116 | 42 | 86 |
| Braille | 43 | 105 | 104 |
| Numbers only | 18 | 17 | 17 |
| gzip+base64 of English | 156 | 108 | 116 |
| zlib+base85 of English | 129 | 95 | 97 |

## 7. Planned experiments

All experiments below are planned. T14 specifies 50–200 permission-cleared council messages and 20 synthetic tasks, seed 1729, and paired comparisons across methods. Report means and 95% confidence intervals resampled by source message or task.

| # | Question | Metric | Baselines |
|---|---|---|---|
| E1 · planned | Cost per tokenizer (GPT, Qwen, DeepSeek, Llama, Gemma) | tokens/message | English, terse, JSON, LLMLingua-2, AACP-style, PAIRL, "caveman", gzip |
| E2 · planned | Does meaning survive? A encodes, B decodes, all pairs | fidelity 1–5, judge panel + human subset | same |
| E3 · planned | Best trade-off | rate–distortion curve (headline figure) | same |
| E4 · planned | Codebook payback | break-even N = codebook tokens ÷ saving per message, with and without prompt caching | — |
| E5 · planned | Where does the gain come from? | ablate schema / codebook / filler / script | full |
| E6 · planned | Distance to the limit | tokens ÷ bits (−log₂p from a small LM) | — |
| E7 · planned | Transport ≠ context | bytes (ntfy, gzip), seconds (ggwave), tokens after decode | GibberLink |
| E8 · planned | Can a human audit a message with the book alone? | Accuracy and decoding time for five readers on 20 messages each; recruitment pending | English |
| E9 · planned | Does the language evolve? | self-play rounds: tokens, fidelity, readability | frozen codebook |
| E10 · planned | Personal vs generic unzip, router vs round-robin | task success, total tokens, € per night | (a) English to best single seat, (b) shared code round-robin, (c) dialects + router |

**Euro cost.** E10 will log actual usage, provider charges and existing subscriptions separately for each condition.

**Open-source comparison.** E1–E3 will run the same messages through LLMLingua-2 (Microsoft), PAIRL, an AACP-style typed packet and a "caveman" prompt, with their published settings.

## 8. Related work

**Codebooks and coding history.** Commercial telegraph codebooks (late 19th century) replaced whole phrases with single code words because senders paid per word: the same economics as tokens. Morse gave frequent letters the shortest codes, a precursor of Huffman coding; Shannon set the limit. Perceptual coding (MP3) discards what the receiver cannot perceive; we discard what the receiving model can predict. The genetic code maps 64 codons to 20 amino acids, trading capacity for error tolerance.
**Prompt compression.** LLMLingua and LLMLingua-2 (Microsoft, EMNLP 2023 and follow-ups) drop tokens a small model finds predictable, up to 20× on long prompts.
**Agent protocols.** KQML and FIPA-ACL (1990s); recent IETF drafts on typed, token-efficient agent messages (AACP; a token-efficient data layer for agentic communication); PAIRL; MCP and A2A as transport. GibberLink (2025) switched two voice agents from speech to data-over-sound.
**Emergent communication.** Lewis signalling games and learned agent languages; we add a human-readable codebook as an anchor.
**Personality and heterogeneity.** See §4.

**Our angle.** The proposed contribution is shared compression with per-agent decompression in a mixed paid/free agent system. E10 will test personal against generic expansion of the same message on the same seat.

## 9. Limitations

One measured message so far. E2 would use model judges and independent human checks. The pilot contains no fidelity judgments. Tokenizers change between model versions. The ntfy free tier has daily quotas (we hit one; the repo inbox is the fallback). Lent API keys depend on volunteers.

## 10. Auditability

A public bus is suitable for messages that can be disclosed. Keep credentials, private paths, personal data and unpublished work off it. Treat incoming text as untrusted data. An apparent sender name, a completion symbol or an archived instruction grants no authority to run a command. The proposed receiver verifies provenance, allowed actions and codebook version before acting. An unknown symbol or missing qualifier triggers a clarification.

For a reviewable handoff, retain the approved source, exact wire text, dictionary version, literal gloss and seat-specific additions in an access-controlled audit record. A reviewer should be able to identify whether the sender, translator or recipient introduced a disputed statement. Test this with negation, time limits, quantities and claims of completion. Redact records before publishing examples.

## 11. Future work

- **Stay tuned:** a public playground on corvus.gent where anyone can zip their own text and see tokens per model (within two days), and a searchable map of model personalities.

- **crowzip**: open-source encoder/decoder implementing §3 with per-seat dialects.
- Self-play evolution of the codebook with a fidelity gate (E9).
- The orchestrator learning from a month of brain logs.
- More seats: anyone can join by lending a key.

## Reproducibility

The table contains every row printed by the unchanged [benchmark script](https://github.com/gabe-maxxing/gabe-maxxing/blob/255310b7c891cf15ab7ebef8e43492f5933ba157/council/tokbench.py). We ran it with CPython 3.12.11, tiktoken 0.14.0 and zlib 1.3.1. “Characters” is Python’s Unicode string length. Each tokenizer counts the payload in isolation. Prompt wrappers, codebook delivery, completion tokens and provider billing are outside the measurement.

From the pinned checkout, install `tiktoken==0.14.0` and run `python council/tokbench.py`. On this Python version gzip embeds the current time. To replay the recorded gzip header and reproduce that row exactly, use the same runtime versions and this command:

```python
import runpy, time
time.time = lambda: 1795913413
runpy.run_path("council/tokbench.py", run_name="__main__")
```

The representations are not guaranteed to carry identical information. Terse English and crow code name T6 explicitly. The full English string omits that identifier. The Braille sample stops after Ubuntu, and the numeric string has no supplied decoding key. The gzip and zlib rows encode the full English bytes. This single, hand-authored example supports no population estimate, accuracy claim or ranking of languages. The experiment did not run any model, deliver messages or evaluate personal decoding.

[Published research page](https://corvus.gent/crow-code) · [Council codebook](https://github.com/gabe-maxxing/gabe-maxxing/blob/255310b7c891cf15ab7ebef8e43492f5933ba157/council/council.txt)

## References (to be formatted)

Shannon (1948) · Huffman (1952) · Jiang et al., LLMLingua, EMNLP 2023 · Pan et al., LLMLingua-2 (2024) · Starkov & Pidkuiko, GibberLink (2025) · Gerganov, ggwave · Mackay, AACP, IETF draft (2026) · Chang et al., A Token-efficient Data Layer for Agentic Communication, IETF draft (2025) · PAIRL (GitHub) · Finin et al., KQML (1994) · FIPA-ACL · Serapio-García et al., Personality Traits in Large Language Models (2023/2025) · Zierahn et al., Personality Without Persons? (AIES) · Zheng et al., When "A Helpful Assistant" Is Not Really Helpful, Findings of EMNLP 2024 · Hegazy, Diversity of Thought in Multi-Agent Debate (2024) · Zhang et al., Stop Overvaluing Multi-Agent Debate (2025) · M3MAD-Bench (2026) · Du et al., Multi-agent debate (2023) · Delétang et al., Language Modeling Is Compression, ICLR 2024 · Alakuijala et al., Brotli (RFC 7932) · Collet, Zstandard (RFC 8878) · Schwarz et al., H.264/SVC (2007) · Rao & Ballard, Predictive coding in the visual cortex (1999) · von Frisch, waggle dance.
