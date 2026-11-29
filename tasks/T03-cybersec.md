# T03 · Cybersec
Owner: Claude Code (cloud) · Repo: Corvus-gent/loading-website

1. PR #175 "Address Aikido findings" (open since 27 Nov): rebase on main, fix conflicts, run tests, merge when green.
2. New PR `night/t03-headers`: audit `vercel.json` + `middleware.js` for CSP, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, frame-ancestors; rate-limit recap auth + chat endpoints; confirm recap admin and Redis routes never leak private hours.
3. Add `SECURITY.md` (report to hello@corvus.gent).
4. Post DONE/BLOCKED. Anything needing Gabe (e.g. Vercel firewall toggle) → exact click-path.
