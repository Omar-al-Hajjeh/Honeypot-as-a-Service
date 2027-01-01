# Backend

## Authentication API

Configure `DATABASE_URL` and a random `JWT_SECRET` of at least 32 characters in the project root `.env` file. Generate a local secret with:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Install dependencies and generate Prisma Client before building or starting the backend. The generated client is not tracked in Git. For local development, sync the schema with the development database:

```powershell
npm install
npm run db:generate
npm run db:push
npm run start:dev
```

Endpoints (server prefix `/api/v1`):

- `POST /auth/register` — `{ "name": "Example User", "email": "user@example.com", "password": "at-least-12-characters" }`
- `POST /auth/login` — `{ "email": "user@example.com", "password": "at-least-12-characters" }`
- `GET /auth/me` — requires `Authorization: Bearer <accessToken>`

### Honeypot API

All honeypot routes require `Authorization: Bearer <accessToken>`.

- `GET /honeypots/types` — list configured honeypot types
- `POST /honeypots` — create a honeypot with `{ "name": "SSH decoy", "typeId": 1, "ipAddress": "127.0.0.1" }`
- `GET /honeypots` — list the signed-in user's honeypots
- `GET /honeypots/:id` — view one owned honeypot
- `POST /honeypots/:id/start` — create a pending deployment request
- `POST /honeypots/:id/stop` — stop the active deployment record
- `GET /honeypots/:id/deployments` — view deployment history

The start route records a pending deployment and changes the honeypot state to `DEPLOYING`. A container provider/worker is not connected yet, so it does not provision or start a real honeypot.

### Attack event API

All event routes require `Authorization: Bearer <accessToken>` and only return or accept events for honeypots owned by the signed-in user.

- `POST /events` — record an event with `{ "honeypotId": "<uuid>", "sourceIp": "192.0.2.10", "eventType": "LOGIN_ATTEMPT", "severity": "MEDIUM" }`
- `GET /events?limit=100&honeypotId=<uuid>` — list recent events, optionally filtered by honeypot; limit is capped at 500
- `GET /events/:id` — view an owned event

### Dashboard and alert API

All routes require `Authorization: Bearer <accessToken>` and are scoped to the signed-in user.

- `GET /dashboard/overview` — return honeypot, event, and unread-alert counts
- `GET /alerts` — list the user's alerts with event summaries
- `PATCH /alerts/:id/read` — mark one of the user's alerts as read

Both successful requests return a 15-minute Bearer access token. Do not commit `.env` or use `db:push` against production data.
