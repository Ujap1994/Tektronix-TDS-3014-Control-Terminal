# Documentation

Welcome to the documentation of the **TDS3014 Control Terminal**. Each chapter lives in its own folder with a
README, screenshots and detailed explanations. If you are new, read the chapters 01–03 first – after that you can
jump directly to the function you need.

[← Back to the project README](../README.md)

## Getting started

| # | Chapter | You learn … |
| --- | --- | --- |
| 01 | [Installation](01-installation/README.md) | … how to install, update and uninstall the application on Windows, macOS and Linux |
| 02 | [Hardware setup](02-hardware-setup/README.md) | … which module, cable and adapter you need and how to configure the scope |
| 03 | [Connection](03-connection/README.md) | … how to connect (or use the simulator) and what every connection parameter means |

## Operating the oscilloscope

| # | Chapter | You learn … |
| --- | --- | --- |
| 04 | [Dashboard](04-dashboard/README.md) | … how to see the state of the scope at a glance and use the front-panel buttons |
| 05 | [Live view](05-live-view/README.md) | … how to watch the signals on the PC in (almost) real time |
| 06 | [Channels](06-channels/README.md) | … how to set scale, position, coupling, bandwidth, termination, probe, math and references |
| 07 | [Horizontal](07-horizontal/README.md) | … how to set the time base, trigger position, record length and delay |
| 08 | [Trigger](08-trigger/README.md) | … how to set up edge, video and pulse triggering |
| 09 | [Acquisition](09-acquisition/README.md) | … which acquisition mode to use and how to run single sequences |
| 10 | [Display](10-display/README.md) | … how to change the scope screen and show messages on it |

## Analysing and saving data

| # | Chapter | You learn … |
| --- | --- | --- |
| 11 | [Measurements](11-measurements/README.md) | … how to use the automatic measurements and log them to CSV |
| 12 | [Cursors](12-cursors/README.md) | … how to measure manually with voltage and time cursors |
| 13 | [Waveform data](13-waveform-data/README.md) | … how to transfer the raw sample points and export them |
| 14 | [Screenshots](14-screenshots/README.md) | … how to capture the scope display as an image |
| 15 | [Setups](15-setups/README.md) | … how to save and restore complete instrument settings |

## Tools and reference

| # | Chapter | You learn … |
| --- | --- | --- |
| 16 | [SCPI terminal](16-scpi-terminal/README.md) | … how to send any command and run small scripts |
| 17 | [System](17-system/README.md) | … about clock, lock, self test, reset, event queue and RS-232 parameters |
| 18 | [Settings & updates](18-settings-and-updates/README.md) | … how to change language and theme and how the update notifier works |
| 19 | [Simulator](19-simulator/README.md) | … what the built-in simulator can do |
| 20 | [Command reference](20-command-reference/README.md) | … every instrument command the application uses |
| 21 | [Troubleshooting](21-troubleshooting/README.md) | … how to solve the most common problems |
| 22 | [Development](22-development/README.md) | … how the code is organised, tested, built and released |

## Conventions used in this documentation

- **Bold text** names buttons and fields of the application, `CODE` marks instrument commands or file names.
- Menu paths on the oscilloscope are written like **UTILITY → System: I/O → RS-232**.
- Instrument commands use the Tektronix notation: upper-case letters are mandatory, lower-case letters are optional.
  `HORizontal:MAIn:SCAle` can therefore be written as `HOR:MAI:SCA` or `horizontal:main:scale`.
- All screenshots were taken with the built-in [simulator](19-simulator/README.md); a real TDS 3014 shows the same
  pages with its own values.
