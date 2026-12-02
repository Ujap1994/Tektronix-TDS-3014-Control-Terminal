# 13 – Waveform data

[← Cursors](../12-cursors/README.md) · [Documentation overview](../README.md) · [Next: Screenshots →](../14-screenshots/README.md)

The **Waveform data** page transfers the measured sample points of one or more waveforms to the PC – with the correct
scaling in volts and seconds. The data is shown in a zoomable diagram with statistics and can be exported as CSV, JSON
or PNG for Excel, MATLAB, Python, LTspice and others.

![Waveform data](../screenshots/waveform.png)

## Contents

- [Transfer settings](#transfer-settings)
- [Transfer time](#transfer-time)
- [Diagram](#diagram)
- [Statistics](#statistics)
- [Export](#export)
- [How the scaling works](#how-the-scaling-works)
- [Commands used](#commands-used)

## Transfer settings

| Field | Options | Explanation |
| --- | --- | --- |
| **Sources** | CH1 … CH4, MATH, REF1 … REF4 | several sources are transferred one after the other. Sources that are not displayed on the scope are skipped (a waveform must be on the screen to be transferred). |
| **Encoding** | Binary (fast), ASCII (readable) | binary transfers 1 or 2 bytes per point; ASCII sends numbers as text (about 4–6 bytes per point). |
| **Resolution** | 1 byte, 2 bytes | 1 byte = 8-bit resolution of the display; 2 bytes = full internal resolution (useful in Average mode). |
| **Range** | complete record, first 500 points, custom | custom: start and stop point (1 … 10 000) |

## Transfer time

The estimate below the settings is calculated from the number of points, the encoding and the current baud rate:

| Points × sources | Binary 1 byte @ 38 400 Bd | ASCII @ 38 400 Bd | Binary 1 byte @ 9 600 Bd |
| --- | --- | --- | --- |
| 500 × 1 | ≈ 0.2 s | ≈ 0.7 s | ≈ 0.6 s |
| 10 000 × 1 | ≈ 2.6 s | ≈ 12 s | ≈ 10 s |
| 10 000 × 4 | ≈ 11 s | ≈ 47 s | ≈ 42 s |

A progress bar shows the received bytes during the transfer; **Cancel** aborts it with an RS-232 BREAK.

## Diagram

The diagram shows all transferred waveforms with real axes (time in seconds, voltage in volts):

- the orange dashed line marks the **trigger point** (t = 0),
- **mouse wheel** zooms in/out horizontally around the mouse position,
- 🔍 zooms into the centre, **1:1** shows everything again,
- the legend at the top left shows the sources in their colours.

With more points than pixels the diagram shows the minimum and maximum per pixel column, so no peak is lost.

## Statistics

The table under the diagram is calculated on the PC from the transferred data:

| Column | Meaning |
| --- | --- |
| Points | number of transferred points |
| Δt | time between two points (sample interval) |
| Min / Max / Pk-Pk | smallest, largest value, difference |
| Mean | arithmetic mean |
| RMS | root mean square |
| Frequency | from the mean distance of rising edges at 50 % (with hysteresis) |

## Export

| Format | Content | Typical use |
| --- | --- | --- |
| **CSV** | one time column + one column per source (if all sources have the same time base), otherwise a time/value column pair per source | Excel, LibreOffice, LTspice (PWL source), Python |
| **JSON** | all metadata (instrument, export time, scaling preamble, waveform ID) + values | own scripts, archiving |
| **PNG** | the diagram as an image | reports |
| **Copy** | CSV with tabs into the clipboard | paste directly into a spreadsheet |

CSV example:

```csv
Time (s),CH1 (V),CH2 (V)
-0.002,0.04,0
-0.0019996,0.08,0
-0.0019992,0.08,3.28
```

Reading the CSV in Python:

```python
import pandas as pd
df = pd.read_csv("TDS3014_waveform_20261202_154512.csv")
df.plot(x="Time (s)")
```

## How the scaling works

The scope transfers raw digitiser values (integers). Together with the waveform preamble (`WFMPre`) the application
converts them into volts and seconds:

```text
voltage[i] = (raw[i] − YOFf) × YMUlt + YZEro
time[i]    = XZEro + (i − PT_Off) × XINcr
```

| Preamble value | Meaning |
| --- | --- |
| `XINcr` | time between two points (s) |
| `XZEro` | time of the first point relative to the trigger (s) |
| `PT_Off` | trigger point offset (points) |
| `YMUlt` | volts per digitiser step |
| `YOFf` | digitiser value at the ground level (position) |
| `YZEro` | offset voltage |

With 1 byte per point the TDS3000 uses **25 digitiser steps per division** (±5.12 divisions cover the range −128 … 127).

## Commands used

```text
SELect:CH1?                             is the source displayed?
DATa:SOUrce CH1;:DATa:ENCdg RIBinary;:DATa:WIDth 1;:DATa:STARt 1;:DATa:STOP 10000
WFMPre:XINcr?;:WFMPre:XZEro?;:WFMPre:PT_Off?;:WFMPre:YMUlt?;:WFMPre:YOFf?;:WFMPre:YZEro?;…
CURVe?                                  → #510000<10000 bytes>
```

The binary answer is an IEEE-488.2 block: `#` + number of length digits + length + data. *RIBinary* = signed integer,
most significant byte first.

---

[← Cursors](../12-cursors/README.md) · [Documentation overview](../README.md) · [Next: Screenshots →](../14-screenshots/README.md)
