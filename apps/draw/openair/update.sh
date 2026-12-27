#!/bin/sh
# Brings this app's copy of the shared look and connection up to date with apps/shared. Run it from the app's folder: sh openair/update.sh
set -eu
from=$(cd "$(dirname "$0")/../../shared" && pwd); to=$(cd "$(dirname "$0")" && pwd)
for part in ui connect icons installer brand; do
  if [ -d "$to/$part" ] && [ -d "$from/$part" ] && [ "$part" != brand ]; then cp -R "$from/$part" "$to/"; fi
done
echo "The shared code in $to is up to date"
