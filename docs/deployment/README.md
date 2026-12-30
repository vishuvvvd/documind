# Deployment documentation

The repository provides Dockerfiles and Docker Compose for local use, plus
separate application Compose overrides. It does not contain verified
Kubernetes, Helm, cloud-hosting, or production ingress manifests.

| Topic | Document |
| --- | --- |
| Scope and deployment topology | [Deployment overview](deployment-overview.md) |
| Local development | [Local setup](local-development-setup.md) |
| Variable names and safe configuration | [Environment configuration](environment-configuration.md) |
| Image build and startup | [Build and deployment](build-and-deployment.md) |
| Compose and infrastructure components | [Infrastructure](infrastructure.md) |
| Metrics/logs/traces | [Monitoring and logging](monitoring-and-logging.md) |
| Common failures | [Troubleshooting](troubleshooting.md) |

Existing observability guides: [start observability](../start-observability.md),
[full guide](../observability-guide.md), and
[local/production notes](../observability-local-and-production.md).
