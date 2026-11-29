"""Build report.tex and report.pdf from report.md (same content).

Needs pandoc and xelatex (TeX Live) plus the Noto CJK and DejaVu fonts.
    python3 paper/thesis/figures.py   # figures + stats.json
    python3 paper/thesis/build.py     # report.tex + report.pdf
"""
import os, re, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)

HEADER = r"""
\usepackage{fontspec}
\newfontfamily\cjk{Noto Sans CJK SC}
\newfontfamily\symb{DejaVu Sans}
\usepackage{etoolbox}
\AtBeginEnvironment{longtable}{\ifdim\tabcolsep>3.5pt\small\setlength{\tabcolsep}{4pt}\fi}
\usepackage{float}
\let\origfigure\figure
\let\endorigfigure\endfigure
\renewenvironment{figure}[1][2]{\origfigure[H]}{\endorigfigure}
\usepackage{caption}
\captionsetup{font=small,labelformat=empty}
\usepackage{titling}
\pretitle{\begin{center}\LARGE\bfseries}
\posttitle{\end{center}}
"""
open("_header.tex", "w").write(HEADER)

subprocess.run([
    "pandoc", "report.md", "-s", "-o", "report.tex", "--pdf-engine=xelatex",
    "-H", "_header.tex", "--toc", "--toc-depth=1",
    "-V", "documentclass=article", "-V", "fontsize=10pt", "-V", "geometry:margin=2.4cm",
    "-V", "mainfont=DejaVu Serif", "-V", "sansfont=DejaVu Sans",
    "-V", "monofont=Noto Sans Mono CJK SC", "-V", "linkcolor=blue", "-V", "colorlinks=true",
], check=True)

tex = open("report.tex", encoding="utf-8").read()
tex = tex.replace("_header.tex", "")
# embed the header so report.tex is self-contained
tex = re.sub(r"\\input\{\}", "", tex)
if "\\newfontfamily\\cjk" not in tex:
    tex = tex.replace("\\begin{document}", HEADER + "\n\\begin{document}", 1)
# vector figures in the PDF
tex = re.sub(r"(figures/fig[0-9a-z_]+)\.png", r"\1.pdf", tex)

# wide numeric tables (>= 6 columns): natural column widths instead of wrapped p-columns
PCOL = re.compile(r">\{\\(raggedright|raggedleft|centering)\\arraybackslash\}p\{[^{}]*\\real\{[0-9.]+\}\}")
def _table(m):
    block = m.group(0)
    head, rest = block.split("@{}}", 1)
    if len(PCOL.findall(head)) < 6:
        return block
    head = PCOL.sub(lambda c: {"raggedright": "l", "raggedleft": "r", "centering": "c"}[c.group(1)], head)
    head = re.sub(r"\s+", "", head)
    rest = re.sub(r"\\begin\{minipage\}\[b\]\{\\linewidth\}\\(raggedright|raggedleft|centering)\s*", "", rest)
    rest = re.sub(r"\s*\\end\{minipage\}", "", rest)
    small = len(re.findall(r"[lrc]", head.split("{@{}", 1)[1])) >= 8
    out = head + "@{}}" + rest
    return ("\\begingroup\\footnotesize\\setlength{\\tabcolsep}{3pt}\n" + out + "\n\\endgroup") if small else out
tex = re.sub(r"\\begin\{longtable\}.*?\\end\{longtable\}", _table, tex, flags=re.S)

CJK = re.compile(r"[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]+")
SYM = re.compile(r"[\u2713\u2717]")
out, verb = [], False
for line in tex.split("\n"):
    if re.match(r"\\begin\{(verbatim|Highlighting)\}", line): verb = True
    if not verb:
        line = CJK.sub(lambda m: "{\\cjk " + m.group(0) + "}", line)
        line = SYM.sub(lambda m: "{\\symb " + m.group(0) + "}", line)
    if re.match(r"\\end\{(verbatim|Highlighting)\}", line): verb = False
    out.append(line)
tex = "\n".join(out)
open("report.tex", "w", encoding="utf-8").write(tex)
os.remove("_header.tex")

for _ in range(2):
    r = subprocess.run(["xelatex", "-interaction=nonstopmode", "-halt-on-error", "report.tex"],
                       capture_output=True, text=True)
log = open("report.log", encoding="utf-8", errors="replace").read()
missing = sorted(set(re.findall(r"Missing character: There is no (.) ", log)))
print("xelatex exit", r.returncode, "| missing glyphs:", missing or "none")
for f in ("report.aux", "report.log", "report.out", "report.toc"):
    if os.path.exists(f): os.remove(f)
