#!/usr/bin/env bash
# Exercise real Git pushes in an isolated bare repo. Both notification services are fixtures.
set -euo pipefail
relay=$(cd "$(dirname "$0")/.." && pwd)/scripts/brain.sh
fixture=$(mktemp -d)
trap 'rm -rf -- "$fixture"' EXIT
cd "$fixture"
export GIT_CONFIG_GLOBAL="$fixture/gitconfig" GIT_CONFIG_NOSYSTEM=1
export BRAIN_SEAT=codex BUS_LOG="$fixture/comments" REPLIES="$fixture/replies.json"
git config --global user.name Fixture
git config --global user.email fixture@example.invalid
git config --global protocol.allow never
git config --global protocol.file.allow always
git config --global "url.file://$fixture/remote.git.insteadOf" https://github.com/gabe-maxxing/gabe-maxxing.git
git init -q -b main seed
git -C seed commit -q --allow-empty -m Initial
git -C seed branch brain/bus
git clone -q --bare seed remote.git

mkdir bin
cat > bin/gh <<'GH'
#!/usr/bin/env bash
set -eu
[[ ${BUS_AVAILABLE:-1} == 1 ]] || exit 1
case "$1 $2" in
  'pr list') echo 15 ;;
  'api --paginate') jq -r "${!#}" "$REPLIES" ;;
  'pr comment') printf '%s\n' "${!#}" >> "$BUS_LOG" ;;
  *) exit 1 ;;
esac
GH
cat > bin/curl <<'CURL'
#!/usr/bin/env bash
case "$*" in
  *api.github.com*) cat "$REPLIES" ;;
  *'poll=1'*) exit 0 ;;
  *) printf '%s' "${NTFY_CODE:-200}" ;;
esac
CURL
chmod +x bin/gh bin/curl
export PATH="$fixture/bin:$PATH"

day="brain/inbox/$(date -u +%F).md"
inbox() { git --git-dir=remote.git show "main:$day"; }
done_line='DONE T21 codex fixture kernel passed'
blocked='BLOCKED T04 codex fixture reviewer action needed'
"$relay" post "$done_line"
"$relay" post "$done_line"
NTFY_CODE=429 BUS_AVAILABLE=0 "$relay" post "$blocked"
[[ $(inbox | wc -l) -eq 2 ]]
inbox | grep -Ex '[0-9]{2}:[0-9]{2} UTC · codex · DONE T21 codex fixture kernel passed'
inbox | grep -F "$blocked"
grep -Fx "$done_line" "$BUS_LOG"
git --git-dir=remote.git show brain/bus:brain/bus/inbox.md | grep -F "$blocked"

"$relay" post 'CLAIM T19 codex fixture'
[[ $(inbox | wc -l) -eq 2 ]]
if "$relay" post 'BLOCKED T19 missing seat'; then exit 1; fi

# Concurrent reports to the same date must both survive a non-fast-forward retry.
"$relay" post 'DONE T31 codex concurrent one' & first=$!
"$relay" post 'DONE V2-DEMO codex concurrent two' & second=$!
wait "$first"
wait "$second"
[[ $(inbox | wc -l) -eq 4 ]]
inbox | grep -F 'codex · DONE T31 codex concurrent one'
inbox | grep -F 'codex · DONE V2-DEMO codex concurrent two'

# Exercise HELP/ANSWER through gh and through the public bus when gh is unavailable.
cat > "$REPLIES" <<'JSON'
[
  {"created_at":"2000-01-01T00:00:00Z","author_association":"OWNER","body":"ANSWER T04 codex stale"},
  {"created_at":"2099-01-01T00:00:00Z","author_association":"OWNER","body":"ANSWER T04 codex-other wrong seat"},
  {"created_at":"2099-01-01T00:00:00Z","author_association":"NONE","body":"ANSWER T04 codex outside reply"},
  {"created_at":"2099-01-01T00:00:00Z","author_association":"OWNER","body":"ANSWER T04 codex review the failing check"}
]
JSON
"$relay" ask T04 'fixture question' 1 | grep -Fx 'ANSWER T04 codex review the failing check'
BUS_AVAILABLE=0 NTFY_CODE=429 "$relay" ask T04 'fixture follow-up' 1 | grep -Fx 'ANSWER T04 codex review the failing check'

# Successful ntfy and a bus comment must not hide a rejected daily-inbox push.
printf '#!/bin/sh\nexit 1\n' > remote.git/hooks/pre-receive
chmod +x remote.git/hooks/pre-receive
if "$relay" post 'DONE T20 codex rejected'; then exit 1; fi
grep -Fx 'DONE T20 codex rejected' "$BUS_LOG"
if BUS_AVAILABLE=0 "$relay" post 'HELP T20 codex no bus'; then exit 1; fi
echo 'Brain relay delivery checks passed.'
