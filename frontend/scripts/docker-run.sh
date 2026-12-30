#!/usr/bin/env sh
set -eu

IMAGE="${IMAGE:-documind/frontend:latest}"
CONTAINER_NAME="${CONTAINER_NAME:-documind-frontend}"
PORT="${PORT:-3000}"
ENV_FILE="${ENV_FILE:-}"

set_args=""
if [ -n "$ENV_FILE" ]; then
  set_args="--env-file $ENV_FILE"
fi

docker rm -f "$CONTAINER_NAME" >/dev/null 2>&1 || true

# shellcheck disable=SC2086
docker run \
  --name "$CONTAINER_NAME" \
  --detach \
  --publish "${PORT}:3000" \
  --env "PORT=3000" \
  --env "HOSTNAME=0.0.0.0" \
  $set_args \
  "$IMAGE"
