# T18 · Success cache (learned caching from what worked)
Owner: Codex · Repo: gabe-maxxing/gabe-maxxing (`council/cache/`)

Cache by outcome, not just by text:
1. Every DONE in the brain = a "success story": (task type, seat, zipped message, unzipped version, tokens, € , time, review verdict). Store as JSONL `council/cache/stories.jsonl`.
2. Before routing a new task: embed it (free embedding model), find the 3 nearest successful stories → reuse their seat, dialect and prompt skeleton (= few-shot from our own history). Failures (BLOCKED, bad REVIEW) are stored too, as negative examples.
3. Provider prompt caching: put codebook + seat profile first and identical in every call, so it is cached once per seat (send once at onboarding / when a key is lent).
4. Report hit rate and tokens saved per night in tasks/STATUS.md. Flag anything surprising as `HMM <finding>` in the brain.
