#!/usr/bin/env bash
# brain.sh · the relay between seats (Codex ↔ Claude Code ↔ Gabe). bash + curl (+ gh if present).
#   brain.sh post "DONE T04 codex <PR url> <one line>"   # DONE / BLOCKED / CLAIM / REPORT
#   brain.sh ask  T04 "question for Claude" [minutes]      # HELP, then wait for "ANSWER T04 <seat>"
#   brain.sh steer                                         # newest steer lines (12 h)
#   brain.sh claim T04 "<plan>" ["<last will>"]            # CLAIM + WILL (lease 2 h, like MQTT LWT)
#   brain.sh beat  T04                                     # heartbeat, every ~15 min while working
#   brain.sh release T04 "<why>"                           # give the task back
# Every line goes to ntfy AND to the bus PR (wakes Claude Code instantly). If gh is missing,
# the line is committed to brain/bus/inbox.md on branch brain/bus, which also wakes Claude via CI.
# Never put keys, tokens or amounts in a line.
set -euo pipefail

REPO="gabe-maxxing/gabe-maxxing"
BRAIN="https://ntfy.sh/corvus-brain-1729"
STEER="https://ntfy.sh/corvus-steer-1729"
BUS_BRANCH="brain/bus"
SEAT="${BRAIN_SEAT:-codex}"

die() { echo "brain.sh: $*" >&2; exit 1; }
have() { command -v "$1" >/dev/null 2>&1; }

bus_pr() {
  have gh || return 1
  gh pr list -R "$REPO" --head "$BUS_BRANCH" --state open --json number --jq '.[0].number' 2>/dev/null | grep -E '^[0-9]+$'
}

via_ntfy() {  # $1 = topic url, $2 = line
  local title code
  title=$(printf '%s' "$2" | cut -d' ' -f1-3)
  code=$(curl -s -m 15 -o /dev/null -w '%{http_code}' -H "Title: ${title}" -d "$2" "$1" || echo 000)
  [ "$code" = 200 ]
}

via_bus_pr() {  # comment on the bus PR → instant wake for Claude Code
  local pr; pr=$(bus_pr) || return 1
  gh pr comment "$pr" -R "$REPO" --body "$1" >/dev/null
}

via_bus_branch() {  # no gh: commit to brain/bus → CI on the bus PR → Claude Code wakes
  local dir; dir=$(mktemp -d)
  git clone -q --depth 5 --branch "$BUS_BRANCH" "https://github.com/${REPO}.git" "$dir" || return 1
  printf '%s UTC · %s · %s\n' "$(date -u +'%F %H:%M')" "$SEAT" "$1" >> "$dir/brain/bus/inbox.md"
  ( cd "$dir" && git add brain/bus/inbox.md && git commit -q -m "bus: ${1:0:60}" \
      && { git push -q origin "$BUS_BRANCH" || { git pull -q --rebase origin "$BUS_BRANCH" && git push -q origin "$BUS_BRANCH"; }; } )
  local rc=$?; rm -rf "$dir"; return $rc
}

validate() {  # brainbus = the Rust line checker (ISA, 280-char DMA rule, secret scan). Optional.
  local bin
  bin=$(command -v brainbus || true)
  [ -z "$bin" ] && [ -x "$(dirname "$0")/../bus/target/release/brainbus" ] && bin="$(dirname "$0")/../bus/target/release/brainbus"
  if [ -n "$bin" ]; then "$bin" check "$1" >/dev/null || die "line refused by brainbus (see message above)"; fi
  if [ "${#1}" -gt 280 ]; then die "line is ${#1} chars (max 280). Put details in a file/PR and post the link."; fi
}

post() {
  local line="$1" ok=0
  [ -n "$line" ] || die "empty line"
  validate "$line"
  if via_ntfy "$BRAIN" "$line"; then echo "ntfy: ok"; ok=1; else echo "ntfy: failed (429?)"; fi
  if via_bus_pr "$line"; then echo "bus PR: ok"; ok=1
  elif via_bus_branch "$line"; then echo "bus branch: ok"; ok=1
  else echo "bus: failed"; fi
  [ "$ok" = 1 ] || die "nothing reached the brain. Print the line and ask Gabe to paste it: $line"
}

answers_since() {  # $1 = task, $2 = unix start, $3 = ISO start
  local pat="ANSWER $1 ${SEAT}"
  curl -s -m 15 "${STEER}/raw?poll=1&since=$2" 2>/dev/null | grep -i -m1 "^${pat}" || true
  local pr
  if pr=$(bus_pr); then
    gh api "repos/${REPO}/issues/${pr}/comments?per_page=100" \
      --jq ".[] | select(.created_at >= \"$3\") | .body" 2>/dev/null | grep -i -m1 "^${pat}" || true
  fi
}

ask() {
  local task="$1" q="$2" minutes="${3:-20}" start iso deadline got
  [[ "$task" =~ ^T[0-9]+$ ]] || die "task must look like T04"
  start=$(date -u +%s); iso=$(date -u +%Y-%m-%dT%H:%M:%SZ); deadline=$((start + minutes * 60))
  post "HELP ${task} ${SEAT} ${q}"
  echo "waiting up to ${minutes} min for: ANSWER ${task} ${SEAT} ..."
  while [ "$(date -u +%s)" -lt "$deadline" ]; do
    got=$(answers_since "$task" "$start" "$iso" | head -1)
    if [ -n "$got" ]; then echo "$got"; return 0; fi
    sleep 60
  done
  echo "no answer in ${minutes} min: continue with your best guess and say so in DONE." >&2
  return 2
}

steer() {
  curl -s -m 15 "${STEER}/raw?poll=1&since=12h" || true
  if pr=$(bus_pr); then
    gh api "repos/${REPO}/issues/${pr}/comments?per_page=100" --jq '.[].body' 2>/dev/null \
      | grep -iE "^(STEER|ANSWER) " | tail -20 || true
  fi
}

case "${1:-}" in
  post)  shift; post "${*:?line}" ;;
  ask)   shift; ask "${1:?task}" "${2:?question}" "${3:-20}" ;;
  steer) steer ;;
  claim) shift; post "CLAIM ${1:?task} ${SEAT} ${2:-}"; [ -n "${3:-}" ] && post "WILL ${1} ${SEAT} ${3}"; true ;;
  beat)  shift; post "BEAT ${1:?task} ${SEAT}" ;;
  release) shift; post "RELEASE ${1:?task} ${SEAT} ${2:-}" ;;
  *) sed -n '2,8p' "$0"; exit 1 ;;
esac
