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

## Relay: seats ping each other, not only Gabe
Codex (and any seat with a shell) talks to Claude Code through `scripts/brain.sh`:
```
scripts/brain.sh post "DONE T04 codex <PR url> <one line>"   # also CLAIM / BLOCKED / REPORT
scripts/brain.sh ask  T04 "<question>" 20                    # HELP, waits ≤20 min for ANSWER
scripts/brain.sh steer                                       # newest STEER/ANSWER lines
```
- Every line goes to ntfy **and** the **bus PR** (open draft PR from branch `brain/bus`, never merged). A comment on the bus PR wakes Claude Code at once. With no `gh`, the line is committed to `brain/bus/inbox.md` on that branch; its CI run wakes Claude too.
- Codex final reports also go to `brain/inbox/YYYY-MM-DD.md` on main, one line per task in the format `HH:MM UTC · codex · DONE Txx codex <PR url> <result>` (or `BLOCKED` with the required action). This applies even when ntfy accepts the message. The relay writes the daily record before waking the reviewer and reports failed inbox or bus delivery to its caller.
- Claude Code subscribes to the bus PR. On **DONE** it reads the PR, reviews it, and pings Gabe ("Yo, Codex is klaar!" + verdict). On **HELP** it replies `ANSWER Txx <seat> <text>` on the bus PR and ntfy steer. On **BLOCKED** it pings Gabe with exactly what he must do.
- Answer a HELP request with a comment on the bus PR from a GitHub owner, member or collaborator. Start the first line with `ANSWER Txx <seat> `. A seat without `gh` can send HELP by pushing to the bus branch and read the reviewer's public PR comment with `curl` and `jq`. A branch commit wakes the reviewer but does not serve as an ANSWER. If GitHub is unreachable, verify an ntfy-only hint with the reviewer before acting.
- `ask` timed out → continue with your best guess and say so in DONE.
- Line format, first word fixed: `CLAIM|DONE|BLOCKED|HELP|REPORT|ANSWER|STEER Txx <seat> …`. No keys, tokens or amounts.

## Bus v3: rules borrowed from CPUs, robots and IoT (measured: `paper/thesis/report.md` §3.5)
| Rule | Borrowed from | What you do |
|---|---|---|
| Interrupts, not polling | CPU IRQ | Post on the bus PR; Claude Code wakes in ~27 s (measured). Polling is only the safety net. |
| Priority levels | IRQ levels, CAN ids | BLOCKED 0 · HELP 1 · ANSWER/STEER 2 · DONE 3 · REVIEW 4 · CLAIM/RELEASE/WILL 5 · BEAT 6 · REPORT/NOTE/DUMP 7. Lower wins. |
| Claim = lock, first wins | CAN arbitration | `brain.sh claim Txx "<plan>" "<last will>"`. If the bus says someone holds it, back off and pick another task. |
| Lease + heartbeat | Kubernetes Lease, ROS 2 liveliness | `brain.sh beat Txx` about every 15 min. No beat for the lease (2 h default) means the task is free again. |
| Last will | MQTT LWT | The WILL text is published for you if your lease runs out (where your partial work is). |
| Retained, versioned state | MQTT retained, ROS 2 transient_local, cache coherence | `tasks/STATUS.md` is the cache. Re-read only tasks whose version changed. |
| At-least-once + dedup | MQTT QoS 1 | Posting to ntfy and the bus twice is fine; the ledger drops repeats (same op/task/seat within 15 min). |
| Payload by reference | DMA | Max 280 chars per line. Long reports, diffs and click-paths go in a file or PR; post the link. |
| Restart limit | Erlang/OTP supervisor | 3 expired leases on one task → escalate to Gabe instead of retrying forever. |
| The human is the serial part | Amdahl's law | DONE/BLOCKED between 23:00 and 08:00 Brussels go into one morning digest, unless the line says `!urgent`. |
Checker: `bus/` (Rust, `brainbus check "<line>"`), used by `scripts/brain.sh` when built.
