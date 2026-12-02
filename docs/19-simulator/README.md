# 19 – Simulator

[← Settings & updates](../18-settings-and-updates/README.md) · [Documentation overview](../README.md) · [Next: Command reference →](../20-command-reference/README.md)

The application contains a complete **virtual TDS 3014**. It understands the same commands as the real instrument,
generates test signals, calculates measurements and even delivers real screen images. All screenshots in this
documentation were made with it.

![Simulator hard copy](../screenshots/simulator-hardcopy.png)

*A hard copy produced by the simulator (BMP colour, 640 × 480).*

## Contents

- [Use cases](#use-cases)
- [Starting the simulator](#starting-the-simulator)
- [Test signals](#test-signals)
- [What is simulated](#what-is-simulated)
- [Differences to the real instrument](#differences-to-the-real-instrument)

## Use cases

- try the application before the cable or the communication module has arrived,
- train colleagues or students without blocking an instrument,
- prepare scripts and setup files offline,
- automated tests of the application (the unit tests and the end-to-end test use the simulator),
- create documentation screenshots without personal or measurement data.

## Starting the simulator

- On the [Connection](../03-connection/README.md#simulator-mode) page choose **Simulator** and click **Connect**, or
- start the application with the option `--simulator` (development: `npm run start:sim`).

The simulated instrument keeps its state while the application is running, even if you disconnect and reconnect.

## Test signals

| Input | Signal |
| --- | --- |
| CH1 | 1 kHz sine, 3 V peak-to-peak |
| CH2 | 1 kHz square wave 0 … 3.3 V, 40 % duty cycle, 1.2 µs edges (+ 50 µs phase shift) |
| CH3 | 2 kHz triangle, 1.6 V peak-to-peak |
| CH4 | 5 kHz sine, 0.8 V peak-to-peak with 0.2 V DC offset |

All signals carry a little noise and are harmonics of 1 kHz – the picture is stable whichever channel is used as
trigger source. After start-up the simulator shows CH1–CH3 with four active measurements; *Default setup* switches to the
factory state (CH1 only, 100 mV/div – the sine is then clipped, try **Autoset**!).

## What is simulated

| Area | Details |
| --- | --- |
| Command parser | short/long forms, upper/lower case, compound commands with `;`, relative and absolute paths, `HEADer` and `VERBose`, branch queries like `CH1?` |
| Channels | scale (with 50 Ω limit), position, offset, coupling (AC removes DC, GND shows 0 V), invert, bandwidth, probe |
| Time base | 1-2-4 time/div steps, trigger position, record length 500/10 000, delay |
| Trigger | edge trigger with level and slope on every channel; *Auto* rolls when the level is not crossed, *Normal* waits; *Set level 50 %*; trigger states |
| Acquisition | run/stop, single sequence, acquisition counter, averaging reduces noise |
| Measurements | all 25 measurement types calculated from the record, immediate measurement, 9.9E37 for invalid values |
| Waveform transfer | `DATa:*`, `WFMPre:*`, `CURVe?` in RIBinary/RPBinary/SRIbinary/SRPbinary/ASCIi with 1 or 2 bytes |
| Math & references | `CH1+CH2`, `CH1-CH2`, `CH1*CH2` (and CH3/CH4), `SAVe:WAVEform`, REF1–REF4 |
| Hard copy | BMP colour, BMP mono (1 bit), PNG, TIFF; portrait/landscape; ink saver; screen with graticule, traces, markers, measurements, cursors, message box and clock |
| System | `*IDN?`, `*RST`, `*CLS`, `*ESR?`, `*OPC?`, `*TST?`, `SET?`/`*LRN?`, `ALLEv?`, `EVMsg?`, `EVENT?`, `SAVe:SETUp`/`RECAll:SETUp`, `FACtory`, `AUTOSet`, `DATE`, `TIME`, `LOCk`, `RS232:*`, RS-232 BREAK |
| Errors | unknown commands (113), invalid parameters (220), out-of-range values (222, clamped), settings conflicts (221) with correct `*ESR?` bits |

## Differences to the real instrument

- The signals are fixed; there is no real analogue front end (no bandwidth effects, no probe compensation).
- Pulse, video and logic trigger settings are stored but the simulator always triggers on edges.
- FFT math, envelope and peak-detect modes are accepted but not calculated differently from *Sample*.
- Hard copy formats PCX, RLE, EPS and Interleaf are answered with a colour BMP.
- Without *Realistic transfer speed* all transfers are almost instantaneous.

---

[← Settings & updates](../18-settings-and-updates/README.md) · [Documentation overview](../README.md) · [Next: Command reference →](../20-command-reference/README.md)
