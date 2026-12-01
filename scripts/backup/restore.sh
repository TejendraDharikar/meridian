#!/usr/bin/env bash
# Decrypts a backup and restores it into a database, replacing what is there.
# Usage: restore.sh <backup.dump.age> <age-identity-file> --replace-all-data
# Needs: DATABASE_URL (the database to overwrite), docker, age.
set -euo pipefail

if [ "$#" -ne 3 ] || [ "$3" != "--replace-all-data" ]; then
  echo "Usage: restore.sh <backup.dump.age> <age-identity-file> --replace-all-data" >&2
  echo "This overwrites the data in DATABASE_URL; the flag says you mean it." >&2
  exit 2
fi
backup="$1"
identity="$2"
pg_image="${PG_IMAGE:-postgres:17}"

# Decrypted into the pipe only, so the plain dump is never written to disk.
age --decrypt --identity "$identity" "$backup" |
  docker run --rm -i --network host -e DATABASE_URL "$pg_image" \
    sh -c 'pg_restore --clean --if-exists --no-owner --no-privileges --single-transaction --dbname "$DATABASE_URL"'
echo "Restored ${backup}."
