# Backend

NestJS API with Prisma 7 and PostgreSQL. The API prefix is `/api/v1`.

## Setup

Set `DATABASE_URL` and a random `JWT_SECRET` of at least 32 characters in the root `.env`. Generate a secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

From `backend/` run

```powershell
npm ci
npm run db:generate
npx prisma migrate deploy
npx prisma db seed
npx nest build
npm run start:dev
```

For schema development, use `npx prisma migrate dev --name <name>` against a development database and review the generated SQL. Use `migrate deploy` for existing migrations.

## Existing databases

The baseline represents the former Prisma schema. Back up the database and verify its schema matches the baseline before marking it applied with `npx prisma migrate resolve --applied 20260101000000_baseline`. Then run `npx prisma migrate deploy`. Do not mark the baseline applied on an unverified database.

The organization migration creates one organization per legacy user and assigns that user the ADMIN role. It preserves honeypots, deployments, events and alerts. It aborts if legacy deployment or alert ownership conflicts with the honeypot owner. Resolve such conflicts before retrying.

## API

Register and log in through `POST /auth/register` and `POST /auth/login`. Use the returned Bearer token for protected routes. `GET /auth/me` returns the current profile.

- `POST /organizations` creates an organization with the caller as ADMIN.
- `GET /organizations` lists memberships.
- `GET /organizations/:orgId` returns organization details.
- `GET /organizations/:orgId/members` lists members for administrators.
- `POST /organizations/:orgId/invitations` accepts an email and role. The token is returned once for secure delivery to the invited user.
- `POST /invitations/accept` accepts a token from the signed-in user with the matching email.
- `PATCH /organizations/:orgId/members/:userId` changes a role.
- `DELETE /organizations/:orgId/members/:userId` removes a member.

Roles are ADMIN, MEMBER and VIEWER. Administrators manage membership. Members can create and start or stop honeypots, submit events and mark alerts read. Viewers can read organization data. The last administrator cannot be removed or demoted.

Registration allows 5 requests per minute per client IP and login allows 10. The default in-memory limiter applies per API process.

Event severity, when supplied, must be LOW, MEDIUM, HIGH or CRITICAL. Descriptions are limited to 2,048 characters. The events list accepts an optional UUID `honeypotId`.

The alerts list accepts `page` (default 1) and `limit` (default 50, maximum 100), returning `items`, `total`, `page` and `limit`.

## Sensor ingestion

An organization administrator can manage a honeypot's key using their user Bearer token.

- `POST /organizations/:orgId/honeypots/:id/ingest-key` creates a key and returns it once.
- `POST /organizations/:orgId/honeypots/:id/ingest-key/rotate` replaces the key and returns the new value once. It also reactivates a revoked key.
- `DELETE /organizations/:orgId/honeypots/:id/ingest-key` revokes the active key.

Send sensor events to `POST /ingest/events` with `Authorization: Bearer <sensor-key>`. Use HTTPS outside local development. Store the key in the forwarder's secret configuration and keep it out of logs. The sensor endpoint derives the honeypot and organization from the key and rejects user JWTs.

The request contains `externalEventId`, `sourceIp`, `eventType` and an ISO 8601 `timestamp` with a timezone. Optional fields are `description` and `severity`. The response contains `eventId` and `duplicate`. Use a stable external ID for each event across retries. Reusing an ID for the same honeypot returns the first receipt without creating another event.

Honeypot, event, alert and dashboard routes are under `/organizations/:orgId`. Honeypot start and stop currently update database records only.

## Tests

Run `npm test` for unit tests. Run `npm run test:e2e` with `DATABASE_URL` pointing to a dedicated database whose name contains `test` and a configured `JWT_SECRET`. Apply migrations to that database first. The application startup test uses a mocked Prisma provider.
