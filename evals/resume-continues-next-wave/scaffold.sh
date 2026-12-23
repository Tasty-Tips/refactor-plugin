#!/usr/bin/env bash
# The case's workspace: the fixture repository at point "discovery-waves" of the canned audit:
# fourteen small assignments, two to a wave, all but the last three already done.
set -euo pipefail
node "$(cd "$(dirname "$0")" && pwd)/../lib/scaffold.mjs" . discovery-waves
