#!/usr/bin/env python3
"""T20 build: data.json -> vectors.json + index.html (static, searchable 2D map).

Embeddings: sentence-transformers/all-MiniLM-L6-v2 (free, local, 384-d, normalised).
The page embeds queries in the browser with the same model (Xenova/all-MiniLM-L6-v2
via transformers.js); if that cannot load, it falls back to keyword scoring.

Two vector sets per model:
  evidence  - only sourced fields (positioning, capabilities, strengths, weaknesses,
              psychometric note, derived price tier)
  with_notes - evidence + Gabe's practitioner observations (anecdotal)
The 2D map uses the evidence set (UMAP, cosine, fixed seed).

Run:  pip install sentence-transformers umap-learn && python3 build.py
"""
import json, pathlib, html

HERE = pathlib.Path(__file__).parent
MODEL = "sentence-transformers/all-MiniLM-L6-v2"


def price_tier(m):
    if m["access"] == "local":
        return "local, free to run on own hardware, private, offline"
    out = m["price"].get("output")
    if out is None:
        return "price unknown"
    if out <= 1:
        return "very cheap"
    if out <= 5:
        return "cheap"
    if out <= 15:
        return "mid-priced"
    return "expensive"


def vals(xs):
    return [x["value"] for x in xs if x.get("value")]


def evidence_text(m):
    parts = [m["name"], m["vendor"], m["family"], f"access: {m['access']}", f"price: {price_tier(m)}"]
    for k in ("vendor_positioning",):
        if m[k].get("value"):
            parts.append(m[k]["value"])
    caps = m["capabilities"].get("value") or []
    if caps:
        parts.append("capabilities: " + ", ".join(caps))
    s, w = vals(m["strengths"]), vals(m["weaknesses"])
    if s:
        parts.append("strengths: " + "; ".join(s))
    if w:
        parts.append("weaknesses: " + "; ".join(w))
    if m["psychometric"].get("value"):
        parts.append("personality: " + m["psychometric"]["value"])
    return ". ".join(parts)


def facets(m):
    """Short sentences for query matching. Weaknesses are left out so a query for
    'cheap' does not match 'highest price'. Returns (text, kind) pairs."""
    f = [(f"{m['name']} by {m['vendor']}, {m['family']} family", "id"),
         (f"price: {price_tier(m)}", "price"),
         (f"access: {m['access']}", "access")]
    vc = m.get("vendor_country", {}).get("value")
    if vc:
        f.append((f"Made by a company based in {vc}" + (", Chinese model" if vc == "China" else ""), "country"))
    if m["vendor_positioning"].get("value"):
        f.append((m["vendor_positioning"]["value"], "positioning"))
    for c in m["capabilities"].get("value") or []:
        f.append((c, "capability"))
    for x in vals(m["strengths"]):
        f.append((x, "strength"))
    if m["psychometric"].get("value"):
        f.append((m["psychometric"]["value"], "personality"))
    po = m.get("practitioner_observations")
    if po:
        for part in po["text"].rstrip(".").split("=", 1)[-1].split(","):
            f.append((part.strip(), "note"))
    return f


def notes_text(m):
    po = m.get("practitioner_observations")
    t = evidence_text(m)
    return t + (". practitioner notes: " + po["text"] if po else "")


def main():
    data = json.loads((HERE / "data.json").read_text())
    models = data["models"]
    from sentence_transformers import SentenceTransformer
    import numpy as np
    import umap

    enc = SentenceTransformer(MODEL)
    ev_txt = [evidence_text(m) for m in models]
    nt_txt = [notes_text(m) for m in models]
    ev = enc.encode(ev_txt, normalize_embeddings=True)
    nt = enc.encode(nt_txt, normalize_embeddings=True)
    fac = [facets(m) for m in models]
    flat = [t for fs in fac for t, _ in fs]
    fv = enc.encode(flat, normalize_embeddings=True)
    k = 0
    fac_out = []
    for fs in fac:
        rows = []
        for t, kind in fs:
            rows.append({"t": t, "k": kind, "v": [round(float(x), 4) for x in fv[k]]})
            k += 1
        fac_out.append(rows)
    reducer = umap.UMAP(n_neighbors=5, min_dist=0.4, metric="cosine", random_state=7)
    xy = reducer.fit_transform(ev)
    xy = (xy - xy.min(0)) / (xy.max(0) - xy.min(0))

    vec = {
        "embedding_model": MODEL,
        "dim": int(ev.shape[1]),
        "map": "UMAP(n_neighbors=5, min_dist=0.4, cosine, random_state=7) on evidence vectors, scaled to 0..1",
        "rows": [
            {
                "id": m["id"],
                "price_tier": price_tier(m),
                "text_evidence": ev_txt[i],
                "text_with_notes": nt_txt[i],
                "xy": [round(float(xy[i, 0]), 4), round(float(xy[i, 1]), 4)],
                "evidence": [round(float(v), 4) for v in ev[i]],
                "with_notes": [round(float(v), 4) for v in nt[i]],
                "facets": fac_out[i],
            }
            for i, m in enumerate(models)
        ],
    }
    (HERE / "vectors.json").write_text(json.dumps(vec))

    # sanity queries, written to the build log for the paper
    qs = ["persona: reviewer, cheap, Chinese", "deep thinker for hard reasoning", "web search crawler", "runs locally offline private"]
    qv = enc.encode(qs, normalize_embeddings=True)
    log = ["# facet search: query split on commas; per part, max cosine over a model's facets; score = mean over parts"]
    for q in qs:
        parts = [p.strip() for p in q.replace("persona:", "").split(",") if p.strip()]
        pv = enc.encode(parts, normalize_embeddings=True)
        for use_notes in (False, True):
            sc = []
            for rows in fac_out:
                F = np.array([r["v"] for r in rows if use_notes or r["k"] != "note"])
                sc.append(float(np.mean((F @ pv.T).max(0))))
            top = np.argsort(sc)[::-1][:3]
            log.append(f"{q!r} [{'with_notes' if use_notes else 'evidence'}] -> " + ", ".join(f"{models[j]['name']} {sc[j]:.3f}" for j in top))
    (HERE / "build-log.txt").write_text("\n".join(log) + "\n")
    print("\n".join(log))

    tpl = (HERE / "template.html").read_text()
    slim = {**vec, "rows": [{k: v for k, v in r.items() if k not in ("evidence", "with_notes")} for r in vec["rows"]]}
    payload = json.dumps({"data": data, "vec": slim}).replace("</", "<\\/")
    (HERE / "index.html").write_text(tpl.replace("/*__PAYLOAD__*/null", payload))
    print("wrote index.html, vectors.json")


if __name__ == "__main__":
    main()
