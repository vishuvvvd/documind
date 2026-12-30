#!/usr/bin/env sh
set -eu

cd backend
uv python install 3.12
uv sync --all-extras --dev
