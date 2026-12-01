#!/bin/sh
# Runs once, when the Postgres volume is first created.
# Playwright end-to-end tests use their own database so they never touch development or demo data.
set -eu
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "CREATE DATABASE meridian_e2e;"
