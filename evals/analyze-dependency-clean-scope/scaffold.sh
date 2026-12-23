#!/usr/bin/env bash
# The case's workspace: the fixture repository, with no audit yet.
set -euo pipefail
node "$(cd "$(dirname "$0")" && pwd)/../lib/scaffold.mjs" . repository
