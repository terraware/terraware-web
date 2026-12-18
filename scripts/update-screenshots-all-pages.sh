#!/usr/bin/env bash
set -euo pipefail

PLAYWRIGHT_VERSION=$(yarn node -p "require('@playwright/test/package.json').version")

# Plug'n'Play refers to packages by absolute path, so mount the checkout and Yarn's cache at the
# same paths inside the container and load the project's PnP hooks.
YARN_CACHE=$(yarn config get cacheFolder)
PLAYWRIGHT_CLI=$(yarn node -p "require.resolve('@playwright/test/cli')")

echo "Using Playwright v${PLAYWRIGHT_VERSION}"

docker run --rm --ipc=host --platform linux/amd64 \
  --mount "type=bind,src=$(pwd),dst=$(pwd)" -w "$(pwd)" \
  --mount "type=bind,src=$YARN_CACHE,dst=$YARN_CACHE,readonly" \
  -e PLAYWRIGHT_BASE_URL=http://host.docker.internal:3001 \
  -e TIMEOUT=60000 \
  -e WORKERS=1 \
  "mcr.microsoft.com/playwright:v${PLAYWRIGHT_VERSION}-jammy" \
  node --require ./.pnp.cjs --experimental-loader ./.pnp.loader.mjs \
  "$PLAYWRIGHT_CLI" test playwright/e2e/suites/screenshots/allPagesScreenshots.spec.ts --project=prod --update-snapshots
