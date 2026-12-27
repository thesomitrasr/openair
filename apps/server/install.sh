#!/bin/bash
# Puts TheOpenAir Server on a Linux server. Run it there as root, from this folder: bash install.sh
# It builds the app from this code, so nothing of the original project's is downloaded or run.
set -euo pipefail
cd "$(dirname "$0")"
say() { printf '\n%s\n' "$1"; }
[ "$(id -u)" = 0 ] || { echo "Run this as root: sudo bash install.sh"; exit 1; }
[ "$(uname -s)" = Linux ] || { echo "This is for a Linux server. On Windows, double-click start.bat."; exit 1; }
command -v docker >/dev/null || { echo "Install Docker first: https://docs.docker.com/engine/install/"; exit 1; }
docker info >/dev/null 2>&1 || { echo "Docker is installed but not running. Start it, then run this again."; exit 1; }
VERSION=${VERSION:-0.1.0} IMAGE=${OPENAIR_SERVER_LOCAL_IMAGE:-openair/server} PANEL_PORT=${PANEL_PORT:-3000}
exists() { docker service inspect "$1" >/dev/null 2>&1; }
if ! exists dokploy; then
  for port in 80 443 "$PANEL_PORT"; do
    if (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null; then echo "Port $port is already in use on this server. Free it first, or for the panel set PANEL_PORT."; exit 1; fi
  done
fi

say "1 of 4: building the app. This takes several minutes the first time."
docker build -t "$IMAGE:$VERSION" -t "$IMAGE:latest" .
docker build -f Dockerfile.agent -t openair/server-agent:latest .

say "2 of 4: preparing Docker"
if [ "$(docker info --format '{{.Swarm.LocalNodeState}}')" != active ]; then
  docker swarm init --advertise-addr "${ADVERTISE_ADDR:-$(ip -4 route get 1.1.1.1 2>/dev/null | grep -oP 'src \K\S+' || echo 127.0.0.1)}" >/dev/null
fi
docker network inspect dokploy-network >/dev/null 2>&1 || docker network create --driver overlay --attachable dokploy-network >/dev/null
mkdir -p /etc/dokploy; chmod 777 /etc/dokploy
for secret in dokploy_postgres_password dokploy_auth_secret; do
  docker secret inspect "$secret" >/dev/null 2>&1 || head -c 32 /dev/urandom | base64 | tr -d '\n=+/' | docker secret create "$secret" - >/dev/null
done

say "3 of 4: starting the database and the app"
exists dokploy-postgres || docker service create --quiet --name dokploy-postgres --constraint node.role==manager --network dokploy-network \
  --env POSTGRES_USER=dokploy --env POSTGRES_DB=dokploy --env POSTGRES_PASSWORD_FILE=/run/secrets/postgres_password \
  --secret source=dokploy_postgres_password,target=/run/secrets/postgres_password \
  --mount type=volume,source=dokploy-postgres,target=/var/lib/postgresql/data postgres:16 >/dev/null
if exists dokploy; then
  docker service update --quiet --force --image "$IMAGE:$VERSION" --no-resolve-image dokploy >/dev/null
else
  docker service create --quiet --name dokploy --replicas 1 --constraint node.role==manager --network dokploy-network --no-resolve-image \
    --mount type=bind,source=/var/run/docker.sock,target=/var/run/docker.sock \
    --mount type=bind,source=/etc/dokploy,target=/etc/dokploy --mount type=volume,source=dokploy,target=/root/.docker \
    --secret source=dokploy_postgres_password,target=/run/secrets/postgres_password \
    --secret source=dokploy_auth_secret,target=/run/secrets/auth_secret \
    --publish "published=$PANEL_PORT,target=3000,mode=host" \
    --update-parallelism 1 --update-order stop-first \
    --env POSTGRES_PASSWORD_FILE=/run/secrets/postgres_password --env BETTER_AUTH_SECRET_FILE=/run/secrets/auth_secret \
    "$IMAGE:$VERSION" >/dev/null
fi

say "4 of 4: starting the web front (Traefik), for your domains and https"
for _ in $(seq 1 60); do [ -f /etc/dokploy/traefik/traefik.yml ] && break; sleep 2; done
[ -f /etc/dokploy/traefik/traefik.yml ] || { echo "The app didn't start. See why with: docker service logs dokploy"; exit 1; }
docker inspect dokploy-traefik >/dev/null 2>&1 || {
  docker run -d --name dokploy-traefik --restart always --network dokploy-network \
    -v /etc/dokploy/traefik/traefik.yml:/etc/traefik/traefik.yml -v /etc/dokploy/traefik/dynamic:/etc/dokploy/traefik/dynamic \
    -v /var/run/docker.sock:/var/run/docker.sock:ro -p 80:80 -p 443:443 -p 443:443/udp "traefik:v${TRAEFIK_VERSION:-3.8.3}" >/dev/null
}
say "TheOpenAir Server is running. Open http://<this server's address>:$PANEL_PORT now and create your admin account, before anyone else does."
