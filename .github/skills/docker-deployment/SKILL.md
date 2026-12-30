name: docker-deployment description: Build and deploy the independent DocuMind AI Next.js application using Docker and Next.js standalone output.
Docker and Deployment
Build Architecture

Use Next.js standalone output.

Configure:

output: 'standalone'

Docker

Use:

Multi-stage builds.
Supported Node.js LTS image.
npm ci.
Production-only runtime dependencies where applicable.
Non-root runtime user.
Configurable PORT.
Configurable HOSTNAME.
Health checks.
Assets

Ensure required public and static assets are available in the standalone runtime.

Security
Never bake secrets into Docker images.
Keep backend URLs server-only.
Use runtime environment configuration where compatible.
Do not run as root.
Minimize runtime image contents.
Deployment

Document:

Build process.
Environment configuration.
Container startup.
Health checks.
Backend connectivity.
SSE connectivity.
Graceful shutdown.
Rollback.
Verification

Verify actual standalone startup and API connectivity.

Never claim successful deployment without executing the relevant checks.