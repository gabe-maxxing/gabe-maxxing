"""Figures and statistics for the T17 report.

Every number comes from the measured crowzip data in ./data (copied from PR #13,
commit 9ea288c, see data/PROVENANCE.md) or from paper/personas/data.json (sourced).
Run:  python3 paper/thesis/figures.py   ->  figures/*.pdf, figures/*.png, stats.json
Bootstrap: 10,000 resamples over messages, seed 1729, percentile 95% CI.
"""
import csv, json, math, os, random, statistics as st
from collections import defaultdict
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.colors import TwoSlopeNorm, LinearSegmentedColormap

HERE = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(HERE, "data")
F = os.path.join(HERE, "figures")
os.makedirs(F, exist_ok=True)
SEED, B = 1729, 10000
TOKS = ["o200k", "cl100k", "qwen2.5", "deepseek-v3", "llama-3.2", "gemma-2"]
TARGETS = ["o200k", "cl100k", "qwen2.5"]  # codebook optimised on these; the other three are held out

# reference palette (dataviz skill, light mode)
BLUE, ORANGE, AQUA, YELLOW, MAGENTA, GREEN, VIOLET, RED = (
    "#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647")
INK, INK2, GRID = "#191919", "#666666", "#e6e6e6"
plt.rcParams.update({
    "font.family": "DejaVu Sans", "font.size": 9, "axes.edgecolor": INK2, "axes.labelcolor": INK,
    "xtick.color": INK2, "ytick.color": INK2, "axes.spines.top": False, "axes.spines.right": False,
    "axes.grid": True, "grid.color": GRID, "grid.linewidth": 0.6, "axes.axisbelow": True,
    "legend.frameon": False, "savefig.bbox": "tight", "savefig.dpi": 200,
})


def save(fig, name):
    for ext in ("pdf", "png"):
        fig.savefig(os.path.join(F, f"{name}.{ext}"))
    plt.close(fig)


def boot(xs, stat=st.mean, seed=SEED):
    rng = random.Random(seed)
    n = len(xs)
    vals = sorted(stat([xs[rng.randrange(n)] for _ in range(n)]) for _ in range(B))
    return vals[int(0.025 * B)], vals[int(0.975 * B) - 1]


# ---------- tokens ----------
rows = list(csv.DictReader(open(os.path.join(D, "tokens.csv"), encoding="utf-8")))
msgs = {r["id"]: r for r in csv.DictReader(open(os.path.join(D, "messages.csv"), encoding="utf-8"))}
tok = defaultdict(dict)  # method -> id -> {tokenizer: n, chars, bytes}
for r in rows:
    d = {t: int(r[t]) for t in TOKS}
    d["worst"] = max(d[t] for t in TARGETS)
    d["bytes"] = len(r["text"].encode("utf-8"))
    tok[r["method"]][r["id"]] = d
METHODS = list(dict.fromkeys(r["method"] for r in rows))
ids = sorted(tok["English (original)"], key=int)
EN = tok["English (original)"]
S = {"n_messages": len(ids), "sources": {}, "methods": {}}
for src in sorted({m["source"] for m in msgs.values()}):
    sid = [i for i in ids if msgs[i]["source"] == src]
    S["sources"][src] = {"n": len(sid), "english_worst_mean": st.mean(EN[i]["worst"] for i in sid),
                         "crowzip_worst_mean": st.mean(tok["crowzip"][i]["worst"] for i in sid)}
en_w = [EN[i]["worst"] for i in ids]
S["english_worst"] = {"mean": st.mean(en_w), "median": st.median(en_w), "min": min(en_w), "max": max(en_w)}
S["english_chars"] = {"mean": st.mean(len(msgs[i]["text"]) for i in ids), "median": st.median(len(msgs[i]["text"]) for i in ids)}
for m in METHODS:
    per = tok[m]
    pct = [100 * (per[i]["worst"] - EN[i]["worst"]) / EN[i]["worst"] for i in ids]
    lo, hi = boot(pct)
    S["methods"][m] = {
        **{t: st.mean(per[i][t] for i in ids) for t in TOKS},
        "worst": st.mean(per[i]["worst"] for i in ids),
        "bytes": st.mean(per[i]["bytes"] for i in ids),
        "pct_vs_en_worst": st.mean(pct), "ci": [lo, hi],
        "pct_vs_en_heldout": {t: 100 * (st.mean(per[i][t] for i in ids) / st.mean(EN[i][t] for i in ids) - 1)
                              for t in TOKS},
    }

# Fig 1: heatmap method x tokenizer, colour = % vs English in that tokenizer
order = [m for m in METHODS]
mat = [[S["methods"][m]["pct_vs_en_heldout"][t] for t in TOKS] for m in order]
fig, ax = plt.subplots(figsize=(7.2, 4.2))
cmap = LinearSegmentedColormap.from_list("div", [BLUE, "#f2f2f2", ORANGE])
im = ax.imshow(mat, cmap=cmap, norm=TwoSlopeNorm(vcenter=0, vmin=-70, vmax=150), aspect="auto")
ax.set_xticks(range(len(TOKS)), [t + ("\n(held out)" if t not in TARGETS else "") for t in TOKS])
ax.set_yticks(range(len(order)), order)
ax.grid(False)
for y, m in enumerate(order):
    for x, t in enumerate(TOKS):
        v = S["methods"][m][t]
        p = mat[y][x]
        ax.text(x, y, f"{v:.1f}", ha="center", va="center", fontsize=7.5,
                color="white" if abs(p) > 60 else INK)
cb = fig.colorbar(im, ax=ax, fraction=0.04, pad=0.02)
cb.set_label("% tokens vs English, same tokenizer (clipped at +150%)")
ax.set_title("E1 · mean tokens per message (n = 96), every method × tokenizer", loc="left", fontsize=10)
save(fig, "fig1_heatmap")

# Fig 2: ablation / method comparison with CI (worst-of-3)
comp = ["schema only", "filler drop only", "codebook only", "crowzip, CJK symbols forced", "crowzip",
        "LLMLingua-2 (rate 0.5)", "LLMLingua-2 (rate 0.33)"]
fig, ax = plt.subplots(figsize=(6.4, 3.0))
for y, m in enumerate(comp):
    v = S["methods"][m]["pct_vs_en_worst"]; lo, hi = S["methods"][m]["ci"]
    c = BLUE if "LLMLingua" not in m else VIOLET
    ax.barh(y, v, color=c, height=0.55)
    ax.errorbar(v, y, xerr=[[v - lo], [hi - v]], color=INK, capsize=3, lw=1)
    ax.text(min(lo, v) - 1.5, y, f"{v:+.1f}%", va="center", ha="right", fontsize=8, color=INK)
ax.axvline(0, color=INK2, lw=0.8)
ax.set_yticks(range(len(comp)), comp); ax.invert_yaxis()
ax.set_xlim(-80, 6)
ax.set_xlabel("% change in worst-of-3 tokens vs English (mean, 95% bootstrap CI, n = 96)")
ax.set_title("E5 · where the saving comes from (blue = crowzip stages, violet = LLMLingua-2)", loc="left", fontsize=10)
save(fig, "fig2_ablation")

# Fig 3: transport bytes vs context tokens (two panels, no dual axis)
tm = ["English (original)", "JSON envelope", "crowzip", "LLMLingua-2 (rate 0.5)", "gzip+base64", "zlib+base85"]
fig, axs = plt.subplots(1, 2, figsize=(7.2, 2.8), sharey=True)
for ax, key, lab in ((axs[0], "bytes", "UTF-8 bytes on the bus (mean)"), (axs[1], "worst", "worst-of-3 tokens in context (mean)")):
    for y, m in enumerate(tm):
        v = S["methods"][m][key]
        ax.barh(y, v, color=BLUE if key == "bytes" else AQUA, height=0.55)
        ax.text(v + 1.5, y, f"{v:.0f}", va="center", fontsize=8, color=INK)
    ax.set_xlabel(lab)
axs[0].set_yticks(range(len(tm)), tm); axs[0].invert_yaxis()
axs[0].set_title("E7 · transport compression is not context compression", loc="left", fontsize=10)
save(fig, "fig3_transport")

# ---------- codebook amortization ----------
cb = json.load(open(os.path.join(D, "codebook.json"), encoding="utf-8"))
LEGEND = {"o200k": 187, "cl100k": 201, "qwen2.5": 201, "deepseek-v3": 207, "llama-3.2": 195, "gemma-2": 188}  # crowzip results.md
S["amortization"] = {}
fig, ax = plt.subplots(figsize=(6.4, 3.0))
N = list(range(0, 121))
for t, c in zip(TOKS, [BLUE, ORANGE, AQUA, YELLOW, MAGENTA, GREEN]):
    sav = st.mean(EN[i][t] - tok["crowzip"][i][t] for i in ids)
    be = LEGEND[t] / sav
    S["amortization"][t] = {"legend": LEGEND[t], "saved_per_msg": sav, "break_even": be}
    ax.plot(N, [LEGEND[t] - n * sav for n in N], color=c, lw=2, label=f"{t}: N* = {be:.0f}")
ax.axhline(0, color=INK2, lw=0.8)
ax.set_xlabel("messages N read by one receiver after the legend")
ax.set_ylabel("net extra tokens (legend − savings)")
ax.legend(fontsize=7.5, ncol=2)
ax.set_title("E4 · codebook break-even, no prompt caching (measured legend and savings)", loc="left", fontsize=10)
save(fig, "fig4_amortization")

# ---------- codebook candidate costs ----------
def script(s):
    if all(ord(ch) < 128 for ch in s): return "ASCII"
    if any(0x4E00 <= ord(ch) <= 0x9FFF for ch in s): return "CJK"
    return "other symbol"
cand = defaultdict(list)
for e in cb["entries"]:
    for s, c in e["candidates"].items():
        if len(s) <= 3 or script(s) != "ASCII":  # short symbols only: what a codebook can choose
            cand[script(s)].append(c)
S["candidates"] = {k: {"n": len(v), "share_1tok": sum(1 for x in v if x == 1) / len(v), "mean": st.mean(v)} for k, v in cand.items()}
S["codebook"] = {"entries": len(cb["entries"]),
                 "kept_cjk": [e["symbol"] for e in cb["entries"] if script(e["symbol"]) == "CJK"],
                 "symbol_differs_from_english": sum(1 for e in cb["entries"] if e["worst_cost"] < e["english_worst_cost"])}
fig, ax = plt.subplots(figsize=(6.4, 2.6))
kinds = ["ASCII", "CJK", "other symbol"]
maxc = max(max(v) for v in cand.values())
for y, k in enumerate(kinds):
    v = cand[k]; left = 0
    for c, col in zip(range(1, maxc + 1), [GREEN, YELLOW, ORANGE, RED, VIOLET, INK2]):
        share = 100 * sum(1 for x in v if x == c) / len(v)
        if share:
            ax.barh(y, share, left=left, color=col, height=0.55, edgecolor="white", linewidth=1.5,
                    label=f"{c} token{'s' if c > 1 else ''}" if y == 0 or k == "CJK" else None)
            if share > 6: ax.text(left + share / 2, y, f"{share:.0f}%", ha="center", va="center", fontsize=7.5, color="white")
            left += share
    ax.text(101, y, f"n={len(v)}", va="center", fontsize=7.5, color=INK2)
h, l = ax.get_legend_handles_labels(); seen = {}
for hh, ll in zip(h, l): seen.setdefault(ll, hh)
ax.legend(seen.values(), seen.keys(), ncol=5, fontsize=7.5, loc="upper center", bbox_to_anchor=(0.5, -0.28))
ax.set_yticks(range(3), kinds); ax.invert_yaxis(); ax.set_xlim(0, 110)
ax.set_xlabel("share of short candidate symbols by worst-of-3 token cost")
ax.set_title("Why forcing CJK fails: worst-case cost of candidate symbols", loc="left", fontsize=10)
save(fig, "fig5_candidates")

# ---------- fidelity ----------
def load_fid(fn):
    out = defaultdict(dict)
    for r in csv.DictReader(open(os.path.join(D, fn), encoding="utf-8")):
        try: v = int(r["score"])
        except ValueError: continue
        if 1 <= v <= 5:  # 0 = judge output unparseable (crowzip convention); excluded
            out[r["condition"]][r["id"]] = v
    return out
FID = {"Phi-3.5-mini": load_fid("fidelity_phi.csv"), "Llama-3.2-3B": load_fid("fidelity.csv")}
CONDS = [("identity", "control: A vs A"), ("shuffled", "control: A vs random message"),
         ("det", "crowzip, deterministic decode"), ("crowzip", "crowzip → Qwen2.5-1.5B unzip"),
         ("lingua2", "LLMLingua-2 (0.5) → Qwen2.5-1.5B unzip")]
S["fidelity"] = {}
for j, d in FID.items():
    S["fidelity"][j] = {}
    for c, _ in CONDS:
        xs = list(d[c].values())
        S["fidelity"][j][c] = {"n": len(xs), "mean": st.mean(xs), "ci": list(boot(xs)), "share_ge4": sum(x >= 4 for x in xs) / len(xs)}
    both = [i for i in d["crowzip"] if i in d["lingua2"]]
    diff = [d["crowzip"][i] - d["lingua2"][i] for i in both]
    w, l_ = sum(x > 0 for x in diff), sum(x < 0 for x in diff)
    n = w + l_
    p = min(1.0, 2 * sum(math.comb(n, k) for k in range(0, min(w, l_) + 1)) / 2 ** n) if n else 1.0
    S["fidelity"][j]["paired_crowzip_minus_lingua2"] = {"n": len(both), "mean_diff": st.mean(diff), "ci": list(boot(diff)),
                                                        "wins": w, "losses": l_, "ties": len(both) - n, "sign_test_p": p}
fig, axs = plt.subplots(1, 2, figsize=(7.2, 2.9), sharey=True)
for ax, j in zip(axs, ["Phi-3.5-mini", "Llama-3.2-3B"]):
    for y, (c, lab) in enumerate(CONDS):
        f = S["fidelity"][j][c]; col = INK2 if c in ("identity", "shuffled") else (VIOLET if c == "lingua2" else BLUE)
        ax.errorbar(f["mean"], y, xerr=[[f["mean"] - f["ci"][0]], [f["ci"][1] - f["mean"]]], fmt="o", ms=6,
                    color=col, capsize=3, lw=1.2)
        ax.text(f["ci"][1] + 0.08, y, f"{f['mean']:.2f}", va="center", fontsize=7.5)
    ax.set_xlim(1, 5.6); ax.set_xlabel("meaning kept, 1–5 (mean, 95% CI)")
    ax.set_title(f"judge: {j}" + (" (passes controls)" if j.startswith("Phi") else " (fails random control)"), fontsize=8.5, loc="left")
axs[0].set_yticks(range(len(CONDS)), [l for _, l in CONDS]); axs[0].invert_yaxis()
fig.suptitle("E2-lite · round-trip fidelity on 50 brain messages", x=0.02, y=1.04, ha="left", fontsize=10)
save(fig, "fig6_fidelity")

# Fig 7: rate–fidelity (two-point, Phi judge, on the 50-message fidelity subset)
fids = sorted(FID["Phi-3.5-mini"]["det"], key=int)
pts = [("English (no compression)", "English (original)", "identity", INK2),
       ("crowzip, deterministic decode", "crowzip", "det", BLUE),
       ("crowzip → LLM unzip", "crowzip", "crowzip", AQUA),
       ("LLMLingua-2 0.5 → LLM unzip", "LLMLingua-2 (rate 0.5)", "lingua2", VIOLET)]
S["rate_fidelity"] = []
fig, ax = plt.subplots(figsize=(5.6, 3.2))
for lab, m, c, col in pts:
    x = st.mean(tok[m][i]["worst"] for i in fids if i in tok[m]); f = S["fidelity"]["Phi-3.5-mini"][c]
    S["rate_fidelity"].append({"label": lab, "tokens": x, "fidelity": f["mean"], "ci": f["ci"]})
    ax.errorbar(x, f["mean"], yerr=[[f["mean"] - f["ci"][0]], [f["ci"][1] - f["mean"]]], fmt="o", ms=8, color=col, capsize=3,
                markeredgecolor="white", markeredgewidth=1.5)
    ax.annotate(lab, (x, f["mean"]), textcoords="offset points", xytext=(8, -12 if "LLM unzip" in lab and "crowzip" in lab else 6), fontsize=7.5)
ax.axhline(S["fidelity"]["Phi-3.5-mini"]["shuffled"]["mean"], color=RED, lw=1, ls="--")
ax.text(ax.get_xlim()[0] if False else 15.5, S["fidelity"]["Phi-3.5-mini"]["shuffled"]["mean"] + 0.08, "random-message control", fontsize=7.5, color=INK2)
ax.set_xlim(15, 48); ax.set_ylim(1, 5.3)
ax.set_xlabel("worst-of-3 tokens per message (mean, same 50 messages)")
ax.set_ylabel("meaning kept, Phi judge (1–5)")
ax.set_title("E3-lite · rate vs fidelity: measured points, not yet a sweep", loc="left", fontsize=10)
save(fig, "fig7_rate_fidelity")

# ---------- personas (sourced, T20) ----------
P = json.load(open(os.path.join(HERE, "..", "personas", "data.json"), encoding="utf-8"))
pp = [(m["name"], m["aa"]["intelligence_index"], m["aa"]["cost_per_task_usd"]) for m in P["models"]
      if m.get("aa") and m["aa"].get("intelligence_index") is not None and m["aa"].get("cost_per_task_usd")]
S["personas_plotted"] = len(pp)
fig, ax = plt.subplots(figsize=(6.4, 3.4))
for n_, ii, c in pp:
    ax.scatter(c, ii, s=40, color=BLUE, edgecolor="white", linewidth=1.5, zorder=3)
    ax.annotate(n_, (c, ii), textcoords="offset points", xytext=(5, 2), fontsize=6.5, color=INK)
ax.set_xscale("log"); ax.set_xlabel("Artificial Analysis cost per task, USD (log)"); ax.set_ylabel("AA Intelligence Index")
ax.set_title("Seat models: capability vs cost (sourced, accessed 2026-11-29)", loc="left", fontsize=10)
save(fig, "fig8_personas")

json.dump(S, open(os.path.join(HERE, "stats.json"), "w"), indent=1, ensure_ascii=False)
print(json.dumps({k: S[k] for k in ("n_messages", "english_worst", "amortization", "candidates", "codebook", "rate_fidelity")}, indent=1, ensure_ascii=False))
print(json.dumps(S["fidelity"]["Phi-3.5-mini"]["paired_crowzip_minus_lingua2"]), json.dumps(S["fidelity"]["Llama-3.2-3B"]["paired_crowzip_minus_lingua2"]))
for m in METHODS: print(f"{m:32s} worst={S['methods'][m]['worst']:.1f} pct={S['methods'][m]['pct_vs_en_worst']:+.1f} ci={S['methods'][m]['ci'][0]:+.1f},{S['methods'][m]['ci'][1]:+.1f} bytes={S['methods'][m]['bytes']:.1f}")
