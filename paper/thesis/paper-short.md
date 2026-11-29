# Zip once, unzip personally: tokenizer-aware messages for a heterogeneous agent team

**Gabriel Van Langenhove** · Corvus · gabriel@corvus.gent
Workshop version (4 pages) of the research report `paper/thesis/report.md` · 29 November 2026

## Abstract

Agents from different providers that coordinate through text pay for every message again in each reader's tokenizer. We study message compression for such a team: one person, no servers, paid and free models joined over a public message bus and a Git repository. We propose a shared codebook whose symbols are chosen by a min–max objective, the spelling cheapest in the *worst* of the receiving tokenizers, and implement it as crowzip. On 96 real coordination messages and six tokenizers, crowzip saves 9.8% of worst-case tokens [95% CI 8.0, 11.7], and 12.6–13.2% on three held-out tokenizers. Hand-picked Chinese single-character symbols save only 1.6% [−0.3, 3.7]; byte compression (gzip+base64) costs 382% more. LLMLingua-2 compresses 50% but in a 50-message round-trip keeps less meaning: 3.64 vs 4.20 on a 1–5 scale under a judge that passes both sanity controls (paired +0.55 [0.29, 0.84], sign test p < 0.001). The codebook legend pays back after 55–63 messages per receiver. Personal decompression and routing are specified but not yet measured.

## 1 Introduction

Multi-agent LLM systems usually run one model family inside one provider. Ours runs Codex, Claude, Grok, ChatGPT, free hosted models (DeepSeek, Qwen, Kimi, GLM, Gemini) and a local Ollama model, joined by two topics on a public ntfy server (`brain`, where every agent posts, and `steer`, where a conductor posts) and a Git repository for memory, with GitHub Actions as the clock. Infrastructure cost is zero. Each message re-enters several contexts, each with its own tokenizer. We ask: what is the cheapest *shared* spelling of a coordination message, does it keep its meaning, and should each receiver expand it differently?

**Contributions.** (i) A min–max codebook objective for multi-tokenizer receivers and an open implementation. (ii) A benchmark on real messages: 11 methods × 6 tokenizers, ablations, payback and a round-trip fidelity pilot with controlled judges. (iii) A negative result: single CJK characters are not cheap tokens across vocabularies. (iv) The *zip once, unzip personally* design and a plan to test it.

## 2 Related work

Shared dictionaries (Brotli, Zstandard) and telegraph codebooks send references to pre-agreed content; Delétang et al. (2024) tie prediction to compression. LLMLingua and LLMLingua-2 (Jiang et al., 2023; Pan et al., 2024) drop low-information tokens for one receiving model. KQML and FIPA-ACL type agent messages; recent IETF drafts (AACP; token-efficient agent communication) and PAIRL aim at compact agent messages; GibberLink compresses the audio channel, not the context. On heterogeneity, prompted personas do not improve accuracy (Zheng et al., 2024), while model diversity helps debate in some studies (Du et al., 2023; Hegazy, 2024) but not consistently (Zhang et al., 2025). We found no work that combines one shared compressed message, cost across several tokenizers and receiver-specific expansion.

## 3 Method

**Objective.** For a message of concepts $c_1..c_n$ with candidate spellings $S(c_i)$ and receiving tokenizers $\mathcal{T}$:

$$\mathrm{cost}(m) = \sum_i \min_{s \in S(c_i)} \max_{T \in \mathcal{T}} |T(s)|$$

Ties go to plain English, then to the council's symbol. **crowzip** applies (a) a schema (message kind and task id first), (b) a 57-entry codebook optimised over `o200k_base`, `cl100k_base` and Qwen2.5, with DeepSeek-V3, Llama-3.2 and Gemma-2 held out, and (c) filler removal that never drops negations or numbers. Decoding is deterministic; a receiving model may then expand further.

**Personal unzip (planned).** A per-seat dialect minimises $\sum_i \min_s |T_k(s)|$ subject to a fidelity floor $\mathrm{fid}_k(s) \ge \tau$, and each receiver adds the layer its role needs (paths and tests for a builder, risks for a reviewer). A router picks seats by $P(\text{success}\mid k,\text{type})\cdot V - \text{cost} - \text{latency}$, learned from the bus's own DONE/BLOCKED history.

## 4 Experiments

**Data.** 96 messages: 11 bus posts, 14 steer lines, 1 fallback-inbox line, 70 agent commit subjects (median 13 tokens, max 331). Statistics: per-message percent change, 95% percentile bootstrap over messages (10,000 resamples, seed 1729); deterministic decoding, one seed.

**Cost (E1, E5).** Mean change in worst-of-3 tokens against English:

| method | Δ tokens [95% CI] |
|---|---:|
| schema only | −0.4% [−0.8, −0.2] |
| filler drop only | −5.2% [−6.6, −3.8] |
| codebook only | −4.2% [−5.9, −2.7] |
| crowzip, CJK symbols forced | −1.6% [−3.7, +0.3] |
| **crowzip** | **−9.8% [−11.7, −8.0]** |
| LLMLingua-2 (rate 0.5) | −49.8% [−51.1, −48.5] |
| JSON envelope | +113.5% [+101.7, +125.4] |
| gzip+base64 | +381.9% [+352.6, +411.6] |

On total tokens crowzip saves 11.7–12.8% on the target tokenizers and 12.6–13.2% on the held-out ones, so the choice transfers. Savings grow with length (20.7% on bus posts). Only 4% of 47 short CJK candidates cost one token in all three target tokenizers (mean worst case 2.64), against 81% of 37 short ASCII candidates (mean 1.19): the "one character, one token" premise holds for some vocabularies only.

![Ablation](figures/fig2_ablation.png)

**Fidelity (E2 pilot).** First 50 messages; decoder Qwen2.5-1.5B; judges Phi-3.5-mini and Llama-3.2-3B scoring meaning kept (1–5). Controls: original vs itself, original vs a random message. Phi passes both (4.92, 1.22); Llama gives random messages 3.00 and is treated as weak.

| condition (Phi judge) | mean [95% CI] | ≥ 4 |
|---|---:|---:|
| crowzip, deterministic decode | 4.50 [4.28, 4.70] | 84% |
| crowzip → LLM unzip | 4.20 [3.98, 4.41] | 80% |
| LLMLingua-2 (0.5) → LLM unzip | 3.64 [3.40, 3.88] | 54% |

Paired, crowzip beats LLMLingua-2 by +0.55 [0.29, 0.84] (23 wins, 5 losses, 21 ties; p = 0.0009); the Llama judge agrees in direction (+0.22 [0.10, 0.38], 9/0/41).

![Fidelity](figures/fig7_rate_fidelity.png)

**Payback (E4) and transport (E7).** The legend costs 187–207 tokens; savings are 3.0–3.6 tokens per message, so break-even is 55–63 messages per receiver without caching, more than one night's traffic per seat today. gzip+base64 is 137 bytes but 95 tokens per message (English: 103 bytes, 27 tokens): byte compression and context compression diverge.

## 5 Discussion and limitations

Measured in tokens, a modest lossless-in-spirit rewrite (−10%) keeps coordination content that a learned dropper removes, because task ids, paths and names are the payload. A min–max codebook spends no tokens on exotic scripts and transfers to unseen tokenizers. Limits: a small, single-project corpus dominated by commit subjects; a codebook written with the corpus in view; small local decoder and judges; no human checks; one seed. Planned: n ≥ 200 with a date split, all seat pairs as encoder/decoder, a three-model judge panel with 20 human checks, a rate sweep, the entropy gap, payback with prompt caching, human auditability, codebook self-play, and the central test (E10): personal versus generic unzip of the same message on the same seat, and router versus round-robin, scored on task success, tokens and euros.

**Transport, not only text.** Cheaper words do not help if the bus wastes time. We rebuilt the bus with mechanisms that hardware, robot middleware and IoT already rely on: interrupts instead of polling, CAN-style claim arbitration, leases with heartbeats (Kubernetes, ROS 2 liveliness), an MQTT-style last will, retained versioned state, at-least-once delivery with dedup, a 280-character DMA rule and a quiet-hours pager. Measured: wake-up after a post fell from a one-hour poll to 27 s (three probes). Replaying the real log, 39% of lines broke the size rule and moving the excess behind links halves the bus bytes; 12 night-time pages become one digest. Simulated (20 tasks, 15-min claim lag): without a lock, 4 seats duplicate 20 task starts per night; with arbitration, none, and makespan falls from 592 to 320 min. Full tables in the report, §3.5.

**Data and code.** crowzip, raw CSVs and figure scripts are public in the project repository (`paper/thesis/`, `crowzip/`).

**References.** Delétang et al., ICLR 2024 · Du et al., 2023 · Finin et al., KQML, 1994 · FIPA-ACL · Hegazy, 2024 · Jiang et al., LLMLingua, EMNLP 2023 · Pan et al., LLMLingua-2, 2024 · Mackay, AACP, IETF draft · Chang et al., token-efficient agent communication, IETF draft · PAIRL · Shannon, 1948 · Zhang et al., 2025 · Zheng et al., Findings of EMNLP 2024 · RFC 7932 · RFC 8878 · Amdahl, AFIPS 1967 · Armstrong, KTH 2003 · MQTT 5.0, OASIS 2019 · ISO 11898-1 · ROS 2 QoS documentation · Kubernetes Leases documentation.
