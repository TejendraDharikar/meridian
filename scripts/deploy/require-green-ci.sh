#!/usr/bin/env bash
# Fails unless every CI job passed for the given commit, so only tested code reaches production.
# Usage: require-green-ci.sh <commit-sha>    Needs: gh (authenticated), GITHUB_REPOSITORY.
set -euo pipefail

commit="$1"
# Job names from .github/workflows/ci.yml. Keep in step with that file.
required_jobs=(
  "Lint, type-check, test and build"
  "End-to-end (Playwright)"
  "API production image"
)

conclusions=$(gh api "repos/${GITHUB_REPOSITORY}/commits/${commit}/check-runs" --paginate \
  --jq '.check_runs[] | "\(.name)\t\(.conclusion)"')

for job in "${required_jobs[@]}"; do
  conclusion=$(printf '%s\n' "$conclusions" | awk -F'\t' -v job="$job" '$1 == job { print $2; exit }')
  if [ "$conclusion" != "success" ]; then
    echo "CI job \"${job}\" is \"${conclusion:-not run}\" for ${commit}; deploy a commit whose CI passed." >&2
    exit 1
  fi
  echo "CI job \"${job}\": success"
done
