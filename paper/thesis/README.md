# T17 · Research report (thesis-style)

| File | What |
|---|---|
| `report.md` | Full report: background, shared brain, zip, unzip, orchestrator, experiments, discussion, limitations, research agenda, appendices |
| `report.tex` / `report.pdf` | Same content, LaTeX article class (pandoc → xelatex, see `build.py`) |
| `paper-short.md` | 4-page workshop version |
| `figures/` | Matplotlib figures (PDF + PNG) from measured data, made by `figures.py` |
| `stats.json` | Every number in the figures, recomputed (bootstrap seed 1729) |
| `data/` | Raw CSVs from crowzip (PR #13, commit 9ea288c) + night log; see `data/PROVENANCE.md` |

Rebuild: `pip install matplotlib && python3 figures.py && python3 build.py` (needs pandoc, xelatex, Noto CJK + DejaVu fonts).
Measured = E1, E4, E5, E7, pilots of E2/E3. Everything else is marked planned.
