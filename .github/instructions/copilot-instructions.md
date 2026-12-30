DocuMind AI — Repository-Wide Copilot Instructions
Project Boundaries
The backend and frontend are separate applications.
All frontend implementation belongs inside frontend/.
Do not modify backend files during frontend tasks.
Do not introduce monorepo tooling.
Do not share package manifests or lockfiles.
Do not introduce unnecessary dependencies.
Mandatory Architecture
Next.js 16.5.3.
TypeScript strict mode.
App Router.
React Server Components by default.
Feature-based architecture.
Centralized API communication.
Next.js BFF for FastAPI integration.
OpenAPI-generated API contracts.
TanStack Query for interactive server state.
API Rules
FastAPI is the authoritative API contract.
Inspect OpenAPI before implementing integrations.
Never invent endpoints or schemas.
Never bypass the BFF from browser components.
Keep backend URLs server-only.
Centralize request IDs, errors and timeouts.
Preserve streaming responses.
Authentication Rules
Use HttpOnly authentication cookies.
Never store JWTs in browser storage.
Never expose authentication tokens to client components.
Forward CSRF tokens where required.
Preserve Set-Cookie headers.
Verify logout and refresh behavior from the backend.
TypeScript Rules
No any.
Avoid unsafe type assertions.
Avoid duplicated API types.
Validate untrusted input.
Use explicit types at application boundaries.
Do not suppress compiler errors to make builds pass.
Security Rules
Never expose secrets in browser bundles.
Never log credentials or sensitive information.
Prevent XSS.
Treat document contents as untrusted.
Enforce workspace isolation through backend authorization.
Validate uploaded files.
Restrict BFF proxy paths.
Never trust frontend authorization alone.
React and Next.js Rules
Prefer Server Components.
Use Client Components only when necessary.
Avoid unnecessary useEffect.
Avoid unnecessary global state.
Keep components focused.
Use semantic HTML.
Maintain keyboard accessibility.
Implement loading, error and empty states.
Testing Rules
Add tests for new features.
Do not remove tests to make builds pass.
Do not mock behavior that should be verified through integration tests.
Run lint, typecheck and relevant tests.
Report actual command results.
Dependency Rules
Prefer existing dependencies.
Verify compatibility before installation.
Pin Next.js to 16.5.3.
Commit package-lock.json.
Do not install unnecessary libraries.
Documentation Rules
Document API assumptions.
Document architectural decisions.
Document environment variables.
Document deployment procedures.
Never claim unverified functionality.
Development Rules
Follow the approved 16-stage development sequence.
Implement one stage at a time.
Do not skip verification.
Do not silently implement future stages.
Report created and modified files.
Report known issues before moving to the next stage.