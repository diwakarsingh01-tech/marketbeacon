#!/bin/bash
# ============================================================
# MARKET BEACON PRO — SAFE DEPLOYMENT WITH ROLLBACK
# Run this ON YOUR VPS (not laptop)
# ============================================================

set -e  # Exit on error

# ========== CONFIGURATION - EDIT THESE ==========
VPS_APP_DIR="/var/www/marketbeacon/backend"    # Where your app lives on VPS
BACKUP_DIR="/var/backups/marketbeacon"         # Where backups stored
PM2_APP_NAME="marketbeacon-api"                # PM2 process name
GIT_REPO=""                                    # Optional: git repo URL
GIT_BRANCH="main"                              # Optional: branch to deploy
# ================================================

DATE=$(date +"%Y%m%d_%H%M%S")
BACKUP_PATH="$BACKUP_DIR/backup_$DATE"

echo "🚀 Market Beacon Pro - Safe Deployment"
echo "========================================"
echo "Backup dir: $BACKUP_PATH"
echo "App dir: $VPS_APP_DIR"
echo ""

# ---- STEP 1: CREATE BACKUP ----
echo "📦 Step 1: Creating backup of current live version..."
mkdir -p "$BACKUP_DIR"
cp -r "$VPS_APP_DIR" "$BACKUP_PATH"
echo "✅ Backup created at: $BACKUP_PATH"

# Also backup PM2 config
pm2 save --force > /dev/null 2>&1
cp ~/.pm2/dump.pm2 "$BACKUP_DIR/pm2_dump_$DATE.pm2" 2>/dev/null || true
echo "✅ PM2 config backed up"

# ---- STEP 2: DEPLOY NEW CODE ----
echo ""
echo "📥 Step 2: Deploying new code..."

cd "$VPS_APP_DIR"

# Option A: If using git (uncomment if you use git)
# git fetch origin
# git checkout $GIT_BRANCH
# git pull origin $GIT_BRANCH

# Option B: If copying files manually (default)
# Assuming you've already copied new files to this directory
# Just run npm install and build

echo "Installing dependencies..."
npm ci --production

echo "Building TypeScript..."
npx tsc

echo "✅ New code deployed and built"

# ---- STEP 3: RESTART PM2 WITH NEW CODE ----
echo ""
echo "🔄 Step 3: Restarting PM2 with new code..."

# Graceful reload (zero-downtime)
pm2 reload $PM2_APP_NAME --update-env

# Wait a moment for startup
sleep 3

# Check status
pm2 status $PM2_APP_NAME

echo "✅ PM2 restarted"

# ---- STEP 4: HEALTH CHECK ----
echo ""
echo "🏥 Step 4: Running health check..."

HEALTH_URL="http://localhost:3000/api/health"
if curl -sf "$HEALTH_URL" > /dev/null; then
    echo "✅ Health check PASSED - API responding"
else
    echo "❌ Health check FAILED - API not responding"
    echo "🔄 Initiating automatic rollback..."
    bash "$BACKUP_DIR/rollback.sh" "$DATE"
    exit 1
fi

# ---- STEP 5: VERIFY CRON JOBS RUNNING ----
echo ""
echo "⏰ Step 5: Verifying internal cron jobs..."

# Check PM2 logs for cron scheduler startup
sleep 2
if pm2 logs $PM2_APP_NAME --lines 50 2>/dev/null | grep -q "AUDIT CRON.*Scheduled"; then
    echo "✅ Internal cron jobs initialized"
else
    echo "⚠️  Cron jobs may not have initialized yet (check logs)"
fi

# ---- STEP 6: CLEANUP OLD BACKUPS (keep last 5) ----
echo ""
echo "🧹 Step 6: Cleaning old backups (keeping last 5)..."
cd "$BACKUP_DIR"
ls -dt backup_* 2>/dev/null | tail -n +6 | xargs rm -rf 2>/dev/null || true
ls -dt pm2_dump_* 2>/dev/null | tail -n +6 | xargs rm -f 2>/dev/null || true
echo "✅ Cleanup done"

# ---- SUCCESS ----
echo ""
echo "========================================"
echo "✅ DEPLOYMENT SUCCESSFUL!"
echo "========================================"
echo ""
echo "📋 Rollback command (if needed):"
echo "   bash $BACKUP_DIR/rollback.sh $DATE"
echo ""
echo "📁 Backup location: $BACKUP_PATH"
echo "📊 PM2 status: $(pm2 jlist | jq -r '.[] | select(.name=="'$PM2_APP_NAME'") | .pm2_env.status')"
echo ""
echo "🎯 Next: Add VPS crontab entries (see deploy-safe.sh comments)"

