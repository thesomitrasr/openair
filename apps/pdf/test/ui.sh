#!/bin/sh
# Runs the screen tests, three at a time: test/ui.sh edit lock sign   or   test/ui.sh desk more
cd "$(dirname "$0")/.."; for p in "$@"; do timeout 58 node test/ui.mjs $p > /tmp/ui-$p.log 2>&1 & done; wait; for p in "$@"; do echo "== $p: $(tail -1 /tmp/ui-$p.log)"; grep -v 404 /tmp/ui-$p.log | grep -i -A8 "error" | head -12 | cut -c1-200; done
