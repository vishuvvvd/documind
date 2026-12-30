#!/usr/bin/env sh
set -eu

cd "$(dirname "$0")/.."
npm ci
npm run lint
npm run typecheck
npm run test
npm run build
