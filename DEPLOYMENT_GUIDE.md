# MARKET BEACON PRO — SAFE DEPLOYMENT GUIDE

## 📦 FILES CREATED (on your laptop)

| File | Purpose |
|------|---------|
| `deploy-safe.sh` | Main deployment script with auto-backup & rollback |
| `rollback.sh` | Emergency rollback script |
| `vps-crontab.txt` | Crontab entries for VPS |

---

## 🎯 BEFORE YOU START

### On your VPS, verify:
```bash
# 1. Check current app location
ls /var/www/marketbeacon/backend/dist/index.js

# 2. Check PM2 is available
pm2 --version

# 3. Check current PM2 processes
pm2 list
```

---

## 🚀 DEPLOYMENT STEPS (Run on VPS)

### STEP 1: Copy deployment scripts to VPS
```bash
# From your laptop:
scp deploy-safe.sh rollback.sh vps-crontab.txt user@YOUR_VPS_IP:/tmp/
```

### STEP 2: Edit deploy-safe.sh with YOUR paths
```bash
# On VPS:
nano /tmp/deploy-safe.sh

# Update these lines:
# VPS_APP_DIR="/var/www/marketbeacon/backend"
# BACKUP_DIR="/var/backups/marketbeacon"
# PM2_APP_NAME="marketbeacon-api"
```

### STEP 3: Deploy your new code to VPS first
```bash
# Option A: Git pull (if using git)
cd /var/www/marketbeacon/backend
git pull origin main

# Option B: SCP/rsync from laptop
# From laptop:
rsync -avz --exclude node_modules --exclude dist backend/ user@VPS:/var/www/marketbeacon/backend/
```

### STEP 4: Run safe deployment
```bash
# On VPS:
bash /tmp/deploy-safe.sh
```

### STEP 5: Verify deployment
```bash
# Check PM2 status
pm2 status

# Check health endpoint
curl http://localhost:3000/api/health

# Check logs for cron initialization
pm2 logs marketbeacon-api --lines 100
```

### STEP 6: Install VPS crontab
```bash
# Create log directory
mkdir -p /var/log/marketbeacon

# Install crontab
crontab /tmp/vps-crontab.txt

# Verify
crontab -l
```

---

## 🔄 ROLLBACK (If anything goes wrong)

```bash
# List available backups
ls /var/backups/marketbeacon/backup_*

# Rollback to specific backup
bash /tmp/rollback.sh 20260830_143022
```

---

## ✅ WHAT GETS BACKED UP AUTOMATICALLY

| Item | Location |
|------|----------|
| Entire backend codebase | `/var/backups/marketbeacon/backup_TIMESTAMP/` |
| PM2 process dump | `/var/backups/marketbeacon/pm2_dump_TIMESTAMP.pm2` |
| Keeps last 5 backups | Auto-cleanup in deploy script |

---

## ⚙️ INTERNAL CRON JOBS (Already in Codebase)

These run **automatically inside PM2 process** — no crontab needed:

| Job | Schedule (UTC) | File |
|-----|----------------|------|
| Daily Audit | 01:30 Mon-Fri | `src/cron/auditScheduler.ts` |
| Snapshot Refresh | 18:30 Mon-Fri | `src/cron/auditScheduler.ts` (warmup) |
| Growth Basket | Sun 02:30 | `src/cron/auditScheduler.ts` |

**VPS crontab is ADDITIONAL backup** — hits API endpoints to ensure they run even if PM2 misses a tick.

---

## 📋 REQUIRED API ENDPOINTS (Verify they exist)

```bash
# Test each endpoint after deployment:
curl http://localhost:3000/api/health
curl http://localhost:3000/api/snapshot/refresh
curl http://localhost:3000/api/patterns/expire
curl http://localhost:3000/api/alpha40/recalc
curl http://localhost:3000/api/growth-basket/refresh
curl http://localhost:3000/api/subscriptions/check
curl http://localhost:3000/api/audit/run
```

---

## 🆘 TROUBLESHOOTING

| Problem | Solution |
|---------|----------|
| PM2 won't start | Check `pm2 logs marketbeacon-api --err` |
| Health check fails | Verify port 3000 open, check `.env` on VPS |
| Cron not running | Check `crontab -l`, verify `curl` works |
| Build fails | Run `npm ci && npx tsc` manually to see errors |

---

## 📞 SUPPORT

- **Rollback:** `bash /tmp/rollback.sh <timestamp>`
- **View logs:** `pm2 logs marketbeacon-api`
- **Restart PM2:** `pm2 reload marketbeacon-api`
- **Check crontab:** `crontab -l`

---

**Created:** $(date)
**Version:** 1.0