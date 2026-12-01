#!/usr/bin/env bash
# Dumps the database, checks the dump is readable, and writes it encrypted to one public key.
# Usage: backup.sh <output-directory>
# Needs: DATABASE_URL, BACKUP_AGE_RECIPIENT (an age public key, "age1..."), docker, age.
# Prints the path of the encrypted file. The plain dump never leaves a private temp directory.
set -euo pipefail

output_dir="$1"
# pg_dump must be at least the server's major version; the image pins it.
pg_image="${PG_IMAGE:-postgres:17}"
stamp=$(date -u +%Y-%m-%dT%H%MZ)
encrypted="${output_dir}/meridian-${stamp}.dump.age"

work_dir=$(mktemp -d)
trap 'rm -rf "$work_dir"' EXIT
plain="${work_dir}/meridian.dump"

# The URL (with its password) reaches pg_dump through the environment, never the command line.
docker run --rm --network host -e DATABASE_URL "$pg_image" \
  sh -c 'pg_dump --format=custom --no-owner --no-privileges "$DATABASE_URL"' >"$plain"

# A dump that cannot be listed cannot be restored; fail now rather than on the day it is needed.
docker run --rm -i "$pg_image" pg_restore --list <"$plain" >/dev/null

mkdir -p "$output_dir"
age --encrypt --recipient "$BACKUP_AGE_RECIPIENT" --output "$encrypted" "$plain"
echo "$encrypted"
