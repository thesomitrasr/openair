#!/usr/bin/env bash
# Makes openair/.env with fresh secrets, once.
#   openair/setup.sh                    for this computer only: http://localhost:8783
#   openair/setup.sh meet.example.com   for a server with that address, over https
set -euo pipefail
cd "$(dirname "$0")"
[ -e .env ] && { echo "openair/.env is there already. Its setup code: $(grep ^OPENAIR_SETUP_CODE= .env | cut -d= -f2)"; exit 0; }
secret() { head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n'; }
domain="${1:-}"; code="$(secret | cut -c1-12)"
ip="$(hostname -I 2>/dev/null | awk '{print $1}')"
umask 077
cat > .env <<EOF
# Secrets of this server. Never share this file or put it in a repo.
DOMAIN=${domain:-localhost}
OPENAIR_HTTPS=$([ -n "$domain" ] && echo True || echo False)
OPENAIR_SETUP_CODE=$code
OPENAIR_MEET_TOKEN=$(secret)
DJANGO_SECRET_KEY=$(secret)
DB_PASSWORD=$(secret)
LIVEKIT_API_KEY=openair
LIVEKIT_API_SECRET=$(secret)
# The address other devices reach this computer at, for sound and picture
NODE_IP=${ip:-127.0.0.1}
EOF
echo "Done. Your setup code, for making the first account: $code"
