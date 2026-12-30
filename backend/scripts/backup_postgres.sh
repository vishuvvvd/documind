#!/usr/bin/env sh
set -eu

database_url="${DATABASE_URL:?DATABASE_URL is required}"
database_url=$(printf '%s' "$database_url" | sed 's/^postgresql+asyncpg:/postgresql:/')
output_dir="${BACKUP_DIR:-./backups}"
timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$output_dir"

pg_dump "$database_url" --format=custom --no-owner \
  --file "$output_dir/documind-$timestamp.dump"

echo "Created $output_dir/documind-$timestamp.dump"
