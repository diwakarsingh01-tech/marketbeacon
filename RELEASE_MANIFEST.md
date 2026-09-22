# MarketBeacon Pro release manifest

## 2026-09-22 unified brand icon

- Live site: `https://marketbeaconpro.com`
- Frontend release: `/var/www/marketbeacon/frontend/releases/brand-icon-20260922`
- Standardized the website, navigation, install prompt, favicon, Apple touch icon, PWA icons, structured data and social preview on one navy, white and gold lighthouse mark.
- Added dedicated 16px and 32px browser assets plus a safe-zone-padded Android maskable icon.
- Raster assets are generated from `public/brand-mark.svg` by `scripts/generate-brand-assets.mjs` to prevent future visual drift.
- Frontend build and 69-route prerender passed; desktop rendering and all generated image dimensions were visually verified before deployment.

## 2026-09-22 dashboard model portfolio snapshot

- Live dashboard: `https://marketbeaconpro.com/app` (sign-in required).
- Served frontend: `/var/www/marketbeacon/frontend/releases/snapshot-20260922`; `dist` and `current` point to this release. Previous release remains at `/var/www/marketbeacon/frontend/releases/portfolio-20260922` for rollback.
- Replaced the quoted eight-tile Market overview strip with a live-data model portfolio snapshot: total value, overall return, realized and unrealized P&L, historical value chart and latest closed trade. The existing compact market context in the dashboard header remains.
- Booked-trade and calendar links select the matching model portfolio tab through the `view` query parameter. No backend or trading logic was changed for this release.
- Frontend and backend builds passed. Browser checks passed at 1440, 390 and 320 pixels on preview and deployed assets: values match the public API, chart renders, no horizontal overflow, links select the correct tabs, retry works and optional history failures preserve the summary.
- Signed-in dashboard layout was tested with a browser-only auth fixture, without creating an account or accessing private customer data. Portfolio data came from public production endpoints.
- Verification: `node scripts/verify-portfolio-snapshot.mjs https://marketbeaconpro.com`; screenshots/report in `audit_reports/portfolio-snapshot/`.

## 2026-09-22 model portfolio reporting

- Live route: `https://marketbeaconpro.com/model-portfolio/`
- Frontend release: `/var/www/marketbeacon/frontend/releases/portfolio-20260922`
- Previous served frontend: `/var/www/marketbeacon/frontend/backups/portfolio-20260922`
- Previous backend engine: `/opt/marketbeacon-backend/backups/portfolio-20260921-2000/modelPortfolioEngine.js`
- Only `services/modelPortfolioEngine.js` and the new `services/modelPortfolioReporting.js` were deployed to the existing backend; unrelated local backend edits were not deployed.
- Rule version `3.2-mp2` enforces existing strategy/basket eligibility for new entries and averaging. Historical transactions were not reset or recalculated.
- Closed trades include original purchases, averaging history, dates, prices, targets, reasons, quantity and realized P&L. Monthly calendar reconciles to the transaction ledger. Complete journal pagination replaces the 500-row display limit.
- All 10 configured strategies and four baskets are active; frontend/backend configurations agree. S&R, Cup with Handle and RHS have no historical purchases. Current basket membership is explicitly distinguished from historical attribution: 46 purchases lack a recorded basket, and 34 are outside today's eligibility mapping.
- Verified 53 recorded transactions, six exits and INR 16,347 realized P&L; last calculation 2026-09-21. Missing historical basket attribution remains marked as unavailable.
- Frontend/backend builds and 129 backend tests passed. Browser checks passed on production at 1440, 390 and 320 pixels with no page errors or horizontal page overflow. Calendar day drill-down, month navigation, filters and complete entry history were checked.
- Repeat browser verification: `node scripts/verify-model-portfolio.mjs https://marketbeaconpro.com`. Screenshots and the report are in `audit_reports/model-portfolio/`.

## 2026-09-16 production release

- Application version: `18.6.0-PRO`
- Frontend source: this repository and commit
- Backend source: this repository and commit
- Production frontend: `/var/www/marketbeacon/frontend/current`
- Production backend: `/opt/marketbeacon-backend/current`
- Process: `marketbeacon-backend` under PM2
- Runtime: Node.js `22.23.2` LTS
- Runtime datasets are external release state and are not copied into Git:
  - `/opt/marketbeacon-backend/market_snapshot.json`
  - `/opt/marketbeacon-backend/alpha_40_results.json`
  - `/opt/marketbeacon-backend/marketbeacon.db`

Validation completed before deployment:

- Frontend production build passed.
- Backend TypeScript build passed.
- Backend test suite passed: 13 files, 125 tests.
- Live `/`, `/login`, `/contact`, `/connect`, `/api/health`, and `/api/marketplace` returned HTTP 200.
- Backend V8 used heap after cache compaction: approximately 176 MB, down from approximately 1,506 MB.

Deployment uses `deploy-fixed.sh`, which creates code-only rolling backups, preserves runtime datasets separately, performs the atomic swap, restarts the normalized PM2 process, and checks backend health.
