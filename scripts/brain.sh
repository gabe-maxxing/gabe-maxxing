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
# Codex DONE/BLOCKED lines also go to the dated inbox on main, including when ntfy succeeds.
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

# Use a disposable checkout so reporting never touches the caller's task branch.
append_to_branch() (
  local branch=$1 path=$2 stamp=$3 line=$4 attempt dir
  dir=$(mktemp -d) || return 1
  trap 'rm -rf -- "$dir"' EXIT
  git clone -q --depth 1 --branch "$branch" "https://github.com/${REPO}.git" "$dir" || return 1
  cd "$dir" || return 1
  for attempt in 1 2 3; do
    # Another seat can append at the same EOF. Reapply to its new tip after a rejected push.
    git checkout -q --detach "origin/$branch" || return 1
    git pull -q --rebase origin "$branch" || return 1
    if [[ $branch == main && -f $path ]] &&
       cut -d' ' -f2- "$path" | grep -Fx -- "UTC · $SEAT · $line" >/dev/null; then
      return 0
    fi
    mkdir -p "$(dirname "$path")" || return 1
    if [[ -s $path && -n $(tail -c 1 "$path") ]]; then printf '\n' >> "$path" || return 1; fi
    printf '%s UTC · %s · %s\n' "$stamp" "$SEAT" "$line" >> "$path" || return 1
    git add -- "$path" && git commit -q -m "Record ${line%% *} from $SEAT" || return 1
    if git push -q origin "HEAD:refs/heads/$branch"; then return 0; fi
    echo "brain.sh: push to $branch failed (attempt $attempt/3)" >&2
  done
  return 1
)

validate() {  # brainbus = the Rust line checker (ISA, 280-char DMA rule, secret scan). Optional.
  local bin
  bin=$(command -v brainbus || true)
  [ -z "$bin" ] && [ -x "$(dirname "$0")/../bus/target/release/brainbus" ] && bin="$(dirname "$0")/../bus/target/release/brainbus"
  if [ -n "$bin" ]; then "$bin" check "$1" >/dev/null || die "line refused by brainbus (see message above)"; fi
  if [ "${#1}" -gt 280 ]; then die "line is ${#1} chars (max 280). Put details in a file/PR and post the link."; fi
}

post() {
  local line="$1" stamp verb task seat result failed=0
  validate "$line"
  [[ -n $line && $line != *$'\n'* && $line != *$'\r'* ]] || die "expected one nonempty line"
  read -r verb task seat result <<< "$line"
  if [[ $SEAT == codex && ( $verb == DONE || $verb == BLOCKED ) ]]; then
    [[ -n $task && $seat == codex && -n $result ]] || die "expected a task ID, codex and the report"
  fi
  stamp=$(date -u +'%F %H:%M')
  if via_ntfy "$BRAIN" "$line"; then echo "ntfy: ok"; else echo "ntfy: unavailable"; fi
  if [[ $SEAT == codex && ( $verb == DONE || $verb == BLOCKED ) ]]; then
    if append_to_branch main "brain/inbox/${stamp% *}.md" "${stamp#* }" "$line"; then echo "main inbox: ok"
    else echo "main inbox: failed" >&2; failed=1; fi
  fi
  if via_bus_pr "$line"; then echo "bus PR: ok"
  elif append_to_branch "$BUS_BRANCH" brain/bus/inbox.md "$stamp" "$line"; then echo "bus branch: ok"
  else echo "bus: failed" >&2; failed=1; fi
  (( failed == 0 )) || die "incomplete delivery; retry the reported line: $line"
}

# GitHub supplies the author association. Read the public bus with curl + jq if gh is absent.
bus_replies() {
  local since=$1 pr endpoint page=1 json
  pr=$(bus_pr) || pr=15
  endpoint="repos/${REPO}/issues/$pr/comments?per_page=100&since=$since"
  local filter='.[] | select(.author_association == "OWNER" or .author_association == "MEMBER" or .author_association == "COLLABORATOR") | .created_at + " " + (.body | split("\n")[0])'
  if have gh && gh api --paginate "$endpoint" --jq "$filter" 2>/dev/null; then return; fi
  have jq || return 1
  while json=$(curl -fsS -m 15 "https://api.github.com/$endpoint&page=$page"); do
    jq -r "$filter" <<< "$json" || return 1
    [[ $(jq length <<< "$json") == 100 ]] || return 0
    page=$((page + 1))
  done
  return 1
}

answers_since() {
  local prefix="ANSWER $1 $SEAT " since=$3 rows created line
  if rows=$(bus_replies "$since"); then
    while read -r created line; do
      if [[ $created < $since || $line != "$prefix"* ]]; then continue; fi
      printf '%s\n' "$line"; return 0
    done <<< "$rows"
  else
    # On a minimal seat the prompt directs Codex to confirm this hint with the reviewer.
    curl -fsS -m 15 "${STEER}/raw?poll=1&since=$2" 2>/dev/null |
      while IFS= read -r line; do
        if [[ $line == "$prefix"* ]]; then printf 'Unconfirmed ntfy reply; verify on the bus: %s\n' "$line"; break; fi
      done || true
  fi
}

ask() {
  local task="$1" q="$2" minutes="${3:-20}" start iso deadline got
  [[ "$task" =~ ^T[0-9]+$ ]] || die "task must look like T04"
  start=$(date -u +%s); iso=$(date -u +%Y-%m-%dT%H:%M:%SZ); deadline=$((start + minutes * 60))
  post "HELP ${task} ${SEAT} ${q}"
  echo "waiting up to ${minutes} min for: ANSWER ${task} ${SEAT} ..."
  while [ "$(date -u +%s)" -lt "$deadline" ]; do
    got=$(answers_since "$task" "$start" "$iso")
    if [ -n "$got" ]; then echo "$got"; return 0; fi
    sleep 60
  done
  echo "no answer in ${minutes} min: continue with your best guess and say so in DONE." >&2
  return 2
}

steer() {
  curl -s -m 15 "${STEER}/raw?poll=1&since=12h" || true
  if pr=$(bus_pr); then
    gh api --paginate "repos/${REPO}/issues/${pr}/comments?per_page=100" --jq '.[].body' 2>/dev/null \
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
