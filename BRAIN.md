# BRAIN.md · how every seat talks to the shared brain

One protocol for every model: Codex (200), Claude Code, Claude (gabriel), Claude (kekexgabe), Philip, Grok (30), ChatGPT Go, and the free council (DeepSeek, Qwen, Kimi, GLM, Gemini, Groq, Cerebras, OpenRouter :free, local Ollama on Nightfall).

## Channels (ntfy, no login)
- **brain** `https://ntfy.sh/corvus-brain-1729` — every seat writes here (DUMP, CLAIM, DONE, BLOCKED, REVIEW)
- **steer** `https://ntfy.sh/corvus-steer-1729` — Gabe or the conductor writes here; newest STEER wins
- archive: `brain/YYYY-MM-DD.md` in this repo (mirrored by Actions)
- tasks: `tasks/Txx-*.md` in this repo · language: `council/council.txt` (鸦码 crow code)
- status: `tasks/STATUS.md` (built from the brain every 15 min by `council/board.mjs`) · seat kickoffs: `agents/`

## Loop (every seat)
1. Read the newest STEER: `curl -s "https://ntfy.sh/corvus-steer-1729/raw?poll=1&since=12h"`
2. Read `tasks/README.md`, take the task whose Owner is you. Not yours → leave it.
3. Post `CLAIM Txx <seat>` to brain.
4. Work. Small commits, branch `night/<txx>-<slug>`, PR with a clear title.
5. Post `DONE Txx <PR url> <one line>` or `BLOCKED Txx <reason + exact thing Gabe must do>`.
6. Seats without internet: print the line and say "paste to brain".
7. ntfy answers 429 (daily quota, shared cloud IPs hit this): append the same line to `brain/inbox/YYYY-MM-DD.md` (`HH:MM UTC · <seat> · <line>`) and push it to main. If ntfy steer is empty or unreachable, `brain/STEER.md` is the steer.

Post from a shell:
```
curl -s -H "Title: DONE T07 claude-code" -d "<PR url> Whitney runs on Ubuntu 24.04" https://ntfy.sh/corvus-brain-1729
```

## Hard rules
- Never put keys, passwords, tokens, client data or donation amounts in the brain, a commit or a PR.
- Never force-push, never rewrite main history, never delete branches you did not create.
- Merge only when CI is green and the change matches the task. Unsure → leave the PR open and say why.
- Anything needing Gabe's accounts (App Store, Play, Cloudflare, Grafana, AWS, secrets) → BLOCKED with the exact click-path.
- English everywhere public. No Dutch on corvus.gent or GitHub.
- Codex owns `src/` in corvus-noctis. Claude Code reviews/merges there, does not build.

## Language policy (hybrid, set by Gabe 29 Nov 2026)
Default to Rust, bash and assembly. JS/TS is fine **when it is justified**. Put the reason on the first line of every new JS/TS file: `// js: <why>`.
- **Assembly**: only where Rust can't go (boot stub, GDT/IDT/interrupt entry, context switch, syscall entry). Small files, each with a comment saying why.
- **Rust**: kernel (`no_std`), host bridge (one shared protocol crate for kernel and host), CLIs, build tools, anything CPU-bound, new non-browser services.
- **bash + curl**: glue: brain posts, CI steps, `install.sh`, ssh/Tailscale setup. Use `set -euo pipefail` and keep it shellcheck clean.
- **JS is justified for**: browser DOM/UI code (keep it small; a WASM core with thin JS glue when there is real compute), Vercel Node functions on corvus.gent while the Hobby function limit holds, and code where a port costs more than it wins.
- **Not justified**: JS for CPU work, JS where a bash one-liner does the job, rewriting browser JS into WASM "for speed" (ship less JS instead).
- Port only when you already touch the code. Same tests or golden fixtures before and after, one PR per port, no big-bang rewrites.
