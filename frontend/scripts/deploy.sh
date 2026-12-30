#!/usr/bin/env sh
set -eu

IMAGE="${IMAGE:-documind/frontend:latest}"
REGISTRY_IMAGE="${REGISTRY_IMAGE:-}"

if [ -z "$REGISTRY_IMAGE" ]; then
  echo "Set REGISTRY_IMAGE to a registry-qualified image name." >&2
  exit 1
fi

docker tag "$IMAGE" "$REGISTRY_IMAGE"
docker push "$REGISTRY_IMAGE"
