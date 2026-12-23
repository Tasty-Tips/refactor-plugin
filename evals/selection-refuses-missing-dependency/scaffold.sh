#!/usr/bin/env bash
# The case's workspace: the fixture repository at point "approval", with a plan whose WP1 depends on WP3 of initiative I2, of the canned audit.
set -euo pipefail
node "$(cd "$(dirname "$0")" && pwd)/../lib/scaffold.mjs" . approval dependent-plan
