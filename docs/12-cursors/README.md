# 12 – Cursors

[← Measurements](../11-measurements/README.md) · [Documentation overview](../README.md) · [Next: Waveform data →](../13-waveform-data/README.md)

Cursors are two lines on the scope screen that you place yourself. The difference between them gives a manual
voltage or time measurement – useful where automatic measurements do not fit, e.g. the delay between two specific
events.

![Cursors](../screenshots/cursors.png)

## Contents

- [Settings](#settings)
- [Horizontal bars (voltage)](#horizontal-bars-voltage)
- [Vertical bars (time)](#vertical-bars-time)
- [Read-out](#read-out)

## Settings

| Field | Options | Command |
| --- | --- | --- |
| **Function** | Off, Horizontal bars, Vertical bars | `CURSor:FUNCtion OFF\|HBArs\|VBArs` |
| **Source** | CH1 … CH4, MATH, REF1 … REF4 | `CURSor:SELect:SOUrce` |
| **Cursor 1 / 2 (voltage)** | position of the horizontal bars in volts | `CURSor:HBArs:POSITION1/2` |
| **Cursor 1 / 2 (time)** | position of the vertical bars in seconds relative to the trigger | `CURSor:VBArs:POSITION1/2` |
| **Unit** | seconds or hertz | `CURSor:VBArs:UNIts SEConds\|HERtz` |

Only the fields for the selected function are shown. Enter values with SI prefixes, e.g. `250m`, `-1.5u`, `2.5`.

## Horizontal bars (voltage)

Two horizontal lines measure **voltages**: e.g. place cursor 1 on the top and cursor 2 on the bottom of a ripple to read
the peak-to-peak ripple voltage.

## Vertical bars (time)

Two vertical lines measure **times**: e.g. the delay between a trigger edge and a response. With the unit **Hertz**
the read-out shows 1/Δt – the frequency of a signal whose period lies between the cursors.

## Read-out

The card **Read-out** shows the differences, updated every 1.5 s:

| Value | Command |
| --- | --- |
| ΔV (horizontal bars) | `CURSor:HBArs:DELTa?` |
| Δt or 1/Δt (vertical bars) | `CURSor:VBArs:DELTa?` |

The cursors and their read-out also appear on the scope screen and on [screenshots](../14-screenshots/README.md).

---

[← Measurements](../11-measurements/README.md) · [Documentation overview](../README.md) · [Next: Waveform data →](../13-waveform-data/README.md)
