# Shared infrastructure

This directory contains infrastructure and cross-feature services.

- `api/`: centralized API clients and BFF communication.
- `logging/`: server and browser-safe structured logging.
- `errors/`: normalized errors and application error helpers.
- `config/`: environment and application configuration.
- `utils/`: small, framework-neutral reusable helpers.

Feature modules must route backend communication through this directory rather than calling FastAPI directly.
