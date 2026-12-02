# 21 – Troubleshooting

[← Command reference](../20-command-reference/README.md) · [Documentation overview](../README.md) · [Next: Development →](../22-development/README.md)

Solutions for the most common problems. Most connection problems are caused by the **cable** (null-modem!) or by
**different parameters** on the PC and the oscilloscope.

## Contents

- [No answer from the instrument](#no-answer-from-the-instrument)
- [The port list is empty](#the-port-list-is-empty)
- ["Permission denied" / port cannot be opened](#permission-denied--port-cannot-be-opened)
- [Garbled or incomplete answers](#garbled-or-incomplete-answers)
- [Screenshot transfer is slow, stops or the image is broken](#screenshot-transfer-is-slow-stops-or-the-image-is-broken)
- [PNG format does not work](#png-format-does-not-work)
- [Fields marked with ⚠](#fields-marked-with-)
- [Measurements show "—"](#measurements-show-)
- [The instrument does not react any more](#the-instrument-does-not-react-any-more)
- [Front panel buttons do not work](#front-panel-buttons-do-not-work)
- [The live view is slow or shows only part of the signal](#the-live-view-is-slow-or-shows-only-part-of-the-signal)
- [macOS: "the app is damaged" / cannot be opened](#macos-the-app-is-damaged--cannot-be-opened)
- [Windows: SmartScreen warning](#windows-smartscreen-warning)
- [Reporting a problem](#reporting-a-problem)

## No answer from the instrument

*"No answer from the instrument (Timeout after 5.0 s waiting for answer to "\*IDN?")"*

Work through this list:

1. **Cable:** is it a **null-modem** cable? A straight-through cable is the most common cause. Try a null-modem adapter
   plug if in doubt.
2. **Module:** is a communication module with RS-232 port installed and was the scope switched off while installing it?
3. **Port:** is the right COM port / device selected? Unplug the USB adapter, refresh the list and see which entry
   disappears.
4. **Baud rate:** identical on both sides? Use [Auto-detect](../03-connection/README.md#auto-detect).
5. **Flow control:** *Hard Flagging* on the scope = *RTS/CTS* in the application? With a 3-wire cable both must be **off**.
6. **Debug window:** switch on **UTILITY → System: I/O → RS-232 → Debug** on the scope. If characters arrive but look
   wrong, the baud rate is wrong. If nothing arrives, the cable or port is wrong.
7. **Reset the scope's RS-232 parameters:** *Set RS-232 Parameters to Default Values* (9600 Bd, hard flagging on, LF) and
   use these values in the application.

## The port list is empty

- **USB adapter:** plugged in? Driver installed (see [adapter drivers](../01-installation/README.md#usb-rs-232-adapter-drivers))?
  Check the Device Manager (Windows), `ls /dev/tty.*` (macOS) or `dmesg | grep tty` (Linux).
- Click ⟳ next to the port list after plugging in an adapter.
- **Linux:** the application lists ports via `udev`; on minimal systems without `udevadm` it falls back to scanning
  `/dev/ttyS*`, `/dev/ttyUSB*` and `/dev/ttyACM*`.

## "Permission denied" / port cannot be opened

- **Linux:** add your user to the `dialout` group (Arch: `uucp`) and log in again – see
  [Linux permissions](../01-installation/README.md#serial-port-permissions-important).
- **All systems:** another program (terminal program, other measurement software, a second instance of this application)
  is using the port. Close it.

## Garbled or incomplete answers

- Baud rate does not match exactly → use the same value on both sides.
- Long or unshielded cable at 38 400 baud → try 19 200 baud.
- Hard flagging off with large transfers → switch hard flagging on (requires a full null-modem cable).

## Screenshot transfer is slow, stops or the image is broken

- **Slow:** a colour BMP is 300 KB – at 9600 baud this takes over five minutes. Use 38 400 baud and/or **BMP mono**.
  See [transfer times](../14-screenshots/README.md#transfer-times).
- **Stops or image incomplete:** usually lost data without flow control. Switch **hard flagging / RTS/CTS on** on both
  sides and use a full null-modem cable.
- **"No data received within 30 s":** the scope did not start sending. Check in the terminal that `HARDCopy:PORT?` returns
  `RS232` and that no printer error is shown on the scope. **Cancel** sends a device clear.
- After a broken transfer press **Device clear** on the [System](../17-system/README.md#maintenance) page.

## PNG format does not work

The original TDS 3014 firmware does not support PNG hard copies (only newer TDS3000B/C firmware). Use **BMP colour** –
the application converts the image to PNG automatically when saving.

## Fields marked with ⚠

The instrument rejected the query for this field. Possible reasons: an option module is missing (e.g. TDS3TRG for the
pulse trigger), or your firmware uses a different command. All other fields keep working. Check the exact error in the
[event queue](../17-system/README.md#event-queue) or try the command in the [terminal](../16-scpi-terminal/README.md).

## Measurements show "—"

The instrument cannot measure the value (it reports `9.9E37`): the source is switched off, there is not enough of the
signal on the screen, the signal is clipped or too small. See [invalid values](../11-measurements/README.md#invalid-values).

## The instrument does not react any more

1. Click **Break / device clear** (terminal) or **Device clear** (system page).
2. Disconnect and connect again.
3. Switch the oscilloscope off and on.

## Front panel buttons do not work

The front panel is probably locked by the application. Switch **Lock front panel** off on the
[System](../17-system/README.md#front-panel-lock) page, send `UNLock ALL` in the terminal or switch the scope off and on.

## The live view is slow or shows only part of the signal

- *partial record* is shown: the scope records 10 000 points but the live view only transfers 500. Click
  **Switch to 500 points** – see [Fast Trigger mode](../05-live-view/README.md#fast-trigger-mode-500-points).
- Increase the baud rate to 38 400 and switch off unused channels and the measurement panel.

## macOS: "the app is damaged" / cannot be opened

The app is not notarized by Apple. Right-click the app → **Open**, or run
`xattr -cr "/Applications/TDS3014 Control Terminal.app"` – see [macOS installation](../01-installation/README.md#macos).

## Windows: SmartScreen warning

The installer is not signed with a commercial certificate. Click **More info → Run anyway** –
see [Windows installation](../01-installation/README.md#windows).

## Reporting a problem

Open an [issue on GitHub](https://github.com/Ujap1994/Tektronix-TDS-3014-Control-Terminal/issues) and include:

- version of the application (Settings → About) and operating system,
- instrument model, firmware and modules (Connection → Connected instrument),
- a terminal log (SCPI terminal → 💾) with *Show background queries* switched on,
- the steps to reproduce the problem.

Please remove any information you do not want to publish (e.g. file paths) from logs before attaching them.

---

[← Command reference](../20-command-reference/README.md) · [Documentation overview](../README.md) · [Next: Development →](../22-development/README.md)
