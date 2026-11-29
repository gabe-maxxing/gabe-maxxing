"""Round-trip fidelity (T14 step 2, E2-lite).

encode (crowzip, deterministic)  ->  decode with a free model (Qwen2.5-1.5B-Instruct, given the codebook legend)
->  judge with a DIFFERENT free model (Llama-3.2-3B-Instruct): "does B keep the meaning of A?" 1-5.

Controls, so the judge itself is checked:
  identity   A vs A                       (should be 5)
  shuffled   A vs a random other message  (should be low)
  det        A vs crowzip deterministic decode (no LLM)
  crowzip    A vs Qwen unzip of crowzip
  lingua2    A vs Qwen unzip of LLMLingua-2 (rate 0.5) output
All local, CPU, temperature 0, seed 1729. Writes paper/fidelity.csv (resumable).
"""
import csv, os, random, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from llama_cpp import Llama
from crowzip import encode, decode, codebook as cb
from crowzip.core import default_book

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
MODELS = os.environ.get("CROWZIP_MODELS", "models")
DEC = os.path.join(MODELS, "qwen2.5-1.5b-instruct-q4_k_m.gguf")
# judge panel: run once per judge; JUDGE=phi writes paper/fidelity_phi.csv etc.
JUDGES = {"llama": "Llama-3.2-3B-Instruct-Q4_K_M.gguf", "phi": "Phi-3.5-mini-instruct-Q4_K_M.gguf"}
JNAME = os.environ.get("JUDGE", "llama")
JUD = os.path.join(MODELS, JUDGES[JNAME])
OUT = os.path.join(ROOT, "paper", "fidelity.csv" if JNAME == "llama" else f"fidelity_{JNAME}.csv")
SEED = 1729

ALL = list(csv.DictReader(open(os.path.join(ROOT, "data", "messages.csv"))))
# first N by id: ids 0-25 are every ntfy/steer/inbox message, the rest are agent commit subjects
N = int(os.environ.get("FID_N", "50"))
rows = ALL[:N]
CACHE = os.path.join(ROOT, "paper", "fidelity_decodes.csv")
lingua = {r["id"]: r["text"] for r in csv.DictReader(open(os.path.join(ROOT, "data", "llmlingua2.csv"))) if r["rate"] == "0.5"}
LEGEND = cb.legend(default_book())
rng = random.Random(SEED)
shuffled = {r["id"]: ALL[(i + rng.randrange(1, len(ALL))) % len(ALL)]["text"] for i, r in enumerate(rows)}

done = set()
if os.path.exists(OUT):
    done = {(r["id"], r["condition"]) for r in csv.DictReader(open(OUT))}


def chat(m, msgs, n):
    r = m.create_chat_completion(msgs, temperature=0, max_tokens=n, seed=SEED)
    return r["choices"][0]["message"]["content"].strip()


def unzip(m, text, with_legend):
    sys_p = "You expand compressed status messages from a team of software agents into plain, complete English. Output only the expanded message, nothing else."
    if with_legend:
        sys_p += "\n" + LEGEND
    return chat(m, [{"role": "system", "content": sys_p}, {"role": "user", "content": text}], 400)


JUDGE_P = ("Message A is the original. Message B is a reconstruction. Rate how well B preserves the MEANING of A "
           "(facts, task ids, names, numbers, links, who must do what). Ignore wording and style.\n"
           "5 = same meaning, 4 = minor detail lost, 3 = some important detail lost or wrong, 2 = mostly lost, 1 = unrelated or wrong.\n"
           "Answer with a single digit.\n\nA: {a}\n\nB: {b}\n\nScore:")


def judge(m, a, b):
    # 12 tokens: Phi answers "The score is 5." (Llama answers a bare digit, same result)
    out = chat(m, [{"role": "user", "content": JUDGE_P.format(a=a, b=b)}], 12)
    d = re.search(r"\b([1-5])\b", out)
    return int(d.group(0)) if d else 0


def main():
    new = not os.path.exists(OUT)
    f = open(OUT, "a", newline="")
    w = csv.writer(f)
    if new:
        w.writerow(["id", "condition", "score", "reconstruction"])
    # phase 1: decodes (Qwen)
    cache = {}
    if os.path.exists(CACHE):
        cache = {(r["id"], r["condition"]): r["text"] for r in csv.DictReader(open(CACHE))}
    cf = open(CACHE, "a", newline="")
    cw = csv.writer(cf)
    if not cache:
        cw.writerow(["id", "condition", "text"])
    dec = None
    recon = {}
    for r in rows:
        i, a = r["id"], r["text"]
        recon[(i, "identity")] = a
        recon[(i, "shuffled")] = shuffled[i]
        recon[(i, "det")] = decode(encode(a))
        for cond, src, leg in (("crowzip", encode(a), True), ("lingua2", lingua[i], False)):
            if (i, cond) not in cache:
                dec = dec or Llama(DEC, n_ctx=4096, n_threads=os.cpu_count(), verbose=False, seed=SEED)
                cache[(i, cond)] = unzip(dec, src, leg)
                cw.writerow([i, cond, cache[(i, cond)]]); cf.flush()
            recon[(i, cond)] = cache[(i, cond)]
        print("decoded", i, file=sys.stderr, flush=True)
    del dec
    jud = Llama(JUD, n_ctx=4096, n_threads=os.cpu_count(), verbose=False, seed=SEED)
    for (i, cond), b in recon.items():
        if (i, cond) in done:
            continue
        a = next(r["text"] for r in rows if r["id"] == i)
        w.writerow([i, cond, judge(jud, a, b), b]); f.flush()
        print("judged", i, cond, file=sys.stderr, flush=True)


if __name__ == "__main__":
    main()
