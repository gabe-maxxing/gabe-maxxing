# T07 · Whitney v2 on Ubuntu
Owner: Claude Code (cloud, Linux container = real test box) · Repo: gabe-maxxing/stayawake

1. Linux backend: `systemd-inhibit` (sleep, idle, lid switch), GNOME fallback via `gsettings`. Same CLI as macOS: `stayawake on|off|status`, Whitney watchdog included.
2. One script with OS detection; macOS path (pmset) untouched.
3. `install.sh` + systemd user unit. CI matrix ubuntu-latest + macos-latest, shellcheck.
4. README Ubuntu section. PR `night/t07-ubuntu`, merge when green. Close or merge stale PRs #2, #7, #8, #9 if green and still valid.
