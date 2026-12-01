#!/usr/bin/env bash
# Polls a URL until it answers with the expected HTTP status. Free hosts sleep when idle, so the
# first answer can take a minute.
# Usage: wait-for-status.sh <url> <expected-status>    Optional: POLL_SECONDS, TIMEOUT_SECONDS.
set -euo pipefail

url="$1"
expected="$2"
poll_seconds="${POLL_SECONDS:-10}"
timeout_seconds="${TIMEOUT_SECONDS:-300}"

waited=0
while [ "$waited" -lt "$timeout_seconds" ]; do
  status=$(curl --silent --output /dev/null --write-out '%{http_code}' --max-time 60 "$url" || true)
  if [ "$status" = "$expected" ]; then
    echo "${url} answered ${status}."
    exit 0
  fi
  echo "${url} answered ${status:-nothing}; expecting ${expected}."
  sleep "$poll_seconds"
  waited=$((waited + poll_seconds))
done
echo "${url} did not answer ${expected} within ${timeout_seconds}s." >&2
exit 1
