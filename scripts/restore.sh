#!/bin/sh
# Replaces the site's database and images with a backup:
#   scripts/restore.sh backups/widea-2027-01-31-030000
set -eu
cd "$(dirname "$0")/.."

backup="${1:?Name the backup folder, for example: scripts/restore.sh backups/widea-…}"
for file in database.dump uploads.tar; do
  [ -s "$backup/$file" ] || { echo "$backup/$file is missing or empty." >&2; exit 1; }
done

printf 'This deletes everything on the site now and puts back %s.\nType "restore" to go on: ' "$backup"
read -r answer
[ "$answer" = restore ] || { echo "Nothing was changed."; exit 1; }

docker compose up -d --wait db
docker compose stop https app
docker compose exec -T db dropdb -U widea --if-exists --force widea
docker compose exec -T db createdb -U widea widea
docker compose exec -T db pg_restore -U widea -d widea --exit-on-error < "$backup/database.dump"
docker compose run --rm -T --no-deps app \
  sh -c 'find /app/uploads -mindepth 1 -delete && tar -C /app/uploads -xf -' < "$backup/uploads.tar"

# Starting the site also applies migrations that are newer than the backup.
docker compose up -d --wait app
docker compose up -d
echo "Restored $backup"
