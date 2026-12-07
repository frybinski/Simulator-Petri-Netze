#!/bin/sh
# Checks the running simulator from outside: the page, its script, the copilot's server (/llm/v1, H154).
# Usage: ./smoke-test.sh [address], by default the one of the ingress template.
set -u
base=${1:-https://simulator.aifb-bis-gpu01.aifb.kit.edu}
failed=0
check() {
  code=$(curl -s -o /dev/null -w '%{http_code}' "$base$1")
  if [ "$code" = 200 ]; then echo "ok    $1"; else echo "FAIL  $1 -> $code"; failed=1; fi
}
check /
script=$(curl -s "$base/" | grep -o 'assets/index-[^"]*\.js' | head -1)
check "/${script:-assets/missing.js}"
check /llm/v1/models
exit $failed
