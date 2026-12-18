#!/usr/bin/env bash
# Run screenshot regression tests and exit with the Playwright exit code.
# A non-zero exit marks the Buildkite step as failed, which triggers the
# email notification configured on the pipeline.
set -euo pipefail

.buildkite/scripts/install-deps.sh --node --jq

echo "--- :yarn: Install dependencies"
yarn install --immutable

echo "--- :docker: Clean up any leftover containers from previous runs"
docker compose --profile prod down --remove-orphans 2>/dev/null || true
# Release port 5432 if held by any container (e.g. a leftover from another pipeline on this host)
docker ps --format '{{.ID}}' --filter 'publish=5432' | xargs -r docker stop 2>/dev/null || true

echo "--- :docker: Download and start backend"
yarn server:reset

PLAYWRIGHT_VERSION=$(yarn node -p "require('@playwright/test/package.json').version")
PLAYWRIGHT_IMAGE="mcr.microsoft.com/playwright:v${PLAYWRIGHT_VERSION}-jammy"

echo "--- :playwright: Pull Playwright Docker image v${PLAYWRIGHT_VERSION}"
docker pull "$PLAYWRIGHT_IMAGE"

# Plug'n'Play refers to packages by absolute path, so mount the checkout and Yarn's cache at the
# same paths inside the container and load the project's PnP hooks.
YARN_CACHE=$(yarn config get cacheFolder)
WAIT_ON=$(yarn node -p "require.resolve('wait-on/bin/wait-on')")
PLAYWRIGHT_CLI=$(yarn node -p "require.resolve('@playwright/test/cli')")

DOCKER_BASE=(
  docker run --rm --ipc=host --network=host
  --mount "type=bind,src=$(pwd),dst=$(pwd)" -w "$(pwd)"
  --mount "type=bind,src=$YARN_CACHE,dst=$YARN_CACHE,readonly"
  -e CI=true
  -e NODE_OPTIONS=--max-old-space-size=16384
  -e PLAYWRIGHT_HTML_OPEN=never
  -e PLAYWRIGHT_JSON_OUTPUT_FILE=playwright/screenshot-results.json
  "$PLAYWRIGHT_IMAGE"
)

echo "--- :camera_with_flash: Run screenshot regression tests"
if "${DOCKER_BASE[@]}" sh -c 'node --require ./.pnp.cjs "$1" -t 60000 http://localhost:3001 &&
    node --require ./.pnp.cjs --experimental-loader ./.pnp.loader.mjs "$2" test \
      playwright/e2e/suites/screenshots --project=prod --reporter=github,html,json' \
    sh "$WAIT_ON" "$PLAYWRIGHT_CLI"
then
    status=0
else
    status=1
fi

.buildkite/scripts/upload-playwright-results.sh

if [[ $status -ne 0 && -f playwright/screenshot-results.json ]]; then
    annotation=$(node .buildkite/scripts/screenshot-failures-annotation.mjs playwright/screenshot-results.json)
    if [[ -n "$annotation" ]]; then
        buildkite-agent annotate --style error --context screenshot-failures <<< "$annotation"
    fi
fi

exit $status
