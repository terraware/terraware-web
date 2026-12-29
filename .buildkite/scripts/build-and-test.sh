#!/usr/bin/env bash
set -euo pipefail

.buildkite/scripts/install-deps.sh --node

echo "--- :yarn: Install dependencies"
yarn install --immutable

echo "--- :yarn: Generate strings"
yarn generate-strings

echo "--- :prettier: Check formatting"
yarn prettier --check .

echo "--- :eslint: Run linter"
yarn lint \
    --rule 'react-hooks/immutability: 0' \
    --rule 'react-hooks/refs: 0' \
    --rule 'react-hooks/set-state-in-effect: 0' \
    --rule 'react-hooks/static-components: 0'

echo "--- :typescript: TypeScript check"
yarn ts

echo "--- :jest: Run unit tests"
# The agents' vCPUs are hyperthreads, so rstest's default of one worker per vCPU, minus one,
# slows CPU-heavy tests enough that they can time out.
yarn test-coverage --pool.maxWorkers=75%

.buildkite/scripts/build-frontend.sh
