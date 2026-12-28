#!/usr/bin/env bash
set -euo pipefail

.buildkite/scripts/install-deps.sh --node --jq

echo "--- :yarn: Install dependencies"
yarn install --immutable

echo "--- :docker: Download and start backend"
yarn server:reset

PLAYWRIGHT_VERSION=$(yarn node -p "require('@playwright/test/package.json').version")

echo "--- :playwright: Pull Playwright Docker image v${PLAYWRIGHT_VERSION}"
docker pull "mcr.microsoft.com/playwright:v${PLAYWRIGHT_VERSION}-jammy"

# Plug'n'Play refers to packages by absolute path, so mount the checkout and Yarn's cache at the
# same paths inside the container and load the project's PnP hooks.
YARN_CACHE=$(yarn config get cacheFolder)
WAIT_ON=$(yarn node -p "require.resolve('wait-on/bin/wait-on')")
PLAYWRIGHT_CLI=$(yarn node -p "require.resolve('@playwright/test/cli')")

# Run inside the official Playwright Docker image so font rendering matches
# snapshot generation, eliminating cross-distro pixel differences.
# --network=host allows the container to reach the backend running on localhost.
DOCKER_BASE=(
  docker run --rm --ipc=host --network=host
  --mount "type=bind,src=$(pwd),dst=$(pwd)" -w "$(pwd)"
  --mount "type=bind,src=$YARN_CACHE,dst=$YARN_CACHE,readonly"
  -e CI=true
  -e NODE_OPTIONS=--max-old-space-size=16384
  "mcr.microsoft.com/playwright:v${PLAYWRIGHT_VERSION}-jammy"
)

run_tests() {
  local label="$1"
  shift
  local docker_cmd=(
    "${DOCKER_BASE[@]}"
    sh -c 'wait_on="$1"; playwright_cli="$2"; shift 2
      node --require ./.pnp.cjs "$wait_on" -t 60000 http://localhost:3001 &&
      node --require ./.pnp.cjs --experimental-loader ./.pnp.loader.mjs "$playwright_cli" test "$@" --project=prod' \
    sh "$WAIT_ON" "$PLAYWRIGHT_CLI" "$@"
  )

  echo "--- :playwright: ${label}"
  local exit_code=0
  timeout 20m "${docker_cmd[@]}" || exit_code=$?
  if [ "$exit_code" -eq 0 ]; then
    return 0
  fi

  # Retry once on timeout.
  if [ "$exit_code" -eq 124 ]; then
    echo "Tests timed out, retrying once..."
    timeout 20m "${docker_cmd[@]}"
    return $?
  fi

  return "$exit_code"
}

# Run screenshot tests first so they see a clean DB state before other tests
# mutate server data (e.g. reportSubmit creates a report config that enables
# the Reports nav item, which would change the snapshot baseline).

# TODO uncomment this once screenshot tests are stable
# AllPagesScreenshots is excluded here — it runs only in the dedicated weekly
# screenshot-check pipeline (.buildkite/pipeline.screenshot-check.yml).
#run_tests "Run screenshot tests" "playwright/e2e/suites/screenshots" --grep-invert AllPagesScreenshots


shard_args=()
if (( ${BUILDKITE_PARALLEL_JOB_COUNT:-1} > 1 )); then
  shard_args+=(--shard="$((BUILDKITE_PARALLEL_JOB + 1))/${BUILDKITE_PARALLEL_JOB_COUNT}")
fi

if run_tests "Run remaining end-to-end tests" "playwright/e2e/suites/interaction" "${shard_args[@]}"; then
  status=0
else
  status=1
fi

.buildkite/scripts/upload-playwright-results.sh

exit $status
