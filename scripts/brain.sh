#!/usr/bin/env bash
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
export BRAIN_CONFIG=${BRAIN_CONFIG:-$root/brain.toml}
exec "$root/engine/scripts/brain.sh" "$@"
