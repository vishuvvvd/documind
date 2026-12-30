Local Observability Setup

DocuMind includes an optional local observability stack powered by OpenTelemetry, Grafana, Prometheus, Tempo, and Loki.

It allows developers to monitor:

Traces: Distributed application requests using Tempo.
Metrics: Backend and browser metrics using Prometheus.
Logs: Application container logs using Loki (optional).
Dashboards: Centralized observability using Grafana.
1. Prerequisites

Make sure Docker Desktop is installed and running.

Verify Docker and Docker Compose:

bash
docker --version
docker compose version
docker info


All three commands should execute successfully.

2. Start the Observability Stack

Run the following command from the repository root:

bash
docker compose --env-file /dev/null -p documind \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/observability/docker-compose.yml \
  up --build -d


This starts the DocuMind application and observability services.

The observability Compose file overrides the application Compose configuration to enable browser and server telemetry.

3. Verify Running Containers

Check whether all services have started:

bash
docker compose --env-file /dev/null -p documind \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/observability/docker-compose.yml \
  ps


Check that the following services are running:

Service	Purpose
grafana	Observability dashboards
prometheus	Metrics collection and storage
tempo	Distributed tracing
loki	Log aggregation
otel-collector	OpenTelemetry telemetry collection
postgres	Application database
redis	Application caching
4. View Container Logs

To inspect logs from all services:

bash
docker compose --env-file /dev/null -p documind \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/observability/docker-compose.yml \
  logs --tail=100


To follow logs continuously:

bash
docker compose --env-file /dev/null -p documind \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/observability/docker-compose.yml \
  logs -f


To inspect only the OpenTelemetry Collector:

bash
docker compose --env-file /dev/null -p documind \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/observability/docker-compose.yml \
  logs --tail=100 otel-collector

5. Open Observability Services

Once the containers are running, open the following URLs:

Service	Local URL
Grafana	http://localhost:3001
Prometheus	http://localhost:9090
FastAPI Metrics	http://localhost:8000/metrics

On macOS, you can open Grafana directly from the terminal:

bash
open http://localhost:3001


Or open all available interfaces:

bash
open http://localhost:3001
open http://localhost:9090
open http://localhost:8000/metrics

6. Verify Distributed Tracing
Open DocuMind in your browser.
Sign in and open a conversation.
Send a message to generate API requests.
Open Grafana.
Navigate to Explore → Tempo.
Search for the following services:
text
documind-web
documind-backend


A distributed trace should show the browser, Next.js BFF, backend client, and FastAPI spans sharing the same trace ID.

7. Verify Metrics

Open Grafana → Explore → Prometheus.

Alternatively, open the Prometheus interface:

http://localhost:9090

Try these queries:

promql
documind_http_requests_total

promql
documind_http_request_duration_seconds

promql
documind_http_active_requests

8. Enable Container Logs (Optional)

To collect application container stdout logs through Alloy and send them to Loki:

bash
docker compose --env-file /dev/null -p documind \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/observability/docker-compose.yml \
  --profile container-logs up --build -d


Then open Grafana → Explore → Loki.

Example query:

logql
{job="documind"}


Security note: Alloy requires Docker socket access, which effectively grants host-level access. Enable this profile only on a trusted local machine.

9. Stop the Observability Stack

To stop containers while retaining stored data:

bash
docker compose --env-file /dev/null -p documind \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/observability/docker-compose.yml \
  down


To stop containers and delete all associated volumes:

bash
docker compose --env-file /dev/null -p documind \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/observability/docker-compose.yml \
  down -v


Warning: The -v option deletes application and observability data, including PostgreSQL, Qdrant, traces, metrics, and logs.

10. Important Notes
Run all Docker Compose commands from the repository root.
Always use both Compose files with the same project name (documind).
Browser telemetry must be enabled at frontend build time.
The collector address is server-side; browser telemetry uses a same-origin Next.js route.
The observability stack is optional and should not interrupt normal application workflows when telemetry is disabled.
Do not commit local credentials or secrets to the repository.