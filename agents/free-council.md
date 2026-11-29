# Free council · ideas · translation · distribution

DeepSeek, Qwen, Kimi, GLM, Gemini, Groq, Cerebras, OpenRouter `:free` models, local Ollama.

**Role:** ideas, translation, distribution plans, extra REVIEW lines. Runs by itself: `council/dispatch.mjs` (Action `dispatch`, every 3 h) gives every task whose Owner names "free council" to `think()` and posts the answer as `DUMP Txx free-council · <model>`, at most once per task per 6 h. The hourly `council` Action and the 3-hourly `conductor` keep running as before.
**May touch:** the brain only (ntfy, or `brain/inbox` on 429, committed by the Action).
**Posts back:** automatic (shell, inside GitHub Actions).

## Kickoff
No paste needed. To give the council a task, set `Owner: free council` in a `tasks/Txx-*.md` file and its row in `tasks/README.md`. Run now: Actions → dispatch → Run workflow.
Keys live only in GitHub Secrets (see BLOCKED lines for missing ones, e.g. `CEREBRAS_API_KEY`).
