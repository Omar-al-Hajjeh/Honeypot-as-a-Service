# Local Cowrie SSH integration

Cowrie 3.1.14 runs in shell mode on `127.0.0.1:2222`. This is a manually started development integration. The platform does not provision or manage the container lifecycle yet.

## Start

1. Start the backend and its database using the repository's setup instructions. Create an organization and an SSH honeypot in it.
2. As an organization admin, call `POST /api/v1/organizations/:orgId/honeypots/:id/ingest-key` with your user JWT. Save the returned key to `.local/cowrie-ingest-key`. Keep the file private and out of source control. For example, if `$headers`, `$orgId` and `$honeypotId` already contain your authorization header and IDs in PowerShell, run the following without printing the response.

   ```powershell
   New-Item -ItemType Directory -Force .local | Out-Null
   $result = Invoke-RestMethod -Method Post -Headers $headers -Uri "http://127.0.0.1:3000/api/v1/organizations/$orgId/honeypots/$honeypotId/ingest-key"
   [IO.File]::WriteAllText((Join-Path (Resolve-Path .local) 'cowrie-ingest-key'), $result.key)
   $result = $null
   ```

   Set `COWRIE_KEY_FILE` to use another private file. On Linux, make the file readable only by its owner and set `COWRIE_FORWARDER_UID` to that owner's non-root numeric UID before first startup. The default UID is 999. File-backed Compose secrets retain host file permissions on Linux. Keep the same UID for the lifetime of the state volume.
3. Run `docker compose up --build -d` from the repository root. The forwarder defaults to `http://host.docker.internal:3000/api/v1/ingest/events`. Set `COWRIE_INGEST_URL` if needed. On Linux, use a host address reachable from the forwarder bridge and restrict backend access with the host firewall. Keep the backend and honeypot off the public internet.
4. Connect locally with an SSH client, then view events through the organization's events API. Run `docker compose down` to stop the stack. Named volumes remain available for restart.

## Isolation and forwarding

The network guard owns a dedicated bridge and the published loopback port. Cowrie shares its network namespace without network administration capabilities. The guard installs default-drop IPv4 and IPv6 rules before Cowrie starts. IPv4 permits new inbound TCP connections to port 2222 and established replies. New outbound connections are blocked, including to the host, database, other bridges and the internet. The forwarder runs on the separate platform bridge. Only it receives the ingest key. Its Cowrie log mount is read-only.

The forwarder reads `cowrie.json` and date-suffixed rotations, maps event type, timestamp and source IP, and associates later events with the IP recorded for their session. It skips malformed or unassociated records and never forwards command input, passwords or captured files. A SQLite volume stores byte offsets and session mappings. Each record has a stable ID, so a crash after API acceptance but before checkpointing can be retried safely through backend deduplication. Network errors, HTTP 429 and server errors retry with bounded backoff. Other HTTP errors stop the forwarder without advancing the checkpoint.

To rotate a key, call `POST .../ingest-key/rotate`, replace the private key file and run `docker compose up -d --no-deps --force-recreate forwarder`. Revoke with `DELETE .../ingest-key` and stop the forwarder when the integration is no longer needed. Preserve the state and log volumes across restarts. Treat all Cowrie volumes as sensitive. Never open, execute or upload captured files.

## Verify

With the stack running, run `./honeypots/ssh/verify-network.ps1`. The script creates a temporary unexposed probe on the platform bridge and checks that the forwarder can reach it and an internet endpoint while Cowrie cannot. Add `-DatabaseAddress <numeric-IP> -DatabasePort <port>` to test the database too. A failed positive control makes the result inconclusive. The script removes its temporary probe afterward.

Run the synthetic forwarder tests without network access from PowerShell in the repository root.

```powershell
$path = (Resolve-Path honeypots/ssh/forwarder).Path
docker run --rm --network none --mount "type=bind,source=$path,target=/work,readonly" -w /work python:3.12-alpine python -B -m unittest -v
```
