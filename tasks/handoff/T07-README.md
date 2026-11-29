# T07 handoff · stayawake on Ubuntu

The night/t07-ubuntu work for gabe-maxxing/stayawake is finished and tested,
but this cloud run had no push access to gabe-maxxing/stayawake (the scheduled
task only had gabe-maxxing/gabe-maxxing). The full commit is in
`T07-stayawake-ubuntu.patch` (based on stayawake main 4f1b5d9).

Apply and open the PR:

```bash
cd stayawake && git checkout main && git pull
git checkout -b night/t07-ubuntu
curl -sL https://raw.githubusercontent.com/gabe-maxxing/gabe-maxxing/night/t07-ubuntu/tasks/handoff/T07-stayawake-ubuntu.patch | git am
git push -u origin night/t07-ubuntu   # then open the PR, merge when CI is green
```

Tested in an Ubuntu 24.04 container: real systemd-logind (inhibitor shown in
`systemd-inhibit --list`, released on off), real GNOME gsettings fallback
(keyfile backend, values restored), `tests/linux.sh` (7 cases with test
doubles: lid-lock fallback, watchdog, unit path, install/uninstall),
`tests/updates.sh`, ShellCheck clean, `systemd-analyze verify` clean on the
unit. macOS `show_sleep_state` (pmset) and the macOS `--help` text are
byte-identical to main. CI itself has not run yet (needs the push).

Open PRs #2, #7, #8, #9 (and #10) were not touched: no access from this run.
