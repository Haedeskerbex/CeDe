# CeDe

Open a webpage on Android TV with a click from your desktop. Pick a TV browser once, then use the toolbar button, right-click a link, or press **Alt + Shift + D**. The TV loads the address independently. You can close the tab on your computer.

**New in v0.3.1** · [Use your laptop as a TV touchpad and keyboard](#tv-touchpad-and-keyboard). Press **Alt + Shift + M** to open the controls and **Esc** to release them.

**[Download CeDe v0.3.1](https://github.com/Haedeskerbex/CeDe/releases/tag/v0.3.1)** · [Report a problem](https://github.com/Haedeskerbex/CeDe/issues) · [MIT license](LICENSE)

## Three steps to your first link

| 1 · Connection | 2 · Browser | 3 · TV details |
| --- | --- | --- |
| [![Select a nearby TV or enter an address](docs/screenshots/connection.png)](docs/screenshots/connection.png) | [![Choose an installed TV browser](docs/screenshots/browser.png)](docs/screenshots/browser.png) | [![Check the connection and open a test page](docs/screenshots/details.png)](docs/screenshots/details.png) |

Select a screenshot to enlarge it. Once you save a browser, CeDe opens directly to **TV details** and checks the connection.

## Install on your computer

**No Python, manual ADB setup or administrator account required.** Download one installer below, extract it and run CeDe-Setup. Choose a CeDe archive instead of GitHub’s source code ZIP.

| Computer | Download | Run |
| --- | --- | --- |
| Linux x64 | [CeDe-Linux-x64.tar.gz](https://github.com/Haedeskerbex/CeDe/releases/download/v0.3.1/CeDe-Linux-x64.tar.gz) | Run `./CeDe-Setup` in a terminal in the extracted folder |
| Windows x64 | [CeDe-Windows-x64.zip](https://github.com/Haedeskerbex/CeDe/releases/download/v0.3.1/CeDe-Windows-x64.zip) | Double-click **CeDe-Setup.exe** |
| Mac with Apple silicon | [CeDe-Mac-Apple-Silicon.zip](https://github.com/Haedeskerbex/CeDe/releases/download/v0.3.1/CeDe-Mac-Apple-Silicon.zip) | Open **CeDe-Setup.command** |
| Mac with Intel | [CeDe-Mac-Intel.zip](https://github.com/Haedeskerbex/CeDe/releases/download/v0.3.1/CeDe-Mac-Intel.zip) | Open **CeDe-Setup.command** |

The installer reuses ADB or offers to download [Android Platform Tools](https://developer.android.com/tools/releases/platform-tools) from Google after you review the SDK terms. It verifies the archive against a pinned SHA-256 checksum. It installs the helper for Brave, Chrome, Edge and Chromium in your user account. You can delete the download after installation.

**Upgrading to v0.3.1?** Run the **new installer** to update the desktop helper, then click **Reload** on CeDe in your browser’s extensions page. Your saved TV and browser should stay selected if you used the original installation folder.

**First installation**

1. Open `brave://extensions`, `chrome://extensions` or `edge://extensions`.
2. Enable **Developer mode**, click **Load unpacked** and select the installed folder printed by CeDe. Paste its path with Ctrl+L on Linux or Cmd+Shift+G on Mac.
3. Pin CeDe. Setup opens automatically. Right-click the toolbar icon to reopen it later.

Tested with Brave on Linux and a Sony BRAVIA running Android TV. Other desktop browsers, Windows, macOS and wireless pairing codes are experimental. The installers are unsigned. Your operating system may block them. Only run software you trust. TVs need network ADB and a browser that accepts web links. No companion app is required on the TV.

## 1. Connect your TV

Use a trusted home network. [Android debugging](https://developer.android.com/tools/adb) gives an authorized computer broad control of the TV. Approve only your computer, avoid public Wi-Fi and never forward debugging ports through the router.

1. On the TV, open **Settings → System → About** (sometimes **Device Preferences → About**). If Developer options is hidden, select **Android TV OS build** or **Build** seven times. In **Developer options** look for Wireless debugging or Network debugging. The available settings vary by TV.
2. If the TV offers **Pair device with pairing code**, open it. Expand **Pair with a six-digit code** in CeDe and enter the pairing IP, port and six digits. After pairing, return to the main Wireless debugging screen for the **connection port**, which can differ from the pairing port. Classic network ADB usually uses port 5555 and a confirmation on the TV instead.
3. On **Connection**, wait for nearby devices or select **Search again**. CeDe lists connected devices and local ADB advertisements. Confirm the address on your TV before selecting it. If nothing appears, retry after a few seconds or enter the IPv4 address under **Settings → Network**. For a custom port, enter an address like `192.168.1.20:37219`.
4. Select **Connect**. Approve your computer on the TV and retry if necessary.

## 2. Choose a browser

Confirm the model and address, select a trusted browser and click **Save browser**.

## 3. Check TV details

Review the connection status, TV model, manufacturer, Android version, address, port and selected browser. Select **Open example.org** to test sending a page. Use **Change browser** to select a different app or **Connect another TV** to replace the destination. Your saved TV stays selected until you save a replacement.

## Using CeDe

Click CeDe on an HTTP or HTTPS page or right-click a link and choose **CeDe · Send to TV**. The **OK** badge means Android accepted the launch request. Hover over **!** for an error. Change the shortcut from your browser’s extension shortcuts page.

- **TV missing?** Discovery relies on ADB and mDNS. Guest Wi-Fi, client isolation and VPNs may prevent device communication. Use a private IPv4 address on the same network. If the IP or port changes, reconnect in settings.
- **Browser missing?** Android may hide apps from link queries. Open the browser on TV once, complete its setup and retry. Some apps are listed by package name. Only select an app you recognize.
- **Helper unavailable?** Run the installer again for the correct browser. Use the standard desktop browser package. Sandboxed builds may block native messaging.
- **Page asks for login?** Sign in on the TV. Desktop cookies, playback position and form state stay on the computer. Internal browser pages, local files, credentials embedded in the authority and URLs over 32 KB are unsupported.

## TV touchpad and keyboard

Save a TV first. Press **Alt + Shift + M**, right-click the CeDe toolbar icon and choose **Open TV touchpad**, or select **TV touchpad** in TV details.

| Before connecting | Pointer and keyboard active |
| --- | --- |
| [![Touchpad with pointer speed slider](docs/screenshots/touchpad.png)](docs/screenshots/touchpad.png) | [![Active TV control with keyboard connected](docs/screenshots/keyboard.png)](docs/screenshots/keyboard.png) |

Set the pointer speed, click the touchpad area and wait for **Controlling**. Your desktop pointer disappears while the TV has control. Screenshots show a sample TV and network address.

| To do this | Use |
| --- | --- |
| Move the cursor | Slide one finger or move your mouse |
| Select or drag | Click or tap to select, or hold the button while moving |
| Scroll vertically | Two fingers or the mouse wheel |
| Type on the TV | Focus a TV text field and type when **Keyboard and pointer connected** appears |
| Navigate | Arrow keys, Enter and Backspace |
| Release control | Press **Esc** or switch tabs. Click the pad again to reconnect |

Tap-to-click follows your computer’s settings. Android’s virtual keyboard layout can differ from your computer’s. Super (Windows or Command), Alt+Tab and Ctrl+Tab stay on your computer. CeDe sends modifiers only alongside other keys.

This controls the active TV application, including menus outside the browser. The TV needs Android’s built-in HID tool and virtual mouse support. Some TV apps only accept remote buttons. During capture CeDe sends relative motion, mouse buttons, vertical scroll and physical key presses and releases over your authorized ADB connection. CeDe does not record typed text. Check which TV app has focus before typing, and avoid sensitive input over classic unencrypted network ADB. The speed setting stays in local browser storage.

To avoid restarting TV apps on keyboard attachment, CeDe delivers key events through Android’s existing input system. It runs a temporary [keyboard bridge](android/CeDeKeys.java) under the authorized ADB session and removes the temporary file on normal exit. No APK is installed. If the TV cannot start the bridge, CeDe offers pointer-only control. To rebuild the embedded DEX from source, run `sh android/build.sh` with JDK 17, Android SDK platform 34 and Build Tools 34.0.0.

## Privacy and removal

CeDe uses activeTab, context menus, local storage and native messaging. It stores one destination locally, including the address, model, browser package and a hash of the Android ID to detect address reuse. It sends the full selected URL, including query parameters and fragments, through local ADB. Avoid sensitive links. URLs may appear in system process information, logs or TV history. CeDe has no analytics or cloud relay.

**Forget TV** clears the saved destination. To revoke debugging access, forget the computer in the TV’s debugging settings or revoke debugging authorizations. Disable debugging when no longer needed.

To uninstall, remove CeDe from your browsers and run the extracted installer with `--remove` (for example, `./CeDe-Setup --remove`). This unregisters the helper for all supported browsers. Delete the CeDe folder at `~/.local/share/cede` or `%LOCALAPPDATA%\CeDe` to remove the installed files. Leave any system ADB installation in place if other applications use it.

## Development

Contributors need Go 1.23 or newer. Run `go test ./...`, `go vet ./...` and `go build -o CeDe-Setup .`. The optional `CEDE_TEST_DOWNLOAD=1 go test -run TestDownload` downloads Google Platform Tools into a temporary folder and checks a fresh install and reuse. Review the [SDK terms](https://developer.android.com/studio/terms) before running that integration test.

The [Manifest V3 extension](extension) communicates with [the Go helper](host.go) via native messaging. The [installer](main.go) embeds the extension and registers its fixed ID. [Platform Tools hashes](tools.go) must be updated when changing the pinned revision. A version tag triggers the [release workflow](.github/workflows/release.yml).

For hardware tests, check discovery, authorization, browser selection, a URL with a query and fragment, and a disconnected TV. Include OS, browser and Android versions in bug reports. Omit private addresses, pairing codes and sensitive URLs.
