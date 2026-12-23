#!/usr/bin/env bash
# The case's workspace: the fixture repository at point "implementation" of the canned audit, then "unapproved-package".
set -euo pipefail
node "$(cd "$(dirname "$0")" && pwd)/../lib/scaffold.mjs" . implementation unapproved-package
