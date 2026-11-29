# T01 · Shared brain v2: connect every seat (PRIORITY 1)
Owner: Claude Code (cloud) · Repo: gabe-maxxing/gabe-maxxing

## Goal
Every seat (Codex, Claude Code, Claude gabriel, Claude kekexgabe, Philip, Grok, ChatGPT Go, free council, local Ollama) reads the same tasks + steer and writes back to the same brain, so Gabe never relays by hand.

## Build
1. `agents/` folder: one kickoff file per seat (`codex.md`, `claude-code.md`, `claude-chat.md`, `grok.md`, `chatgpt.md`, `free-council.md`, `ollama.md`). Each: role, what it may touch, the one-line kickoff Gabe pastes, how it posts back (shell curl, tap link, or "paste to brain").
   Roles: Codex = builder · Claude Code = orchestrator/review/merge · Claude chat = design + creative · Grok = reviewer · ChatGPT Go = second reviewer + research · free council = ideas, translation, distribution · Ollama = always-on cheap worker.
2. `council/board.mjs`: reads the brain topic, builds `tasks/STATUS.md` (task → last CLAIM/DONE/BLOCKED, time, seat). Run it in the existing mirror Action every 15 min.
3. `council/dispatch.mjs`: for tasks owned by `free council`, call `think()` from `llm.mjs`, post the result as DUMP. Reuse the providers list; add Cerebras (`CEREBRAS_API_KEY`, OpenAI-compatible) if missing.
4. README: short "Shared brain" section linking BRAIN.md.
5. Tests for board parsing. CI green.

## Done when
Merged, `tasks/STATUS.md` shows tonight's claims, `DONE T01` posted.

## Not tonight
No paid APIs. No secrets in code. List secrets Gabe must add as BLOCKED lines.
