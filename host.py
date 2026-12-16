"""CeDe native messaging host. One request per process."""
import hashlib
import ipaddress
import json
import re
import shlex
import struct
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlsplit

NETWORKS = [ipaddress.ip_network(n) for n in ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16")]
PACKAGE = r"[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)+"
VIEW = "android.intent.action.VIEW"


def endpoint(value):
    ip, _, port = value.strip().partition(":")
    try:
        addr = ipaddress.IPv4Address(ip)
        number = int(port or "5555")
        if any(addr in net for net in NETWORKS) and 1 <= number <= 65535:
            return f"{addr}:{number}"
    except ValueError:
        pass
    raise ValueError("Enter the TV’s private IPv4 address and optional port.")


def checked_url(value):
    parsed = urlsplit(value)
    if (parsed.scheme not in ("https", "http") or not parsed.hostname
            or parsed.username is not None or len(value.encode()) > 32768
            or any(ord(c) < 33 for c in value) or "\\" in value):
        raise ValueError("Use an HTTP or HTTPS link without embedded credentials (32 KB max).")
    return value


def adb(*args, code=None):
    binary = Path(__file__).with_name("adb.txt").read_text(encoding="utf8").strip()
    result = subprocess.run([binary, *args], input=(code or "") + "\n",
                            capture_output=True, text=True, errors="replace", timeout=12)
    return (result.stdout + "\n" + result.stderr).strip()


def discover():
    found = set()
    for row in (adb("devices") + "\n" + adb("mdns", "services")).splitlines():
        parts = row.split()
        if len(parts) < 2 or "pairing" in row:
            continue
        try:
            found.add(endpoint(parts[-1] if "_adb" in row else parts[0]))
        except ValueError:
            continue
    return sorted(found)


def browsers(shell):
    query = "cmd package query-activities --components -a "
    view = query + VIEW + " -d https://example.org"
    apps = {}

    def collect(command, mime=False):
        for line in shell(command).splitlines():
            match = re.fullmatch(f"({PACKAGE})/[.A-Za-z0-9_$]+", line.strip())
            if match:
                apps.setdefault(match[1], mime)

    collect(view)
    collect(view + " -t text/html", True)
    # Some Android builds hide non-default handlers from implicit queries.
    collect(view + " -t text/html -p com.internet.tvbrowser", True)
    return apps


def handle(msg):
    op = msg["op"]
    if op == "discover":
        return {"devices": discover()}
    if op not in ("pair", "inspect", "send"):
        raise ValueError("Unknown request.")
    tv = endpoint(msg["tv"])
    if op == "pair":
        code = msg["code"]
        if not re.fullmatch("[0-9]{6}", code) or "Successfully paired" not in adb("pair", tv, code=code):
            raise ValueError("Check the six digits and pairing port. Request a fresh code on the TV.")
        return {"paired": True}

    def shell(command):
        return adb("-s", tv, "shell", command)

    if adb("-s", tv, "get-state") != "device":
        adb("connect", tv)
        if adb("-s", tv, "get-state") != "device":
            raise ValueError("Check the connection port, approve debugging on the TV and retry.")
    identity = shell("settings get secure android_id")
    if not re.fullmatch("[0-9a-fA-F]{1,16}", identity):
        raise ValueError("Could not identify this TV. Check debugging authorization.")
    fingerprint = hashlib.sha256(identity.encode()).hexdigest()
    if op == "inspect":
        return dict(tv=tv, fingerprint=fingerprint, model=shell("getprop ro.product.model"),
                    apps=list(browsers(shell)))
    if msg["fingerprint"] != fingerprint:
        raise ValueError("Different device at this address. Reconnect in CeDe settings.")
    url = checked_url(msg["url"])
    package = msg["app"]
    if not re.fullmatch(PACKAGE, package):
        raise ValueError("Invalid browser package.")
    apps = browsers(shell)
    if package not in apps:
        raise ValueError("Browser unavailable. Select another in settings.")
    mime = " -t text/html" if apps[package] else ""
    output = shell(f"am start -a {VIEW} -p {package}{mime} -d {shlex.quote(url)}")
    if "Starting: Intent" not in output or re.search(r"Error|Exception|unable to resolve", output):
        raise ValueError("Android could not open the link. Try a different browser.")
    return {"sent": True}


def main():
    try:
        size, = struct.unpack("=I", sys.stdin.buffer.read(4))
        if size > 256000:
            raise ValueError("Message too large.")
        response = handle(json.loads(sys.stdin.buffer.read(size)))
    except subprocess.TimeoutExpired:
        response = {"error": "TV timed out. Check Wi-Fi and debugging."}
    except ValueError as error:
        response = {"error": str(error)}
    except Exception:
        response = {"error": "Check Android Platform Tools and reinstall the CeDe helper."}
    data = json.dumps(response).encode()
    sys.stdout.buffer.write(struct.pack("=I", len(data)) + data)


if __name__ == "__main__":
    main()
