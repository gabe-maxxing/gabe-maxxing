# Ollama (Nightfall) · always-on cheap worker

**Role:** small, unlimited jobs: summaries of the brain, translation drafts, first-pass reviews, crow-code compression tests. Never merges, never touches secrets.
**May touch:** local scratch on Nightfall; the brain via curl. Repos only through a PR opened by Codex or Claude Code.
**Posts back:** shell curl from Nightfall. Also reachable by `think()` when `OLLAMA_URL` is set.

## Kickoff (on Nightfall, e.g. cron every hour)
```sh
STEER=$(scripts/brain.sh steer | tail -c 1500)
OUT=$(ollama run qwen2.5:7b "You are the always-on worker of the Corvus shared brain. Steer: $STEER. Give one concrete idea or summary in one line of up to 200 characters, English, no keys." )
OUT=$(printf '%s' "$OUT" | tr '\r\n' '  ')
BRAIN_SEAT=ollama scripts/brain.sh post "DUMP ${TASK_ID:?assigned task} ollama ${OUT:0:200}"
```
Swap the model for whatever is pulled locally (`ollama list`).
