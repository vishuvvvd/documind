# Frontend production deployment

## Independent deployment

The Next.js frontend is deployed independently from FastAPI. Runtime traffic is
proxied through `/api/backend/v1/*`; browser requests never receive the backend
provider credentials or internal URL.

## Production environment

Copy `frontend/.env.production.example` to a deployment secret source outside the
repository and set:

```env
NODE_ENV=production
APP_ENV=production
NEXT_PUBLIC_APP_URL=https://app.example.com
BACKEND_INTERNAL_URL=http://documind-backend:8000
LOG_LEVEL=info
OTEL_SERVICE_NAME=documind-web
OTEL_EXPORTER_OTLP_ENDPOINT=
```

Required server configuration:

- `NEXT_PUBLIC_APP_URL`: public frontend origin; not a secret.
- `BACKEND_INTERNAL_URL`: private FastAPI origin; server-only.

Optional observability:

- `OTEL_EXPORTER_OTLP_ENDPOINT`: only set when an OTLP collector is configured.
- `OTEL_SERVICE_NAME`: service name used by logs and tracing setup.

Never bake `BACKEND_INTERNAL_URL`, backend API keys, auth secrets or provider keys
into `NEXT_PUBLIC_*` variables or Docker build arguments. The Docker image contains
no `.env` file.

## Build

Run the quality and production build gate:

```bash
cd frontend
./scripts/build.sh
```

Build the independent container:

```bash
cd frontend
./scripts/docker-build.sh
```

Set a public build origin explicitly when needed:

```bash
NEXT_PUBLIC_APP_URL=https://app.example.com IMAGE=documind/frontend:v1 \
  ./scripts/docker-build.sh
```

The container uses Next.js standalone output and runs as the `node` user.

## Run

Create a runtime environment file outside Git:

```bash
docker run --detach \
  --name documind-frontend \
  --publish 3000:3000 \
  --env NEXT_PUBLIC_APP_URL=https://app.example.com \
  --env BACKEND_INTERNAL_URL=http://documind-backend:8000 \
  --env APP_ENV=production \
  --env LOG_LEVEL=info \
  documind/frontend:latest
```

Or use the environment-file wrapper:

```bash
ENV_FILE=/secure/documind/frontend.env \
IMAGE=documind/frontend:latest \
PORT=3000 \
./scripts/docker-run.sh
```

`PORT` and `HOSTNAME` are configurable runtime values. The container defaults to
`HOSTNAME=0.0.0.0` and `PORT=3000`.

## Health and connectivity

Container health:

```text
GET http://localhost:3000/api/health
```

The Docker health check verifies this endpoint. It does not expose backend status
or secrets. Verify FastAPI independently:

```bash
curl --fail http://localhost:3000/api/backend/v1/health
curl --fail http://localhost:3000/api/backend/v1/ready
```

Verify SSE through an authenticated browser session:

```text
POST /api/backend/v1/chat/stream
Content-Type: application/json
Accept: text/event-stream
```

The browser must preserve credentials and send `X-CSRF-Token`. The BFF forwards
the request ID and streams the upstream response body directly.

## Graceful shutdown

Docker sends `SIGTERM` to PID 1. The standalone Node server handles it and stops
accepting new work. Use an orchestration stop grace period of at least 30 seconds:

```bash
docker stop --time 30 documind-frontend
```

Active streaming responses and client disconnects are canceled at the browser/BFF
layer. The container does not drain FastAPI state.

## Rollback

Retain immutable versioned images:

```bash
docker tag documind/frontend:latest documind/frontend:v1
docker push documind/frontend:v1
```

Deploy by image tag, verify `/api/health`, and roll back by restarting the frontend
service with the previous image tag:

```bash
REGISTRY_IMAGE=registry.example.com/documind/frontend:v1 \
  ./scripts/deploy.sh
```

The rollback procedure does not modify FastAPI. Database migrations and backend
deployment remain independently managed.
