# 05 – Live view

[← Dashboard](../04-dashboard/README.md) · [Documentation overview](../README.md) · [Next: Channels →](../06-channels/README.md)

The **Live view** shows the signals of the oscilloscope continuously on the PC – drawn like the instrument screen,
with graticule, channel colours, ground and trigger markers, scales and the four measurements.

![Live view](../screenshots/live-view.png)

## Contents

- [How it works](#how-it-works)
- [Operation](#operation)
- [Speed](#speed)
- [Fast Trigger mode (500 points)](#fast-trigger-mode-500-points)
- [What the screen shows](#what-the-screen-shows)
- [Why is there no video stream?](#why-is-there-no-video-stream)
- [Live view or screenshot?](#live-view-or-screenshot)

## How it works

For every frame the application performs one combined transaction with the scope:

1. read the status (run state, trigger, time base, scales, which channels are on),
2. read the positions/offsets of the channels and the trigger position,
3. transfer the waveform of every displayed channel (`CURVe?`, binary, 1 byte per point),
4. read the four measurement values (optional).

The PC then draws the screen itself. Because only the sample points are transferred (500 bytes per channel instead
of 300 KB for a screen image), several frames per second are possible even over RS-232.

## Operation

| Control | Description |
| --- | --- |
| **Start live view** / **Stop** | starts and stops the continuous transfer. A green dot next to *Live view* in the navigation shows that it is running. It stops automatically when you leave the page. |
| **Points** | number of points per channel and frame (500 … 10 000). More points = more detail but slower. |
| **Pause** | waiting time between two frames. "none" = as fast as possible. A short pause keeps the interface responsive and leaves room for other commands. |
| **Measurements** | shows/hides the measurement panel (saves four queries per frame). |
| **Save as PNG** | saves the current live picture as PNG (in the screenshot folder, see [Screenshots](../14-screenshots/README.md#saving)). |

The status line under the screen shows the frame time, the frame rate and the number of transferred waveforms.

## Speed

Rough estimates with 500 points per channel and measurements switched on (calculated from the amount of data per
frame; the real values also depend on how quickly the instrument answers):

| Baud rate | 1 channel | 2 channels | 4 channels |
| --- | --- | --- | --- |
| 9 600 | ≈ 0.6 fps | ≈ 0.4 fps | ≈ 0.2 fps |
| 19 200 | ≈ 1.1 fps | ≈ 0.7 fps | ≈ 0.4 fps |
| **38 400** | ≈ 2 fps | ≈ 1.3 fps | ≈ 0.8 fps |

Per frame and channel about 700 bytes are transferred (waveform + scaling), plus about 600 bytes for status and
measurements.

Tips for a fluid picture:

- use **38 400 baud** (can be changed remotely on the [System](../17-system/README.md#rs-232-parameters-of-the-instrument) page),
- switch off channels you do not need,
- switch off the measurement panel,
- set **Pause** to *none*.

## Fast Trigger mode (500 points)

The TDS 3014 stores either **10 000 points** (Normal) or **500 points** (Fast Trigger) per waveform. The live view
transfers the first *Points* samples of each record:

- with a **500-point record**, 500 points cover the whole screen → complete picture, fast;
- with a **10 000-point record**, 500 points cover only the first 5 % of the screen. The top bar then shows
  *partial record* in yellow.

Click **Switch to 500 points** in the blue notice to put the scope into Fast Trigger mode (`HORizontal:RECOrdlength 500`).
Fast Trigger also increases the acquisition rate of the scope to up to 3 000 waveforms per second. Switch back on the
[Horizontal](../07-horizontal/README.md) page when you need the full resolution.

## What the screen shows

| Element | Meaning |
| --- | --- |
| *Tek Run Trig'd* (top) | run state and trigger state of the scope, number of acquisitions, frame rate |
| coloured traces | CH1 yellow, CH2 blue, CH3 magenta, CH4 green, MATH red |
| ▶ 1 … 4 (left edge) | ground level (0 V) of each channel |
| ▼ (top, orange) | trigger position |
| ◀ (right edge, orange) | trigger level of the trigger source |
| right panel | the four measurements (only those switched on) |
| bottom line | V/div of each channel (~ = AC coupling), time base, trigger source, slope and level, record length |

## Why is there no video stream?

RS-232 is slow: at the maximum of 38 400 baud only about **3.8 KB per second** are transferred. The only way to get a
real image of the screen over RS-232 is a hard copy:

| Format | Size | Time at 38 400 Bd |
| --- | --- | --- |
| BMP colour | ≈ 300 KB | ≈ 80 s |
| BMP mono | ≈ 38 KB | ≈ 10 s |

A real-time video picture is therefore technically impossible over this interface – this has nothing to do with the age
of the instrument. Alternatives:

- **Live view** (this page): several frames per second, ideal for watching signals.
- **Automatic repetition** of screenshots: a slow but pixel-exact mirror of the real display
  (see [Screenshots → automatic repetition](../14-screenshots/README.md#automatic-repetition)).
- **VGA output**: the **TDS3VM** (or TDS3GV) module has a VGA connector that outputs the screen in real time. Connect a
  monitor, a projector or a USB VGA capture device.

## Live view or screenshot?

| | Live view | Screenshot |
| --- | --- | --- |
| Speed | several frames per second | 10–80 s per image at 38 400 Bd |
| Content | waveforms, markers, measurements – drawn by the PC | the exact screen of the scope incl. menus and all read-outs |
| Use | observe, adjust, demonstrate | document, report, archive |

---

[← Dashboard](../04-dashboard/README.md) · [Documentation overview](../README.md) · [Next: Channels →](../06-channels/README.md)
