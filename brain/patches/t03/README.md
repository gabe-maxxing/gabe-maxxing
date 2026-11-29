# T03 handoff · Corvus-gent/loading-website

The 29 Nov night run did all of T03 locally but could not push: this scheduled task's session only had gabe-maxxing/gabe-maxxing authorized, so the git proxy refused writes to Corvus-gent/loading-website. Nothing was pushed or merged there.

Tested locally on Node 22 + Redis 7: `npm run build`, `python3 tools/site/csp.py` (325 rules checked), `node tools/site/test-basic.mjs` (all green).

## Apply (from a clone of loading-website)

```sh
git fetch origin
# 1. PR #175 rebased on main
git checkout -b night/t03-aikido origin/codex/aikido-fixes
git rebase origin/main
#    vercel.json conflicts 3x: keep BOTH sides each time (recap rewrites + posthog/spread rewrites, recap-admin headers + CSP rules)
git am /path/to/0006-*.patch      # if it does not apply cleanly: npm run build && python3 tools/site/csp.py --write
git push -u origin night/t03-aikido   # new branch, no force-push: open a PR that supersedes #175, then close #175
# 2. headers PR on top
git checkout -b night/t03-headers
git am /path/to/0007-*.patch
git push -u origin night/t03-headers
```

## What changed

- **0006** (goes into #175): CSP regenerated for routes added on main since 27 Nov (`/recap`, `/recap/chat`, `/admin/recap`), and `connect-src http://localhost:11434 http://127.0.0.1:11434` on `/recap/chat` only, because the chat talks to the visitor's local Ollama from the browser and #175's strict CSP would block it.
- **0007** (`night/t03-headers`):
  - `vercel.json`: site-wide HSTS `max-age=63072000` (no includeSubDomains/preload, so nothing on a subdomain can break), `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, and a `Permissions-Policy` (camera/mic/geolocation self, payment/usb/serial/hid/bluetooth/topics off) that skips `/curiosity*`, which keeps its own policy for the embedded game.
  - `api/_recap-chat.js`: limit of 20 requests per minute per daily IP hash (Redis); fails open if Redis is down.
  - `tests/recap-chat.mjs`, `tests/security-headers.mjs`, plus npm scripts `test:recap` and `test:security`, so CI's test-basic now runs them. Before this, `tests/recap.mjs` existed but CI never ran it.
  - `SECURITY.md`: report to hello@corvus.gent.

## Audit notes (no change needed)

- Recap login (`api/_recap-auth.js`) already limits to 5 tries per 15 min per IP, compares in constant time, and uses a `__Host-` HttpOnly SameSite=Strict cookie.
- Private hours: `filterWeek`/`publicHour` return only `{status:'private'}` for private hours. Page, JSON and OG image all render from the filtered week, history never leaves the server, and `tests/recap.mjs` asserts this. Recap storage is a private Vercel Blob, not Redis. `weekItinerary` returns 410.
- `middleware.js`: no header gaps. The curl reply sets its own strict CSP, and `/api/_leads` + `/api/_openrisk` return 404.
