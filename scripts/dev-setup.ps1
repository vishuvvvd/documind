$ErrorActionPreference = "Stop"

Set-Location backend
uv python install 3.12
uv sync --all-extras --dev
