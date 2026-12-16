import shlex
import unittest
from unittest.mock import patch

import host


class TVTests(unittest.TestCase):
    def test_endpoint(self):
        self.assertEqual(host.endpoint("192.168.1.2"), "192.168.1.2:5555")
        self.assertEqual(host.endpoint("10.0.0.2:37219"), "10.0.0.2:37219")
        for value in ("127.0.0.1", "8.8.8.8", "192.168.0.2:65536", "10.0.0.1;ls"):
            with self.assertRaises(ValueError):
                host.endpoint(value)

    def test_bad_urls(self):
        for url in ("file:///a", "javascript:alert(1)", "https://user:pw@example.org",
                    "https://example.org/\n", "http://", "https://example.org/" + "a"*33000):
            with self.assertRaises(ValueError):
                host.checked_url(url)

    def test_discovery(self):
        results = ["List of devices attached\n10.1.1.1:5555 device",
                   "abc _adb._tcp 10.1.1.1:5555\nabc _adb-tls-pairing._tcp 10.1.1.1:31234"]
        with patch.object(host, "adb", side_effect=results):
            self.assertEqual(host.discover(), ["10.1.1.1:5555"])

    def test_pair_code_uses_stdin(self):
        with patch.object(host, "adb", return_value="Successfully paired") as adb:
            host.handle(dict(op="pair", tv="10.1.1.1:23456", code="054321"))
            adb.assert_called_once_with("pair", "10.1.1.1:23456", code="054321")

    def test_device_mismatch(self):
        with patch.object(host, "adb", side_effect=["device", "abc123"]) as adb:
            with self.assertRaisesRegex(ValueError, "Different device"):
                host.handle(dict(op="send", tv="192.168.1.2", fingerprint="wrong"))
            self.assertEqual(adb.call_count, 2)

    def test_send(self):
        url = "https://example.org/a'b?one=1&two=$(echo)#x"
        def respond(*args):
            cmd = args[-1]
            if cmd == "get-state":
                return "device"
            if cmd.startswith("settings"):
                return "ab1234"
            if cmd.startswith("getprop"):
                return "TV"
            if cmd.startswith("cmd package"):
                return "com.example.browser/.Main" if "-t text/html" in cmd else ""
            self.assertEqual(shlex.split(cmd)[-1], url)
            self.assertIn("-t text/html", cmd)
            return "Starting: Intent"
        with patch.object(host, "adb", side_effect=respond):
            target = host.handle(dict(op="inspect", tv="10.1.1.1"))
            self.assertEqual(target["apps"], ["com.example.browser"])
            result = host.handle(dict(op="send", app=target["apps"][0], url=url, **target))
            self.assertTrue(result["sent"])
            with self.assertRaises(ValueError):
                host.handle(dict(op="send", app="com.x;ls", url=url, **target))


if __name__ == "__main__":
    unittest.main()
