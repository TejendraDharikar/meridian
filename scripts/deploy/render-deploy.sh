#!/usr/bin/env bash
# Deploys one commit of the API on Render and waits until that deploy is live.
# Usage: render-deploy.sh <commit-sha>
# Needs: RENDER_API_KEY, RENDER_SERVICE_ID. Optional: RENDER_API_BASE (tests), POLL_SECONDS, TIMEOUT_SECONDS.
set -euo pipefail

commit="$1"
api_base="${RENDER_API_BASE:-https://api.render.com/v1}"
poll_seconds="${POLL_SECONDS:-15}"
timeout_seconds="${TIMEOUT_SECONDS:-1500}"
deploys_url="${api_base}/services/${RENDER_SERVICE_ID}/deploys"

# The key goes in a header read from the environment; it is never echoed.
render_api() {
  curl --fail --silent --show-error --max-time 30 \
    -H "Authorization: Bearer ${RENDER_API_KEY}" -H "Accept: application/json" "$@"
}

deploy_id=$(render_api -X POST -H "Content-Type: application/json" \
  -d "{\"commitId\":\"${commit}\"}" "$deploys_url" | jq -r '.id')
if [ -z "$deploy_id" ] || [ "$deploy_id" = "null" ]; then
  echo "Render did not return a deploy id." >&2
  exit 1
fi
echo "Render deploy ${deploy_id} started for ${commit}."

waited=0
while [ "$waited" -lt "$timeout_seconds" ]; do
  status=$(render_api "${deploys_url}/${deploy_id}" | jq -r '.status')
  case "$status" in
    live)
      echo "Render deploy ${deploy_id} is live."
      exit 0
      ;;
    build_failed | update_failed | pre_deploy_failed | canceled | deactivated)
      echo "Render deploy ${deploy_id} ended as \"${status}\"; see the Render dashboard logs." >&2
      exit 1
      ;;
  esac
  # Any other status (queued, building, updating, or one we do not know) means keep waiting.
  echo "Render deploy ${deploy_id}: ${status}"
  sleep "$poll_seconds"
  waited=$((waited + poll_seconds))
done
echo "Render deploy ${deploy_id} was not live after ${timeout_seconds}s." >&2
exit 1
