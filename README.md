# CeDe

Open a webpage on Android TV with a click from your desktop. Pick a TV browser once, then use the toolbar button, right-click a link, or press **Alt + Shift + D**. The TV loads the address independently. You can close the tab on your computer.

**[Download CeDe v0.1.0](https://github.com/Haedeskerbex/CeDe/archive/refs/tags/v0.1.0.zip)** · [Report a problem](https://github.com/Haedeskerbex/CeDe/issues) · [MIT license](LICENSE)

Tested with Brave on Linux and a Sony BRAVIA running Android TV. The installer also includes experimental support for Chrome, Edge, Chromium, Windows and macOS. Wireless pairing with a code needs testing on more devices. TVs must support network ADB and have a browser that accepts web links. No CeDe app is needed on the TV.

## 1. Install on your computer

1. Extract the ZIP. Install [Python 3.9 or newer](https://www.python.org/downloads/) and [Android SDK Platform Tools](https://developer.android.com/tools/releases/platform-tools) if needed. For the easiest setup, extract the **platform-tools** folder beside **install.py**. Existing adb installations on PATH also work.
2. In the extracted CeDe folder, run the installer for your system. Choose your desktop browser. No administrator privileges are needed.
   
   | Computer | Run |
   | --- | --- |
   | Linux or macOS | Open a terminal in the folder and run `sh Install.command` |
   | Windows | Double-click **Install.cmd** with the Python launcher installed, or run `python install.py brave` in PowerShell |
3. Open the extensions page shown by the installer, such as `brave://extensions`. Enable **Developer mode**, click **Load unpacked**, and select the **installed extension folder printed by the installer**. On Linux or macOS, paste the path using Ctrl+L or Cmd+Shift+G in the folder picker.
4. Pin CeDe in your browser. Setup opens automatically. You can reopen it from the toolbar icon’s right-click menu.

Keep Python and Platform Tools in place. The installer records their locations. If you put Platform Tools in your download folder, keep that folder too.

## 2. Connect your TV

Use a trusted home network. [Android debugging](https://developer.android.com/tools/adb) gives an authorized computer broad control of the TV. Approve only your computer, avoid public Wi-Fi and never forward debugging ports through the router.

1. On the TV, open **Settings → System → About** (sometimes **Device Preferences → About**). If Developer options is hidden, select **Android TV OS build** or **Build** seven times. In **Developer options** look for Wireless debugging or Network debugging. The available settings vary by TV.
2. If the TV offers **Pair device with pairing code**, open it. Expand **My TV needs a pairing code** in CeDe and enter the pairing IP, port and six digits. After pairing, return to the main Wireless debugging screen for the **connection port**, which can differ from the pairing port. Classic network ADB usually uses port 5555 and a confirmation on the TV instead.
3. Select **Find nearby devices**. CeDe lists connected devices and local ADB advertisements. Confirm the address on your TV before selecting it. If nothing appears, retry after a few seconds or enter the IPv4 address under **Settings → Network**. For a custom port, enter an address like `192.168.1.20:37219`.
4. Select **Connect and find browsers**. Approve any TV prompt and retry if necessary. Confirm the model, choose a trusted browser and **Save destination**. Select **Open example.org** to test it.

## Using CeDe

Click CeDe on an HTTP or HTTPS page or right-click a link and choose **CeDe · Send to TV**. The **OK** badge means Android accepted the launch request. Hover over **!** for an error. Change the shortcut from your browser’s extension shortcuts page.

- **TV missing?** Discovery relies on ADB and mDNS. Guest Wi-Fi, client isolation and VPNs may prevent device communication. Use a private IPv4 address on the same network. If the IP or port changes, reconnect in settings.
- **Browser missing?** Android may hide apps from link queries. Open the browser on TV once, complete its setup and retry. Some apps are listed by package name. Only select an app you recognize.
- **Helper unavailable?** Run the installer again for the correct browser. Use the standard desktop browser package. Sandboxed builds may block native messaging.
- **Page asks for login?** Sign in on the TV. Desktop cookies, playback position and form state stay on the computer. Internal browser pages, local files, credentials embedded in the authority and URLs over 32 KB are unsupported.

## Privacy and removal

CeDe uses activeTab, context menus, local storage and native messaging. It stores one destination locally, including the address, model, browser package and a hash of the Android ID to detect address reuse. It sends the full selected URL, including query parameters and fragments, through local ADB. Avoid sensitive links. URLs may appear in system process information, logs or TV history. CeDe has no analytics or cloud relay.

**Forget TV** clears the saved destination. To revoke debugging access, forget the computer in the TV’s debugging settings or revoke debugging authorizations. Disable debugging when no longer needed.

For updates, rerun the installer and reload CeDe on the extensions page. To uninstall, remove the browser extension and run `python3 install.py brave --remove` (Windows uses `py -3`). Substitute your browser name. Windows Brave and Chrome share the Chrome registration, so removing it can affect both. After removing all registrations, delete the installed CeDe folder at `~/.local/share/cede` or `%LOCALAPPDATA%\CeDe`.

## Development

The Manifest V3 extension in [extension](extension) calls [host.py](host.py) through native messaging. The installer derives the allowed extension ID from the manifest public key. Run `python3 -m unittest -v` without a TV. For hardware testing, check discovery, authorization, browser selection, a URL with a query and fragment, and a disconnected TV. Include the OS, browser and Android version in bug reports. Omit private addresses, pairing codes and sensitive URLs.
