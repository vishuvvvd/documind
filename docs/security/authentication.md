# Authentication

## Registration and login

`POST /api/v1/auth/register` validates email, display name, and password, then
stores an Argon2 hash. `POST /api/v1/auth/login` normalizes the email, applies
the login limiter, checks the hash, creates an access JWT, and stores a refresh
token digest.

The access JWT includes subject, issuer, audience, issued/not-before/expiry
claims and is signed with HS256. The access token lifetime is configurable and
defaults to 15 minutes. The opaque refresh token is generated with
`token_urlsafe(48)`; only its SHA-256 digest is stored. Refresh rotates tokens
within a family; reuse revokes that family. Logout revokes the presented
family and clears cookies.

## Cookie behavior

The backend sets:

- Access cookie: `HttpOnly`, configurable `Secure`/`SameSite`, short lifetime.
- Refresh cookie: `HttpOnly`, configurable `Secure`/`SameSite`, longer
  lifetime.
- CSRF cookie: readable by the browser, used only to copy its value into a
  mutation header.

`frontend/src/app/api/backend/[...path]/route.ts` forwards request cookies to
the backend and preserves upstream `Set-Cookie` headers. The browser client
uses `credentials: "include"`; it does not store auth tokens in localStorage or
sessionStorage.

For non-browser clients, `get_current_user()` also accepts a bearer token in
the `Authorization` header. The web app uses the cookie/BFF flow.

## Session recovery

On a protected request `401`, `browserApiRequest()` shares one refresh call,
then retries the original request once. The protected server layout checks
`/auth/me`; the recovery gate retries the session and redirects to login only
when authorization is definitively expired/unauthorized. Network failure
shows a retry state.

## Source

- `backend/src/documind/api/v1/endpoints/auth.py`
- `backend/src/documind/core/security.py`
- `backend/src/documind/core/auth_tokens.py`
- `backend/src/documind/api/dependencies/auth.py`
- `frontend/src/lib/api/client.ts`
- `frontend/src/app/(protected)/layout.tsx`

Production must use HTTPS, secure cookies, a strong signing key, and exact
allowed origins. Never send token values to logs or users.
