# crowzip

**Tokenizer-aware compressor for agent-to-agent messages: human language → crow code.**
MIT · part of the Corvus shared brain (task T14) · every number below is measured by a script in `bench/`.

```
$ crowzip encode "Task 7 is done: Whitney now runs on Ubuntu, pull request merged, tests green. Next: Harrie repo. Risk: none."
T7 done: Whitney runs on Ubuntu, PR merged, ✓. Next: Harrie repo. Risk: none.

$ crowzip decode "T7 done: Whitney runs on Ubuntu, PR merged, ✓. Next: Harrie repo. Risk: none."
T7 done: Whitney runs on Ubuntu, pull request merged, tests pass. Next: Harrie repo. Risk: none.
```

## The idea

Agents pay per token, and every model has a different tokenizer. A symbol that is one token for GPT-4o can be three for
GPT-4 or Qwen. crowzip therefore picks, for every concept, the symbol whose cost is lowest **in the worst of the target tokenizers**:

    cost(m) = Σ_i  min_{s ∈ S(c_i)}  max_{T ∈ tokenizers} |T(s)|

- `S(c)` = candidate symbols for concept `c`: the plain English form itself, the crow-code symbol from
  `council/council.txt` (鸦码: 魔 指 码 盖 好 急 …), ASCII abbreviations, other CJK characters and arrows.
- Target tokenizers: `o200k_base` (GPT-4o family), `cl100k_base` (GPT-4 / 3.5), Qwen2.5 (open, via HF `tokenizers`).
  DeepSeek-V3, Llama-3.2 and Gemma-2 are **held out** and only used to test whether the choice generalises.
- Ties go to plain English (nothing to teach the receiver), then to the council symbol.

Encoding = (a) **schema**: brain kind (CLAIM / DONE / BLOCKED / REVIEW / DUMP / STEER) and task id first, crow-code fields
知 想 议 码 问 疑 文 kept; (b) **codebook** substitution with the min-max symbols; (c) **filler drop** (articles, copulas,
"now", "just" …; negations and numbers are never dropped). Decoding is a deterministic expansion back to terse English;
a receiving model can then unzip it further in its own style.

## Install / use

```
pip install -e .            # tiktoken, tokenizers, huggingface_hub
crowzip encode "<text>"     # or pipe on stdin
crowzip decode "<crowzip>"
crowzip codebook            # the legend a receiver needs once
crowzip codebook --rebuild  # re-run the min-max search over the tokenizers
crowzip count "<text>"      # tokens in all six tokenizers
python -m pytest -q tests   # round-trip + optimality tests on all 96 real messages
```

## Benchmark

Corpus: `data/messages.csv`, **96 real messages** from the Corvus brain: 11 ntfy brain posts, 14 STEER lines, 1 inbox
line, 70 agent commit subjects (URLs replaced by `<url>`). Mean tokens per message:

| method | o200k | cl100k | qwen2.5 | deepseek-v3 | llama-3.2 | gemma-2 | worst-of-3 | vs English (worst-of-3, 95% CI) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| English (original) | 25.4 | 26.1 | 27.2 | 27.2 | 26.1 | 27.3 | 27.4 | 0 (baseline) |
| JSON envelope | 41.0 | 41.7 | 43.1 | 42.8 | 41.6 | 43.1 | 43.2 | +113.5% [+102.5, +125.0] |
| filler drop only | 24.4 | 25.1 | 26.2 | 26.2 | 25.1 | 26.3 | 26.3 | -5.2% [-6.7, -3.8] |
| schema only | 25.3 | 26.0 | 27.1 | 27.0 | 25.9 | 27.1 | 27.2 | -0.4% [-0.8, -0.2] |
| codebook only | 23.6 | 24.0 | 25.1 | 24.8 | 23.9 | 25.0 | 25.2 | -4.2% [-5.9, -2.7] |
| crowzip, CJK symbols forced | 23.4 | 25.1 | 25.9 | 24.8 | 23.7 | 24.6 | 26.1 | -1.6% [-3.6, +0.3] |
| crowzip | 22.5 | 22.8 | 23.9 | 23.6 | 22.7 | 23.8 | 24.0 | -9.8% [-11.7, -8.1] |
| LLMLingua-2 (rate 0.5) | 13.1 | 13.6 | 14.5 | 14.2 | 13.6 | 13.6 | 14.6 | -49.8% [-51.1, -48.5] |
| LLMLingua-2 (rate 0.33) | 8.7 | 9.0 | 9.7 | 9.6 | 9.0 | 9.0 | 9.8 | -65.9% [-67.5, -64.5] |
| gzip+base64 | 89.6 | 93.6 | 95.4 | 92.6 | 93.4 | 87.7 | 95.4 | +381.9% [+352.6, +410.9] |
| zlib+base85 | 83.9 | 86.1 | 87.8 | 86.0 | 85.9 | 85.9 | 87.9 | +331.2% [+306.5, +356.8] |

Round-trip fidelity (first 50 messages: all 26 brain posts + 24 commit subjects). Decoder Qwen2.5-1.5B-Instruct; two judges
from other model families score meaning kept 1–5; all local on CPU, €0. The controls test the judges: Llama-3.2-3B fails the
random-message control (gives it 3.0), Phi-3.5-mini passes it (1.22), so Phi is the judge to trust.

| judge | condition | n | mean score (1–5) [95% CI] | share ≥ 4 | unparseable |
|---|---|---:|---:|---:|---:|
| Llama-3.2-3B-Instruct | control: A vs A | 50 | 4.98 [4.94, 5.00] | 100% | 0 |
| Llama-3.2-3B-Instruct | control: A vs random other message | 50 | 3.00 [2.72, 3.28] | 48% | 0 |
| Llama-3.2-3B-Instruct | crowzip, deterministic decode (no LLM) | 50 | 4.32 [4.20, 4.46] | 100% | 0 |
| Llama-3.2-3B-Instruct | crowzip → Qwen2.5-1.5B unzip | 50 | 4.06 [4.00, 4.14] | 100% | 0 |
| Llama-3.2-3B-Instruct | LLMLingua-2 (0.5) → Qwen2.5-1.5B unzip | 50 | 3.84 [3.70, 3.96] | 88% | 0 |
| Phi-3.5-mini-instruct | control: A vs A | 50 | 4.92 [4.76, 5.00] | 98% | 0 |
| Phi-3.5-mini-instruct | control: A vs random other message | 49 | 1.22 [1.10, 1.37] | 0% | 1 |
| Phi-3.5-mini-instruct | crowzip, deterministic decode (no LLM) | 50 | 4.50 [4.28, 4.70] | 84% | 0 |
| Phi-3.5-mini-instruct | crowzip → Qwen2.5-1.5B unzip | 49 | 4.20 [3.98, 4.41] | 80% | 1 |
| Phi-3.5-mini-instruct | LLMLingua-2 (0.5) → Qwen2.5-1.5B unzip | 50 | 3.64 [3.40, 3.88] | 54% | 0 |

What this says, plainly:

- **crowzip saves about 10% of tokens** on real brain messages (12% token-weighted, 21% on the long ntfy posts), the same in
  the three held-out tokenizers, and keeps the text human-readable.
- **Forcing CJK crow-code symbols does not help**: in the worst tokenizer most single CJK characters cost 2–3 tokens while the
  English word costs 1. The min-max search keeps only five council symbols (律 运 演 真 钱: door and page names, none of which occur in this corpus) and the long
  repo/URL aliases (`gabe-maxxing/gabe-maxxing` 8 tokens → `GM` 1) do most of the work.
- **gzip/base64 and zlib/base85 cost 3.2–3.5× the tokens of plain English** even though the raw bytes shrink slightly: transport compression is not context compression.
- **LLMLingua-2 compresses far more** (50–66%) but drops names, paths and task ids. Under the Phi judge, 54% of its unzips keep
  the meaning (score ≥ 4) against 80% for crowzip unzips and 84% for crowzip's deterministic decode. Per message crowzip
  wins 23, loses 6, ties 21. crowzip buys fidelity, not ratio.
- T14 target "meaning kept ≥ 4/5": crowzip meets it on 80–84% of messages under the stricter judge (100% under the lenient
  one), not on all of them. The weak spot is the 1.5B decoder leaving aliases like `GM` unexpanded.
- The codebook legend costs ~190–210 tokens, so with these savings it pays for itself after **~55–63 messages** per receiver
  (less with prompt caching, not measured yet).

Full tables, ablations, per-source numbers and honest gaps: [`paper/results.md`](paper/results.md). Raw data: `paper/*.csv`.

## Reproduce

```
python bench/make_llmlingua.py       # needs: pip install llmlingua (pulls torch, CPU is fine)
python bench/bench.py                # token tables -> paper/tokens.md + tokens.csv
CROWZIP_MODELS=/path/to/gguf python bench/fidelity.py   # needs llama-cpp-python + the two GGUF files below
python bench/fidelity_report.py && python bench/report.py
```
GGUF files: `Qwen/Qwen2.5-1.5B-Instruct-GGUF/qwen2.5-1.5b-instruct-q4_k_m.gguf`,
`bartowski/Llama-3.2-3B-Instruct-GGUF/Llama-3.2-3B-Instruct-Q4_K_M.gguf`.

## Prior art (credit where due)

crowzip is a small twist on a lot of earlier work:

- **LLMLingua** (Jiang et al., Microsoft, EMNLP 2023) and **LLMLingua-2** (Pan et al., 2024): learned prompt compression by
  dropping low-information tokens. We benchmark against LLMLingua-2 directly. https://github.com/microsoft/LLMLingua
- **GibberLink** (2025): two voice agents that switch to a data-over-sound protocol (ggwave) once they recognise each other —
  compression of the *channel*, not of the context.
- IETF Internet-Drafts on agent messaging: **AACP** ([draft-mackay-aacp](https://datatracker.ietf.org/doc/draft-mackay-aacp/))
  and **token-efficient agent communication** ([draft-chang-agent-token-efficient](https://www.ietf.org/archive/id/draft-chang-agent-token-efficient-00.html)).
- **PAIRL** ([github.com/dwehrmann/pairl](https://github.com/dwehrmann/pairl)): a compact language for agent-to-agent messages.
- **"Caveman" prompts**: the folk technique of writing to models in telegraphic English; our filler-drop stage is exactly that.
- **KQML** (DARPA Knowledge Sharing Effort, 1990s) and **FIPA-ACL**: typed performatives (inform, request, …) for agent
  messages; our schema stage (CLAIM / DONE / BLOCKED …) is the same idea.

Our only addition is choosing the codebook **per tokenizer, by min-max cost** over a set of models, and measuring honestly
what that buys.
