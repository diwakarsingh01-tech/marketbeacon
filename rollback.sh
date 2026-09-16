#!/bin/bash
# ============================================================
# MARKET BEACON PRO — ROLLBACK SCRIPT
# Run this ON YOUR VPS if deployment fails
# Usage: bash rollback.sh <backup_timestamp>
# Example: bash rollback.sh 20260830_143022
# ============================================================

set -e

# ========== CONFIGURATION - MUST MATCH deploy-safe.sh ==========
VPS_APP_DIR="/var/www/marketbeacon/backend"
BACKUP_DIR="/var/backups/marketbeacon"
PM2_APP_NAME="marketbeacon-api"
# ===============================================================

if [ -z "$1" ]; then
    echo "❌ Usage: bash rollback.sh <backup_timestamp>"
    echo "Available backups:"
    ls -dt "$BACKUP_DIR"/backup_* 2>/dev/null | head -10 | sed 's|.*/||'
    exit 1
fi

TIMESTAMP="$1"
BACKUP_PATH="$BACKUP_DIR/backup_$TIMESTAMP"
PM2_DUMP="$BACKUP_DIR/pm2_dump_$TIMESTAMP.pm2"

echo "🔄 Market Beacon Pro - Rollback"
echo "================================"
echo "Rolling back to: $BACKUP_PATH"
echo ""

# Check backup exists
if [ ! -d "$BACKUP_PATH" ]; then
    echo "❌ Backup not found: $BACKUP_PATH"
    echo "Available backups:"
    ls -dt "$BACKUP_DIR"/backup_* 2>/dev/null | head -10 | sed 's|.*/||'
    exit 1
fi

# ---- STEP 1: STOP CURRENT PM2 ----
echo "⏹️  Step 1: Stopping current PM2 process..."
pm2 stop $PM2_APP_NAME 2>/dev/null || true
pm2 delete $PM2_APP_NAME 2>/dev/null || true
echo "✅ PM2 stopped"

# ---- STEP 2: RESTORE BACKUP ----
echo ""
echo "📦 Step 2: Restoring backup..."
rm -rf "$VPS_APP_DIR"
cp -r "$BACKUP_PATH" "$VPS_APP_DIR"
echo "✅ Code restored from backup"

# ---- STEP 3: RESTORE PM2 CONFIG ----
echo ""
echo "🔧 Step 3: Restoring PM2 config..."
if [ -f "$PM2_DUMP" ]; then
    cp "$PM2_DUMP" ~/.pm2/dump.pm2
    pm2 resurrect
    echo "✅ PM2 config restored"
else
    echo "⚠️  PM2 dump not found, starting fresh..."
    cd "$VPS_APP_DIR"
    pm2 start dist/index.js --name $PM2_APP_NAME
fi

# ---- STEP 4: VERIFY ROLLBACK ----
echo ""
echo "🏥 Step 4: Verifying rollback..."
sleep 3

if curl -sf "http://localhost:3000/api/health" > /dev/null; then
    echo "✅ Rollback SUCCESSFUL - API responding"
else
    echo "❌ Rollback verification FAILED"
    echo "Manual intervention required!"
    exit 1
fi

echo ""
echo "========================================"
echo "✅ ROLLBACK COMPLETE"
echo "========================================"
echo "Restored from: $BACKUP_PATH"
echo "PM2 status: $(pm2 jlist | jq -r '.[] | select(.name=="'$PM2_APP_NAME'") | .pm2_env.status' 2>/dev/null || echo 'unknown')"

