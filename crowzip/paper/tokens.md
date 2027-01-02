n = 96 real brain messages (data/messages.csv). Mean tokens per message; codebook optimised on o200k, cl100k, qwen2.5; deepseek-v3, llama-3.2, gemma-2 are held out.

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

### By message source (worst-of-3 tokens, mean)

| source | n | English | crowzip | saving | LLMLingua-2 (0.5) |
|---|---:|---:|---:|---:|---:|
| brain-inbox | 1 | 27.0 | 23.0 | -14.8% | 14.0 |
| commit-msg | 70 | 12.8 | 11.7 | -8.5% | 6.3 |
| ntfy-brain | 11 | 91.5 | 72.6 | -20.7% | 50.9 |
| steer-line | 14 | 49.6 | 47.2 | -4.9% | 27.4 |
| all (token-weighted) | 96 | 27.4 | 24.0 | -12.3% | |

### Transport bytes vs context tokens (E7, partial)

Bytes = UTF-8 bytes on the wire (what ntfy carries); tokens = what the receiving model pays.

| method | mean bytes | mean worst-of-3 tokens |
|---|---:|---:|
| English (original) | 102.7 | 27.4 |
| JSON envelope | 142.7 | 43.2 |
| filler drop only | 98.9 | 26.3 |
| schema only | 102.2 | 27.2 |
| codebook only | 94.2 | 25.2 |
| crowzip, CJK symbols forced | 90.4 | 26.1 |
| crowzip | 89.8 | 24.0 |
| LLMLingua-2 (rate 0.5) | 58.3 | 14.6 |
| LLMLingua-2 (rate 0.33) | 37.5 | 9.8 |
| gzip+base64 | 137.4 | 95.4 |
| zlib+base85 | 112.9 | 87.9 |
| gzip, raw binary (not valid text, cannot be tokenized as sent) | 102.1 | n/a |

### Codebook amortization (E4)

The legend a receiver needs once (`crowzip codebook`). Break-even N = legend tokens / mean tokens saved per message.

| tokenizer | legend tokens | saved per message | break-even N |
|---|---:|---:|---:|
| o200k | 187 | 3.0 | 63 |
| cl100k | 201 | 3.4 | 60 |
| qwen2.5 | 201 | 3.4 | 60 |
| deepseek-v3 | 207 | 3.6 | 58 |
| llama-3.2 | 195 | 3.4 | 58 |
| gemma-2 | 188 | 3.4 | 55 |

### Reference message (council/tokbench.py)

| form | text | o200k | cl100k | qwen2.5 | deepseek-v3 | llama-3.2 | gemma-2 |
|---|---|---:|---:|---:|---:|---:|---:|
| English | `Task 7 is done: Whitney now runs on Ubuntu, pull request merged, tests green. Next: Harrie repo. Risk: none.` | 29 | 29 | 29 | 29 | 29 | 29 |
| hand-written crow code | `好 T7 惠→Ubuntu|PR合 CI绿 / 下 T6 哈 / 疑 无` | 19 | 27 | 24 | 23 | 21 | 20 |
| crowzip | `T7 done: Whitney runs on Ubuntu, PR merged, ✓. Next: Harrie repo. Risk: none.` | 24 | 24 | 24 | 24 | 24 | 24 |
