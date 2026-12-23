#!/bin/bash
# Short answers only. usage: tools/check.sh [unit] [part ...]   parts as in tools/qa.mjs; prints failures and one line per part, full logs in $LOGS
cd "$(dirname "$0")/.."; L=${LOGS:-$(mktemp -d)}; bad=0; node tools/files.mjs > "$L/files.log" 2>&1 || { tail -5 "$L/files.log"; bad=1; }
for p in "$@"; do
  if [ "$p" = unit ]; then npm test > "$L/unit.log" 2>&1 || bad=1; grep -E '^not ok|^# (pass|fail)' "$L/unit.log" | cut -c1-160 | tr '\n' ' '; echo
  else timeout 345 node tools/qa.mjs "$p" > "$L/$p.log" 2>&1 || bad=1; grep -E '^FAIL|passed in' "$L/$p.log" | grep -v 'api/ok' | cut -c1-220; fi
done; [ $bad = 0 ] || echo "logs: $L"; exit $bad
