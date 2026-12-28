# Landing page and market news deployment

The source changes are based on upstream commit 3394e8d4f75eee4b711e5c41b6cbee602cb8ce77.
The repository manifests say 18.1.0-PRO and the existing runtime/footer strings say
18.0.8-PRO. Applied to 18.6.0-PRO on 2026-12-28 (commit c9cffa2, rebased onto
529660f). The nine new-file hunks apply cleanly to 18.6.0; the five original
modification hunks do NOT (they were written for 18.1.0/18.0.8) and were re-authored
against the real files: backend/src/index.ts mounts liveNewsRouter after compression(),
backend/package.json adds the test:news script, src/pages/Home.tsx imports and mounts
LiveMarketNews before <CourseFramework />. Do not paste the original modification hunks
onto a newer tree.

## Behavior

The public landing page has a white, blue and green hero, functional stock search,
research overview, three feature cards and three news cards. Existing lower-page
sections are retained. Terminal routes keep their existing theme.

Both GET /api/public/live-news and GET /api/live-news use the same handler and cache.
The nginx configuration in the repository preserves /api/ without rewriting it.

News is loaded on demand from Moneycontrol Hindi's published Markets RSS:
https://hindi.moneycontrol.com/news/rss/feeds/markets.xml
Headlines are in Hindi; each card links directly to the publisher.
Only titles, source names, publication dates and original article links are used.
No full articles, descriptions, images or scraped article pages are served.
Feed availability and any publisher permission needed for public website reuse
must be checked before enabling the production integration. ET and Mint were not
selected because their RSS pages explicitly restrict commercial reuse.

The process-local cache refreshes after 15 minutes; concurrent misses share one
fetch. Failed upstream requests have a 60-second cooldown. Last good data can be
served for up to six hours and is explicitly labelled stale. Beyond that, or on a
cold failure, the endpoint returns 503 with a disclaimer and Retry-After.
With multiple backend processes, each process maintains its own bounded cache.

The route permits 60 requests per minute per client. Only a loopback nginx socket
is trusted to supply the last X-Forwarded-For address. If nginx is on another host,
review this keying logic rather than trusting arbitrary forwarded headers.

## Validate before deployment

1. Check current git status, server logs and the deployed commit/version.
2. Back up every affected source file before editing and archive
   /var/www/marketbeacon/frontend/dist outside the served directory.
3. Run npm ci and npm run build at the repository root, then npm ci,
   npm run build and npm run test:news in backend (Node 24 for the tests).
4. Deploy the backend and frontend together using the existing process manager.
   Do not change auth, database, strategies or nginx routing for this feature.
5. curl -i https://marketbeaconpro.com/api/public/live-news and
   curl -i https://marketbeaconpro.com/api/live-news must both return JSON.
   A 200 response must contain nonempty valid items, fetchedAt and disclaimer.
   A 503 is an observable upstream failure, not successful live verification.
6. Test cache timestamps stay unchanged within fifteen minutes. Verify explicit
   stale/unavailable states when the upstream fails. Verify 429 under a bounded
   rate-limit test in staging.
7. In desktop and mobile browsers, inspect the landing page, keyboard stock
   search, original publisher links, loading/error states, disclaimer and existing
   navigation. Verify the footer version matches the deployed release.
8. Inspect application and nginx logs. If validation fails, restore the backed-up
   source/build and restart only the affected backend process.

## Verification (performed 2026-12-28)

On the rebased 18.6.0-PRO tree (commit c9cffa2, parent 529660f):

- `npm ci` + `npm run build` at the repo root: PASS.
- Backend: `npm ci`, `npm run build`, `npm run test:news`: PASS, 16/16 tests
  (8 cache, 4 parser/feed, 4 route/rate-limit/503).
- End-to-end: the built router served real Moneycontrol Hindi headlines over HTTP
  (3 cards rendered on the landing page with source, IST timestamps and outbound
  links to hindi.moneycontrol.com). No horizontal overflow at ~756px viewport.
- Live baseline before deploy: `https://marketbeaconpro.com/api/public/live-news`
  returned 404 (endpoint not yet deployed). The upstream feed itself returns a
  valid 61KB RSS document.

Deployed status: NOT YET. VPS SSH on 165.99.223.76:2222 rejects the available keys
(root/ubuntu/admin/debian all Permission denied; ssh-agent has no identities) and
the repository has no deploy workflow, so nothing has been shipped to production.
The live site is unchanged and the endpoint still 404s until the steps below run.

## Deploy steps (still to run)

1. Back up /var/www/marketbeacon (source + frontend/dist archive outside the served
   directory) and note the current release commit.
2. Copy the built backend `dist/` and frontend `dist/` to the server, or rebuild on
   the server with the existing process manager. Do not touch auth, DB, strategies
   or nginx routing.
3. Restart only the backend process, then verify with real requests:
   `curl -i https://marketbeaconpro.com/api/public/live-news` and the
   `/api/live-news` alias must both return JSON with non-empty items, fetchedAt and
   the disclaimer. A 503 is an upstream failure, not success.
4. Reload the landing page and confirm the three cards, the disclaimer and that the
   stock search still works; then check app/nginx logs.
5. Rollback: restore the backup and restart the backend process only.

Known bug fixed in this commit: a component that skips its fetch when
`document.hidden` is true leaves the skeleton on screen forever in a background tab.
The shipped component always loads on mount and skips only the interval refresh.
