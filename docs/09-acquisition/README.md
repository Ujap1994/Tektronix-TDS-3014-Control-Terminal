# 09 – Acquisition

[← Trigger](../08-trigger/README.md) · [Documentation overview](../README.md) · [Next: Display →](../10-display/README.md)

The **Acquisition** page selects how the oscilloscope samples the signal and controls the acquisition (run, stop,
single sequence).

![Acquisition](../screenshots/acquisition.png)

## Contents

- [Settings](#settings)
- [Acquisition modes](#acquisition-modes)
- [Run control](#run-control)
- [Which mode when?](#which-mode-when)

## Settings

| Field | Options | Command |
| --- | --- | --- |
| **Mode** | Sample, Peak detect, Average, Envelope | `ACQuire:MODe SAMple\|PEAKdetect\|AVErage\|ENVelope` |
| **Averages** | 2, 4, 8, … 512 (only in Average mode) | `ACQuire:NUMAVg <n>` |
| **Envelopes** | 1, 2, 4, … 2000, ∞ (only in Envelope mode) | `ACQuire:NUMEnv <n>\|INFInite` |
| **Stop after** | Run/Stop (continuous), Single sequence | `ACQuire:STOPAfter RUNSTop\|SEQuence` |

The card *About this mode* explains the selected mode.

## Acquisition modes

### Sample

One sample per record point. The standard mode for most signals.

### Peak detect

The scope stores the **minimum and maximum** of every sample interval. Narrow pulses (down to 1 ns) remain visible even
at slow time bases where Sample mode would miss them. Peak detect works for sample rates up to 125 MS/s. Use it to
find glitches and to avoid aliasing.

### Average

The scope averages **N** acquisitions. Random noise decreases by the factor √N (16 averages → 4× less noise), the
signal itself stays. Requirement: the signal must be periodic and stably triggered – otherwise it is averaged away.

### Envelope

Shows the **minimum and maximum over N acquisitions** – like an infinite persistence, but as a waveform that can be
measured and transferred. Ideal for jitter, amplitude variations and long-term observations.

## Run control

| Button | Effect |
| --- | --- |
| **Run** | continuous acquisition |
| **Stop** | stops, the last waveform remains on the screen |
| **Single** | acquires exactly one sequence and stops. In Average/Envelope mode one sequence = N acquisitions. |

The card **Run control** shows the number of acquisitions since the last start (`ACQuire:NUMACq?`) and the run state;
both are updated every second.

## Which mode when?

| Task | Mode |
| --- | --- |
| general measurements | Sample |
| find rare glitches, slow time base | Peak detect |
| small signal in noise, precise amplitude measurement | Average (16 … 128) |
| jitter, drift, worst-case amplitude | Envelope |
| capture a single event | any mode + **Single** + trigger mode **Normal** |

---

[← Trigger](../08-trigger/README.md) · [Documentation overview](../README.md) · [Next: Display →](../10-display/README.md)
