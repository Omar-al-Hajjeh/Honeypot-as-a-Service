# Backend Testing

## Auth service unit tests

The auth service tests are in `src/auth/auth.service.spec.ts`. They check that:

- Registration trims and normalizes the user's name and email, hashes the password, and returns an access token.
- Registration rejects an email that is already in use.
- Login accepts the correct password and rejects an incorrect password.

The Prisma and JWT services are mocked. These tests do not require PostgreSQL, a `.env` file, or a running API server.

### Run the tests

From the `backend` directory in PowerShell, run:

```powershell
npx jest src/auth/auth.service.spec.ts --runInBand --preset=ts-jest --testEnvironment=node
```

The expected result is one passing test suite with three passing tests. If Jest or ts-jest is missing, install the test dependencies from `backend`:

```powershell
npm install --save-dev jest ts-jest @types/jest
```

## Test scope

These are unit tests for `AuthService`; they do not test HTTP routing, PostgreSQL connectivity, or the full Nest application. Run end-to-end tests separately when a dedicated test database and e2e test configuration are set up.
