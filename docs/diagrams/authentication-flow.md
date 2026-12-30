# Authentication flow

```mermaid
sequenceDiagram
    actor User
    participant Browser as Browser
    participant BFF as Next.js BFF
    participant API as FastAPI auth endpoint
    participant DB as PostgreSQL

    User->>Browser: submit login form
    Browser->>BFF: POST /api/backend/v1/auth/login
    BFF->>API: POST /api/v1/auth/login
    API->>DB: load user and verify Argon2 hash
    DB-->>API: user record
    API->>DB: store refresh-token digest and family
    API-->>BFF: AuthResponse + Set-Cookie headers
    BFF-->>Browser: preserve access, refresh and CSRF cookies
    Browser->>BFF: protected request with cookies and CSRF header
    BFF->>API: forward allowlisted route and cookies
    API->>API: verify JWT and workspace access
    API-->>Browser: protected response

    Note over Browser,API: On 401, browser attempts refresh once, then retries the original request.
    Browser->>BFF: POST /api/backend/v1/auth/refresh
    BFF->>API: forward refresh cookie and CSRF header
    API->>DB: rotate token digest; detect reuse
    API-->>Browser: replacement cookies or 401
```

Access/refresh token values are HttpOnly. JavaScript reads only the separate
CSRF cookie, then sends its value in a mutation header.
