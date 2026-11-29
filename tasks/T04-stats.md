# T04 · Better stats: Cloudflare, Grafana, AWS
Owner: Claude Code (cloud) · Repo: Corvus-gent/loading-website

Today stats = PostHog + Redis + `api/stats.js`. Goal: real observability on free tiers, €0.

1. Research (write `docs/observability.md`, short): Cloudflare Web Analytics (free, cookieless) vs Vercel Analytics; Grafana Cloud free tier limits; Vercel log drains → Grafana Loki; AWS free tier (CloudWatch, S3 for raw events) and whether AWS adds anything here. Pick ONE stack for corvus.gent and say why.
2. PR `night/t04-observability`: wire the chosen stack behind env vars (no keys in code), off when vars are missing, a `/stats` panel that shows the new numbers when available.
3. BLOCKED lines for every account/secret Gabe must create, with click-paths.
