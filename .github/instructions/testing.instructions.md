applyTo: "frontend/tests//*,frontend//.test.,frontend/**/.spec."
Testing Instructions
Use Vitest for unit tests.
Use React Testing Library for component tests.
Use Playwright for end-to-end tests.
Test success and failure scenarios.
Test unauthorized and forbidden responses.
Test malformed inputs.
Test network failures.
Test stream cancellation.
Avoid brittle implementation-specific tests.
Never remove meaningful tests just to pass CI.
Use deterministic fixtures and mocks.