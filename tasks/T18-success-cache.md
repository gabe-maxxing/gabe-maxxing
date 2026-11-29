# T18 · Success cache (learned caching from what worked)
Owner: Codex · Repo: gabe-maxxing/gabe-maxxing (`council/cache/`)

Cache by outcome, not just by text:
1. Every DONE in the brain = a "success story": (task type, seat, zipped message, unzipped version, tokens, € , time, review verdict). Store as JSONL `council/cache/stories.jsonl`.
2. Before routing a new task: embed it (free embedding model), find the 3 nearest successful stories → reuse their seat, dialect and prompt skeleton (= few-shot from our own history). Failures (BLOCKED, bad REVIEW) are stored too, as negative examples.
3. Provider prompt caching: put codebook + seat profile first and identical in every call, so it is cached once per seat (send once at onboarding / when a key is lent).
4. Report hit rate and tokens saved per night in tasks/STATUS.md. Flag anything surprising as `HMM <finding>` in the brain.

## Agent selection pipeline (Gabe, 02:07)
Input = a prompt describing the agent you want ("cheap, careful reviewer, reads Chinese").
1. **EV shortlist (cheap, first)**: EV(seat) = P(success | seat, task type) × value − € − time, from stories.jsonl. Keep top 3.
2. **Persona match**: embed the description, nearest neighbours in the T20 persona DB, re-rank the shortlist.
3. **Probe**: send a tiny canary version of the task to the top 2 (≤200 tokens), judge, pick the winner.
4. **Learn**: outcome goes back into stories.jsonl (bandit update), so step 1 gets sharper every night.
