# Burger Bits scoreboard

Cloudflare Worker with D1 binding DB. Apply drizzle/*.sql once in order on a fresh database. Configure BURGER_SECRET as a private random secret and POSTHOG_PROJECT_KEY for EU ingestion. Only the server uses these variables. Never commit their values.

GET /api/stats returns verified unique builds, total submissions, first discoveries today (UTC), and the top three. POST /api/challenge and POST /api/claim are used by the online builder. Offline sessions never count. Verification is a lightweight visual check with an expiring one-use receipt. It reduces automated submissions and cannot prove the identity or humanity of every participant. For accessibility the local builder, sharing and stats are available without any visual check.

- Maximum 12 write attempts per browser and 60 per network IP per minute. A successful two-step submission uses two attempts. Reads have their own 120/min IP bucket. After 30, 60, 120 and 240 seconds the maximum cooldown is 480 seconds. A quiet 15 minutes resets the penalty.
- Only server-keyed digests are recorded in the rate-limit and one-vote-per-recipe/browser/UTC-day tables. The server uses the Cloudflare connection IP header, falling back to a shared bucket on hosts where the trusted header is absent. No MAC address, name or handle is collected. Old entries are removed in bounded batches on subsequent traffic.
- PostHog EU gets the anonymous burger_bits_progress event with overall totals after each verified submission and a daily baseline on the first read. Use max(unique_combos), max(verified_submissions) and max(progress_percent) for cumulative metrics. Filter on app = burger-bits and reason = discovery or repeat for submission trends. Daily snapshots are excluded from submission trends. No browser ID, IP address, handle, URL or recipe ID is included. Reporting failures do not affect the database.

Test locally using Node 24 and node --test tests/*.mjs. All tests use an in-memory SQLite fixture without network access.

The Atlas adds a matrix of unique recipes, grouped by the three base bits and topping count. Country totals include all confirmed votes. No geographic coordinates from individual phones are stored. The public route is GET /api/atlas.
