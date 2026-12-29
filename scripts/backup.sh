#!/bin/sh
# Saves the database and the uploaded images to backups/, and keeps the newest 14.
# Safe to run while the site is up.
set -eu
umask 077
cd "$(dirname "$0")/.."

name="widea-$(date +%Y-%m-%d-%H%M%S)"
partial="backups/partial-$name"
mkdir -p "$partial"
trap 'rm -rf "$partial"' EXIT

docker compose exec -T db pg_dump -U widea -Fc widea > "$partial/database.dump"
docker compose exec -T app tar -C /app/uploads -cf - . > "$partial/uploads.tar"
mv "$partial" "backups/$name"

for old in $(ls -d backups/widea-* | sort -r | tail -n +15); do
  rm -rf "$old"
done
echo "Saved backups/$name"
