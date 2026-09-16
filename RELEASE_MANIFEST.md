# MarketBeacon Pro release manifest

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
