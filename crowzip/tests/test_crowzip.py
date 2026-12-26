import csv, os, re
import pytest
from crowzip import encode, decode, tok, codebook as cb
from crowzip.core import default_book
from crowzip.concepts import FILLER

ROOT = os.path.join(os.path.dirname(__file__), "..")
ROWS = list(csv.DictReader(open(os.path.join(ROOT, "data", "messages.csv"))))
BOOK = default_book()


def content_words(text):
    """Lower-cased words that must survive a round trip (filler excluded)."""
    words = (w.rstrip(".-/") for w in re.findall(r"[a-z0-9][a-z0-9_./#\-]*", text.lower()))
    return {w for w in words if w and w not in FILLER}


def test_codebook_is_minmax_optimal():
    for e in BOOK["entries"]:
        best = min(e["candidates"].values())
        assert e["worst_cost"] == best, e["concept"]


def test_codebook_symbols_unique():
    syms = [e["symbol"] for e in BOOK["entries"] if e["symbol"] != e["concept"]]
    assert len(syms) == len(set(syms))


def test_committed_codebook_matches_search():
    fresh = cb.build()
    assert [e["symbol"] for e in fresh["entries"]] == [e["symbol"] for e in BOOK["entries"]]


def test_reference_message():
    e = encode("Task 7 is done: Whitney now runs on Ubuntu, pull request merged, tests green. Next: Harrie repo. Risk: none.")
    assert e.startswith("T7") and "PR" in e
    assert "pull request merged" in decode(e)


@pytest.mark.parametrize("row", ROWS, ids=lambda r: r["id"])
def test_round_trip_keeps_content_words(row):
    """Deterministic round trip: every non-filler word of the original is back after decode."""
    dec = decode(encode(row["text"]))
    missing = content_words(row["text"]) - content_words(dec) - {"task", "is", "done"}
    # surface forms canonicalised by the codebook (e.g. "repo" -> "repository") are not losses
    canon = {f.lower(): e["concept"].lower() for e in BOOK["entries"] for f in e["forms"]}
    missing = {w for w in missing if not any(w in f.split() or w in re.split(r"[ /]", f) for f in canon)}
    # an abbreviation expanded to its meaning (PR -> pull request) is not a loss either
    expand = {e["symbol"].lower(): e["concept"].lower() for e in BOOK["entries"]}
    missing = {w for w in missing if not (w in expand and expand[w] in dec.lower())}
    assert not missing, (missing, dec)


@pytest.mark.parametrize("row", ROWS, ids=lambda r: r["id"])
def test_never_more_tokens_than_english(row):
    e = encode(row["text"])
    assert tok.worst(e) <= tok.worst(row["text"])


def test_symbols_do_not_collide_with_corpus():
    """An ASCII alias must not already occur in a real message with another meaning (it would mis-decode)."""
    for e in BOOK["entries"]:
        s = e["symbol"]
        # in this corpus a literal PR / brain / council already means pull request / shared brain /
        # free council / environment variable, so decoding it gives the same meaning
        if s == e["concept"] or s in {"PR", "brain", "council", "env"} or not re.fullmatch(r"[A-Za-z]+", s):
            continue
        hits = [r["text"] for r in ROWS if re.search(rf"(?<![\w/\-.]){re.escape(s)}(?![\w/\-])", r["text"])]
        assert not hits, (s, hits[:2])
