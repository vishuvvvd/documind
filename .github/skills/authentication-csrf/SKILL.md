name: authentication-csrf description: Implement secure cookie-based authentication and CSRF protection for the DocuMind AI frontend.
Authentication and CSRF
Authentication Model

Use backend-managed HttpOnly authentication cookies.

The browser must never access authentication tokens directly.

Login
Submit credentials through the BFF.
Preserve backend Set-Cookie responses.
Never expose returned tokens to client components.
Handle invalid credentials safely.
Session Restoration
Verify the actual current-user endpoint.
Use server-side session verification where appropriate.
Do not assume that the presence of a cookie means the session is valid.
CSRF
Verify the actual CSRF cookie and header contract.
Read only the documented readable CSRF cookie when required.
Forward the value through the BFF.
Never log the value.
Apply CSRF requirements to the appropriate protected methods.
Logout
Discover the actual backend logout operation.
Do not invent endpoint names.
Preserve cookie-clearing responses.
Refresh
Discover actual refresh behavior.
Avoid duplicate concurrent refresh requests.
Do not implement refresh unless supported by the backend.
Testing

Test login, session restoration, unauthorized responses, CSRF failures, logout and expiration behavior.