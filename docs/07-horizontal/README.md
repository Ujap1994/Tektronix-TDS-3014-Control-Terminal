# 07 – Horizontal

[← Channels](../06-channels/README.md) · [Documentation overview](../README.md) · [Next: Trigger →](../08-trigger/README.md)

The **Horizontal** page sets the time base of the oscilloscope: how much time the screen shows, where the trigger
point lies and how many points are recorded.

![Horizontal](../screenshots/horizontal.png)

## Contents

- [Settings](#settings)
- [Time base](#time-base)
- [Trigger position (pre-trigger)](#trigger-position-pre-trigger)
- [Record length: Normal or Fast Trigger](#record-length-normal-or-fast-trigger)
- [Delay](#delay)
- [Calculated values](#calculated-values)

## Settings

| Field | Range / options | Command |
| --- | --- | --- |
| **Scale** | 4 ns/div … 10 s/div | `HORizontal:MAIn:SCAle <s>` |
| **Trigger position** | 0 … 100 % of the record | `HORizontal:TRIGger:POSition <percent>` |
| **Record length** | 500 (Fast Trigger) or 10 000 (Normal) points | `HORizontal:RECOrdlength 500\|10000` |
| **Delay** | on / off | `HORizontal:DELay:STATe ON\|OFF` |
| **Delay time** | time between trigger and the reference point | `HORizontal:DELay:TIMe <s>` |

## Time base

The screen is **10 divisions** wide. The time window is therefore *10 × scale*:

| Scale | Window | shows e.g. |
| --- | --- | --- |
| 4 ns/div | 40 ns | fast logic edges |
| 1 µs/div | 10 µs | serial data, PWM |
| 400 µs/div | 4 ms | 4 periods of a 1 kHz signal |
| 4 ms/div | 40 ms | 2 periods of 50 Hz mains |
| 1 s/div | 10 s | slow processes (roll mode) |

The TDS3000 time base uses a **1-2-4 sequence** (…, 100 µs, 200 µs, 400 µs, 1 ms, …). The list in the application
only offers valid steps.

## Trigger position (pre-trigger)

The trigger position determines which part of the record lies **before** the trigger event:

- **10 %** – mostly look at what happens *after* the trigger,
- **50 %** – trigger in the middle of the screen (good for periodic signals),
- **90 %** – look at what happened *before* an event (e.g. before an error occurs).

The orange ▼ marker at the top of the scope screen (and in the [live view](../05-live-view/README.md)) shows the
trigger position.

## Record length: Normal or Fast Trigger

| | Normal (10 000 points) | Fast Trigger (500 points) |
| --- | --- | --- |
| Horizontal resolution | high | lower |
| Waveforms per second | up to 450 | up to 3 000 |
| Max. sample rate (TDS 3014) | 1 GS/s | 1.25 GS/s |
| Transfer over RS-232 | slow (10 KB per channel) | fast (500 bytes per channel) |
| Best for | single events, detailed analysis | the [live view](../05-live-view/README.md), modulated signals, finding rare events |

## Delay

With **Delay** switched on, the acquisition window is shifted by the **delay time** relative to the trigger. This lets
you look at an event that happens a long time after the trigger with a fine time base – e.g. a pulse 2 ms after the
trigger with 100 ns/div.

## Calculated values

The card on the right calculates from the current settings:

| Value | Formula |
| --- | --- |
| Time window | 10 × scale |
| Sample rate | record length ÷ time window (limited to the maximum sample rate) |
| Time per point | time window ÷ record length |
| Pre-trigger time | time window × trigger position |

---

[← Channels](../06-channels/README.md) · [Documentation overview](../README.md) · [Next: Trigger →](../08-trigger/README.md)
