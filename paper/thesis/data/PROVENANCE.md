# Provenance of paper/thesis/data

| file | source |
|---|---|
| `messages.csv`, `tokens.csv`, `fidelity.csv` (Llama-3.2-3B judge), `fidelity_phi.csv` (Phi-3.5-mini judge), `codebook.json` | crowzip (task T14), pull request #13 of this repository, commit `9ea288c`, files `crowzip/data/messages.csv`, `crowzip/paper/*.csv`, `crowzip/crowzip/codebook.json`. Generated 2026-11-29 02:22 UTC. Copied unchanged. |
| `night-log.csv` | ntfy topic `corvus-brain-1729` (polled 2026-11-29) + `brain/inbox/2026-11-29.md`, deduplicated by (kind, task, seat). Built by the T17 run. |

`../figures.py` reads only these files and `paper/personas/data.json`. Judge score 0 = unparseable output, excluded (crowzip convention).
