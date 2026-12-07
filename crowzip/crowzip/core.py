"""crowzip encode / decode.

encode = (a) schema: brain kind + task id first, (b) tokenizer-aware codebook, (c) drop filler words.
decode = deterministic expansion back to terse English (an LLM can then "unzip personally").
Each stage can be switched off for ablations.
"""
import os
import re
from .concepts import FIELDS, FILLER
from . import codebook as cb

HERE = os.path.dirname(__file__)
DEFAULT_BOOK = os.path.join(HERE, "codebook.json")

# word boundary that also refuses to cut through paths, slugs and URLs
L = r"(?<![\w/\-.])"
R = r"(?![\w/\-])"
_book_cache = {}


def default_book():
    if "default" not in _book_cache:
        if os.path.exists(DEFAULT_BOOK):
            _book_cache["default"] = cb.load(DEFAULT_BOOK)
        else:
            _book_cache["default"] = cb.build()
    return _book_cache["default"]


def _is_word(s):
    return bool(re.fullmatch(r"[\w./\-]+", s, flags=re.ASCII))


def _compile(book):
    key = id(book)
    if key in _book_cache:
        return _book_cache[key]
    rewrites = []  # (surface form, symbol)
    kinds = {}
    for e in book["entries"]:
        if e["symbol"] == e["concept"]:
            continue
        for f in e["forms"]:
            (kinds if e["group"] == "kind" else {}).setdefault(f, e["symbol"])
            if e["group"] == "concept":
                rewrites.append((f, e["symbol"]))
    rewrites.sort(key=lambda x: -len(x[0]))
    pat = re.compile(L + "(" + "|".join(re.escape(f) for f, _ in rewrites) + ")" + R, re.I) if rewrites else None
    lut = {f.lower(): s for f, s in rewrites}
    expand = {}
    for e in book["entries"]:
        if e["symbol"] != e["concept"]:
            expand[e["symbol"]] = e["concept"]
    for k, v in FIELDS.items():
        expand.setdefault(k, v)
    syms = sorted(expand, key=len, reverse=True)
    dpat = re.compile("|".join((L + re.escape(s) + R) if _is_word(s) else re.escape(s) for s in syms))
    out = (pat, lut, kinds, dpat, expand)
    _book_cache[key] = out
    return out


_KIND_RE = re.compile(r"^\s*(DONE|BLOCKED|CLAIM|REVIEW|DUMP|STEER)\b[\s:·\-]*", re.I)
_TASK_RE = re.compile(r"\b[Tt]ask\s+#?(\d+)\b")
# filler: never inside paths, never list markers like "(a)"
_FILLER_RE = re.compile(r"(?<![\w/\-.(])(" + "|".join(sorted(FILLER, key=len, reverse=True)) + r")(?![\w/\-)'’])", re.I)


def encode(text, book=None, schema=True, codebook=True, filler=True):
    book = book or default_book()
    pat, lut, kinds, _, _ = _compile(book)
    s = text.strip()
    head = ""
    if schema:
        s = _TASK_RE.sub(lambda m: "T" + m.group(1), s)
        m = _KIND_RE.match(s)
        if m:
            k = m.group(1).upper()
            head = (kinds.get(k, k) if codebook else k) + " "
            s = s[m.end():]
        s = re.sub(r"\s*·\s*", " ", s)  # separators carry no meaning once the schema is fixed
    if codebook and pat is not None:
        s = pat.sub(lambda m: lut[m.group(1).lower()], s)
    if filler:
        s = _FILLER_RE.sub("", s)
    s = head + s
    s = re.sub(r"[ \t]+", " ", s)
    s = re.sub(r" ([,.;:)])", r"\1", s)
    s = re.sub(r"\( ", "(", s)
    s = re.sub(r"(^|\s)[,;:](?=\s|$)", r"\1", s)
    return re.sub(r"\s{2,}", " ", s).strip()


def decode(text, book=None):
    """Deterministic unzip: symbols back to canonical English. Filler is not restored."""
    book = book or default_book()
    _, _, _, dpat, expand = _compile(book)
    def rep(m):
        sym = m.group(0)
        return expand[sym] if _is_word(sym) else " " + expand[sym] + " "
    out = dpat.sub(rep, text)
    out = re.sub(r"[ \t]+", " ", out)
    return re.sub(r" ([,.;:)])", r"\1", out).strip()
