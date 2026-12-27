#!/usr/bin/env bash
# Runs TheOpenAir Meet on this Linux computer without Docker. Ctrl+C stops it.
# Needs: PostgreSQL with a database "openair_meet" owned by "openair", Redis, Node 20+, uv,
# and LiveKit's livekit-server on the PATH (or in LIVEKIT_SERVER).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
[ -e "$here/.env" ] || "$here/setup.sh"
set -a
while IFS='=' read -r k v; do case "$k" in ''|\#*) ;; *) export "$k=${!k:-$v}";; esac; done < <(cat "$here/.env" "$here/app.env")
DB_HOST="${DB_HOST:-127.0.0.1}" REDIS_URL="${REDIS_URL:-redis://127.0.0.1:6379/1}"
DJANGO_ALLOWED_HOSTS="localhost,127.0.0.1,$DOMAIN" PUBLIC_HOSTS="$DOMAIN"
LIVEKIT_API_URL="${LIVEKIT_API_URL:-http://127.0.0.1:7880}" LIVEKIT_INTERNAL_URL="$LIVEKIT_API_URL"
DJANGO_DATA_DIR="${DJANGO_DATA_DIR:-$here/data}" BACKEND_URL=http://127.0.0.1:8793
LIVEKIT_KEYS="$LIVEKIT_API_KEY: $LIVEKIT_API_SECRET" OPENAIR_HUB="${OPENAIR_HUB:-http://127.0.0.1:8770}"
set +a
trap 'kill $(jobs -p) 2>/dev/null || true' EXIT
[ -e "$here/../src/frontend/dist/index.html" ] || (cd "$here/../src/frontend" && npm ci && npm run build)
[ -d "$here/../src/backend/core/templates/mail/html" ] || (cd "$here/../src/mail" && npm ci --ignore-scripts && npm run build)
cd "$here/../src/backend"
[ -d .venv ] || uv sync --locked --no-dev
.venv/bin/python manage.py migrate --noinput
.venv/bin/python manage.py collectstatic --noinput >/dev/null
"${LIVEKIT_SERVER:-livekit-server}" --bind 127.0.0.1 --node-ip "$NODE_IP" --config-body "$(cat <<EOF
port: 7880
rtc: {tcp_port: 7881, udp_port: 7882, use_external_ip: false}
webhook: {api_key: $LIVEKIT_API_KEY, urls: ['$BACKEND_URL/api/v1.0/rooms/webhooks-livekit/']}
EOF
)" &
.venv/bin/gunicorn meet.wsgi:application -b 127.0.0.1:8793 -w 2 --threads 4 &
node "$here/gateway.mjs" &
if [ -n "${SPEECH_URL:-}${DEEPGRAM_API_KEY:-}" ]; then
  # Captions: a helper that joins a call while somebody has them on
  (cd "$here/../src/agents"; [ -d .venv ] || uv sync --locked --no-dev -p 3.14
   LIVEKIT_URL="ws://127.0.0.1:7880" exec .venv/bin/python multi_user_transcriber.py start) &
fi
echo "Setup code for the first account: $OPENAIR_SETUP_CODE"
wait -n
