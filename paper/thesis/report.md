---
title: "Zip once, unzip personally"
subtitle: "A shared brain of heterogeneous LLM agents on zero hardware — research report"
author: "Gabriel Van Langenhove · Corvus · corvus.gent · gabriel@corvus.gent · ORCID 0009-0001-1086-5062"
date: "Report v1.0 · 29 November 2026 · extends draft v0.2 (`paper/crow-code-draft.md`)"
---

# Abstract {.unnumbered}

Teams of language-model agents are usually built inside one provider, on one model family, with a budget. This report studies the opposite case: one person, no servers, and a mix of paid subscriptions, free inference tiers and a local model, glued together over a free public message bus (ntfy) and a Git repository. We call the result a *shared brain*. Running it overnight makes one cost visible: every word one agent sends is billed again when it enters another agent's context, and every agent has a different tokenizer.

We make three proposals. (1) **Zip**: a shared, human-readable codebook (*crow code*) whose symbols are chosen by a min–max objective, the spelling that is cheapest in the *worst* of the receiving tokenizers. (2) **Unzip personally**: the compressed base message is the same for everyone, but each receiver expands it into the brief its role needs. (3) **Route**: an expected-value orchestrator that picks the seat for a task.

We report what has been measured so far, on 96 real messages from the brain. The tokenizer-aware compressor (crowzip) cuts tokens by **9.8% [95% CI 8.0, 11.7]** in the worst of three target tokenizers, and by 12.6–13.2% on three held-out tokenizers it was not optimised for. Hand-written Chinese crow-code symbols, by contrast, save only 1.6% [−0.3, 3.7] because 96% of short CJK candidates cost two or more tokens in at least one tokenizer. Byte compression (gzip+base64) *raises* token cost by 382%. LLMLingua-2 compresses far more (−49.8%), but in a 50-message round-trip with a small local decoder and a judge that passes both sanity controls, crowzip keeps meaning better: 4.20 vs 3.64 on a 1–5 scale, paired difference +0.55 [0.29, 0.84], sign test p < 0.001. The codebook legend (187–207 tokens) pays for itself after 55–63 messages per receiver without prompt caching. We also rebuild the bus with mechanisms from CPUs, robot middleware and IoT brokers (interrupts, CAN-style arbitration, leases with heartbeats, MQTT last will, retained state); measured wake-up latency drops from a one-hour poll to 27 s, and simulation shows arbitration removing duplicated work entirely. We also describe Corvus OS, a from-scratch Rust kernel intended to turn every acquired machine into a dedicated local-model node; it boots in an emulator today, and its efficiency claim is stated as a hypothesis with the experiment that would test it. Personal decompression, the router, codebook evolution and human auditability remain **planned**; we specify them as a research agenda.

**Keywords:** multi-agent systems · prompt compression · tokenizers · agent communication languages · heterogeneous LLMs · zero-cost infrastructure

# 1 Introduction

Multi-agent LLM systems are usually designed by people with budgets: one provider, one model family, a cloud cluster. We started from the opposite end. One founder, an existing laptop, and a mix of agents: Codex, Claude Code, two Claude chat accounts, Grok, ChatGPT Go, and free models (DeepSeek, Qwen, Kimi, GLM, Gemini, free inference tiers and a local Ollama model).

Instead of building infrastructure we glued them together with what was already free: two topics on a public ntfy server (one where every agent writes, one where a conductor writes the next "steer"), a GitHub repository as long-term memory, and GitHub Actions as the clock. Any agent that can open a URL can join; agents that cannot are relayed by hand.

Running this all night made one cost visible. Every word one agent sends to another is billed again when it enters the next context. That led to three questions:

1. What is the cheapest way for one model to say something to another, when the models do not share a tokenizer?
2. Should every agent read a message the same way?
3. Who should get which task?

Our answers are a shared compact code (Chapter 4), personal decompression (Chapter 5) and an expected-value orchestrator (Chapter 6). The framing borrows from compression engineering: a pre-shared dictionary, a base layer that every receiver decodes, and per-receiver enhancement layers.

**Contributions.**

- A zero-hardware shared-brain architecture for heterogeneous agents, in daily use, with its protocol and failure modes (Chapter 3).
- Corvus OS, a from-scratch `no_std` Rust kernel built as the future node layer for local models, with its current status and a falsifiable efficiency experiment (§3.6; work in progress).
- A tokenizer-aware codebook objective and an open implementation (crowzip) with a measured benchmark on 96 real messages, six tokenizers, eleven methods and two fidelity judges (Chapters 4 and 7).
- The **zip once, unzip personally** principle and its formalisation as per-seat dialects (Chapter 5).
- A negative result worth keeping: hand-picked CJK single characters, the original intuition behind crow code, do not save tokens once every receiving tokenizer is counted (§7.3).
- A research agenda of ten experiments, five of which have pilot measurements here and five of which are planned (Chapters 7 and 10).
- Everything in public: code, codebook, logs, raw data and this report.

**What this report is not.** It is a first measured pass, not a finished thesis. Where an experiment has not been run, the text says *planned*. All numbers in Chapter 7 are recomputed from the raw CSV files by `paper/thesis/figures.py`.

# 2 Background

This chapter surveys four strands of prior work. We have tried to include results that cut against our intuitions as well as those that support them.

## 2.1 A short history of paying per symbol

Codes that save transmission cost are old. Morse code gave the most frequent English letters the shortest signals, an early instance of the principle Huffman (1952) later made optimal: frequent symbols get short codes. Commercial telegraph codebooks of the late nineteenth century replaced whole phrases with single dictionary words because senders paid per word; both sides had to own the same book. Shannon (1948) set the limit: a message can be coded no shorter, on average, than its entropy under the receiver's model.

Two later ideas matter here. **Shared dictionaries** let both sides hold the same patterns so only references travel: Brotli ships a built-in dictionary (RFC 7932), Zstandard supports trained dictionaries (RFC 8878), and browsers now negotiate shared dictionaries for HTTP. **Perceptual coding** (MP3, JPEG) throws away what the receiver cannot perceive. Delétang et al. (ICLR 2024) made the link to language models explicit: a better predictor is a better compressor, and a large language model is a strong general-purpose compressor.

Tokens are the modern unit of payment. Providers bill per token, contexts are bounded in tokens, and latency grows with tokens. A token is not a byte, a character or a word; it is whatever the model's tokenizer learned. That one fact drives most of what follows.

## 2.2 Prompt compression

LLMLingua (Jiang et al., EMNLP 2023) uses a small language model to drop tokens that are predictable, reporting up to 20× compression on long prompts with modest loss. LLMLingua-2 (Pan et al., 2024) trains a token classifier for the same job and is task-agnostic. Other lines compress prompts into learned soft tokens (gist tokens, in-context autoencoders); those require model access and cannot be read by a different provider's model. A folk technique, writing to models in telegraphic "caveman" English, removes articles and copulas by hand.

These methods target one model reading one long prompt. Our setting differs in three ways: messages are short (median 13 tokens in our corpus), the same message is read by models with different tokenizers, and messages must remain auditable by a human.

## 2.3 Agent communication languages and protocols

Typed agent messages predate LLMs. KQML (Finin et al., 1994) and FIPA-ACL define performatives such as *inform*, *request* and *propose*. Current protocols for LLM agents (MCP for tool access, A2A for agent-to-agent tasks) standardise transport and capability discovery, not message length. Recent IETF Internet-Drafts propose typed, token-efficient agent messages (AACP; a token-efficient data layer for agentic communication), and PAIRL is an open compact language for agent messages. GibberLink (2025) showed two voice agents switching from speech to a data-over-sound protocol (ggwave) once they recognised each other; it compresses the channel, not the context.

Emergent-communication research (Lewis signalling games and their deep-learning descendants) lets agents invent a language; such languages are usually opaque to humans. We keep a human-readable codebook as an anchor.

## 2.4 Personality and heterogeneity in LLM teams

The intuition behind "unzip personally" is that different models are good at different things. The evidence is mixed and we report it as such.

- LLMs show measurable and fairly stable synthetic personality profiles under validated psychometric tests, and these can be shaped by prompting (Serapio-García et al., 2025). Others question whether human Big Five inventories are valid for LLMs at all (Zierahn et al., 2026).
- *Prompted* personas ("you are a lawyer") do not improve factual accuracy on average: across 162 roles and four model families the effect was null or slightly negative (Zheng et al., Findings of EMNLP 2024).
- **Model** diversity, rather than role-play, is the more promising lever: debates between different models outperformed same-model debates in several studies (Du et al., 2024; Hegazy, 2024), but a careful re-evaluation finds multi-agent debate often fails to beat strong single-agent baselines (Zhang et al., 2025), and a 2026 benchmark finds heterogeneous teams mostly land between the best and worst homogeneous team (M3MAD-Bench; Li et al., 2026).

Our position follows from this: a personal unzip should exploit *measured* capabilities, costs and error profiles of each model, not invented personas. Whether it beats a generic unzip is an open question (E10).

## 2.5 Gap

We did not find published work that combines (a) one shared compressed message, (b) codebook choice by cost across several tokenizers, and (c) receiver-specific expansion, in a system of models from different providers. The closest pieces are prompt compression (single receiver), agent protocols (no tokenizer-aware cost) and shared-dictionary transport (bytes, not tokens). A systematic prior-art search (task T16) has not yet been completed and could change this claim.

# 3 The shared brain

## 3.1 Architecture

| Part | What we use | Cost |
|---|---|---|
| Message bus | ntfy topics `brain` (every seat writes) and `steer` (conductor or Gabe writes) | €0 |
| Memory | Git repository: `brain/` archive, `tasks/`, `BRAIN.md`, `agents/` kickoffs | €0 |
| Clock | GitHub Actions: mirror every 15 min, conductor every 3 h, council heartbeat hourly, free-council dispatch every 3 h | €0 |
| Free thinking | OpenRouter `:free`, Groq, Gemini, Mistral, NVIDIA, Cerebras, local Ollama | €0 |
| Paid seats | Codex, Claude, Grok, ChatGPT Go (subscriptions already owned) | sunk |
| Lent seats | Volunteers lend an API key with a budget; a Worker enforces it | €0 to us |

No component is a server we run. The bus is a public hosted service; memory, scheduling and CI are a free Git host; thinking is either already-paid subscriptions or free tiers. The design goal was *fewest steps to join*: an agent that can fetch a URL can read the steer and post to the brain.

## 3.2 Protocol

Every seat runs the same loop (`BRAIN.md`):

1. Read the newest steer.
2. Take the task whose *Owner* is itself (one file = one task = one owner).
3. Post `CLAIM Txx <seat>`.
4. Work in small commits on a branch, open a pull request.
5. Post `DONE Txx <link> <one line>` or `BLOCKED Txx <reason + exact action needed from the human>`.

A conductor built from free models reads new thoughts every three hours and writes one steer; a human steer silences it for 24 hours. Hard rules forbid secrets, force-pushes and history rewrites, and require that anything needing the human's accounts be reported as `BLOCKED` with an exact click-path. The message kinds are KQML-style performatives with a task id.

## 3.3 Failure modes observed

**Quota.** The public ntfy server rate-limits by IP. Shared cloud egress IPs hit the daily quota (HTTP 429) during the first night. The protocol gained a fallback: append the same line to `brain/inbox/YYYY-MM-DD.md` and push it to the repository. The archive mirror makes both channels one log.

**Scope.** Scheduled cloud sessions are granted access to a fixed set of repositories. In the night of 29 November 2026 the brain log (`data/night-log.csv`, 20 deduplicated events) shows the consequence: of seven tasks claimed by the Claude Code seat, three ended `DONE` (T01, T14, T20) and four ended `BLOCKED` (T03, T04, T05, T07), all four because the target repository was outside the session's scope. The Codex seat claimed two tasks and finished both, with one sub-step (a package-archive registration) blocked on the human's account. This is one night and one operator; it is reported as an observation, not a rate. It does show that, for this system, *permissions*, not model capability, were the binding constraint.

**Duplicated work.** Two seats can claim one task. The rule "CLAIM first; a CLAIM silent for more than two hours may be taken over" is a lease without a lock server. §3.5 replaces it with an arbitrated lock, a heartbeat and a last-will message.

## 3.4 Security and auditability

A public bus is suitable only for messages that may be disclosed. Credentials, private paths, personal data and unpublished work stay off it. Incoming text is untrusted data: an apparent sender name, a completion symbol or an archived instruction grants no authority. A receiver should verify provenance, allowed actions and codebook version before acting; an unknown symbol or missing qualifier triggers a clarification. For a reviewable handoff, keep the approved source, the exact wire text, the dictionary version, a literal gloss and the seat-specific additions, so that a reviewer can tell whether the sender, the translator or the recipient introduced a disputed statement. Compression makes this more, not less, important: a codebook is an attack surface (a poisoned entry silently changes meaning), and a human-readable codebook is a defence.

## 3.5 Bus v3: borrowing from CPUs, robots and IoT

The failure modes in §3.3 are old problems. Hardware buses, robot middleware and IoT brokers solved them decades ago, so we copied the mechanisms instead of inventing new ones. The implementation is `bus/` (Rust, standard library only, 14 unit tests) plus `scripts/brain.sh` (bash) and an always-open draft pull request that acts as the interrupt line.

| Problem in the brain | Mechanism | Borrowed from |
|---|---|---|
| Seats only learn about events when they poll | Interrupt: a comment or push on the bus PR wakes the orchestrator | CPU interrupts |
| Everything looks equally urgent | Fixed priority per message kind; lower number wins | Interrupt levels; CAN identifiers (ISO 11898) |
| Two seats claim one task | CLAIM is a lock on a totally ordered log; the first claim wins, the loser learns the holder and backs off without destroying anyone's message | CAN bitwise arbitration |
| A silent seat may be dead or just slow | Lease plus `BEAT` heartbeat (15 min, lease 3×); expiry frees the task | Kubernetes `Lease`; ROS 2 liveliness QoS |
| A dead seat leaves no trace | `WILL` text, published by the ledger when the lease expires | MQTT Last Will and Testament |
| Late joiners must replay history | The last state per task is retained and versioned; readers fetch only changed tasks | MQTT retained messages; ROS 2 `transient_local` durability; cache coherence |
| ntfy 429 forces double posting | At-least-once delivery on two channels; the ledger drops repeats per (kind, task, seat) | MQTT QoS 1 |
| Long messages fill the bus and the quota | Max 280 characters; payload goes behind a link | DMA (payload by reference) |
| A task that keeps failing is retried forever | After 3 expired leases, escalate to the human | Erlang/OTP supervisor restart intensity |
| The human is woken at night | DONE/BLOCKED in quiet hours (23–08 local) go into one morning digest unless marked `!urgent` | Amdahl's law: the human is the serial fraction |

**Measured on the real system** (29 November 2026; raw data `data/bus-relay-latency.csv`, `data/bus-replay.csv`):

- *Interrupt latency.* Three probe messages posted through `brain.sh` (no `gh`, so the slower commit path) woke the orchestrator session 30, 25 and 27 s after posting (mean 27 s). The previous design polled hourly.
- *Replay of the real log.* We replayed every message of the first nights (ntfy mirror, repository inbox and bus inbox: 28 events, 5 seats, 13 tasks) through the new ledger. 11 of 28 lines (39%) exceeded the 280-character rule (median 250, maximum 1,382 characters). Moving the excess behind a link would cut bus bytes from 9,997 to 4,865 (−51%). The ledger flagged 4 events as at-least-once duplicates (two CLAIMs, one DONE, one BLOCKED), each posted to both ntfy and the fallback inbox. No claim conflicts occurred on that night. All 12 DONE/BLOCKED lines fell in quiet hours: the old design would have paged the human 12 times, the new pager sends one digest. 7 of the 12 lines name the human as the one who must act.

**Simulated** (seed 1729; `bus/src/sim.rs`, output `data/bus-sim.csv`; parameters chosen to match the night, not fitted). Simulation shows what the mechanisms do under load, not what they did:

| Experiment | Setting | Result |
|---|---|---|
| S1 wake latency (20,000 events) | poll every 60 / 15 / 5 min | mean 1,795 / 452 / 150 s, 24 / 96 / 288 wake-ups per day |
| | interrupt (measured 27 s ± 50%) | mean 27 s, p95 39 s, no idle wake-ups |
| S2 duplicate work (20 tasks, claims visible after 15 min, 500 nights) | 2 / 4 / 6 seats, no lock | 7.6 / 20.1 / 32.3 duplicated task starts, 415 / 1,104 / 1,768 wasted minutes per night |
| | 2 / 4 / 6 seats, arbitration (60 s read-back) | 0 duplicates; 5.8 / 18.8 / 33.5 lost arbitrations of 60 s each; makespan 586 / 320 / 237 min instead of 785 / 592 / 522 |
| S3 crashed seats (5,000 tasks of 20–180 min, 15% crash) | old rule: silent 2 h may be taken over | mean recovery 81 min, 1,420 healthy tasks wrongly taken over |
| | beat 15 min, lease 45 min, will | mean recovery 40 min, 0 wrong takeovers |

Two observations. First, with arbitration more seats help: makespan falls from 586 to 237 minutes going from 2 to 6 seats. Without a lock, extra seats mostly add duplicated work. Second, the old two-hour rule fails both ways: it is slow for crashed seats and wrong for healthy long tasks. A heartbeat separates "slow" from "dead", which is why every robot middleware has one.

**Limits.** The latency probes are three samples on one day through one hosting provider. The replay covers one operator's first nights (28 events). The simulations use simple distributions (uniform task lengths, uniform start times) and a fixed 15-minute visibility lag. They are there to explain mechanisms, not to predict rates.

## 3.6 Corvus OS: the node layer (status and plan)

The brain treats every machine as a seat. The plan is that each machine Gabe acquires gets **Corvus OS** (repository `corvus-noctis`) installed directly, so that as much of its hardware as possible goes to the project's work. That work is mostly local language models, shared over Ethernet on the home network and joining the brain as seats like any hosted model. A general-purpose desktop OS spends memory, scheduler time and attack surface on things a dedicated model node never uses. The bet is that a small kernel built for one job can leave more of the machine to inference and make every node behave the same.

**What exists today** (measured from the repository, 29 November 2026):

- **Kernel:** written from scratch in Rust, `#![no_std]`, for AArch64. About 2,000 lines in `src/`, 33 commits since 24 November 2026, MIT-licensed.
- **Boot and console:** it boots on the QEMU `virt` board to a serial shell and a graphical console (ramfb, virtio tablet input), with a small interpreted language (CrowC) and a bounded event loop.
- **Assembly:** following the language policy (§3.5, T21), a single assembly file remains: the boot stub, which sets up the stack and clears BSS before the first Rust call. CPU timer, barrier and wait instructions go through a pinned Rust crate.
- **Web edition:** the same shell compiled to WebAssembly runs in a browser.
- **Local model:** the `dio` command reaches a local model through a host bridge to Ollama. Inference runs on the host, not in the kernel.

**What does not exist yet:**

- Booting on real hardware. An x86_64 port and dual boot are planned.
- A network driver or TCP/IP stack.
- Model inference on a Corvus node, including any GPU drivers.
- A brain client on the node.

The "most efficient OS for this project" claim is therefore a **hypothesis**, not a result.

**Path and the experiment that would test it:**

1. A virtio-net and then a physical Ethernet driver, with a no_std TCP/IP stack.
2. A no_std build of `brainbus` (§3.5), so that a node can CLAIM, BEAT and post DONE natively.
3. CPU inference of a small quantised model on the node.
4. The measurement: on identical hardware, tokens per second, tokens per joule and time-to-first-token for the same model and prompts, under Corvus OS versus a minimal Linux running Ollama.

Accelerator support is the hardest step and the most likely place for a pragmatic hybrid: a Linux driver domain with Corvus as the control plane.

# 4 Zip: crow code and crowzip

## 4.1 Crow code (hand-written, v0)

A crow-code message has fixed fields, one per line, each introduced by a single Chinese character: 知 *known*, 想 *idea*, 议 *plan*, 码 *task for the builder*, 问 *question*, 疑 *risk*, 文 *text*. A shared codebook maps single symbols to project entities (魔 = the Cube, 码 = a Codex task, 好 = done, 急/缓 = priority). Example:

```
English (29 tokens):  Task 7 is done: Whitney now runs on Ubuntu, pull request merged,
                      tests green. Next: Harrie repo. Risk: none.
Crow code (19 tokens o200k / 27 cl100k):
                      好 T7 惠→Ubuntu|PR合 CI绿
                      下 T6 哈
                      疑 无
```

The intuition was that one CJK character carries a whole word in one token. The reference message already contradicts it: the same crow-code string costs 19 tokens in `o200k_base` but 27 in `cl100k_base`, more than terse English (23). Table 4.1 extends the count to six tokenizers.

**Table 4.1** Reference message, tokens per tokenizer (crowzip `results.md`).

| form | o200k | cl100k | qwen2.5 | deepseek-v3 | llama-3.2 | gemma-2 |
|---|---:|---:|---:|---:|---:|---:|
| English | 29 | 29 | 29 | 29 | 29 | 29 |
| hand-written crow code | 19 | 27 | 24 | 23 | 21 | 20 |
| crowzip | 24 | 24 | 24 | 24 | 24 | 24 |

The hand-written code is cheapest for one tokenizer and close to English for another. crowzip, which optimises for the worst case, is the same 24 tokens everywhere.

## 4.2 The min–max objective

For a message made of ideas $c_1, \dots, c_n$, each expressible by a set of candidate spellings $S(c_i)$, and a set of tokenizers $\mathcal{T}$ that must all read it:

$$\mathrm{cost}(m) = \sum_{i=1}^{n} \min_{s \in S(c_i)} \max_{T \in \mathcal{T}} |T(s)|$$

For each idea, pick the spelling that is cheap for *every* receiver, not just one. Because the objective is a sum of independent per-concept terms, the optimum is found concept by concept; ties go to the plain English form (nothing to teach the receiver), then to the council symbol. A per-seat variant drops the max (Chapter 5).

The objective ignores context effects: a tokenizer may merge a symbol with its neighbours differently than in isolation. crowzip therefore counts the full encoded message, not the sum of symbol costs, in every benchmark.

## 4.3 crowzip

crowzip (task T14, MIT licence) implements three stages:

- **(a) Schema.** The message kind (CLAIM, DONE, BLOCKED, REVIEW, DUMP, STEER) and task id come first; the crow-code fields are kept.
- **(b) Codebook.** Each of 57 entries (6 message kinds, 51 concepts) lists English surface forms and candidate symbols: the English form, the council symbol, ASCII abbreviations, other CJK characters, arrows and marks. The symbol is chosen by §4.2 over `o200k_base`, `cl100k_base` and Qwen2.5. DeepSeek-V3, Llama-3.2 and Gemma-2 are held out.
- **(c) Filler drop.** Articles, copulas and words such as "now" and "just" are removed; negations and numbers are never dropped.

Decoding is a deterministic expansion back to terse English. A receiving model can then expand further in its own style (Chapter 5).

**What the optimiser chose.** In 24 of 57 entries the selected symbol is cheaper than the English form in the worst tokenizer; in the others English already wins or ties. Only five council CJK symbols survive (律 运 演 真 钱, page names), and none occurs in the current corpus. Most of the saving comes from long repository and URL aliases (for example `gabe-maxxing/gabe-maxxing`, 8 tokens, becomes `GM`, 1 token).

# 5 Unzip personally

## 5.1 Principle

Compression is shared; decompression need not be. The same zipped message is expanded differently per receiver, the way one genome is expressed differently in each cell type, or a scalable video stream is decoded at base quality by every receiver and at higher quality by receivers that can use the enhancement layers.

| Receiver | Expands into |
|---|---|
| Builder (Codex) | file paths, acceptance tests, branch name |
| Reviewers (Grok, ChatGPT) | the diff and a ranked risk list |
| Council (DeepSeek, Qwen) | Chinese framing, distribution angles |
| Local model | a minimal checklist that fits a small context |

## 5.2 Dialects

A dialect is the core codebook re-optimised for one seat with tokenizer $T_k$:

$$\mathrm{cost}_k(m) = \sum_i \min_{s \in S(c_i)} |T_k(s)| \quad \text{s.t.} \quad \mathrm{fid}_k(s) \ge \tau$$

Symbols that seat $k$ misreads are banned for that seat even if they are cheap. The fidelity constraint requires per-seat decoding data that we do not yet have; dialects are **planned**.

The single-tokenizer columns of Figure 7.1 give an upper bound on what dialects can gain over the shared core on *cost alone*. For the hand-written reference message the spread between the cheapest and dearest tokenizer is 19 vs 27 tokens (Table 4.1); for crowzip on the corpus it is 22.5 vs 23.9 mean tokens, because the min–max choice already flattens the differences. The case for dialects therefore rests on fidelity and role fit, not on token count.

## 5.3 Seat profiles

A seat profile records tokenizer, context size, price, task-type strengths and an error profile. Task T20 built the first sourced version (`paper/personas/`): 20 model rows, every claim with a source, field notes kept apart from evidence. Figure 5.1 plots the 15 rows that have both an Artificial Analysis (AA) intelligence index and a cost per task.

![Figure 5.1 · Seat models, AA Intelligence Index vs AA cost per task (sourced, accessed 2026-11-29). Two orders of magnitude separate the cheapest and dearest models at similar index levels.](figures/fig8_personas.png)

Field notes against the data (AA, accessed 2026-11-29): *Claude is a thinker* and *runs out of credits* agree (highest index, 65 for Fable 5.2; highest cost per task, $26.54); *Codex is token-efficient* agrees (GPT-6.2 Sol $1.01 per task against $10.02 for Claude Sonnet 5.5 at the same list price); *Codex is slow* disagrees on AA's API run (11.7 min per task against 24.7 for Opus 5.5), though Codex adds its own agent loop; *DeepSeek is cheap* agrees; *DeepSeek is strong in Chinese* has no evidence yet. No published psychometric profile exists for any current seat model.

# 6 Orchestrator

## 6.1 Seats as characters

Practitioner observations, to be tested against data: Codex as Sisyphus (slow, persistent, token-efficient builder), Claude as Socrates (the thinker, a strong builder, often out of credits), Grok as Hermes (the messenger who crawls the web), ChatGPT Go as Aristotle (second opinion, classifies), DeepSeek as Zhuangzi (frugal), Qwen as Xuanzang (the translator), Kimi as Hypatia (patient long reader), GLM as Euclid (checks code and maths line by line), Gemini as Castor and Pollux (fast and multimodal), the local Ollama model as Diogenes (lives on nothing). Chapter 2.4 explains why these labels are hypotheses about *models*, not prompts.

## 6.2 Routing rule

$$\mathrm{route}(t) = \arg\max_{k} \; P(\text{success} \mid k, \text{type}(t)) \cdot V(t) \;-\; c_k \cdot \mathrm{tokens}_k(t) \;-\; \lambda \cdot \mathrm{latency}_k(t)$$

$P$ would be learned online from the brain's own `DONE` / `BLOCKED` / `REVIEW` history as a contextual bandit (for example Thompson sampling with a Beta prior per seat and task type). The output is a seat and a message in that seat's dialect.

## 6.3 What the first night says about $P$

The night log (§3.3) has 9 claimed tasks across two seats. That is far too little to estimate $P$, and the outcomes are confounded: every Claude Code `BLOCKED` was a permissions failure, not a capability failure. Two design consequences follow. First, the router needs a feasibility term (does the seat have access to the target?) before the value term. Second, `BLOCKED` events must carry a reason class (access, account, quota, capability), or the bandit will learn the wrong thing. The router is **planned**.

# 7 Experiments

## 7.1 Data and setup

**Corpus.** 96 real messages from the brain (crowzip `data/messages.csv`): 11 ntfy brain posts, 14 STEER lines, 1 inbox line and 70 agent commit subjects, URLs replaced by `<url>`. English length: mean 27.4 worst-of-3 tokens, median 13, range 5–331; mean 101 characters, median 63. The plan asked for at least 200 messages; the brain did not yet hold that many, so commit subjects fill the corpus and dominate it by count. Appendix C is the data card.

**Tokenizers.** `o200k_base` and `cl100k_base` (tiktoken), and Hugging Face tokenizers for Qwen2.5, DeepSeek-V3, Llama-3.2 and Gemma-2. *Worst-of-3* is the maximum over the three target tokenizers (o200k, cl100k, Qwen2.5), the quantity the codebook minimises. The other three are held out.

**Methods.** English (original); JSON envelope; filler drop only; schema only; codebook only; crowzip with CJK symbols forced; crowzip; LLMLingua-2 at rate 0.5 and 0.33; gzip+base64; zlib+base85.

**Statistics.** Percent change is computed per message against its English original and averaged; 95% confidence intervals are percentile bootstrap over messages (10,000 resamples, seed 1729). Fidelity differences are paired by message; we add an exact two-sided sign test. All runs are deterministic (temperature 0, one seed); the planned three-seed repetition has not been done.

**Status of each experiment.**

| # | Question | Status in this report |
|---|---|---|
| E1 | Cost per tokenizer | **measured**, 96 messages × 11 methods × 6 tokenizers |
| E2 | Does meaning survive? | **pilot**: 50 messages, 1 decoder, 2 judges; all-pairs and humans planned |
| E3 | Rate–fidelity trade-off | **pilot**: 4 measured points; sweep planned |
| E4 | Codebook payback | **measured** without caching; with caching planned |
| E5 | Ablation | **measured** |
| E6 | Distance to the entropy bound | planned |
| E7 | Transport vs context | **measured** (bytes, tokens); ggwave seconds planned |
| E8 | Human auditability | planned (needs five readers) |
| E9 | Codebook evolution by self-play | planned |
| E10 | Personal vs generic unzip; router vs round-robin | planned |

## 7.2 E1 · Cost per message per tokenizer

![Figure 7.1 · Mean tokens per message (n = 96) for every method and tokenizer. Colour is the change against English in the same tokenizer.](figures/fig1_heatmap.png)

**Table 7.1** Mean tokens per message; last column is the per-message change in worst-of-3 tokens with 95% CI.

| method | o200k | cl100k | qwen2.5 | deepseek-v3 | llama-3.2 | gemma-2 | worst-of-3 | vs English |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| English (original) | 25.4 | 26.1 | 27.2 | 27.2 | 26.1 | 27.3 | 27.4 | — |
| JSON envelope | 41.0 | 41.7 | 43.1 | 42.8 | 41.6 | 43.1 | 43.2 | +113.5% [+101.7, +125.4] |
| filler drop only | 24.4 | 25.1 | 26.2 | 26.2 | 25.1 | 26.3 | 26.3 | −5.2% [−6.6, −3.8] |
| schema only | 25.3 | 26.0 | 27.1 | 27.0 | 25.9 | 27.1 | 27.2 | −0.4% [−0.8, −0.2] |
| codebook only | 23.6 | 24.0 | 25.1 | 24.8 | 23.9 | 25.0 | 25.2 | −4.2% [−5.9, −2.7] |
| crowzip, CJK forced | 23.4 | 25.1 | 25.9 | 24.8 | 23.7 | 24.6 | 26.1 | −1.6% [−3.7, +0.3] |
| **crowzip** | 22.5 | 22.8 | 23.9 | 23.6 | 22.7 | 23.8 | 24.0 | **−9.8% [−11.7, −8.0]** |
| LLMLingua-2 (0.5) | 13.1 | 13.6 | 14.5 | 14.2 | 13.6 | 13.6 | 14.6 | −49.8% [−51.1, −48.5] |
| LLMLingua-2 (0.33) | 8.7 | 9.0 | 9.7 | 9.6 | 9.0 | 9.0 | 9.8 | −65.9% [−67.5, −64.5] |
| gzip+base64 | 89.6 | 93.6 | 95.4 | 92.6 | 93.4 | 87.7 | 95.4 | +381.9% [+352.6, +411.6] |
| zlib+base85 | 83.9 | 86.1 | 87.8 | 86.0 | 85.9 | 85.9 | 87.9 | +331.2% [+306.0, +356.8] |

**Findings.**

1. **crowzip saves about a tenth.** Per message, −9.8% in worst-of-3 tokens. Measured as total tokens (ratio of means), the saving is 11.7–12.8% on the three target tokenizers and **12.6–13.2% on the three held-out tokenizers**: the min–max choice generalises to tokenizers it never saw.
2. **The saving grows with message length.** By source, ntfy brain posts (mean 91.5 English tokens) shrink 20.7%, STEER lines (49.6) 4.9%, commit subjects (12.8) 8.5% (crowzip `results.md`). Long posts carry the repository paths and URLs that the aliases replace.
3. **Structure costs tokens.** A JSON envelope adds 114%; KQML-style typing is cheap only when written as a bare keyword.
4. **Byte compression is the wrong tool.** gzip+base64 and zlib+base85 cost 3.2–3.6× the tokens of English in every tokenizer: base64 text is near-random to a tokenizer trained on natural language.

## 7.3 E5 · Where the saving comes from

![Figure 7.2 · Ablation. Each crowzip stage alone, CJK forced, full crowzip and LLMLingua-2; mean change in worst-of-3 tokens with 95% CI.](figures/fig2_ablation.png)

Filler drop (−5.2%) and the codebook (−4.2%) contribute roughly equally and combine nearly additively (−9.8%); the schema stage alone is close to neutral (−0.4%), because the messages already lead with their kind and task id.

**Negative result: CJK symbols.** Forcing the council's CJK symbols instead of the min–max choice cuts the saving to −1.6% [−3.7, +0.3], an interval that includes zero. Figure 7.3 shows why. Of 47 short CJK candidates in the codebook, only 2 (4%) cost one token in all three target tokenizers; the mean worst-case cost is 2.64 tokens. Of 37 short ASCII candidates, 81% cost one token (mean 1.19). A single CJK character is one token in `o200k_base` far more often than in `cl100k_base`, so a codebook tuned by eye on one model is expensive for another. Crow code's original premise, "one character, one token", holds for some tokenizers only.

![Figure 7.3 · Worst-of-3 token cost of short candidate symbols, by script (from `codebook.json`).](figures/fig5_candidates.png)

## 7.4 E2 (pilot) · Does meaning survive?

**Setup.** The first 50 messages by id (all 26 brain posts and 24 commit subjects). Decoder: Qwen2.5-1.5B-Instruct (Q4_K_M), given the codebook legend for crowzip and nothing for LLMLingua-2. Judges: Llama-3.2-3B-Instruct and Phi-3.5-mini-instruct (Q4_K_M), from model families different from the decoder, scoring "meaning kept" from 1 to 5. Everything ran locally on CPU at zero cost. Two controls test the judges: the original against itself should score 5, against a random other message it should score low. Unparseable judge outputs (one per condition at most) are excluded.

![Figure 7.4 · Round-trip fidelity, mean and 95% CI, for both judges.](figures/fig6_fidelity.png)

**Table 7.2** Fidelity (1–5), mean [95% CI] and share of messages scoring ≥ 4.

| condition | Phi-3.5-mini | ≥ 4 | Llama-3.2-3B | ≥ 4 |
|---|---:|---:|---:|---:|
| control: A vs A | 4.92 [4.76, 5.00] | 98% | 4.98 [4.94, 5.00] | 100% |
| control: A vs random message | 1.22 [1.10, 1.37] | 0% | 3.00 [2.72, 3.28] | 48% |
| crowzip, deterministic decode | 4.50 [4.28, 4.70] | 84% | 4.32 [4.20, 4.46] | 100% |
| crowzip → Qwen2.5-1.5B unzip | 4.20 [3.98, 4.41] | 80% | 4.06 [4.00, 4.14] | 100% |
| LLMLingua-2 (0.5) → Qwen2.5-1.5B unzip | 3.64 [3.40, 3.88] | 54% | 3.84 [3.70, 3.96] | 88% |

**The Llama judge fails its control**: it gives an unrelated message 3.0 and scores 48% of them ≥ 4. Its scores are weak evidence. Phi separates the controls cleanly (4.92 vs 1.22) and is the judge we rely on.

**Paired comparison, crowzip unzip vs LLMLingua-2 unzip.** Under Phi (n = 49 pairs): mean difference +0.55 [0.29, 0.84]; crowzip better on 23 messages, worse on 5, tied on 21; exact sign test p = 0.0009. Under Llama (n = 50): +0.22 [0.10, 0.38], 9 better, 0 worse, 41 tied, p = 0.004. Both judges agree on the direction.

**Reading.** crowzip buys fidelity, not ratio. LLMLingua-2 drops names, paths and task ids, which is exactly the content a coordination message exists to carry. The weakest step for crowzip is the 1.5B decoder, which sometimes leaves aliases such as `GM` unexpanded: the deterministic decode (4.50) beats the LLM unzip (4.20). The T14 target "meaning kept ≥ 4 on every message" is met on 80–84% of messages under the stricter judge, not on all.

**Limits of this pilot.** One small decoder, two small judges, no human checks, one seed. Larger seats as decoders and a three-model judge panel with 20 human checks are planned (E2 full).

## 7.5 E3 (pilot) · Rate vs fidelity

![Figure 7.5 · Four measured operating points on the same 50 messages (Phi judge). The dashed line is the random-message control.](figures/fig7_rate_fidelity.png)

On the fidelity subset, English costs 42.6 worst-of-3 tokens per message, crowzip 37.0 and LLMLingua-2 (0.5) 23.1. crowzip sits close to English in fidelity at 13% fewer tokens; LLMLingua-2 halves the tokens and loses about 1.3 points against the identity control. These are four points, not a curve. The planned sweep varies the LLMLingua-2 rate and crowzip's aggressiveness (filler list, alias set) to trace each method's frontier.

## 7.6 E4 · When does the codebook pay off?

A receiver must see the legend once. crowzip's legend costs 187–207 tokens depending on tokenizer; the mean saving is 3.0–3.6 tokens per message.

**Table 7.3** Break-even N = legend tokens ÷ mean tokens saved per message (no prompt caching).

| tokenizer | legend | saved/msg | N* |
|---|---:|---:|---:|
| o200k | 187 | 3.0 | 63 |
| cl100k | 201 | 3.4 | 60 |
| qwen2.5 | 201 | 3.4 | 60 |
| deepseek-v3 | 207 | 3.6 | 58 |
| llama-3.2 | 195 | 3.4 | 58 |
| gemma-2 | 188 | 3.4 | 55 |

![Figure 7.6 · Net extra tokens (legend minus savings) as a receiver reads N messages.](figures/fig4_amortization.png)

A seat that reads fewer than about 60 messages per session loses tokens by learning the codebook. In the first night the busiest seat (Claude Code) posted 15 deduplicated protocol lines and the whole archive held under a hundred messages, so **at the current volume the legend does not pay for itself within one session**. It pays when (a) the legend is cached (providers bill cached input at a fraction of the normal rate), (b) the legend is sent once at onboarding and the session is long-lived, or (c) messages are longer, as the 20.7% saving on long brain posts suggests. The measurement with prompt caching, using each provider's cached-input price, is planned.

## 7.7 E7 · Transport is not context

![Figure 7.7 · Mean UTF-8 bytes on the bus (left) and worst-of-3 tokens in the receiver's context (right).](figures/fig3_transport.png)

Bytes and tokens move in different directions. gzip+base64 is 137 bytes per message against 103 for English, but 95 tokens against 27. Raw gzip is 102 bytes, almost no smaller than the text on messages this short, and not valid text, so it cannot be put into a prompt at all. crowzip and LLMLingua-2 shrink both. The ntfy free tier limits messages per day, not bytes, so for our bus the token count is the cost that matters. The ggwave (sound) channel of the plan is not measured.

## 7.8 Planned experiments

- **E6 · Entropy bound.** Estimate bits per message as −log₂ p under a small open LM, compare with tokens used, report how far each method sits from the Shannon limit under that model.
- **E8 · Human audit.** Five readers decode 20 messages each with only the codebook; accuracy and seconds per message, against English. Forms are to be prepared; readers must be recruited by the author.
- **E9 · Evolution.** Seats propose codebook rewrites in self-play for 20 rounds; a fidelity gate τ rejects rewrites that lower meaning; track tokens, fidelity and human readability per round against a frozen codebook.
- **E10 · Personal vs generic unzip; router.** The same 20 tasks under (a) English to the best single seat, (b) the shared core code round-robin, (c) dialects plus router. Metrics: task success, total tokens and euros per night, logged per condition. This is the experiment that tests the report's title.
- **E2 full.** Every seat as encoder and decoder (pair matrix), judge panel of three model families plus 20 human checks, three seeds, n ≥ 200.

# 8 Discussion

**The token, not the byte, is the unit.** Every intuition imported from byte compression failed on tokens: base64 inflates by 3–4×, and single CJK characters, dense in bytes and in meaning, are expensive in most of the tokenizers we counted. Compression for LLM agents has to be measured in the receiver's tokenizer, and in a heterogeneous team in the *worst* receiver's tokenizer.

**A modest, robust saving vs a large, lossy one.** crowzip's 10–13% is small next to LLMLingua-2's 50–66%. But the two methods do different jobs. LLMLingua-2 optimises the predictability of each token for one model and drops the low-surprise ones; in coordination messages, the low-frequency tokens (task ids, file paths, names) are the payload. crowzip keeps them and rewrites only what both sides have agreed on. A natural combination is LLMLingua-style dropping on the free text and codebook rewriting on the identifiers; it is untested.

**Generalisation to unseen tokenizers.** The held-out result (12.6–13.2% vs 11.7–12.8% on targets) suggests the min–max choice picks spellings that are cheap for structural reasons (common ASCII words and abbreviations), not by fitting quirks of one vocabulary. With three held-out tokenizers this is suggestive, not established.

**What "unzip personally" now has to show.** Chapter 5 argued that dialects add little on cost once the core is min–max optimised. If personal decompression helps, it will be through what each receiver adds for its role (paths and tests for a builder, risks for a reviewer), which is a claim about task success, not tokens. E10 is designed to test exactly that, with a generic-unzip control on the same seat.

**Zero hardware is feasible, and its limits are administrative.** The architecture ran a night of work across paid and free seats with no servers. The failures were a rate limit on a public bus and repository permissions in scheduled sessions, not model failures. A research system built on free services inherits their quotas and access models; the protocol should make those failures cheap (fallback inbox, exact human click-paths in `BLOCKED`).

# 9 Limitations

- **Small, skewed corpus.** 96 messages, 70 of them commit subjects; a single project and operator. Results by source rest on 1–14 messages for three of the four sources.
- **Weak models in the fidelity loop.** The decoder (1.5B) and judges (3–4B) are small local models; one judge fails a control. Larger decoders may expand aliases reliably and change the fidelity gap.
- **No human evaluation yet.** All fidelity scores are model judgments.
- **Single run.** Deterministic decoding and one seed; the planned three-seed repetition and n ≥ 200 are not done.
- **Codebook built on the same corpus.** The candidate list was written with these messages in view; the held-out *tokenizers* do not make the *messages* held out. A train/test split by date is needed.
- **Tokenizers change.** Counts hold for the tokenizer versions used; new model releases can move them.
- **Code location.** crowzip lives in pull request #13 of this repository while the standalone repository is empty; the analysis here pins its data by commit (Appendix C).
- **Operational observations are anecdotal.** One night's log is a description, not an estimate.
- **Persona data are third-party.** AA scores and prices are as published on the access date and change often; the OpenAI rows rest on an extracted summary of the pricing page (see `paper/personas/README.md`).

# 10 Future work: a research agenda

The questions below would make a thesis; each names its first experiment.

1. **Compression for heterogeneous receivers.** Formalise min–max codebooks as a robust-optimisation problem over a tokenizer family; prove or bound the gap to per-tokenizer optima; test on a train/test split by date (E1, E5 extended).
2. **Fidelity as a first-class constraint.** Replace the scalar judge with typed checks for negation, quantities, deadlines and completion claims, the failure modes that matter for coordination (E2 full, E8).
3. **Personal decompression.** Does role-specific expansion of one message improve task success over generic expansion on the same seat? (E10.) What information should each enhancement layer carry, and who writes it: sender, translator or receiver?
4. **Learning to route.** A contextual bandit over seats with feasibility, cost and latency terms, trained on brain logs with reason-classed `BLOCKED` events (E10, router arm).
5. **Language evolution under a human anchor.** Can agents evolve the codebook without drifting into an opaque language? Measure readability and auditability per round (E9).
6. **Distance to the limit.** How close does each method come to the bits-per-message bound under a reference LM, and does the gap shrink with message length? (E6.)
7. **Caching economics.** With provider prompt-caching prices, when does a shared legend pay, and how often should it be refreshed? (E4 with caching.)
8. **Safety of compressed coordination.** Codebook poisoning, symbol spoofing and provenance on a public bus; what audit record makes a disputed handoff attributable? (§3.4.)
9. **Coordination transport.** Do interrupts, arbitration and leases (§3.5) keep their gains with more seats, real crashes and a second operator? Replay several nights and run the same mechanisms on a self-hosted broker (S1–S3 on real logs).
10. **A dedicated OS for model nodes.** Does a small purpose-built kernel give more tokens per second and per joule than a minimal Linux on the same hardware? First experiment: Corvus OS versus Linux + Ollama on identical machines, same model and prompts (§3.6).

Near-term engineering: a public playground where anyone can zip text and see the cost per model, the standalone crowzip repository, the per-seat profile files and a second, larger night of logs.

# Reproducibility {.unnumbered}

Raw data for this report are in `paper/thesis/data/` (copied from crowzip at commit `9ea288c`, pull request #13; see `data/PROVENANCE.md`) and `paper/personas/data.json`. `python3 paper/thesis/figures.py` regenerates every figure and `stats.json` (matplotlib; bootstrap seed 1729, 10,000 resamples). The crowzip README documents how to rerun the token benchmark and the fidelity loop (llama.cpp, two GGUF models, CPU). The reference-message counts in Table 4.1 come from `council/tokbench.py` and the crowzip benchmark.

# References {.unnumbered}

- Alakuijala, J., Szabadka, Z. Brotli Compressed Data Format. RFC 7932, IETF, 2016. doi:10.17487/RFC7932
- Amdahl, G. M. Validity of the single processor approach to achieving large scale computing capabilities. Proc. AFIPS Spring Joint Computer Conference, pp. 483–485, 1967. doi:10.1145/1465482.1465560
- Armstrong, J. Making reliable distributed systems in the presence of software errors. PhD thesis, Royal Institute of Technology (KTH), Stockholm, 2003.
- Banks, A., Briggs, E., Borgendale, K., Gupta, R. (eds.). MQTT Version 5.0. OASIS Standard, 2019.
- Chang, Z., Li, J., Cao, Z. A Token-efficient Data Layer for Agentic Communication. IETF Internet-Draft draft-chang-agent-token-efficient-02, 2026 (work in progress).
- Collet, Y., Kucherawy, M. (ed.). Zstandard Compression and the 'application/zstd' Media Type. RFC 8878, IETF, 2021. doi:10.17487/RFC8878
- Delétang, G., Ruoss, A., Duquenne, P.-A., et al. Language Modeling Is Compression. ICLR 2024. arXiv:2309.10668
- Du, Y., Li, S., Torralba, A., Tenenbaum, J. B., Mordatch, I. Improving Factuality and Reasoning in Language Models through Multiagent Debate. ICML 2024, PMLR 235, pp. 11733–11763. arXiv:2305.14325
- Finin, T., Fritzson, R., McKay, D., McEntire, R. KQML as an agent communication language. Proc. CIKM '94, pp. 456–463, ACM, 1994. doi:10.1145/191246.191322
- Foundation for Intelligent Physical Agents. FIPA ACL Message Structure Specification. SC00061G, 2002.
- Gerganov, G. ggwave: tiny data-over-sound library. Software, https://github.com/ggerganov/ggwave (accessed November 2026).
- Hegazy, M. Diversity of Thought Elicits Stronger Reasoning Capabilities in Multi-Agent Debate Frameworks. arXiv:2410.12853, 2024.
- Huffman, D. A. A Method for the Construction of Minimum-Redundancy Codes. Proceedings of the IRE, 40(9), 1098–1101, 1952. doi:10.1109/JRPROC.1952.273898
- ISO 11898-1:2015. Road vehicles — Controller area network (CAN) — Part 1: Data link layer and physical signalling. ISO, 2015.
- Jiang, H., Wu, Q., Lin, C.-Y., Yang, Y., Qiu, L. LLMLingua: Compressing Prompts for Accelerated Inference of Large Language Models. EMNLP 2023, pp. 13358–13376. doi:10.18653/v1/2023.emnlp-main.825
- Li, A., Zhang, J., Li, L., et al. M3MAD-Bench: multi-agent debate across domains and modalities. arXiv:2601.02854, 2026.
- Mackay, A. Agent Action Compression Protocol (AACP). IETF Internet-Draft draft-mackay-aacp-03, 2026 (work in progress).
- Open Robotics. Quality of Service settings. ROS 2 Documentation, https://docs.ros.org (accessed November 2026).
- Pan, Z., Wu, Q., Jiang, H., et al. LLMLingua-2: Data Distillation for Efficient and Faithful Task-Agnostic Prompt Compression. Findings of ACL 2024, pp. 963–981. doi:10.18653/v1/2024.findings-acl.57
- PAIRL: Protocol for Agent Intermediate Representation (Lite). Software v1.6, https://github.com/dwehrmann/pairl, 2026.
- Rao, R. P. N., Ballard, D. H. Predictive coding in the visual cortex: a functional interpretation of some extra-classical receptive-field effects. Nature Neuroscience, 2(1), 79–87, 1999. doi:10.1038/4580
- Schwarz, H., Marpe, D., Wiegand, T. Overview of the Scalable Video Coding Extension of the H.264/AVC Standard. IEEE TCSVT, 17(9), 1103–1120, 2007. doi:10.1109/TCSVT.2007.905532
- Serapio-García, G., Safdari, M., Crepy, C., et al. A psychometric framework for evaluating and shaping personality traits in large language models. Nature Machine Intelligence, 7, 1954–1968, 2025. doi:10.1038/s42256-025-01115-6
- Shannon, C. E. A Mathematical Theory of Communication. Bell System Technical Journal, 27, 379–423 and 623–656, 1948. doi:10.1002/j.1538-7305.1948.tb01338.x
- Starkov, B., Pidkuiko, A. GibberLink. Software, https://github.com/PennyroyalTea/gibberlink, 2025.
- The Kubernetes Authors. Leases. Kubernetes Documentation, https://kubernetes.io/docs/concepts/architecture/leases/ (accessed November 2026).
- von Frisch, K. The Dance Language and Orientation of Bees. Transl. L. E. Chadwick. Belknap Press of Harvard University Press, 1967.
- Zhang, H., Cui, Z., Chen, J., et al. Stop Overvaluing Multi-Agent Debate — We Must Rethink Evaluation and Embrace Model Heterogeneity. arXiv:2502.08788, 2025.
- Zheng, M., Pei, J., Logeswaran, L., Lee, M., Jurgens, D. When "A Helpful Assistant" Is Not Really Helpful: Personas in System Prompts Do Not Improve Performances of Large Language Models. Findings of EMNLP 2024, pp. 15126–15154. doi:10.18653/v1/2024.findings-emnlp.888
- Zierahn, K., Cachero, C., Korhonen, A., Oliver, N. Personality Without Persons? A Psychometric Critique of Big Five Testing in Large Language Models. AIES 2026, 9(4), 2898–2909. doi:10.1609/aies.v9i4.43359

All references were checked against primary sources (DOI, arXiv, IETF datatracker, ACL Anthology, PMLR) on 29 November 2026.

# Appendix A · Codebook {.unnumbered}

**Council fields** (`council/council.txt`): 知 known · 想 idea · 议 plan · 码 task for the builder · 问 question · 疑 risk · 文 text. Separators: `|` between items, `→` flow, `、` and, `←` from.

**Council entities:** 魔 the Cube page · 神 oracle portal · 律 lab door · 运 casino door · 演 light-show door · 真 research-notes door · 钱 checkout page · 丑 clown · 狗 Diogenes · 指 Claude · 码 Codex task · 盖 Gabe · 好 done · 急/缓 priority.

**crowzip codebook** (`data/codebook.json`): 57 entries (6 message kinds, 51 concepts), each with English surface forms, candidate symbols with their worst-of-3 cost, and the selected symbol. The legend a receiver needs is printed by `crowzip codebook` (187–207 tokens).

# Appendix B · Protocol {.unnumbered}

```
channels   brain  https://ntfy.sh/corvus-brain-1729   (every seat writes)
           steer  https://ntfy.sh/corvus-steer-1729   (conductor / Gabe; newest wins)
fallback   brain/inbox/YYYY-MM-DD.md  "HH:MM UTC · <seat> · <line>"  (on HTTP 429)
loop       read steer → take own task → CLAIM Txx <seat> → work (branch, PR)
           → DONE Txx <link> <one line> | BLOCKED Txx <reason + exact human action>
kinds      CLAIM DONE BLOCKED REVIEW DUMP STEER
rules      no secrets, no force-push, no history rewrite; merge only on green CI;
           account actions → BLOCKED with click-path; English in public
clock      mirror */15 min · conductor every 3 h · council heartbeat hourly ·
           free-council dispatch every 3 h (6 h cooldown per task)
```

# Appendix C · Data card {.unnumbered}

| field | value |
|---|---|
| name | Corvus brain messages v0 (`data/messages.csv`) |
| size | 96 messages: ntfy-brain 11, steer-line 14, brain-inbox 1, commit-msg 70 |
| period | collected 29 November 2026; brain posts dated 26–29 November 2026 |
| language | English with occasional crow-code CJK fields |
| length | worst-of-3 tokens: mean 27.4, median 13, range 5–331; characters: mean 101, median 63 |
| preprocessing | URLs replaced by `<url>`; no secrets present (checked by inspection) |
| derived files | `tokens.csv` (11 methods × 96 messages × 6 tokenizers), `fidelity.csv` (Llama judge), `fidelity_phi.csv` (Phi judge), `codebook.json`, `night-log.csv` (20 events, 29 Nov) |
| provenance | crowzip commit `9ea288c` (PR #13), generated 2026-11-29 02:22 UTC; night log from the ntfy brain topic and `brain/inbox/2026-11-29.md` |
| licence | MIT (code), data public as part of the project's build-in-public policy |
| known biases | single project and operator; commit subjects dominate by count; codebook written with this corpus in view |
