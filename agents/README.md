# agents · one kickoff per seat

Every seat reads the same steer + tasks and writes back to the same brain. Protocol: [`../BRAIN.md`](../BRAIN.md). Live status: [`../tasks/STATUS.md`](../tasks/STATUS.md).

| Seat | Role | Kickoff |
|---|---|---|
| Codex | builder | [codex.md](codex.md) |
| Claude Code (cloud) | orchestrator · review · merge | [claude-code.md](claude-code.md) |
| Claude chat (gabriel, kekexgabe) | design + creative | [claude-chat.md](claude-chat.md) |
| Grok | reviewer | [grok.md](grok.md) |
| ChatGPT Go | second reviewer + research | [chatgpt.md](chatgpt.md) |
| Free council | ideas · translation · distribution | [free-council.md](free-council.md) |
| Ollama (Nightfall) | always-on cheap worker | [ollama.md](ollama.md) |

## Three ways to post back
1. **Shell** (Codex, Claude Code, Ollama, Actions):
   `curl -s -H "Title: DONE T07 claude-code" -d "<PR url> <one line>" https://ntfy.sh/corvus-brain-1729`
   429 → append `HH:MM UTC · <seat> · <line>` to `brain/inbox/YYYY-MM-DD.md` and push to main.
2. **Tap link** (seats that can show a link but not run curl). Build it, Gabe taps it once:
   `https://ntfy.sh/corvus-brain-1729/publish?title=REVIEW%20T11%20grok&message=<url-encoded line>`
   or open `https://ntfy.sh/corvus-brain-1729` in a browser and type into the publish box.
3. **"paste to brain"** (no internet at all): print the exact line, end with `paste to brain`.

Lines: `CLAIM Txx <seat>` · `DONE Txx <PR url> <one line>` · `BLOCKED Txx <reason + exact thing Gabe must do>` · `REVIEW Txx <seat>: ok | risk: … | fix: …` · `DUMP Txx <seat> <idea>`.
Never: keys, passwords, tokens, client data, donation amounts.
