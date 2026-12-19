"""Token benchmark (T14 step 3; paper E1, E4, E5). Every number is counted, nothing is estimated.

Writes paper/tokens.csv (raw: message x method x tokenizer) and paper/tokens.md (tables).
"""
import base64, csv, gzip, json, os, random, re, sys, zlib
from statistics import mean
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from crowzip import tok, codebook as cb
from crowzip.core import encode, default_book, _KIND_RE, _TASK_RE
from crowzip.concepts import KINDS, CONCEPTS

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SEED = 1729
rows = list(csv.DictReader(open(os.path.join(ROOT, "data", "messages.csv"))))
lingua = {}
lp = os.path.join(ROOT, "data", "llmlingua2.csv")
if os.path.exists(lp):
    for r in csv.DictReader(open(lp)):
        lingua[(r["id"], r["rate"])] = r["text"]

BOOK = default_book()


def cjk_book():
    """Script-swap ablation: always take the first CJK candidate (council style), ignoring cost."""
    b = json.loads(json.dumps(BOOK))
    used = set()
    for e, (canon, forms, cands) in zip(b["entries"], KINDS + CONCEPTS):
        c = next((s for s in cands if re.search(r"[　-鿿]", s) and s not in used), canon)
        used.add(c)
        e["symbol"] = c
    return b


CJK = cjk_book()


def as_json(t):
    m = _KIND_RE.match(t)
    kind = m.group(1).upper() if m else None
    rest = t[m.end():] if m else t
    task = _TASK_RE.search(rest) or re.search(r"\bT\d+\b", rest)
    return json.dumps({"kind": kind, "task": task.group(0) if task else None, "text": rest}, ensure_ascii=False)


METHODS = {
    "English (original)": lambda r: r["text"],
    "JSON envelope": lambda r: as_json(r["text"]),
    "filler drop only": lambda r: encode(r["text"], schema=False, codebook=False, filler=True),
    "schema only": lambda r: encode(r["text"], schema=True, codebook=False, filler=False),
    "codebook only": lambda r: encode(r["text"], schema=False, codebook=True, filler=False),
    "crowzip, CJK symbols forced": lambda r: encode(r["text"], book=CJK),
    "crowzip": lambda r: encode(r["text"]),
    "LLMLingua-2 (rate 0.5)": lambda r: lingua.get((r["id"], "0.5")),
    "LLMLingua-2 (rate 0.33)": lambda r: lingua.get((r["id"], "0.33")),
    "gzip+base64": lambda r: base64.b64encode(gzip.compress(r["text"].encode(), mtime=0)).decode(),
    "zlib+base85": lambda r: base64.b85encode(zlib.compress(r["text"].encode(), 9)).decode(),
}


def boot_ci(xs, n=2000):
    rng = random.Random(SEED)
    ms = sorted(mean(rng.choices(xs, k=len(xs))) for _ in range(n))
    return ms[int(0.025 * n)], ms[int(0.975 * n)]


def main():
    raw = []
    tab = {}
    for name, fn in METHODS.items():
        outs = [fn(r) for r in rows]
        if any(o is None for o in outs):
            print("skip", name, "(not available)", file=sys.stderr)
            continue
        per_tok = {t: [tok.count(o, t) for o in outs] for t in tok.BENCH}
        for r, o, k in zip(rows, outs, range(len(rows))):
            raw.append([r["id"], name, len(o)] + [per_tok[t][k] for t in tok.BENCH] + [o])
        tab[name] = per_tok
    with open(os.path.join(ROOT, "paper", "tokens.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["id", "method", "chars"] + tok.BENCH + ["text"])
        w.writerows(raw)

    en = tab["English (original)"]
    worst = lambda per: [max(per[t][k] for t in tok.TARGETS) for k in range(len(rows))]
    en_w = worst(en)
    L = []
    L.append(f"n = {len(rows)} real brain messages (data/messages.csv). Mean tokens per message; "
             f"codebook optimised on {', '.join(tok.TARGETS)}; {', '.join(tok.BENCH[3:])} are held out.\n")
    L.append("| method | " + " | ".join(tok.BENCH) + " | worst-of-3 | vs English (worst-of-3, 95% CI) |")
    L.append("|---|" + "---:|" * (len(tok.BENCH) + 2))
    for name, per in tab.items():
        w_ = worst(per)
        sav = [100 * (b - a) / b for a, b in zip(w_, en_w)]
        lo, hi = boot_ci(sav)
        cells = " | ".join(f"{mean(per[t]):.1f}" for t in tok.BENCH)
        d = "0 (baseline)" if name.startswith("English") else f"{-mean(sav):+.1f}% [{-hi:+.1f}, {-lo:+.1f}]"
        L.append(f"| {name} | {cells} | {mean(w_):.1f} | {d} |")

    # stratified by message source (commit subjects are short and dominate n)
    L.append("\n### By message source (worst-of-3 tokens, mean)\n")
    L.append("| source | n | English | crowzip | saving | LLMLingua-2 (0.5) |")
    L.append("|---|---:|---:|---:|---:|---:|")
    cz_w = worst(tab["crowzip"])
    ll_w = worst(tab["LLMLingua-2 (rate 0.5)"]) if "LLMLingua-2 (rate 0.5)" in tab else None
    for src in sorted({r["source"] for r in rows}):
        ix = [k for k, r in enumerate(rows) if r["source"] == src]
        e_ = sum(en_w[k] for k in ix); c_ = sum(cz_w[k] for k in ix)
        ll = f"{mean(ll_w[k] for k in ix):.1f}" if ll_w else "n/a"
        L.append(f"| {src} | {len(ix)} | {e_/len(ix):.1f} | {c_/len(ix):.1f} | {100*(c_-e_)/e_:+.1f}% | {ll} |")
    e_, c_ = sum(en_w), sum(cz_w)
    L.append(f"| all (token-weighted) | {len(rows)} | {e_/len(rows):.1f} | {c_/len(rows):.1f} | {100*(c_-e_)/e_:+.1f}% | |")

    # transport vs context (E7, bytes part only)
    L.append("\n### Transport bytes vs context tokens (E7, partial)\n")
    L.append("Bytes = UTF-8 bytes on the wire (what ntfy carries); tokens = what the receiving model pays.\n")
    L.append("| method | mean bytes | mean worst-of-3 tokens |")
    L.append("|---|---:|---:|")
    by_method = {}
    for rr in raw:
        by_method.setdefault(rr[1], []).append(len(rr[-1].encode()))
    for name, per in tab.items():
        L.append(f"| {name} | {mean(by_method[name]):.1f} | {mean(worst(per)):.1f} |")
    gz = [len(gzip.compress(r["text"].encode(), mtime=0)) for r in rows]
    L.append(f"| gzip, raw binary (not valid text, cannot be tokenized as sent) | {mean(gz):.1f} | n/a |")

    # amortization (E4)
    leg = cb.legend(BOOK)
    L.append("\n### Codebook amortization (E4)\n")
    L.append("The legend a receiver needs once (`crowzip codebook`). Break-even N = legend tokens / mean tokens saved per message.\n")
    L.append("| tokenizer | legend tokens | saved per message | break-even N |")
    L.append("|---|---:|---:|---:|")
    cz = tab["crowzip"]
    for t in tok.BENCH:
        c = tok.count(leg, t)
        saved = mean(en[t]) - mean(cz[t])
        be = f"{c / saved:.0f}" if saved > 0 else "never"
        L.append(f"| {t} | {c} | {saved:.1f} | {be} |")

    # reference message from council/tokbench.py
    ref_en = "Task 7 is done: Whitney now runs on Ubuntu, pull request merged, tests green. Next: Harrie repo. Risk: none."
    ref_crow = "好 T7 惠→Ubuntu|PR合 CI绿\n下 T6 哈\n疑 无"
    ref_cz = encode(ref_en)
    L.append("\n### Reference message (council/tokbench.py)\n")
    L.append("| form | text | " + " | ".join(tok.BENCH) + " |")
    L.append("|---|---|" + "---:|" * len(tok.BENCH))
    for k, v in (("English", ref_en), ("hand-written crow code", ref_crow), ("crowzip", ref_cz)):
        L.append(f"| {k} | `{v.replace(chr(10), ' / ')}` | " + " | ".join(str(tok.count(v, t)) for t in tok.BENCH) + " |")
    md = "\n".join(L) + "\n"
    open(os.path.join(ROOT, "paper", "tokens.md"), "w").write(md)
    print(md)


if __name__ == "__main__":
    main()
