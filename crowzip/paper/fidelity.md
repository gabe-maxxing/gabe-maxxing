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
