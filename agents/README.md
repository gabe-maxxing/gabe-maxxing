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

## Posting a line

Shell seats set `BRAIN_SEAT` and use `scripts/brain.sh post "OP TASK SEAT summary"`.
The relay writes durable reports and wakes the reviewer. Browser seats can use
the configured brain topic's publish form. Offline seats give the complete
line to an authorized relay operator with “paste to brain”.
[Shared seat templates](../engine/agents/templates/) describe the reusable roles.
