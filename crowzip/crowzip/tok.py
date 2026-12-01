"""Tokenizer registry. Every count in crowzip goes through here, so numbers are measured, never estimated."""
from functools import lru_cache

# The three tokenizers the codebook is optimised against (task T14):
TARGETS = ["o200k", "cl100k", "qwen2.5"]
# Extra tokenizers used only for benchmarking (held out from the codebook search).
BENCH = TARGETS + ["deepseek-v3", "llama-3.2", "gemma-2"]

_HF = {
    "qwen2.5": "Qwen/Qwen2.5-7B-Instruct",
    "deepseek-v3": "deepseek-ai/DeepSeek-V3",
    "llama-3.2": "unsloth/Llama-3.2-1B-Instruct",  # ungated mirror of meta-llama tokenizer
    "gemma-2": "unsloth/gemma-2-2b-it",            # ungated mirror of google tokenizer
}


@lru_cache(maxsize=None)
def get(name):
    """Return a function str -> int (number of tokens, no special/BOS tokens)."""
    if name in ("o200k", "cl100k"):
        import tiktoken
        enc = tiktoken.get_encoding(name + "_base")
        return lambda s: len(enc.encode(s, disallowed_special=()))
    from huggingface_hub import hf_hub_download
    from tokenizers import Tokenizer
    tk = Tokenizer.from_file(hf_hub_download(_HF[name], "tokenizer.json"))
    return lambda s: len(tk.encode(s, add_special_tokens=False).ids)


def count(text, name):
    return get(name)(text)


def worst(text, names=TARGETS):
    return max(get(n)(text) for n in names)
