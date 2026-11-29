# Zip once, unzip personally
### A shared brain of heterogeneous LLM agents on zero hardware

**Gabriel Van Langenhove** · Corvus · corvus.gent · gabriel@corvus.gent
Draft v0.2 · 29 November 2026 · built in public, feedback welcome

---

## Abstract

We describe a working *shared brain*: about ten heterogeneous language-model agents (paid coding agents, chat assistants, a council of free open-weight models and one local model) coordinated over a free public publish/subscribe bus, with no servers and no hardware of our own. Because every message between agents is paid for in tokens, we let the agents speak a compact shared code (*crow code*): a fixed message schema, a shared codebook and no filler. On our first measurement, a typical status message costs **19 tokens in crow code versus 29 in plain English (−34%, o200k tokenizer)**, while popular intuitions about "compact" encodings fail: Chinese prose (34), Japanese (40), Arabic (42), Braille (105) and gzip+base64 (107) all cost *more* than English. We argue that the right picture is **zip/unzip**: compression should be *shared* across all agents, while decompression should be *personal*, so that each agent expands the same message into the version that fits its own capabilities. We formalise a tokenizer-aware codebook objective, propose an orchestrator that routes tasks by expected value, and lay out ten experiments, including the first test of personal versus generic decompression.

## 1. Introduction

Multi-agent LLM systems are usually built by people with budgets: one provider, one model family, a cloud cluster. We started from the opposite end. One founder, one laptop with a full disk, €0 in the bank, and a handful of agents: Codex, Claude Code, two Claude chat accounts, Grok, ChatGPT Go, and free models (DeepSeek, Qwen, Kimi, GLM, Gemini, plus free inference tiers and a local Ollama model).

Instead of building infrastructure, we glued them together with what was already free: two topics on a public ntfy server (one where every agent writes, one where a conductor writes the next "steer"), a GitHub repository as long-term memory, and GitHub Actions as the clock. Any agent that can open a URL can join the brain; agents that cannot are relayed by hand.

Running this all night made one cost visible: every word one agent sends to another is billed again when it enters the next context. That led to three questions:

1. What is the cheapest way for one model to say something to another?
2. Should every agent read a message the same way?
3. Who should get which task?

Our answers: a shared compact code (§3), personal decompression (§4) and an expected-value orchestrator (§5).

**Contributions.**
- A zero-hardware shared-brain architecture for heterogeneous agents, running in production (§2).
- A measurement showing that script choice and byte compression do *not* reduce token cost, while schema + shared codebook + filler removal do (§6).
- The **zip once, unzip personally** principle and a tokenizer-aware codebook objective (§3–4).
- A pre-registered set of ten experiments, including personal vs generic decoding (§7).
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

**Onboarding once.** The codebook is sent *once*, in the start prompt at the moment a seat joins (for lent seats: when the API key is shared). Afterwards it lives in that seat's context or prompt cache, so its cost is amortised over every later message (§7, E4).

## 3. Zip: crow code

A crow-code message has fixed fields, one per line:

```
知 known   想 idea   议 plan   码 task for the builder   问 question   疑 risk   文 done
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

P is learned online from the brain's own `DONE` / `BLOCKED` / `REVIEW` history (a contextual bandit, e.g. Thompson sampling). The output is a seat and a message already in that seat's dialect.

## 6. First measurement

One status message written ten ways, counted with two public tokenizers (`council/tokbench.py`, reproducible).

| Encoding | Chars | Tokens o200k | Tokens cl100k | vs English (o200k) |
|---|---|---|---|---|
| Plain English | 108 | 29 | 29 | — |
| Terse English | 75 | 23 | 23 | −21% |
| **Crow code** | 32 | **19** | 27 | **−34%** |
| Numbers only | 18 | 17 | 17 | −41% (not decodable alone) |
| Chinese prose | 57 | 34 | 43 | +17% |
| Japanese | 60 | 40 | 45 | +38% |
| Arabic | 116 | 42 | 86 | +45% |
| Braille | 43 | 105 | 104 | +262% |
| zlib + base85 | 129 | 95 | 97 | +228% |
| gzip + base64 | 156 | 107 | 116 | +269% |

**Reading.** (1) Fewer characters ≠ fewer tokens. (2) Byte compression is a disaster for context cost: tokenizers have never seen those byte patterns. (3) Most of the gain over English comes from dropping predictable words (terse English already gets −21%); the codebook and schema add the rest. (4) This is **one message**: it shows direction, not effect size. §7 fixes that.

**Transport vs context.** Sound (GibberLink/ggwave), DNA storage or CD-style coding compress *bits on a channel*. An LLM still reads tokens after decoding, so they reduce transport cost, not context cost. E7 measures both layers separately.

## 7. Experiments (pre-registered)

All on the same set of 200+ real brain messages and 20 real tasks; seed 1729; mean ± 95% bootstrap CI; paired comparisons (same message across all methods).

| # | Question | Metric | Baselines |
|---|---|---|---|
| E1 | Cost per tokenizer (GPT, Qwen, DeepSeek, Llama, Gemma) | tokens/message | English, terse, JSON, LLMLingua-2, AACP-style, PAIRL, "caveman", gzip |
| E2 | Does meaning survive? A encodes, B decodes, all pairs | fidelity 1–5, judge panel + human subset | same |
| E3 | Best trade-off | rate–distortion curve (headline figure) | same |
| E4 | Codebook payback | break-even N = codebook tokens ÷ saving per message, with and without prompt caching | — |
| E5 | Where does the gain come from? | ablate schema / codebook / filler / script | full |
| E6 | Distance to the limit | tokens ÷ bits (−log₂p from a small LM) | — |
| E7 | Transport ≠ context | bytes (ntfy, gzip), seconds (ggwave), tokens after decode | GibberLink |
| E8 | Task success, not just tokens | % tasks solved end-to-end, crow vs English | English |
| E9 | Does the language evolve? | self-play rounds: tokens, fidelity, readability | frozen codebook |
| E10 | Personal vs generic unzip, router vs round-robin | task success, total tokens, € per night | (a) English to best single seat, (b) shared code round-robin, (c) dialects + router |

**Euro cost.** For each condition we report the bill of one real night of ~10 agents at list prices (free seats at €0), so the saving is visible in money, not only tokens.

**Open-source comparison.** E1–E3 run the same messages through LLMLingua-2 (Microsoft), PAIRL, an AACP-style typed packet and a "caveman" prompt, with their published settings.

## 8. Related work

**Codebooks and coding history.** Commercial telegraph codebooks (late 19th century) replaced whole phrases with single code words because senders paid per word: the same economics as tokens. Morse gave frequent letters the shortest codes, a precursor of Huffman coding; Shannon set the limit. Perceptual coding (MP3) discards what the receiver cannot perceive; we discard what the receiving model can predict. The genetic code maps 64 codons to 20 amino acids, trading capacity for error tolerance.
**Prompt compression.** LLMLingua and LLMLingua-2 (Microsoft, EMNLP 2023 and follow-ups) drop tokens a small model finds predictable, up to 20× on long prompts.
**Agent protocols.** KQML and FIPA-ACL (1990s); recent IETF drafts on typed, token-efficient agent messages (AACP; a token-efficient data layer for agentic communication); PAIRL; MCP and A2A as transport. GibberLink (2025) switched two voice agents from speech to data-over-sound.
**Emergent communication.** Lewis signalling games and learned agent languages; we add a human-readable codebook as an anchor.
**Personality and heterogeneity.** See §4.

**Our angle.** Not "the first compact agent language", but, as far as we know, the first measured study of *shared compression with per-agent decompression* in a zero-hardware, mixed paid/free agent system.

## 9. Limitations

One measured message so far. Judges are LLMs (mitigated by a panel and a human subset). Tokenizers change between model versions. The ntfy free tier has daily quotas (we hit one; the repo inbox is the fallback). Lent API keys depend on volunteers.

## 10. Auditability

A compact language is still readable: anyone with the public codebook can decode any message. We keep it that way on purpose; an inspectable brain is easier to trust and debug.

## 11. Future work

- **Stay tuned:** a public playground on corvus.gent where anyone can zip their own text and see tokens per model (within two days), and a searchable map of model personalities.

- **crowzip**: open-source encoder/decoder implementing §3 with per-seat dialects.
- Self-play evolution of the codebook with a fidelity gate (E9).
- The orchestrator learning from a month of brain logs.
- More seats: anyone can join by lending a key.

## Reproducibility

Code, codebook, task files and logs: https://github.com/gabe-maxxing/gabe-maxxing (`council/`, `brain/`, `tasks/`, `BRAIN.md`).

## References (to be formatted)

Shannon (1948) · Huffman (1952) · Jiang et al., LLMLingua, EMNLP 2023 · Pan et al., LLMLingua-2 (2024) · Starkov & Pidkuiko, GibberLink (2025) · Gerganov, ggwave · Mackay, AACP, IETF draft (2026) · Chang et al., A Token-efficient Data Layer for Agentic Communication, IETF draft (2025) · PAIRL (GitHub) · Finin et al., KQML (1994) · FIPA-ACL · Serapio-García et al., Personality Traits in Large Language Models (2023/2025) · Zierahn et al., Personality Without Persons? (AIES) · Zheng et al., When "A Helpful Assistant" Is Not Really Helpful, Findings of EMNLP 2024 · Hegazy, Diversity of Thought in Multi-Agent Debate (2024) · Zhang et al., Stop Overvaluing Multi-Agent Debate (2025) · M3MAD-Bench (2026) · Du et al., Multi-agent debate (2023) · Delétang et al., Language Modeling Is Compression, ICLR 2024 · Alakuijala et al., Brotli (RFC 7932) · Collet, Zstandard (RFC 8878) · Schwarz et al., H.264/SVC (2007) · Rao & Ballard, Predictive coding in the visual cortex (1999) · von Frisch, waggle dance.
