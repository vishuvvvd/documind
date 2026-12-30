#!/usr/bin/env sh
set -eu

cd "$(dirname "$0")/.."

IMAGE="${IMAGE:-documind/frontend:latest}"
NEXT_PUBLIC_APP_URL="${NEXT_PUBLIC_APP_URL:-http://localhost:3000}"

docker build \
  --file Dockerfile \
  --build-arg "NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL}" \
  --tag "$IMAGE" \
  .
