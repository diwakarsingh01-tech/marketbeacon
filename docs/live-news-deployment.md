# Landing page and market news deployment

The source changes are based on upstream commit 3394e8d4f75eee4b711e5c41b6cbee602cb8ce77.
The repository manifests say 18.1.0-PRO and the existing runtime/footer strings say
18.0.8-PRO. Compare the deployed source and commit before applying these changes to
the requested 18.6.0-PRO server. Do not replace newer server code with this checkout.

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

## Verification in the editing environment

Native Node cache tests can run without installed dependencies.
Dependency installation was blocked by DNS access to registry.npmjs.org.
VPS SSH access was blocked by the environment with Operation not permitted.
A local full build and live HTTP/browser tests therefore remain unverified.
Eight cache tests passed locally, and the backend TypeScript files passed native
Node syntax checks. Parser and HTTP route tests are included but require a built
backend and installed dependencies. The change set includes CI checks for both
builds and all news tests.

Publishing a GitHub review branch was rejected by the connector with HTTP 403
Resource not accessible by integration. The local GitHub CLI has no authenticated
account. No remote branch, PR or deployment has been created.
