"""Install CeDe for the current user. Requires Python 3.9+."""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import shlex
import shutil
import sys

SOURCE = Path(__file__).resolve().parent
HOME = Path.home()
WIN = sys.platform == "win32"
MAC = sys.platform == "darwin"
NAME = "org.cede.tv"
ROOT = Path(os.environ["LOCALAPPDATA"]) / "CeDe" if WIN else HOME / ".local/share/cede"
CONFIG = HOME / "Library/Application Support" if MAC else Path(os.getenv("XDG_CONFIG_HOME", HOME / ".config"))
BROWSERS = {
    "brave": ("BraveSoftware/Brave-Browser", "BraveSoftware/Brave-Browser", r"Google\Chrome"),
    "chrome": ("google-chrome", "Google/Chrome", r"Google\Chrome"),
    "edge": ("microsoft-edge", "Microsoft Edge", r"Microsoft\Edge"),
    "chromium": ("chromium", "Chromium", "Chromium"),
}


def find_adb():
    binary = "adb.exe" if WIN else "adb"
    path = shutil.which(binary)
    if path:
        return Path(path).resolve()
    for sdk in [SOURCE, HOME / "Android/Sdk", HOME / "Library/Android/sdk",
                HOME / "AppData/Local/Android/Sdk", Path(os.getenv("ANDROID_HOME", SOURCE))]:
        candidate = sdk / "platform-tools" / binary
        if candidate.is_file():
            return candidate.resolve()
    sys.exit("Install Android SDK Platform Tools or unpack platform-tools beside install.py, then retry.\n"
             "https://developer.android.com/tools/releases/platform-tools")


def install(browser, remove):
    linux, mac, windows = BROWSERS[browser]
    manifest = (ROOT if WIN else CONFIG / (mac if MAC else linux) / "NativeMessagingHosts") / (NAME + ".json")
    registry = "Software\\" + windows + "\\NativeMessagingHosts\\" + NAME
    if WIN:
        import winreg
    if remove:
        if WIN:
            try:
                winreg.DeleteKey(winreg.HKEY_CURRENT_USER, registry)
            except FileNotFoundError:
                pass
        else:
            manifest.unlink(missing_ok=True)
        print("Registration removed. Remove CeDe in your browser too.")
        return
    adb = find_adb()
    ROOT.mkdir(parents=True, exist_ok=True, mode=0o700)
    shutil.copytree(SOURCE / "extension", ROOT / "extension", dirs_exist_ok=True)
    shutil.copyfile(SOURCE / "host.py", ROOT / "host.py")
    (ROOT / "adb.txt").write_text(str(adb), encoding="utf8")
    launcher = ROOT / ("cede.cmd" if WIN else "cede")
    if WIN:
        script = f'@echo off\n"{sys.executable}" -I "%~dp0host.py"\n'
    else:
        script = "#!/bin/sh\nexec " + shlex.join([sys.executable, "-I", str(ROOT / "host.py")]) + "\n"
    launcher.write_text(script, encoding="utf8")
    launcher.chmod(0o700)
    key = json.loads((ROOT / "extension/manifest.json").read_text())["key"]
    digest = hashlib.sha256(base64.b64decode(key)).hexdigest()
    extension = "".join(chr(97 + int(x, 16)) for x in digest[:32])
    host = dict(name=NAME, description="CeDe TV helper", type="stdio", path=str(launcher),
                allowed_origins=[f"chrome-extension://{extension}/"])
    manifest.parent.mkdir(parents=True, exist_ok=True)
    manifest.write_text(json.dumps(host, indent=2), encoding="utf8")
    if WIN:
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, registry) as handle:
            winreg.SetValueEx(handle, "", 0, winreg.REG_SZ, str(manifest))
    print(f"Helper installed. Open {browser if browser != 'chromium' else 'chrome'}://extensions")
    print("Enable Developer mode, choose Load unpacked and select this folder:")
    print(ROOT / "extension")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("browser", choices=BROWSERS, default="brave", nargs="?")
    parser.add_argument("--remove", action="store_true")
    args = parser.parse_args()
    install(args.browser, args.remove)
