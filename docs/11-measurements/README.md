# 11 – Measurements

[← Display](../10-display/README.md) · [Documentation overview](../README.md) · [Next: Cursors →](../12-cursors/README.md)

The TDS 3014 calculates up to **four automatic measurements** at the same time. The **Measurements** page configures
them, shows their values live, offers an **immediate measurement** and records the values in a **data logger** for CSV
export.

![Measurements](../screenshots/measurements.png)

## Contents

- [Measurement slots](#measurement-slots)
- [Measurement types](#measurement-types)
- [Live values](#live-values)
- [Immediate measurement](#immediate-measurement)
- [Data logger](#data-logger)
- [Invalid values](#invalid-values)

## Measurement slots

Each of the four cards corresponds to one measurement slot of the instrument (the read-outs on the right side of the
scope screen). The card's top border has the colour of the source channel.

| Field | Description | Command |
| --- | --- | --- |
| **Display** | shows the measurement on the scope screen | `MEASUrement:MEAS<x>:STATE ON\|OFF` |
| **Type** | what is measured (see table below) | `MEASUrement:MEAS<x>:TYPe` |
| **Source** | CH1 … CH4, MATH, REF1 … REF4 | `MEASUrement:MEAS<x>:SOUrce1` |
| **Source 2** | second source, only for *Delay* and *Phase* | `MEASUrement:MEAS<x>:SOUrce2` |

The big number shows the current value (`MEASUrement:MEAS<x>:VALue?`) with the unit reported by the instrument
(`…:UNIts?`).

## Measurement types

| Type | Unit | Description |
| --- | --- | --- |
| Frequency | Hz | 1 / period |
| Period | s | duration of one cycle |
| Peak-to-peak | V | maximum − minimum |
| Amplitude | V | high − low |
| Mean | V | arithmetic mean over the record |
| Cycle mean | V | mean over the first complete cycle |
| RMS | V | true RMS over the record |
| Cycle RMS | V | true RMS over the first complete cycle |
| Maximum / Minimum | V | most positive / most negative value |
| High / Low | V | top and base level (histogram method) – ignores overshoot |
| Rise time / Fall time | s | 10 % → 90 % / 90 % → 10 % of the amplitude |
| Positive / negative width | s | pulse width at 50 % |
| Positive / negative duty cycle | % | pulse width / period |
| Positive / negative overshoot | % | overshoot relative to the amplitude |
| Burst width | s | duration of a burst |
| Area / Cycle area | Vs | integral of the voltage over time |
| Delay | s | time between edges of source 1 and source 2 |
| Phase | ° | delay relative to the period of source 1 |

## Live values

With **Live values** switched on, all four values are read every 1 s (adjustable: 250 ms … 5 s). The four
values are read in a single compound command so that only one round trip is needed. **Read from instrument**
reloads the configuration of the slots.

## Immediate measurement

The card **Immediate measurement** measures once with any type and source **without** occupying one of the four
slots on the scope screen (`MEASUrement:IMMed:…`). Useful for a quick check.

## Data logger

The data logger records the four values together with a time stamp:

1. Configure the slots and choose the interval (top right).
2. Click **Start recording**. The counter shows the number of recorded rows.
3. Click **Stop recording** and then **Export CSV**.

Example CSV file:

```csv
Timestamp,M1 CH1 Frequency (Hz),M2 CH1 Peak-to-peak (V),M3 CH2 Positive duty cycle (%),M4 CH3 RMS (V)
2026-12-02T15:44:01.120Z,999.98,3.026,40.01,0.4619
2026-12-02T15:44:02.121Z,1000.02,3.029,39.99,0.4620
```

- Time stamps are in UTC (ISO 8601) and can be read by Excel, LibreOffice, Python (pandas) and MATLAB.
- Invalid values are written as empty cells.
- Recording continues while you visit other pages – stop it explicitly.

Long-term logging is a typical use: e.g. drift of a supply voltage over a night.

## Invalid values

A dash (**—**) means the scope cannot measure the value. The instrument reports such values as `9.9E37`. Typical reasons:

- the source channel is switched off,
- less than one complete period is on the screen (frequency, period),
- the signal is clipped (above/below the screen),
- the amplitude is too small.

---

[← Display](../10-display/README.md) · [Documentation overview](../README.md) · [Next: Cursors →](../12-cursors/README.md)
