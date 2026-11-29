# T21 · Rust/bash/asm hybrid: port when touched
Owner: Codex (corvus-noctis, tools) · Claude Code (reviews; cloud repos) · Repos: all

Policy: see "Language policy" in `BRAIN.md`. JS stays only when it is justified (`// js: <why>` on line 1).

1. corvus-noctis: audit languages under `src/`. Move anything that isn't Rust `no_std` or minimal assembly to those. List every `.S`/`.asm` file with its reason in `src/ASM.md`. QEMU CI must stay green.
2. Host bridge: one shared Rust crate for the kernel↔host protocol (no_std + std features). Web console uses it through WASM with thin JS glue.
3. `council/board.mjs` and dispatch: port to a Rust CLI with identical `tasks/STATUS.md` output (golden test against the current output).
4. Brain posting and CI glue: bash + curl, shellcheck in CI.
5. corvus.gent: no rewrite. Add `// js: <why>` to new files only. Shrink client JS where possible (biggest win: the PostHog SDK).
One PR per step. Post CLAIM/DONE/BLOCKED as usual.
