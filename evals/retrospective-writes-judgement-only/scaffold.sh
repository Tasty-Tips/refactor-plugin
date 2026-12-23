#!/usr/bin/env bash
# The case's workspace: the fixture repository at point "closed" of the canned audit.
set -euo pipefail
node "$(cd "$(dirname "$0")" && pwd)/../lib/scaffold.mjs" . closed
