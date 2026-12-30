name: frontend-security description: Apply security standards to DocuMind AI frontend development, authentication, uploads, rendering and API communication.
Frontend Security Engineering
Secrets
Never expose backend URLs through NEXT_PUBLIC variables.
Never expose provider API keys.
Never expose authentication tokens.
Never commit .env.local.
Validate server environment variables.
Authentication
Preserve HttpOnly cookie authentication.
Never store tokens in browser storage.
Never read HttpOnly cookies in JavaScript.
Implement CSRF protection according to the backend contract.
Input Security
Validate forms using Zod.
Validate untrusted API responses where necessary.
Treat uploaded documents as untrusted.
Restrict file types and sizes according to backend configuration.
Prevent path traversal and unsafe file handling.
Rendering Security
Treat Markdown as untrusted.
Avoid dangerouslySetInnerHTML.
If HTML rendering is required, use a vetted sanitizer.
Do not execute document-provided scripts or HTML.
API Security
Restrict BFF routes.
Avoid arbitrary URL forwarding.
Never trust frontend workspace permissions.
Depend on backend authorization for resource access.
Logging

Never log:

Passwords.
Cookies.
CSRF values.
Authentication tokens.
API keys.
Full document content.
Raw LLM prompts and responses by default.
Security Review

Before completing a feature, review authentication, authorization, input validation, output encoding, logging and error handling.