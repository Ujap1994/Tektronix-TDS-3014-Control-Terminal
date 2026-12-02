# 01 – Installation

[← Documentation overview](../README.md) · [Next: Hardware setup →](../02-hardware-setup/README.md)

This chapter explains how to download, install, update and remove the TDS3014 Control Terminal on Windows, macOS
and Linux. It also covers the drivers for USB-RS-232 adapters and the serial port permissions on Linux.

## Contents

- [System requirements](#system-requirements)
- [Which file do I need?](#which-file-do-i-need)
- [Windows](#windows)
- [macOS](#macos)
- [Linux](#linux)
- [USB-RS-232 adapter drivers](#usb-rs-232-adapter-drivers)
- [First start](#first-start)
- [Updating](#updating)
- [Uninstalling](#uninstalling)
- [Verifying downloads (checksums)](#verifying-downloads-checksums)

## System requirements

| | Minimum |
| --- | --- |
| Operating system | Windows 10/11 (64-bit), macOS 12 Monterey or newer (Intel or Apple Silicon), 64-bit Linux with glibc ≥ 2.28 (e.g. Ubuntu 20.04+, Debian 11+, Fedora 36+) |
| Memory | 4 GB RAM (the application itself needs about 200 MB) |
| Disk space | about 250 MB |
| Interface | a serial port (COM port) or a USB-RS-232 adapter |
| Screen | 1280 × 720 or larger recommended |

The application is built with [Electron](https://www.electronjs.org/) and brings everything it needs – you do **not**
have to install Node.js, Python or any other runtime.

## Which file do I need?

All files are attached to the [latest release](https://github.com/Ujap1994/Tektronix-TDS-3014-Control-Terminal/releases/latest)
on GitHub. Scroll down to **Assets**.

| Your system | Recommended file | Alternatives |
| --- | --- | --- |
| Windows 10/11 | `TDS3014-Control-Terminal-<version>-win-x64-setup.exe` | `…-win-x64-portable.exe` (no installation), `…-win-x64.zip` |
| Mac with Apple Silicon (M1/M2/M3/M4) | `TDS3014-Control-Terminal-<version>-mac-arm64.dmg` | `…-mac-arm64.zip` |
| Mac with Intel processor | `TDS3014-Control-Terminal-<version>-mac-x64.dmg` | `…-mac-x64.zip` |
| Ubuntu, Debian, Linux Mint | `TDS3014-Control-Terminal-<version>-linux-amd64.deb` | AppImage |
| Fedora, openSUSE, RHEL | `TDS3014-Control-Terminal-<version>-linux-x86_64.rpm` | AppImage |
| Any other Linux | `TDS3014-Control-Terminal-<version>-linux-x86_64.AppImage` | `…-linux-x64.tar.gz` |

> **Which Mac do I have?** Click the Apple menu → *About This Mac*. "Chip: Apple M…" means Apple Silicon (arm64),
> "Processor: Intel …" means Intel (x64).

## Windows

### Installer (recommended)

1. Download `TDS3014-Control-Terminal-<version>-win-x64-setup.exe`.
2. Double-click the file.
3. Windows SmartScreen may show **"Windows protected your PC"** because the installer is not signed with a paid
   code-signing certificate. Click **More info → Run anyway**.
4. Choose whether to install for the current user only (default, no administrator rights needed) and select the
   installation folder if you like.
5. The installer creates a start-menu entry and a desktop shortcut **TDS3014 Control Terminal**.

### Portable version

`…-win-x64-portable.exe` is a single file that runs without installation – ideal for USB sticks or computers
without administrator rights. Settings are stored in your user profile (see [where settings are stored](../18-settings-and-updates/README.md#where-are-the-settings-stored)).

### ZIP archive

Extract `…-win-x64.zip` into any folder and start `TDS3014 Control Terminal.exe`.

### COM port number

Open the **Device Manager** (right-click the Start button → *Device Manager*) and expand **Ports (COM & LPT)**.
Your serial port or USB adapter appears there as e.g. `USB Serial Port (COM3)`. The application lists the same names.

## macOS

1. Download the `.dmg` file that matches your processor (see table above).
2. Open the DMG and drag **TDS3014 Control Terminal** into the **Applications** folder.
3. The application is **not notarized by Apple** (this requires a paid developer account). On the first start macOS
   therefore says the app "cannot be opened because the developer cannot be verified" or that it "is damaged".
   Do **one** of the following:
   - In Finder, **right-click** (or Ctrl-click) the app in *Applications* → **Open** → confirm with **Open**.
     This is only needed once.
   - Or open *System Settings → Privacy & Security*, scroll down and click **Open Anyway**.
   - Or remove the quarantine flag in the Terminal:

     ```bash
     xattr -cr "/Applications/TDS3014 Control Terminal.app"
     ```

4. Serial ports appear as `/dev/tty.usbserial-XXXX` or `/dev/cu.usbserial-XXXX`. Use the **`cu.`** variant if both
   are listed – it does not wait for a carrier-detect signal.

## Linux

### Debian / Ubuntu (.deb)

```bash
sudo apt install ./TDS3014-Control-Terminal-<version>-linux-amd64.deb
```

The application appears in the application menu (category *Development*) and can be started with
`tds3014-control-terminal`.

### Fedora / openSUSE (.rpm)

```bash
sudo dnf install ./TDS3014-Control-Terminal-<version>-linux-x86_64.rpm
```

### AppImage (any distribution)

```bash
chmod +x TDS3014-Control-Terminal-<version>-linux-x86_64.AppImage
./TDS3014-Control-Terminal-<version>-linux-x86_64.AppImage
```

Some distributions need the FUSE 2 library for AppImages (`sudo apt install libfuse2` on Ubuntu 22.04+).

### Serial port permissions (important!)

On Linux, serial devices such as `/dev/ttyUSB0` or `/dev/ttyS0` belong to a special group. Without membership the
application can see the port but cannot open it ("Permission denied"). Add your user to the group **once** and then
**log out and in again**:

| Distribution | Command |
| --- | --- |
| Debian, Ubuntu, Mint, Fedora, openSUSE | `sudo usermod -aG dialout $USER` |
| Arch Linux, Manjaro | `sudo usermod -aG uucp $USER` |

Check with `groups` that the group is listed. Typical device names:

| Device | Meaning |
| --- | --- |
| `/dev/ttyS0`, `/dev/ttyS1` | built-in serial ports |
| `/dev/ttyUSB0` | USB adapters with FTDI, Prolific or CH340 chip |
| `/dev/ttyACM0` | USB CDC devices |

If the port list stays empty, see [Troubleshooting](../21-troubleshooting/README.md#the-port-list-is-empty).

## USB-RS-232 adapter drivers

Most adapters work without additional drivers on current systems:

| Chip | Windows | macOS | Linux |
| --- | --- | --- | --- |
| FTDI FT232R | automatic (Windows Update) or driver from FTDI | built in | built in |
| Prolific PL2303 | automatic; very old/counterfeit chips may need an older driver | driver from Prolific | built in |
| WCH CH340/CH341 | driver from WCH if not installed automatically | built in (macOS 11+) | built in |
| Silicon Labs CP210x | driver from Silicon Labs | built in | built in |

> **Tip:** Adapters with an FTDI chip are the most reliable choice for measuring instruments and support RTS/CTS
> hardware flow control.

## First start

On the first start the application

- chooses the **language** of your operating system (German for German systems, English otherwise),
- opens the **Connection** page,
- checks GitHub for a newer version (can be switched off, see [Settings & updates](../18-settings-and-updates/README.md)).

Continue with [02 – Hardware setup](../02-hardware-setup/README.md) or try the [simulator](../19-simulator/README.md)
right away.

## Updating

When a new version is published, the application shows the **update dialog** with all changes since your
version. Click **Download update** to open the release page, download the new installer and install it over the
existing version – your settings are kept. Details: [Settings & updates](../18-settings-and-updates/README.md#update-notifier).

![Update dialog](../screenshots/update-dialog.png)

## Uninstalling

| System | How |
| --- | --- |
| Windows | *Settings → Apps → Installed apps → TDS3014 Control Terminal → Uninstall* (portable/ZIP: delete the file/folder) |
| macOS | Drag the app from *Applications* to the Trash |
| Debian/Ubuntu | `sudo apt remove tds3014-control-terminal` |
| Fedora | `sudo dnf remove tds3014-control-terminal` |
| AppImage | delete the file |

Your settings remain in the user profile. Delete the folder listed in
[where settings are stored](../18-settings-and-updates/README.md#where-are-the-settings-stored) to remove them as well.

## Verifying downloads (checksums)

Every release contains a file `SHA256SUMS.txt`. Compare the checksum of your download with it:

```bash
# Linux / macOS
sha256sum TDS3014-Control-Terminal-<version>-linux-x86_64.AppImage
shasum -a 256 TDS3014-Control-Terminal-<version>-mac-arm64.dmg
```

```powershell
# Windows (PowerShell)
Get-FileHash .\TDS3014-Control-Terminal-<version>-win-x64-setup.exe -Algorithm SHA256
```

---

[← Documentation overview](../README.md) · [Next: Hardware setup →](../02-hardware-setup/README.md)
