#!/bin/sh
# Tries TheOpenAir Server on this computer (Mac or Linux with Docker). For a real server use install.sh.
set -e; cd "$(dirname "$0")"
docker info >/dev/null 2>&1 || { echo "Install and start Docker first."; exit 1; }
key() { head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n'; }
[ -f .env ] || (umask 077; printf 'OPENAIR_DB_PASSWORD=%s\nOPENAIR_SIGNIN_KEY=%s\n' "$(key)" "$(key)" > .env)
docker node ls >/dev/null 2>&1 || docker swarm init --advertise-addr 127.0.0.1 >/dev/null
docker compose up -d --build
echo "Open http://127.0.0.1:8782"
