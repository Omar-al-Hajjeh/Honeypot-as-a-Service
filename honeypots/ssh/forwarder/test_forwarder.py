import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from urllib.error import HTTPError, URLError

import forwarder


def line(kind="cowrie.session.connect", **fields):
    return (json.dumps({"eventid": kind, "timestamp": "2026-01-02T03:04:05Z", **fields}) + "\n").encode()


class ForwarderTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.db = forwarder.open_state(self.root / "state.db")
        self.log = self.root / "cowrie.json"

    def tearDown(self):
        self.db.close()
        self.temp.cleanup()

    def test_restart_partial_line_and_session_lookup(self):
        first = line(src_ip="192.0.2.1", session="abc")
        second = line("cowrie.session.closed", session="abc")
        self.log.write_bytes(first + second[:-1])
        received = []
        forwarder.process_file(self.log, self.db, received.append)
        self.assertEqual(len(received), 1)
        with self.log.open("ab") as stream:
            stream.write(b"\n")
        forwarder.process_file(self.log, self.db, received.append)
        forwarder.process_file(self.log, self.db, received.append)
        self.assertEqual(len(received), 2)
        self.assertEqual(received[1]["sourceIp"], "192.0.2.1")
        self.assertNotEqual(received[0]["externalEventId"], received[1]["externalEventId"])

    def test_crash_after_acceptance_reuses_id(self):
        self.log.write_bytes(line(src_ip="192.0.2.2"))
        received = []

        def interrupted(payload):
            received.append(payload)
            raise RuntimeError("simulated crash before checkpoint")

        with self.assertRaises(RuntimeError):
            forwarder.process_file(self.log, self.db, interrupted)
        forwarder.process_file(self.log, self.db, received.append)
        self.assertEqual(received[0]["externalEventId"], received[1]["externalEventId"])

    def test_rotation_and_invalid_records(self):
        self.log.write_bytes(line(src_ip="192.0.2.3", session="s") + b"invalid\n")
        received = []
        forwarder.process_file(self.log, self.db, received.append)
        rotated = self.root / "cowrie.json.2026-01-02"
        self.log.rename(rotated)
        self.log.write_bytes(line("cowrie.session.closed", session="s"))
        forwarder.process_file(rotated, self.db, received.append)
        forwarder.process_file(self.log, self.db, received.append)
        self.assertEqual(len(received), 2)
        self.assertEqual(received[-1]["sourceIp"], "192.0.2.3")

    @patch("forwarder.time.sleep")
    @patch("forwarder.build_opener")
    def test_retry_transient_errors_and_stop_on_rejection(self, opener, sleep):
        opener.return_value.open.side_effect = [
            URLError("offline"), HTTPError("http://local", 503, "unavailable", {}, None),
            HTTPError("http://local", 401, "unauthorized", {}, None),
        ]
        with self.assertRaisesRegex(RuntimeError, "HTTP 401"):
            forwarder.post_event("http://local", "test-key", {})
        self.assertEqual([call.args[0] for call in sleep.call_args_list], [1, 2])


if __name__ == "__main__":
    unittest.main()
