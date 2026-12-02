# 14 – Screenshots

[← Waveform data](../13-waveform-data/README.md) · [Documentation overview](../README.md) · [Next: Setups →](../15-setups/README.md)

The **Screenshot** page transfers an exact image of the oscilloscope display (a *hard copy*) over RS-232 – including
menus, read-outs, cursors and messages. The image is shown, can be rotated, is converted to PNG automatically and can
be saved or copied to the clipboard.

![Screenshot page](../screenshots/screenshot.png)

## Contents

- [Taking a screenshot](#taking-a-screenshot)
- [Formats](#formats)
- [Transfer times](#transfer-times)
- [Orientation and ink saver](#orientation-and-ink-saver)
- [Saving](#saving)
- [Automatic repetition](#automatic-repetition)
- [Session gallery](#session-gallery)
- [What happens technically?](#what-happens-technically)
- [Example images](#example-images)

## Taking a screenshot

1. Choose the **format** (BMP colour is a good default).
2. Optionally change **orientation** and **ink saver**.
3. Click **Capture screenshot**.
4. Watch the progress bar: received bytes, transfer rate and remaining time.
5. The image appears in the preview. **Copy**, **Save PNG** or **Save original**.

**Cancel** aborts a running transfer with an RS-232 BREAK (device clear).

## Formats

The TDS 3014 supports the following hard copy file formats (printer formats such as Thinkjet, Deskjet, Laserjet,
Epson, Bubble Jet and DPU-3445 are not useful on a PC and are not offered):

| Format | File | Preview in the app | Size (approx.) | Notes |
| --- | --- | --- | --- | --- |
| **BMP colour** | .bmp | ✅ | 300 KB | screen colours, recommended |
| **BMP mono** | .bmp | ✅ | 38 KB | black and white, **fastest** |
| PNG | .png | ✅ | 20 KB | only newer firmware (TDS3000B/C) – not available on the original TDS 3014 |
| TIFF | .tif | ❌ | 300 KB | for DTP software |
| PCX colour / mono | .pcx | ❌ | 20–60 KB | PC Paintbrush |
| RLE colour | .rle | ❌ | 60 KB | Windows run-length bitmap |
| EPS colour / mono | .eps | ❌ | 80–250 KB | Encapsulated PostScript, vector-friendly for print |
| Interleaf | .img | ❌ | 40 KB | Interleaf image format |

Formats without preview can still be captured and saved in their original format.

## Transfer times

| Format | 9 600 Bd | 19 200 Bd | 38 400 Bd |
| --- | --- | --- | --- |
| BMP mono (38 KB) | ≈ 40 s | ≈ 20 s | **≈ 10 s** |
| BMP colour (300 KB) | ≈ 5 min 20 s | ≈ 2 min 40 s | **≈ 80 s** |

The page shows the estimate for the selected format and the current baud rate. To change the baud rate of the
instrument remotely, see [System → RS-232 parameters](../17-system/README.md#rs-232-parameters-of-the-instrument).

## Orientation and ink saver

| Option | Effect |
| --- | --- |
| **Portrait** | upright image, 640 × 480 pixels (recommended for files) |
| **Landscape** | image rotated by 90° (intended for printers). Use the ⟲ ⟳ buttons to rotate it back. |
| **Ink saver** | white background instead of black; colours stay recognisable. Ideal for printed reports. |

## Saving

| Field | Description |
| --- | --- |
| **Save as** | *PNG* (converted, rotated as shown) or *Original format* (exactly the bytes from the scope) |
| **File name prefix** | beginning of the file name, e.g. `TDS3014` → `TDS3014_20261202_154512.png` |
| **Folder** | target folder; default is `Documents/TDS3014` |
| **Save every capture automatically** | saves each new screenshot without a dialog into the folder |

The prefix and folder are also used for the other exports of the application (waveforms, measurement logs, setups).

## Automatic repetition

**Repeat automatically** captures one screenshot after the other – a slow but pixel-exact mirror of the scope display.
Choose a **pause** between two captures (none, 5 s … 60 s). Combine it with *Save every capture automatically* to
document a long-term test with an image every few minutes.

> For a fluid picture of the signals use the [Live view](../05-live-view/README.md) instead – it is much faster.

## Session gallery

All screenshots of the current session (up to 20) appear as thumbnails under **This session**. Click a thumbnail to
show, save or copy it again.

## What happens technically?

```text
HARDCopy:FORMat BMPColor
HARDCopy:LAYout PORTRait
HARDCopy:INKSaver OFF
HARDCopy:PORT RS232          → send the hard copy over the RS-232 interface
*OPC?                        → wait until all settings are applied
HARDCopy STARt               → the scope renders and sends the image
```

The image is sent without framing. The application detects the end of the transfer from the file header (BMP: total
size in bytes 2–5; PNG: the IEND chunk) or, for other formats, when no more data arrives for 3 seconds.

> **Note:** the application sets the hard copy port of the scope to RS-232. If you print from the scope's front panel
> afterwards, set the port back to your printer in **UTILITY → System: Hard Copy → Port**.

## Example images

Hard copies produced by the [simulator](../19-simulator/README.md) (normal and ink saver):

| Normal | Ink saver |
| --- | --- |
| ![Hard copy](../screenshots/simulator-hardcopy.png) | ![Hard copy ink saver](../screenshots/simulator-hardcopy-inksaver.png) |

---

[← Waveform data](../13-waveform-data/README.md) · [Documentation overview](../README.md) · [Next: Setups →](../15-setups/README.md)
