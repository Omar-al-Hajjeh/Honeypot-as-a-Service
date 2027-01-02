# Organization alert rules

An organization administrator can configure rules through `/api/v1/organizations/:orgId/alert-rules`. Members and viewers can list rules and alerts. Administrators and members can mark alerts as read.

## Conditions

Each rule has a name, an enabled flag, and at least one of `eventType` and `severity`. Event types match exactly and are case-sensitive. Severity accepts `LOW`, `MEDIUM`, `HIGH`, or `CRITICAL`. When both fields are supplied, both must match. A missing event severity cannot match a severity condition.

Create a rule with `POST` and a body such as

```json
{
  "name": "Failed SSH login",
  "eventType": "cowrie.login.failed",
  "enabled": true
}
```

The backend assigns severity to ingested events from their event type. The local Cowrie forwarder does not need to supply severity.

Use `GET` to list rules, `PATCH /:id` to change them, and `DELETE /:id` to retire them. A patch can clear a condition with `null` if another condition remains. Retired rules are excluded from evaluation and listing. Existing alerts retain their rule name and condition snapshot.

## Evaluation and reads

Both the authenticated event endpoint and sensor ingest evaluate enabled rules when an event is created. Event and alert writes share a transaction. When several rules match, the earliest created rule wins, with the rule ID breaking ties. A database index allows at most one generated alert per event. Repeated sensor submissions return the existing event and do not generate another alert. Rule changes apply to future events.

Alerts are also suppressed for the same rule, honeypot and source IP for `ALERT_WINDOW_SECONDS` after the last generated alert. The default is 300 seconds. All accepted events are still stored. PostgreSQL coordinates the window across API instances.

Ingest accepts up to `INGEST_RATE_LIMIT` requests per key per `INGEST_RATE_WINDOW_SECONDS`. The defaults are 120 requests and 60 seconds. Retries count toward the limit. Requests over the limit receive HTTP 429 and can be retried with the same external event ID. These settings must be positive integers and should be consistent across API instances.

`GET /api/v1/organizations/:orgId/alerts` returns paginated alerts with their saved condition, status and `readAt`. `PATCH /api/v1/organizations/:orgId/alerts/:id/read` sets the read timestamp once. Historical alerts may have no rule snapshot or read timestamp until they are marked read.

Deploy the Prisma migration with `npm run db:migrate` from `backend/`, then regenerate the client with `npm run db:generate` before building.
