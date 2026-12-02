# 10 – Display

[← Acquisition](../09-acquisition/README.md) · [Documentation overview](../README.md) · [Next: Measurements →](../11-measurements/README.md)

The **Display** page changes the appearance of the oscilloscope screen and can show your own text messages on it.

![Display](../screenshots/display.png)

## Contents

- [Screen settings](#screen-settings)
- [XY mode](#xy-mode)
- [Message on the screen](#message-on-the-screen)

## Screen settings

| Field | Options | Command |
| --- | --- | --- |
| **Graticule** | Full, Grid, Crosshair, Frame | `DISplay:GRAticule FULl\|GRId\|CROSSHair\|FRAme` |
| **Dots only** | on = only the sample points, off = points connected by vectors | `DISplay:STYle:DOTsonly ON\|OFF` |
| **Persistence** | Off, 0.5 s … 10 s, Infinite | `DISplay:PERSistence OFF\|<s>\|INFInite` |
| **Backlight** | Low, Medium, High | `DISplay:INTENSITy:BACKLight LOW\|MEDium\|HIGH` |
| **XY mode** | Off (YT), Triggered XY, Gated XYZ | `DISplay:XY OFF\|TRIGger\|GATEdxyz` |
| **Y channel** | CH2, CH3, CH4 | `DISplay:XY:YCHannel` |
| **Show date/time** | on / off | `DISplay:CLOCk ON\|OFF` |

**Persistence** keeps older waveform points visible for the selected time – it simulates the afterglow of an analogue
oscilloscope tube and makes jitter and rare events visible. **Infinite** keeps everything until you change a setting.

**Backlight Low** saves energy in battery operation (TDS3000 with battery pack).

**Show date/time** prints the instrument clock on the screen – and therefore on every [screenshot](../14-screenshots/README.md).
Set the clock on the [System](../17-system/README.md#date-and-time) page.

## XY mode

In XY mode the scope does not show voltage over time but **CH1 (X axis) against another channel (Y axis)**:

- Lissajous figures (frequency and phase relation of two signals),
- characteristic curves of components (e.g. diode: current vs. voltage),
- transistor curve tracers, hysteresis loops.

*Gated XYZ* (four-channel models only) shows the XY points only while the Z channel is above a threshold.

## Message on the screen

The card **Message on the screen** writes any text into a box on the oscilloscope display:

1. Enter the text (several lines are possible).
2. Click **Show** (`MESSage:SHOW "<text>"`, `MESSage:STATE ON`).
3. Click **Hide** to remove it again (`MESSage:STATE OFF`).

Typical uses:

- label a measurement before taking a [screenshot](../14-screenshots/README.md): *"Test bench 3 – PSU ripple"*,
- show instructions to a colleague at the instrument: *"Measurement running – do not touch!"*.

---

[← Acquisition](../09-acquisition/README.md) · [Documentation overview](../README.md) · [Next: Measurements →](../11-measurements/README.md)
