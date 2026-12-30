# Authentication, session and CSRF flows

## Registration

The registration form validates email, display name and password locally, then
POSTs `/api/v1/auth/register` through the same-origin BFF.

Registration does not set authentication cookies in the verified backend
implementation. A successful registration redirects to login.

## Login

The login form validates email and password locally and POSTs
`/api/v1/auth/login` through the BFF. The backend sets:

- `documind_access` as an HttpOnly access cookie
- `documind_refresh` as an HttpOnly refresh cookie
- `documind_csrf` as a readable double-submit cookie

The frontend never reads or stores access or refresh cookie values. It may read
only `documind_csrf` in the browser client to build the `X-CSRF-Token` header.

## Session restoration

Browser API requests call `GET /api/v1/auth/me` through the BFF. On a 401, the
browser API client makes one `POST /api/v1/auth/refresh` request and retries the
original request once. JSON requests, SSE streams and multipart uploads share
the same in-flight refresh, and refresh is not attempted for login, registration
or refresh requests themselves.

Concurrent refresh callers share one refresh promise. A successful refresh
depends on the BFF preserving backend `Set-Cookie` headers. A failed refresh
remains unauthenticated and the original unauthorized response is returned.

Authenticated routes use a server layout to verify `/auth/me` with the incoming
cookies before rendering protected page content. If the access cookie alone has
expired, the layout renders a recovery gate instead of redirecting or rendering
the protected page. The gate uses the browser refresh flow and asks Next.js to
render the route again after refresh succeeds. If refresh is no longer valid,
the user is redirected to `/login?expired=1`; temporary network failures offer
a retry without exposing protected content.

## CSRF

Browser unsafe requests add `X-CSRF-Token` from the readable CSRF cookie.
Login and registration are backend-exempt CSRF operations. Refresh and logout are
unsafe operations and use the same double-submit CSRF contract.

CSRF values are never logged or persisted by frontend application code.

## Logout

Logout POSTs `/api/v1/auth/logout` through the BFF. The backend revokes the
refresh token and clears access, refresh and CSRF cookies in its `Set-Cookie`
response. The BFF preserves those response headers.

The browser redirects to login after logout.

## Security boundaries

- Access and refresh tokens are never stored in browser storage.
- HttpOnly cookies are never read by React components.
- Protected pages are server-guarded before rendering sensitive content.
- Frontend authorization is only a UX guard; FastAPI remains authoritative.
