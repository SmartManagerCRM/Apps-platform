#!/usr/bin/env bash
# Database + uploaded-files backup with retention. Usage: DATABASE_URL=... BACKUP_DIR=/var/backups/smartmanager ./scripts/backup.sh
# Schedule daily (cron):  17 3 * * *  /path/to/app/scripts/backup.sh >> /var/log/smartmanager-backup.log 2>&1
set -euo pipefail
: "${DATABASE_URL:?DATABASE_URL is required}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
STORAGE_DIR="${STORAGE_DIR:-./storage}"
KEEP_DAYS="${KEEP_DAYS:-14}"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
umask 077
mkdir -p "$BACKUP_DIR"
pg_dump --no-owner --format=custom --file="$BACKUP_DIR/db-$stamp.dump" "$DATABASE_URL"
if [ -d "$STORAGE_DIR/files" ]; then tar -C "$STORAGE_DIR" -czf "$BACKUP_DIR/files-$stamp.tar.gz" files; fi
find "$BACKUP_DIR" -maxdepth 1 \( -name 'db-*.dump' -o -name 'files-*.tar.gz' \) -mtime +"$KEEP_DAYS" -delete
echo "backup ok: $BACKUP_DIR/db-$stamp.dump"
# Restore:  pg_restore --clean --if-exists --no-owner -d "$DATABASE_URL" db-<stamp>.dump ; tar -xzf files-<stamp>.tar.gz -C "$STORAGE_DIR"
# Copy backups OFF the server (object storage / another host) — a backup on the same disk is not a backup.
