# 03 – Connection

[← Hardware setup](../02-hardware-setup/README.md) · [Documentation overview](../README.md) · [Next: Dashboard →](../04-dashboard/README.md)

The **Connection** page is the starting point of the application. Here you choose between the real instrument
(serial port) and the built-in simulator, set the interface parameters and connect.

![Connection page – serial port](../screenshots/connection-serial.png)

## Contents

- [Connection mode](#connection-mode)
- [Serial interface parameters](#serial-interface-parameters)
- [Connect and disconnect](#connect-and-disconnect)
- [Auto-detect](#auto-detect)
- [Checklist for the oscilloscope](#checklist-for-the-oscilloscope)
- [Connected instrument](#connected-instrument)
- [Simulator mode](#simulator-mode)
- [Connect automatically at start-up](#connect-automatically-at-start-up)
- [Connection status in the top bar](#connection-status-in-the-top-bar)
- [What happens when connecting?](#what-happens-when-connecting)

## Connection mode

At the top of the page you select the mode:

| Mode | Use it when … |
| --- | --- |
| **Serial port (RS-232)** | … a real TDS 3014 is connected via a null-modem cable |
| **Simulator** | … you want to try the application, prepare a measurement, train colleagues or write documentation without hardware |

The mode can only be changed while no connection is open.

## Serial interface parameters

| Field | Description |
| --- | --- |
| **Port** | The serial port, e.g. `COM3` (Windows), `/dev/ttyUSB0` (Linux) or `/dev/cu.usbserial-…` (macOS). The list shows the manufacturer of USB adapters to help you identify the right one. Click ⟳ after plugging in an adapter to search again. |
| **Baud rate** | 1200 … 38400 baud. **Must be identical to the setting on the scope.** 38400 is recommended (see [choosing the baud rate](../02-hardware-setup/README.md#choosing-the-baud-rate)). |
| **Flow control** | RTS/CTS hardware flow control = "Hard Flagging" on the scope. **Must be identical to the scope setting** and requires a cable with RTS/CTS. |
| **Line terminator** | The characters appended to each command: LF, CR, CR+LF or LF+CR. **LF works with every EOL setting of the scope.** Answers from the scope are understood with every terminator automatically. |
| **Response timeout** | How long the application waits for an answer before it reports an error. 5 s is suitable for most cases; long operations (self test, autoset, screenshots) use their own, longer timeouts automatically. |

Data bits (8), parity (none) and stop bits (1) are fixed on the TDS3000 and are set automatically.

## Connect and disconnect

- **Connect** opens the port, sends a short initialisation and asks the instrument for its identification (`*IDN?`).
  If the scope answers, the connection is established and all other pages become available.
- **Disconnect** closes the port. The scope remains in its current state.

If the instrument does not answer, the application closes the port again and shows the error, e.g.
*"No answer from the instrument (Timeout after 5.0 s waiting for answer to "*IDN?"). Check cable, baud rate, flow
control and the RS-232 settings of the scope."* See [Troubleshooting](../21-troubleshooting/README.md#no-answer-from-the-instrument).

## Auto-detect

Don't know the baud rate set on the scope? Select the port and click **Auto-detect**. The application tries all
baud rates (9600, 38400, 19200, 4800, 2400, 1200) first with and then without RTS/CTS flow control and sends `*IDN?`
each time. As soon as a Tektronix instrument answers, the parameters are taken over and the connection is opened.

A progress bar shows the setting currently being tested. The complete search takes at most about 20 seconds.

> Auto-detect cannot fix a wrong cable. If nothing is found, check that you use a **null-modem** cable.

## Checklist for the oscilloscope

The right-hand card lists the settings the scope needs for the parameters selected on the left – including the exact
menu path (**UTILITY → System: I/O → RS-232**). The values update live when you change baud rate, flow control or
line terminator. Work through the list from top to bottom when you connect for the first time.

## Connected instrument

After connecting, the card **Connected instrument** shows what the scope reported:

| Line | Example | Meaning |
| --- | --- | --- |
| Manufacturer | `TEKTRONIX` | |
| Model | `TDS 3014` | |
| Serial number | `0` | the TDS3000 series reports `0` here |
| Firmware | `v3.41` | firmware version of the instrument |
| Modules | `TDS3GM:V1.00` | installed application and communication modules |
| Link | `COM3 @ 38400 Bd, 8N1, RTS/CTS` | the active interface parameters |

## Simulator mode

![Connection page – simulator](../screenshots/connection-simulator.png)

In simulator mode no serial port is needed. The virtual TDS 3014 answers every command like a real instrument –
see [19 – Simulator](../19-simulator/README.md). Two options are available:

- **Baud rate** – only relevant together with the next option.
- **Realistic transfer speed** – limits the data rate of the simulator to the selected baud rate. This makes the real
  transfer times of screenshots and waveforms visible (a colour screenshot at 9600 baud then takes more than five
  minutes – just like the real instrument).

You can start the application directly in simulator mode with the command line option `--simulator`
(`npm run start:sim` in a development checkout).

## Connect automatically at start-up

With **Connect automatically at start-up** switched on, the application opens the last used connection (serial port or
simulator) right after starting. Useful for measurement stations that always use the same setup.

## Connection status in the top bar

The pill in the top bar is visible on every page:

| Display | Meaning |
| --- | --- |
| ⚪ *Not connected* | no connection |
| 🟢 *TDS 3014 · COM3 · 38400 Bd* | connected to a real instrument |
| 🟢 *TDS 3014 · Simulator* | connected to the simulator |

Click the pill to return to the connection page. Pages that need an instrument show a yellow notice and are locked
while no connection is open.

If a USB adapter is unplugged during operation, the application detects the closed port, marks the connection as
disconnected and stops all background activity.

## What happens when connecting?

For the technically interested – the application sends:

```text
(empty line)        → terminates a possibly incomplete command in the scope's input buffer
HEADer OFF          → answers without command headers ("1.0E0" instead of ":CH1:SCALE 1.0E0")
VERBose ON          → answers with full keywords ("PEAKDETECT" instead of "PEAK")
*IDN?               → identification
```

You can follow this (and every later command) in the [SCPI terminal](../16-scpi-terminal/README.md).

---

[← Hardware setup](../02-hardware-setup/README.md) · [Documentation overview](../README.md) · [Next: Dashboard →](../04-dashboard/README.md)
