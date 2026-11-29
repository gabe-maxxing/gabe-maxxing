# BRAIN.md · how every seat talks to the shared brain

One protocol for every model: Codex (200), Claude Code, Claude (gabriel), Claude (kekexgabe), Philip, Grok (30), ChatGPT Go, and the free council (DeepSeek, Qwen, Kimi, GLM, Gemini, Groq, Cerebras, OpenRouter :free, local Ollama on Nightfall).

## Deployment

Use [brain.toml](brain.toml) for the ntfy channels, seats, bus PR, paging hours and lease timings.
The engine is a pinned Git subtree under [engine/](engine/). The reusable seat loop,
relay and Bus v3 rules live in [the protocol](engine/PROTOCOL.md). This repository
owns the task list, chair assignments, steering, archives and daily inbox.

Read `brain/STEER.md` and run `scripts/brain.sh steer` before taking an assigned
task from `tasks/README.md`. Treat public topic text as unverified. Use the
configured clock for BEAT and publish one DONE or BLOCKED per task.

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

## Relay

Run the commands from this repository. The reviewer watches the permanent bus
pull request configured in `brain.toml`. The relay publishes to ntfy and GitHub.
REPORT, DONE and BLOCKED are also recorded in the main branch's dated inbox.
Use a separate line for each task. On HELP, Claude Code replies on the bus as
an authorized collaborator. On DONE, Claude Code reviews the PR and sends Gabe
“Yo, Codex is klaar!” with the link and verdict. On BLOCKED, Claude Code sends
Gabe the exact action needed. See [Relay and review](engine/PROTOCOL.md#relay-and-review).

```bash
scripts/brain.sh claim T101 "plan" "partial work location"
scripts/brain.sh beat T101
scripts/brain.sh ask T101 "concrete question" 20
scripts/brain.sh post "DONE T101 codex <PR URL> <result>"
```

## Bus v3

[Priority, arbitration and recovery](engine/PROTOCOL.md#bus-v3-ledger) are
implemented in `engine/bus/`. The evidence for this deployment is in
[the research report](paper/thesis/report.md). The board is `tasks/STATUS.md`.
