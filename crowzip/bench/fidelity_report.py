"""Summarise paper/fidelity.csv -> paper/fidelity.md (mean judge score, share >= 4, bootstrap 95% CI)."""
import csv, os, random
from statistics import mean

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
FILES = [("Llama-3.2-3B-Instruct", "fidelity.csv"), ("Phi-3.5-mini-instruct", "fidelity_phi.csv")]
ORDER = [("identity", "control: A vs A"), ("shuffled", "control: A vs random other message"),
         ("det", "crowzip, deterministic decode (no LLM)"), ("crowzip", "crowzip → Qwen2.5-1.5B unzip"),
         ("lingua2", "LLMLingua-2 (0.5) → Qwen2.5-1.5B unzip")]


def ci(xs, n=2000):
    rng = random.Random(1729)
    ms = sorted(mean(rng.choices(xs, k=len(xs))) for _ in range(n))
    return ms[int(0.025 * n)], ms[int(0.975 * n)]


L = ["| judge | condition | n | mean score (1–5) [95% CI] | share ≥ 4 | unparseable |", "|---|---|---:|---:|---:|---:|"]
for jname, fn in FILES:
    path = os.path.join(ROOT, "paper", fn)
    if not os.path.exists(path):
        continue
    rows = list(csv.DictReader(open(path)))
    for key, label in ORDER:
        s = [int(r["score"]) for r in rows if r["condition"] == key]
        ok = [x for x in s if x > 0]
        if not ok:
            continue
        lo, hi = ci(ok)
        L.append(f"| {jname} | {label} | {len(ok)} | {mean(ok):.2f} [{lo:.2f}, {hi:.2f}] | {100*sum(x >= 4 for x in ok)/len(ok):.0f}% | {len(s)-len(ok)} |")
md = "\n".join(L) + "\n"
open(os.path.join(ROOT, "paper", "fidelity.md"), "w").write(md)
print(md)
