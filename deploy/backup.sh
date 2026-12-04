#!/usr/bin/env bash
# Daily SQLite backup for a VPS deployment.
# Install as /usr/local/bin/greentree-backup and run from cron.

set -euo pipefail

DB="/var/data/greentree.db"
DEST="/var/backups/greentree"
STAMP="$(date +%F-%H%M)"

mkdir -p "$DEST"
sqlite3 "$DB" ".backup '$DEST/greentree-$STAMP.db'"

# Keep 30 days of backups.
find "$DEST" -type f -name 'greentree-*.db' -mtime +30 -delete
