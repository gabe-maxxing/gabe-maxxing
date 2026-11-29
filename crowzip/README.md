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

BENCH_TABLE

Round-trip fidelity (first 50 messages; decode with Qwen2.5-1.5B-Instruct, judge with Llama-3.2-3B-Instruct, both local, €0):

FID_TABLE

What this says, plainly:

- **crowzip saves about 10% of tokens** on real brain messages (12% token-weighted, 21% on the long ntfy posts), the same in
  the three held-out tokenizers, and keeps the text human-readable.
- **Forcing CJK crow-code symbols does not help**: in the worst tokenizer most single CJK characters cost 2–3 tokens while the
  English word costs 1. The min-max search keeps only five council symbols (律 运 演 真 钱: door and page names, none of which occur in this corpus) and the long
  repo/URL aliases (`gabe-maxxing/gabe-maxxing` 8 tokens → `GM` 1) do most of the work.
- **gzip/base85 are 3–5× worse in tokens** even though the raw bytes shrink slightly: transport compression is not context compression.
- **LLMLingua-2 compresses far more** (50–66%) but drops names, paths and task ids; see the fidelity table for what that costs.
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
