#!/usr/bin/env bash
set -euo pipefail

# Move the test output to a "public" subdirectory so it's readable in the
# S3 bucket without AWS authentication.
public_dir=playwright/public
if (( ${BUILDKITE_PARALLEL_JOB_COUNT:-1} > 1 )); then
  public_dir+=/shard-$((BUILDKITE_PARALLEL_JOB + 1))
fi
mkdir -p "$public_dir"
sudo mv playwright/test-results "$public_dir"
sudo mv playwright-report "$public_dir/report"

# We need to disable KMS encryption on public artifacts so they will be
# downloadable without AWS authentication. There's no good way to do this
# selectively using the built-in artifacts support, so do it explicitly
# by telling the agent to use the default server-side encryption mode,
# which uses an AWS-managed key that works for public files.
BUILDKITE_S3_SSE_ENABLED=true buildkite-agent artifact upload 'playwright/public/**/*'
