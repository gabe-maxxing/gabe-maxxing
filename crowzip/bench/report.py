"""Assemble paper/results.md from paper/tokens.md and paper/fidelity.md (both generated, never hand-edited)."""
import csv, os, platform, datetime
from collections import defaultdict

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
P = lambda f: os.path.join(ROOT, "paper", f)
tokens = open(P("tokens.md")).read()
fid = open(P("fidelity.md")).read() if os.path.exists(P("fidelity.md")) else "_not run_\n"


def paired(fn):
    d = defaultdict(dict)
    for r in csv.DictReader(open(P(fn))):
        d[r["id"]][r["condition"]] = int(r["score"])
    b = sum(v["crowzip"] > v["lingua2"] for v in d.values())
    w = sum(v["crowzip"] < v["lingua2"] for v in d.values())
    return f"{b} better / {w} worse / {len(d) - b - w} equal"


PAIRED = "; ".join(f"{j} judge {paired(f)}" for j, f in (("Llama", "fidelity.csv"), ("Phi", "fidelity_phi.csv")) if os.path.exists(P(f)))
md = f"""# crowzip results (T14)

Generated {datetime.datetime.now(datetime.timezone.utc):%Y-%m-%d %H:%M} UTC on {platform.machine()} CPU by `bench/bench.py`,
`bench/fidelity.py`, `bench/fidelity_report.py`, `bench/report.py`. Raw data: `tokens.csv`, `fidelity.csv`,
`fidelity_decodes.csv`, `../data/`. Seed 1729, temperature 0, single run (no seeds sweep yet).

## E1 + E5 · tokens per message, every method, every tokenizer

{tokens}
## Round-trip fidelity (T14 step 2, E2-lite)

Messages: the first 50 by id (all 26 ntfy/steer/inbox brain messages + 24 agent commit subjects).
Decoder: Qwen2.5-1.5B-Instruct Q4_K_M (gets the codebook legend for crowzip, nothing for LLMLingua-2).
Judges (panel of 2, both a different family from the decoder): Llama-3.2-3B-Instruct Q4_K_M and Phi-3.5-mini-instruct Q4_K_M,
meaning kept 1–5. All run locally (llama.cpp, CPU, €0). The two controls check each judge: identity should score 5, a random
other message should score low. **The Llama judge fails the second control** (a random message gets 3.0 and 48% ≥ 4), so treat
its scores as weak; Phi separates the controls cleanly (4.92 vs 1.22) and is the more trustworthy of the two.

Paired per message (crowzip unzip vs LLMLingua-2 unzip): {PAIRED}.

{fid}
## Not done yet (honest gaps)

- E2 all seat pairs, third judge, 20 human checks: needs free API keys or humans. One decoder only (Qwen2.5-1.5B).
- E3 rate–distortion sweep, E6 entropy bound, E8 auditability, E9 self-play, E10 dialects + router: not run in this pass.
- n = 96 messages (task asks ≥ 200): the brain only holds ~26 real messages so far; the rest are agent commit subjects.
- Small local models (1.5B / 3B) are a weak decoder and a weak judge; numbers will move with stronger models.
"""
open(P("results.md"), "w").write(md)
print(md)
