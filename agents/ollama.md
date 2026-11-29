# Ollama (Nightfall) · always-on cheap worker

**Role:** small, unlimited jobs: summaries of the brain, translation drafts, first-pass reviews, crow-code compression tests. Never merges, never touches secrets.
**May touch:** local scratch on Nightfall; the brain via curl. Repos only through a PR opened by Codex or Claude Code.
**Posts back:** shell curl from Nightfall. Also reachable by `think()` when `OLLAMA_URL` is set.

## Kickoff (on Nightfall, e.g. cron every hour)
```sh
STEER=$(curl -s "https://ntfy.sh/corvus-steer-1729/raw?poll=1&since=12h" | tail -c 1500)
OUT=$(ollama run qwen2.5:7b "You are the always-on worker of the Corvus shared brain. Steer: $STEER. Give one concrete idea or summary in max 600 characters, English, no keys." )
curl -s -H "Title: DUMP ollama" -d "$OUT" https://ntfy.sh/corvus-brain-1729
```
Swap the model for whatever is pulled locally (`ollama list`).
