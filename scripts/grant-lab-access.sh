#!/bin/sh
# Grant read access to a private lab repo and close the request issue.
# Usage: scripts/grant-lab-access.sh <github-user> <lab-repo> [<public-repo> <issue-number>]
#   e.g. scripts/grant-lab-access.sh octocat crowzip-lab crowzip 12
set -eu
user="$1"; lab="$2"
gh api -X PUT "repos/gabe-maxxing/$lab/collaborators/$user" -f permission=pull >/dev/null
echo "invited $user to gabe-maxxing/$lab (read)"
if [ $# -ge 4 ]; then
  gh api "repos/gabe-maxxing/$3/issues/$4/comments" -f body="Access granted to gabe-maxxing/$lab. Check your GitHub invitations." >/dev/null
  gh api -X PATCH "repos/gabe-maxxing/$3/issues/$4" -f state=closed -f state_reason=completed >/dev/null
  echo "closed $3#$4"
fi
