# Logging and error-handling flow

```mermaid
flowchart LR
    Browser[Browser request] --> RequestID[Create or validate request ID]
    RequestID --> BFF[Next.js BFF span and structured logs]
    BFF --> Backend[FastAPI request-ID middleware]
    Backend --> Error[Endpoint, validation, or domain error]
    Error --> Handler[Central exception handler]
    Handler --> Response[Stable API error and X-Request-ID]
    Backend -. trace context .-> OTel[OpenTelemetry exporter]
    BFF -. trace context .-> OTel
    Backend -. redacted events .-> Logs[Structured logs]
    BFF -. redacted events .-> Logs
    OTel --> Tempo[(Tempo)]
    Logs -. Alloy profile .-> Loki[(Loki)]
    Response --> Client[Frontend ApiError normalization]
    Client --> UI[Feature error/empty/retry UI]
```

The request ID correlates logs; the trace ID correlates spans. They are useful
but different identifiers. Sensitive values and document/prompt content should
not be logged.
