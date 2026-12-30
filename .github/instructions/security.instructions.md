applyTo: "frontend/src/lib/auth/,frontend/src/app/api/"
Security Instructions
Preserve HttpOnly cookie authentication.
Never store tokens in browser storage.
Never expose backend environment variables.
Forward CSRF headers according to the verified backend contract.
Preserve Set-Cookie headers.
Restrict BFF proxy paths.
Never forward arbitrary host headers.
Never log cookies or credentials.
Avoid exposing internal error details.
Validate all untrusted inputs.
Do not invent authentication endpoints.