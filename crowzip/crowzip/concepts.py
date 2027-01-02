"""Concept table: what crowzip may rewrite, and the candidate symbols S(c) for each concept.

Each entry: (canonical English used by the decoder, [surface forms to match], [candidate symbols]).
The canonical English form is ALWAYS a candidate too, so if no symbol is cheaper in the worst
tokenizer the concept simply stays English (zero codebook cost, fully readable).

Sources of candidates:
- council/council.txt (鸦码 crow code): 魔 神 律 运 演 真 钱 丑 狗 指 码 盖 好 急 缓, separators | → 、 ←,
  schema fields 知 想 议 码 问 疑 文.
- ASCII abbreviations and short aliases.
- other single CJK characters and arrows.
"""

# Schema: message kinds of the brain protocol (BRAIN.md) and crow-code fields (council.txt).
KINDS = [
    ("DONE", ["DONE", "done:", "is done", "completed"], ["好", "OK", "✓"]),
    ("BLOCKED", ["BLOCKED", "blocked"], ["阻", "堵", "BLK", "✗"]),
    ("CLAIM", ["CLAIM"], ["领", "CL"]),
    ("REVIEW", ["REVIEW"], ["审", "RV"]),
    ("DUMP", ["DUMP"], ["倒", "DP"]),
    ("STEER", ["STEER", "steering message from the conductor"], ["舵", "ST"]),
]
FIELDS = {  # kept verbatim if present; listed so the decoder can expand them
    "知": "know:", "想": "idea:", "议": "proposal:", "码": "code task:",
    "问": "question:", "疑": "risk:", "文": "docs:",
}

CONCEPTS = [
    # --- council.txt special meanings ---
    ("corvus.gent/thecube", ["corvus.gent/thecube", "the cube site"], ["魔", "CUBE"]),
    ("the oracle portal", ["oracle portal"], ["神"]),
    ("the lab door", ["lab door"], ["律"]),
    ("the casino door", ["casino door"], ["运"]),
    ("the light show door", ["light show door"], ["演"]),
    ("the research notes door", ["research notes door"], ["真"]),
    ("/cube/kas", ["/cube/kas"], ["钱"]),
    ("Claude Code", ["Claude Code", "claude-code"], ["CC"]),
    ("Claude", ["Claude"], ["指"]),
    ("Codex", ["Codex"], ["CX"]),
    ("Gabe", ["Gabriel", "Gabe"], ["盖", "G"]),
    ("urgent", ["urgent", "priority 1", "high priority"], ["急", "P1", "!"]),
    ("low priority", ["low priority", "not urgent"], ["缓", "P3"]),
    ("and", ["and"], ["、", "&", "+"]),
    ("from", ["coming from", "from"], ["←", "<"]),
    ("to", ["goes to", "leads to", "to"], ["→", ">"]),
    # --- repository and URL aliases seen in the brain ---
    ("gabe-maxxing/gabe-maxxing", ["gabe-maxxing/gabe-maxxing"], ["GM", "脑"]),
    ("Corvus-gent/loading-website", ["Corvus-gent/loading-website", "loading-website"], ["LW", "站"]),
    ("gabe-maxxing/stayawake", ["gabe-maxxing/stayawake", "stayawake"], ["SA", "醒"]),
    ("gabe-maxxing/corvus-noctis", ["gabe-maxxing/corvus-noctis", "corvus-noctis"], ["CN"]),
    ("gabe-maxxing/crowzip", ["gabe-maxxing/crowzip"], ["CZ"]),
    ("claude.ai", ["claude.ai/code", "claude.ai"], ["CAI"]),
    ("corvus.gent", ["corvus.gent"], ["CG"]),
    # --- workflow vocabulary ---
    ("pull request", ["pull requests", "pull request"], ["PR", "合"]),
    ("tests pass", ["tests green", "tests pass", "tests passed", "CI green", "CI passed", "all green"], ["✓", "绿", "CI✓"]),
    ("tests fail", ["tests fail", "tests failed", "CI red", "CI failed"], ["✗", "红"]),
    ("scheduled task", ["scheduled tasks", "scheduled task", "scheduled session"], ["ST", "定时", "cron"]),
    ("repository", ["repositories", "repository", "repo"], ["repo", "库"]),
    ("cannot push", ["cannot push", "can't push", "no push access", "has no push access"], ["no-push", "无推"]),
    ("no access", ["no repo access", "no access", "not in this scheduled session repo scope"], ["no-access", "无权"]),
    ("tested locally", ["done and tested locally", "tested locally", "done+tested"], ["本测"]),
    ("shared brain", ["shared brain"], ["brain", "脑"]),
    ("free council", ["free council", "free-council"], ["council", "议会"]),
    ("next", ["next up", "next step", "next"], ["下", "next"]),
    ("risk", ["risk", "risks"], ["疑", "risk"]),
    ("none", ["none", "nothing"], ["无", "0"]),
    ("because", ["because", "due to"], ["因", "bc"]),
    ("new chat", ["a new claude.ai chat", "new chat"], ["新聊"]),
    ("add", ["add"], ["加", "+"]),
    ("merged", ["merged", "merge"], ["合", "merged"]),
    ("review", ["review", "reviewed"], ["审", "rv"]),
    ("branch", ["branch"], ["br", "支"]),
    ("deploy", ["deploy", "deployed", "deploying"], ["deploy", "部署"]),
    ("live", ["is live", "live"], ["live", "上线"]),
    ("documentation", ["documentation", "docs"], ["docs", "文"]),
    ("environment variable", ["environment variables", "environment variable"], ["env", "环境"]),
    ("benchmark", ["benchmarks", "benchmark"], ["bench", "测"]),
    ("tokenizer", ["tokenizers", "tokenizer"], ["tok", "分词"]),
    ("message", ["messages", "message"], ["msg", "信"]),
    ("with", ["with"], ["w/", "带"]),
    ("without", ["without"], ["w/o", "无"]),
]

# Filler: words a receiver can predict from context. Negations and quantities are never filler.
FILLER = set("""
a an the is are was were be been being am now just very really please this that these those
of so then also already currently here there it its which who whom will would should could
has have had do does did some any into onto upon about simply basically actually
""".split())
