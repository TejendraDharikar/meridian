#!/usr/bin/env bash
# Proves backup.sh and restore.sh work together: backs up a database from docker-compose.yml with a
# throwaway key, restores it into a scratch database, and compares row counts table by table.
# Usage: test-round-trip.sh    Needs: the compose Postgres running, root .env, docker, age.
set -euo pipefail

cd "$(dirname "$0")/../.."
set -a
# shellcheck source=/dev/null
. ./.env
set +a
source_db="${POSTGRES_DB}"
scratch_db="meridian_restore_check"
base_url="postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@127.0.0.1:${POSTGRES_PORT}"
work_dir=$(mktemp -d)
trap 'rm -rf "$work_dir"' EXIT

psql_in() {
  docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$1" -tA -c "$2"
}

# Exact counts for every table in the public schema, as "table=count" lines.
row_counts() {
  local tables table
  tables=$(psql_in "$1" "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename COLLATE \"C\"")
  for table in $tables; do
    echo "${table}=$(psql_in "$1" "SELECT count(*) FROM \"${table}\"")"
  done
}

age-keygen --output "${work_dir}/key.txt" 2>/dev/null
recipient=$(grep -o 'age1[a-z0-9]*' "${work_dir}/key.txt")

backup_file=$(DATABASE_URL="${base_url}/${source_db}" BACKUP_AGE_RECIPIENT="$recipient" \
  scripts/backup/backup.sh "${work_dir}/out")

psql_in postgres "DROP DATABASE IF EXISTS ${scratch_db}" >/dev/null
psql_in postgres "CREATE DATABASE ${scratch_db}" >/dev/null
DATABASE_URL="${base_url}/${scratch_db}" \
  scripts/backup/restore.sh "$backup_file" "${work_dir}/key.txt" --replace-all-data

expected=$(row_counts "$source_db")
actual=$(row_counts "$scratch_db")
psql_in postgres "DROP DATABASE ${scratch_db}" >/dev/null

if [ "$expected" != "$actual" ]; then
  echo "Restored row counts differ from the source:" >&2
  diff <(echo "$expected") <(echo "$actual") >&2 || true
  exit 1
fi
echo "Round trip OK: $(echo "$expected" | tr '\n' ' ')"
