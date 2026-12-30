name: testing-quality description: Establish automated testing, type safety and production-quality verification for DocuMind AI.
Testing and Quality Engineering
Tooling
Vitest.
React Testing Library.
Playwright.
TypeScript.
ESLint.
Testing Layers

Unit:

Utility functions.
Validation schemas.
API error handling.
SSE parsing.
Log redaction.

Component:

Forms.
Dialogs.
Tables.
Loading states.
Error states.

Integration:

API client.
BFF.
Authentication.
Uploads.
Streaming.

E2E:

Registration.
Login.
Workspace creation.
Document upload.
Conversation management.
Chat.
Logout.
Quality Gates

Run applicable commands:

npm run lint
npm run typecheck
npm run test
npm run build
Rules
Do not report tests as passed without execution.
Do not delete tests to resolve failures.
Do not ignore TypeScript errors.
Document unavailable external dependencies.
Report actual coverage where configured.