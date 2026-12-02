# Changelog

All notable changes to this project are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the
project uses [Semantic Versioning](https://semver.org/).

## [1.0.1] - 2026-12-02

### Fixed

- Update notifier: also asks GitHub for the latest release directly, because the release list can lag behind for a
  few minutes after a new version is published.

## [1.0.0] - 2026-12-02

First public release.

### Added

- RS-232 connection to Tektronix TDS 3014 (and other TDS3000 models) with port selection, baud rate,
  RTS/CTS flow control, line terminator and automatic baud rate detection.
- Built-in TDS 3014 simulator with four test signals, measurements and real screen images –
  everything can be tried without hardware.
- Dashboard with run/stop, single, autoset, force trigger, 50 % level and default setup.
- Live view: continuous waveform transfer drawn like the scope screen (several frames per second).
- Complete settings pages for channels, math/references, horizontal, trigger (edge, video, pulse),
  acquisition and display.
- Measurements page with four live measurement slots, immediate measurement and CSV data logger.
- Cursor page with voltage/time bars and read-outs.
- Waveform data transfer (binary/ASCII, 1/2 bytes) with plot, statistics and CSV/JSON/PNG export.
- Screenshots (hard copy) via RS-232 with progress, preview, rotation, PNG conversion, clipboard,
  auto-save and automatic repetition.
- Setup memories 1–10, factory setup and export/import of complete setups as text files.
- SCPI terminal with history, autocompletion, error check, BREAK/device clear and script runner.
- System page: identification, date/time sync, front panel lock, self test, reset, event queue and
  RS-232 parameters of the instrument.
- German and English user interface, dark and light theme.
- Update notifier that shows the changes of newer GitHub releases with "Download update",
  "Skip this version" and "Cancel".
- Installers for Windows (setup, portable, zip), macOS (dmg, zip – Intel and Apple Silicon) and
  Linux (AppImage, deb, rpm, tar.gz).

[1.0.1]: https://github.com/Ujap1994/Tektronix-TDS-3014-Control-Terminal/releases/tag/v1.0.1
[1.0.0]: https://github.com/Ujap1994/Tektronix-TDS-3014-Control-Terminal/releases/tag/v1.0.0
