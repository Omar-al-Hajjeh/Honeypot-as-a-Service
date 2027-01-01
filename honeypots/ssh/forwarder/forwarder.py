"""Forward Cowrie JSON metadata with a durable per-file checkpoint."""

import hashlib
import ipaddress
import json
import os
from pathlib import Path
import re
import sqlite3
import stat
import time
from datetime import datetime
from urllib.error import HTTPError, URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener

MAX_LINE = 1024 * 1024


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def open_state(path):
    db = sqlite3.connect(path)
    db.execute("PRAGMA journal_mode=WAL")
    db.execute("CREATE TABLE IF NOT EXISTS offsets (file_id TEXT PRIMARY KEY, offset INTEGER NOT NULL)")
    db.execute("CREATE TABLE IF NOT EXISTS sessions (session TEXT PRIMARY KEY, ip TEXT NOT NULL)")
    db.commit()
    return db


def event_payload(raw, file_id, offset, db):
    try:
        record = json.loads(raw)
        if not isinstance(record, dict):
            return None, None
        kind = record.get("eventid")
        timestamp = record.get("timestamp")
        if not isinstance(kind, str) or not re.fullmatch(r"[a-zA-Z0-9_.-]{1,100}", kind):
            return None, None
        if not isinstance(timestamp, str) or datetime.fromisoformat(timestamp.replace("Z", "+00:00")).tzinfo is None:
            return None, None
        session = record.get("session")
        session = session if isinstance(session, str) and len(session) <= 200 else None
        ip = record.get("src_ip")
        if not ip and session:
            row = db.execute("SELECT ip FROM sessions WHERE session = ?", (session,)).fetchone()
            ip = row[0] if row else None
        ip = str(ipaddress.ip_address(ip))
    except (ValueError, TypeError, UnicodeError):
        return None, None
    digest = hashlib.sha256(f"{file_id}:{offset}:".encode() + raw).hexdigest()
    return {
        "externalEventId": "cowrie:" + digest,
        "sourceIp": ip,
        "eventType": kind,
        "timestamp": timestamp,
    }, (session, ip) if session else None


def post_event(url, key, payload):
    request = Request(url, data=json.dumps(payload).encode(), method="POST", headers={
        "Content-Type": "application/json", "Authorization": "Bearer " + key,
    })
    opener = build_opener(NoRedirect)
    delay = 1
    while True:
        try:
            with opener.open(request, timeout=15) as response:
                if 200 <= response.status < 300:
                    return
                raise RuntimeError("Unexpected ingest response")
        except HTTPError as error:
            if error.code != 429 and error.code < 500:
                raise RuntimeError(f"Ingest rejected request (HTTP {error.code}); check configuration") from None
        except (URLError, TimeoutError, OSError):
            pass
        print("Ingest unavailable; retrying", flush=True)
        time.sleep(delay)
        delay = min(delay * 2, 60)


def process_file(path, db, send):
    # Never follow links or open anything except a regular Cowrie JSON log.
    try:
        fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    except FileNotFoundError:
        return
    with os.fdopen(fd, "rb") as stream:
        info = os.fstat(stream.fileno())
        if not stat.S_ISREG(info.st_mode):
            raise RuntimeError("Cowrie log is not a regular file")
        file_id = f"{info.st_dev}:{info.st_ino}"
        row = db.execute("SELECT offset FROM offsets WHERE file_id = ?", (file_id,)).fetchone()
        offset = row[0] if row else 0
        if offset > info.st_size:
            raise RuntimeError("Cowrie log was truncated; preserve logs and reset checkpoint manually")
        stream.seek(offset)
        while True:
            raw = stream.readline(MAX_LINE + 1)
            if len(raw) > MAX_LINE:
                raise RuntimeError("Cowrie log line exceeds the size limit")
            if not raw.endswith(b"\n"):
                return
            payload, session = event_payload(raw, file_id, offset, db)
            if payload:
                send(payload)
            else:
                print("Skipped invalid or unassociated Cowrie event", flush=True)
            offset += len(raw)
            with db:
                if session:
                    db.execute("INSERT OR REPLACE INTO sessions VALUES (?, ?)", session)
                db.execute("INSERT OR REPLACE INTO offsets VALUES (?, ?)", (file_id, offset))


def main():
    key = Path("/run/secrets/cowrie-ingest-key").read_text().strip()
    if not re.fullmatch(r"hp_[0-9a-f-]{36}\.[0-9a-f]{64}", key):
        raise RuntimeError("Invalid Cowrie ingest key format")
    url = os.environ["INGEST_URL"]
    db = open_state("/state/checkpoint.sqlite3")
    while True:
        # Cowrie rotates JSON logs using a date suffix. Ignore archives and other files.
        logs = [p for p in Path("/logs").iterdir()
                if re.fullmatch(r"cowrie\.json(?:\.\d{4}-\d{2}-\d{2})?", p.name)]
        logs.sort(key=lambda p: (p.name == "cowrie.json", p.name))
        for path in logs:
            process_file(path, db, lambda payload: post_event(url, key, payload))
        time.sleep(1)


if __name__ == "__main__":
    try:
        main()
    except RuntimeError as error:
        raise SystemExit(str(error)) from None
