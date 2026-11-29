# T09 · Corvus OS: process/thread viewer
Owner: Codex (owns src/) · Repo: gabe-maxxing/corvus-noctis

1. `ps` view in the kernel shell: list tasks/threads, arrow keys + Enter to open one, Esc back.
2. Detail pane: state, ticks, memory, plus a one-line plain-English explanation per process (static table now; hook for a local minimal model later via the host bridge).
3. Mirror in the web console. QEMU CI checks for navigation. PR; Claude Code merges.
