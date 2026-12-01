"""Tokenizer-aware codebook.

For every concept c with candidate symbols S(c) (the canonical English form included) pick

    s*(c) = argmin_{s in S(c)}  max_{T in tokenizers} |T(" " + s)|

so a message m = c_1..c_n costs   cost(m) = sum_i min_{s in S(c_i)} max_T |T(s)|   (task T14 formula).
Symbols are scored with a leading space because crowzip separates symbols with spaces.
Ties go to the earlier candidate: canonical English first (readable, nothing to teach), then the
listed order (council.txt symbols are listed first). Symbols are unique across concepts.
"""
import json
from . import tok
from .concepts import KINDS, CONCEPTS, FIELDS


def symbol_cost(s, tokenizers):
    return {t: tok.count(" " + s, t) for t in tokenizers}


def build(tokenizers=tok.TARGETS):
    used = set(FIELDS)  # field characters keep their schema meaning
    book = []
    for group, table in (("kind", KINDS), ("concept", CONCEPTS)):
        for canon, forms, cands in table:
            scored = []
            for order, s in enumerate([canon] + cands):
                if s != canon and s in used:
                    continue
                c = symbol_cost(s, tokenizers)
                scored.append((max(c.values()), order, s, c))
            worst, _, best, costs = min(scored)
            if best != canon:
                used.add(best)
            book.append({
                "group": group, "concept": canon, "forms": forms, "symbol": best,
                "worst_cost": worst, "english_worst_cost": scored[0][0] if scored[0][2] == canon else None,
                "costs": costs, "candidates": {s: m for m, _, s, _ in scored},
            })
    return {"tokenizers": list(tokenizers), "entries": book}


def save(book, path):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(book, f, ensure_ascii=False, indent=1)


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def legend(book):
    """The text a receiver needs once (system prompt / onboarding): only entries that change text."""
    lines = ["crowzip codebook (symbol=meaning):"]
    lines.append(" ".join(f"{k}={v.rstrip(':')}" for k, v in FIELDS.items()))
    pairs = [f"{e['symbol']}={e['concept']}" for e in book["entries"] if e["symbol"] != e["concept"]]
    lines.append(" ".join(pairs))
    lines.append("filler words dropped; Tn=task n.")
    return "\n".join(lines)
