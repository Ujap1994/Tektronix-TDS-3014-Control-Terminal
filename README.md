<div align="center">

<img src="build/icons/128x128.png" alt="" width="96" />

# TDS3014 Control Terminal

**Remote control for the Tektronix TDS 3014 oscilloscope over RS-232 – settings, live view, screenshots, waveform data and a full SCPI console in one desktop application.**

[![CI](https://github.com/Ujap1994/Tektronix-TDS-3014-Control-Terminal/actions/workflows/ci.yml/badge.svg)](https://github.com/Ujap1994/Tektronix-TDS-3014-Control-Terminal/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Ujap1994/Tektronix-TDS-3014-Control-Terminal?label=release)](https://github.com/Ujap1994/Tektronix-TDS-3014-Control-Terminal/releases/latest)
[![Platforms](https://img.shields.io/badge/platforms-Windows%20%7C%20macOS%20%7C%20Linux-informational)](#download)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![UI language](https://img.shields.io/badge/UI-English%20%7C%20Deutsch-blueviolet)](docs/18-settings-and-updates/README.md)

<img src="docs/screenshots/live-view.png" alt="Live view of the TDS3014 Control Terminal" width="900" />

</div>

---

## Contents

- [What is it?](#what-is-it)
- [Features](#features)
- [Download](#download)
- [Quick start](#quick-start)
- [What you need](#what-you-need)
- [Documentation (all chapters)](#documentation)
- [Screenshots](#screenshots)
- [Building from source](#building-from-source)
- [License and disclaimer](#license-and-disclaimer)

## What is it?

The **TDS3014 Control Terminal** is a cross-platform desktop application (Windows, macOS, Linux) that connects a PC to a
**Tektronix TDS 3014** digital phosphor oscilloscope through the RS-232 port of its communication module
(TDS3GM, TDS3VM or TDS3EM). It makes every important function of the instrument available on the PC:

- change **all settings** (channels, time base, trigger, acquisition, display, cursors, measurements),
- watch the signals in a **live view** that is drawn like the scope screen,
- capture **screenshots** of the instrument display and save them as PNG,
- transfer the **raw waveform data** and export it as CSV/JSON,
- save and restore **complete setups**,
- talk to the scope directly in an **SCPI terminal**.

A built-in **simulator** behaves like a real TDS 3014, so you can explore the whole application without any hardware.
The user interface is available in **English and German** and checks GitHub for **updates** automatically.

> The application also works with the other TDS3000, TDS3000B and TDS3000C models (TDS3012, TDS3032, TDS3034,
> TDS3052, TDS3054, …) because they share the same command set. It was designed and tested for the TDS 3014.

## Features

| Area | What you can do |
| --- | --- |
| 🔌 [Connection](docs/03-connection/README.md) | Serial port selection, baud rate 1200–38400, RTS/CTS flow control, line terminator, **automatic baud rate detection**, simulator mode |
| 📊 [Dashboard](docs/04-dashboard/README.md) | Acquisition and trigger state at a glance, channel overview, front-panel buttons (Run/Stop, Single, Autoset, Force, 50 %, Default setup) |
| 📺 [Live view](docs/05-live-view/README.md) | Continuous waveform transfer drawn like the scope screen with trigger markers, scales and measurements – several frames per second |
| 🎚️ [Channels](docs/06-channels/README.md) | Scale, position, offset, coupling, bandwidth limit, termination, invert, probe; math waveform; reference memories |
| ↔️ [Horizontal](docs/07-horizontal/README.md) | Time base 4 ns…10 s/div, trigger position, record length (500 / 10 000), delay, calculated sample rate |
| ⚡ [Trigger](docs/08-trigger/README.md) | Edge, video and pulse trigger, mode, level, holdoff, coupling, live trigger state |
| 🎯 [Acquisition](docs/09-acquisition/README.md) | Sample, peak detect, average, envelope, run/stop/single sequence, acquisition counter |
| 🖥️ [Display](docs/10-display/README.md) | Graticule, dots/vectors, persistence, backlight, XY mode, clock, **text messages on the scope screen** |
| 📏 [Measurements](docs/11-measurements/README.md) | 4 live measurement slots (25 types), immediate measurement, **data logger with CSV export** |
| ⌖ [Cursors](docs/12-cursors/README.md) | Horizontal/vertical bar cursors with ΔV, Δt and 1/Δt read-outs |
| 〰️ [Waveform data](docs/13-waveform-data/README.md) | CURVe? transfer (binary/ASCII, 8/16 bit) with correct scaling, zoomable plot, statistics, CSV/JSON/PNG export |
| 📷 [Screenshots](docs/14-screenshots/README.md) | Hard copy over RS-232 (BMP, TIFF, PCX, EPS, …), progress and time estimate, PNG conversion, rotation, clipboard, auto-save, automatic repetition |
| 💾 [Setups](docs/15-setups/README.md) | 10 internal setup memories, factory setup, export/import of complete setups as text files |
| ⌨️ [SCPI terminal](docs/16-scpi-terminal/README.md) | Any command, history, autocompletion, error check, BREAK/device clear, script runner, log export |
| ⚙️ [System](docs/17-system/README.md) | Identification, date/time sync, front panel lock, self test, reset, event queue, RS-232 parameters |
| 🌍 [Settings & updates](docs/18-settings-and-updates/README.md) | English/German, dark/light theme, safety prompts, **update notifier with changelog** |
| 🧪 [Simulator](docs/19-simulator/README.md) | Virtual TDS 3014 with four test signals, measurements and real hard copies |

## Download

Ready-to-use installers are attached to every [release](https://github.com/Ujap1994/Tektronix-TDS-3014-Control-Terminal/releases/latest):

| System | File | |
| --- | --- | --- |
| **Windows** 10/11 (64-bit) | `…-win-x64-setup.exe` | Installer (recommended) |
| | `…-win-x64-portable.exe` | Portable version, no installation |
| | `…-win-x64.zip` | ZIP archive |
| **macOS** (Apple Silicon) | `…-mac-arm64.dmg` / `.zip` | M1/M2/M3/M4 |
| **macOS** (Intel) | `…-mac-x64.dmg` / `.zip` | |
| **Linux** (x64) | `…-linux-x86_64.AppImage` | Runs on most distributions |
| | `…-linux-amd64.deb` | Debian, Ubuntu, Linux Mint |
| | `…-linux-x86_64.rpm` | Fedora, openSUSE, RHEL |
| | `…-linux-x64.tar.gz` | Archive |

Step-by-step instructions for every operating system (including the macOS security prompt, Linux serial port
permissions and USB-RS-232 adapter drivers) are in chapter **[01 – Installation](docs/01-installation/README.md)**.

## Quick start

1. **Install** the application for your operating system ([details](docs/01-installation/README.md)).
2. **Connect** the oscilloscope: communication module with RS-232 port at the rear, **null-modem cable** to the PC
   or to a USB-RS-232 adapter ([details](docs/02-hardware-setup/README.md)).
3. On the scope press **UTILITY → System: I/O → RS-232** and note baud rate, hard flagging and EOL
   (or press *Set RS-232 Parameters to Default Values*: 9600 Bd, hard flagging on, LF).
4. Start the application, open **Connection**, select the serial port and the same parameters
   – or simply press **Auto-detect** – and click **Connect** ([details](docs/03-connection/README.md)).
5. Done: use the [dashboard](docs/04-dashboard/README.md), the [live view](docs/05-live-view/README.md) or take a
   [screenshot](docs/14-screenshots/README.md).

> **No scope at hand?** Choose **Simulator** on the connection page – everything works the same way.

## What you need

- A **Tektronix TDS 3014** (or another TDS3000 series scope) with an **RS-232 communication module**:
  - **TDS3GM** – GPIB + RS-232
  - **TDS3VM** – VGA + RS-232
  - **TDS3EM** – Ethernet + RS-232
- A **9-pin null-modem cable** (female/female). A straight-through cable does **not** work.
- A PC with a serial port or a **USB-RS-232 adapter** (FTDI, Prolific, CH340, …).
- Windows 10/11, macOS 12 or newer, or a current 64-bit Linux distribution.

All details, a wiring diagram and the recommended scope settings are in
**[02 – Hardware setup](docs/02-hardware-setup/README.md)**.

## Documentation

Every chapter has its own README with screenshots and detailed explanations:

| # | Chapter | Content |
| --- | --- | --- |
| 01 | [Installation](docs/01-installation/README.md) | Download, installation per operating system, drivers, permissions, updating, uninstalling |
| 02 | [Hardware setup](docs/02-hardware-setup/README.md) | Communication modules, null-modem cable and pin-out, USB adapters, scope RS-232 menu |
| 03 | [Connection](docs/03-connection/README.md) | Serial parameters, auto-detection, simulator mode, connection checklist |
| 04 | [Dashboard](docs/04-dashboard/README.md) | Status tiles, channel overview, front-panel buttons |
| 05 | [Live view](docs/05-live-view/README.md) | How the live view works, speed, Fast Trigger mode, why there is no video stream |
| 06 | [Channels](docs/06-channels/README.md) | Vertical settings, math waveform, reference waveforms |
| 07 | [Horizontal](docs/07-horizontal/README.md) | Time base, trigger position, record length, delay |
| 08 | [Trigger](docs/08-trigger/README.md) | Edge, video, pulse and logic trigger, level, holdoff, coupling |
| 09 | [Acquisition](docs/09-acquisition/README.md) | Acquisition modes, averaging, envelope, run control |
| 10 | [Display](docs/10-display/README.md) | Graticule, persistence, XY mode, on-screen messages |
| 11 | [Measurements](docs/11-measurements/README.md) | Automatic measurements, immediate measurement, data logger |
| 12 | [Cursors](docs/12-cursors/README.md) | Voltage and time cursors |
| 13 | [Waveform data](docs/13-waveform-data/README.md) | Transfer, scaling formula, plot, statistics, export formats |
| 14 | [Screenshots](docs/14-screenshots/README.md) | Hard copy formats, transfer times, PNG conversion, automatic repetition |
| 15 | [Setups](docs/15-setups/README.md) | Setup memories, setup files |
| 16 | [SCPI terminal](docs/16-scpi-terminal/README.md) | Command syntax, examples, scripts, error codes |
| 17 | [System](docs/17-system/README.md) | Clock, lock, self test, reset, event queue, RS-232 parameters |
| 18 | [Settings & updates](docs/18-settings-and-updates/README.md) | Language, theme, update notifier, privacy |
| 19 | [Simulator](docs/19-simulator/README.md) | Test signals, supported commands, limitations |
| 20 | [Command reference](docs/20-command-reference/README.md) | All instrument commands used by the application |
| 21 | [Troubleshooting](docs/21-troubleshooting/README.md) | Common problems and their solutions |
| 22 | [Development](docs/22-development/README.md) | Architecture, project structure, tests, lint, CI/CD, releases |

## Screenshots

| Dashboard | Channels |
| --- | --- |
| [![Dashboard](docs/screenshots/dashboard.png)](docs/04-dashboard/README.md) | [![Channels](docs/screenshots/channels.png)](docs/06-channels/README.md) |
| **Screenshot (hard copy)** | **Waveform data** |
| [![Screenshot](docs/screenshots/screenshot.png)](docs/14-screenshots/README.md) | [![Waveform data](docs/screenshots/waveform.png)](docs/13-waveform-data/README.md) |
| **Measurements** | **SCPI terminal** |
| [![Measurements](docs/screenshots/measurements.png)](docs/11-measurements/README.md) | [![SCPI terminal](docs/screenshots/terminal.png)](docs/16-scpi-terminal/README.md) |
| **German user interface** | **Light theme** |
| [![Deutsch](docs/screenshots/dashboard-de.png)](docs/18-settings-and-updates/README.md) | [![Light theme](docs/screenshots/dashboard-light.png)](docs/18-settings-and-updates/README.md) |

## Building from source

```bash
git clone https://github.com/Ujap1994/Tektronix-TDS-3014-Control-Terminal.git
cd Tektronix-TDS-3014-Control-Terminal
npm install
npm start            # start the app
npm run start:sim    # start and connect to the simulator
npm run lint         # ESLint
npm test             # unit tests
npm run dist         # build installers for the current operating system
```

Requirements: [Node.js](https://nodejs.org/) 20 or newer. Architecture, tests, CI and the release process are
explained in **[22 – Development](docs/22-development/README.md)**.

## License and disclaimer

Released under the [MIT License](LICENSE). See [CHANGELOG.md](CHANGELOG.md) for the version history.

This is an independent open-source project. It is **not affiliated with, endorsed by or supported by Tektronix, Inc.**
"Tektronix" and "TDS" are trademarks of Tektronix, Inc. and are used here only to describe the supported hardware.
Use the software at your own risk – always observe the safety instructions of your instrument.
