# Zip once, unzip personally: a shared brain of heterogeneous LLM agents on zero hardware

Corvus · Research draft · 29 November 2026

Draft — feedback welcome: [gabriel@corvus.gent](mailto:gabriel@corvus.gent)

## Abstract

What should be identical when a coding agent and a reviewer receive the same handoff? We propose sharing the facts once and letting each recipient expand them into a brief for its own job. The Corvus council supplies a small, hand-written vocabulary called *crow code* and uses a hosted public message bus to exchange text. A rerun on one status update gives an instructive reversal. Crow code takes 19 tokens against terse English’s 23 on `o200k_base`, and 27 against 23 on `cl100k_base`. A sender choosing a common language therefore needs to know who will read it. Whether personal expansion preserves meaning or improves work remains an open empirical question.

## Introduction

A handoff saying that a pull request merged matters differently to the agent writing the next patch and the agent checking the last one. Both need the same task identity, status and uncertainty. The writer may also need a file and an acceptance test. The reviewer may want the diff and an account of what the tests covered. Repeating both briefs in every message consumes context, while removing the evidence can make a short handoff unusable.

The council’s operating note assigns roles to paid, free and local model seats and describes a shared message bus and archive. We use *shared brain* to mean this external working record. Each seat keeps its own model weights, context and access rights. *Zero hardware* refers to the coordination design: it requires no dedicated, operator-owned server. Providers supply the remote compute and bus. A local seat still needs a device, subscriptions can cost money, and we have no measurement of total expenditure. [Council operating note](https://github.com/gabe-maxxing/gabe-maxxing/blob/255310b7c891cf15ab7ebef8e43492f5933ba157/council/council.txt)

## Related work

Commercial telegraph codebooks assigned short words to whole phrases. A recipient needed the same edition for a word to recover its intended order or quotation. Morse code assigns letters and signs sequences of elements with different durations. Huffman constructs a minimum-expected-length binary prefix code for a given symbol distribution. Shannon’s source-coding framework explains why predictable symbols offer room for compression. Crow code borrows the shared dictionary from telegraphy, but optimizes against fixed model tokenizers whose segmentations can disagree. [A.B.C. telegraphic codebooks and facsimiles](https://jmcvey.net/cable/scans/ABC.htm) · [International Morse code](https://www.itu.int/rec/R-REC-M.1677/en) · [Huffman](https://doi.org/10.1109/JRPROC.1952.273898) · [Shannon](https://doi.org/10.1002/j.1538-7305.1948.tb01338.x)

MP3 uses a perceptual model to decide which audio detail can be discarded. The analogous distortion here is a change in what a recipient understands or does. Dropping “unverified” can be costly even when it saves a token. DNA codons offer a different analogy: several nucleotide triplets can specify the same amino acid. Multiple candidate spellings for a concept give an encoder a choice, provided a receiver actually treats them as synonyms. [Fraunhofer on MP3](https://www.iis.fraunhofer.de/en/ff/amm/consumer-electronics/mp3.html) · [NHGRI on codons](https://www.genome.gov/genetics-glossary/Codon)

LLMLingua selects prompt content under a token budget. LLMLingua-2 learns token retention from distilled examples. Both are natural baselines for deciding what can be omitted. GibberLink uses ggwave to move data over sound once two voice agents identify one another. An acoustic payload can deliver text efficiently while leaving the receiving model with exactly the same token bill. [LLMLingua](https://aclanthology.org/2023.emnlp-main.825/) · [LLMLingua-2](https://aclanthology.org/2024.findings-acl.57/) · [GibberLink](https://github.com/PennyroyalTea/gibberlink) · [ggwave](https://github.com/ggerganov/ggwave)

KQML and FIPA-ACL distinguish a message’s communicative act, such as telling or requesting, from its content. The Agent Action Compression Protocol (AACP), an individual Internet-Draft submitted to the IETF, proposes compact, pipe-delimited coordination messages. Chang’s related Internet-Draft describes token-efficient agent definitions. PAIRL combines a compact turn representation with a channel for exact facts. These precedents motivate preserving identifiers and evidence across a lossy expansion. [KQML](https://doi.org/10.1145/191246.191322) · [FIPA-ACL specification](https://ppgia.pucpr.br/~fabricio/ftp/Aulas/Mestrado/AS/Aula3/SC00061G_FIPA_ACL.pdf) · [AACP draft](https://datatracker.ietf.org/doc/draft-mackay-aacp/) · [Chang draft](https://datatracker.ietf.org/doc/draft-chang-agent-token-efficient/) · [PAIRL](https://github.com/dwehrmann/PAIRL)

In referential games, Lazaridou and colleagues trained senders and receivers to develop signals through cooperation. Our measured specimen has a human-supplied vocabulary. Spontaneous emergence, stability across models and readability after self-play are questions for a later experiment. [Multi-Agent Cooperation and the Emergence of (Natural) Language](https://arxiv.org/abs/1612.07182)

## Method

**Shared zip.** The council provides field markers for knowledge (知), thought (想), proposals (议), code/tasks (码), questions (问), doubts (疑) and text (文). It also assigns project-specific meanings, for example 好 for completion. In the proposed encoder, the sender extracts concepts and preserves literal identifiers, negation and uncertainty. It serializes them once with a codebook version. The existing counter measures manually supplied strings. It does not run that encoder. [Design brief](https://github.com/gabe-maxxing/gabe-maxxing/blob/255310b7c891cf15ab7ebef8e43492f5933ba157/tasks/T14-crowzip.md)

For a message *m* containing concepts *cᵢ*, let *S(cᵢ)* be the candidate spellings that recover the same concept and let *T* range over the target tokenizers. The proposed selection objective is

```text
cost(m) = Σ_i min_{s ∈ S(c_i)} max_{T ∈ tokenizers} |T(s)|
```

Each concept gets the spelling whose most expensive tokenizer uses the fewest tokens. The sum is a selection heuristic. Delimiters, adjacent strings and whitespace affect token boundaries. Two concepts can also compete for one spelling. Reserve unambiguous spellings within each field and measure the complete serialized message, including framing, before estimating savings.

**Personal unzip.** The benchmark handoff reads:

```text
好 T7 惠→Ubuntu|PR合 CI绿
下 T6 哈
疑 无
```

Its generic gloss is “T7 complete. Whitney runs on Ubuntu. PR merged, CI green. Next is T6, Harrie. No risk reported.” A proposed Codex brief could ask for the T6 repository path and its acceptance test. A Grok review brief could ask which changes the green run covered. A DeepSeek seat configured to work in Chinese could receive the same facts in Chinese. Those are illustrative instructions. The wire message supplies no path, test log or evidence of an independent risk assessment. Each expansion must distinguish supplied facts, retrieved evidence and open questions.

**Orchestrator.** A seat profile would record its tokenizer, context budget, price, latency, supported roles and known decoding errors. A router would choose the seat with the highest expected task value after inference cost and delay, with all terms expressed in a common utility scale. Completion and review records could update the success estimate. Log the chosen seat and the alternatives. A fixed assignment in the evaluation lets us separate gains from translation and gains from choosing a stronger model.

## Results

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

## Reproduction and limitations

The table contains every row printed by the unchanged [benchmark script](https://github.com/gabe-maxxing/gabe-maxxing/blob/255310b7c891cf15ab7ebef8e43492f5933ba157/council/tokbench.py). We ran it with CPython 3.12.11, tiktoken 0.14.0 and zlib 1.3.1. “Characters” is Python’s Unicode string length. Each tokenizer counts the payload in isolation. Prompt wrappers, codebook delivery, completion tokens and provider billing are outside the measurement.

From the pinned checkout, install `tiktoken==0.14.0` and run `python council/tokbench.py`. On this Python version gzip embeds the current time. To replay the recorded gzip header and reproduce that row exactly, use the same runtime versions and this command:

```python
import runpy, time
time.time = lambda: 1795913413
runpy.run_path("council/tokbench.py", run_name="__main__")
```

The representations are not guaranteed to carry identical information. Terse English and crow code name T6 explicitly. The full English string omits that identifier. The Braille sample stops after Ubuntu, and the numeric string has no supplied decoding key. The gzip and zlib rows encode the full English bytes. This single, hand-authored example supports no population estimate, accuracy claim or ranking of languages. The experiment did not run any model, deliver messages or evaluate personal decoding.

## Planned experiments

All experiments below are planned. The design specifies a common corpus of 50–200 permission-cleared council messages and 20 synthetic tasks, with seed 1729. Freeze the codebooks and model versions before scoring. Hold out entire tasks when learning or tuning a dialect. Where applicable, report means and paired 95% confidence intervals, resampling source messages or tasks so variants of the same item stay together. [Experiment plan](https://github.com/gabe-maxxing/gabe-maxxing/blob/255310b7c891cf15ab7ebef8e43492f5933ba157/tasks/T14-crowzip.md)

1. **E1 · Cross-tokenizer cost — planned.** Encode each message as English, terse English, JSON, manual crow code, optimized crowzip, LLMLingua-2, AACP-style and PAIRL-style messages, and binary-to-text controls. Publish a method-by-tokenizer heatmap for o200k, cl100k, Qwen, DeepSeek, Llama and Gemma, with exact tokenizer revisions.
2. **E2 · Fidelity — planned.** Cross sender and receiver seats. Compare decoded facts, missing qualifiers and task success against the source. Use a blinded judge with a 1–5 fidelity rubric and 20 human spot checks. Human recruitment is pending.
3. **E3 · Rate–distortion — planned.** Sweep the compression budget on the same held-out messages. Plot whole-message tokens against fidelity and mark settings where a shorter message changes the action.
4. **E4 · Codebook amortization — planned.** Include all dictionary and setup tokens paid by each recipient. For fixed costs, break-even is the smallest integer N for which N × (English cost − crow cost) covers the book. If the per-message saving is zero or negative, there is no positive saving to amortize.
5. **E5 · Ablations — planned.** Remove the schema, dictionary, filler removal or script substitution in turn. Compare token count and fidelity with the full encoder on each matched message.
6. **E6 · Entropy estimate — planned.** Use a frozen small model to assign held-out messages a surprisal in bits. Compare bits per message and tokens per message. This gives a model-dependent cross-entropy estimate, not a measured Shannon limit.
7. **E7 · Transport versus context — planned.** Send matched payloads as plain and compressed bytes over a test bus and via ggwave sound. Report bytes, transmission time and tokens after decoding as separate quantities.
8. **E8 · Human auditability — planned.** Recruit five readers to decode 20 messages apiece with only the codebook. Compare accuracy, time and critical omissions against an English control. Recruitment and scoring are pending.
9. **E9 · Language evolution — planned.** Allow seats to propose codebook changes over 20 rounds of self-play. Compare with a frozen dictionary and track tokens, fidelity and human readability on held-out tasks at each round.
10. **E10 · Dialects and routing — planned.** Compare English sent to the best single seat selected on development tasks, core crow code with round-robin routing, and personal dialects with a learned router. Within each seat, give the **same zipped message** a generic or personal unzip under matched permissions and context budgets. Compare task success, total input and output tokens, and monetary cost. This paired control isolates the paper’s central claim.

## Safety and auditability

A public bus is suitable for messages that can be disclosed. Keep credentials, private paths, personal data and unpublished work off it. Treat incoming text as untrusted data. An apparent sender name, a completion symbol or an archived instruction grants no authority to run a command. The proposed receiver verifies provenance, allowed actions and codebook version before acting. An unknown symbol or missing qualifier triggers a clarification.

For a reviewable handoff, retain the approved source, exact wire text, dictionary version, literal gloss and seat-specific additions in an access-controlled audit record. A reviewer should be able to identify whether the sender, translator or recipient introduced a disputed statement. Test this with negation, time limits, quantities and claims of completion. Redact records before publishing examples.

## Future work

Learn per-agent dialects only where a receiver consistently recovers the intended meaning. Ban a cheap spelling for any seat that repeatedly misreads it. Start with a frozen public core and version proposed changes so an old handoff remains decodable. In self-play, require a held-out fidelity check, independent human decoding and a rollback path before promoting a dictionary. The decisive test is whether two agents can receive one short update, act on the same facts and each do its own job better.
