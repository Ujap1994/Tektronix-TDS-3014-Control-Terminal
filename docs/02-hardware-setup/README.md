# 02 – Hardware setup

[← Installation](../01-installation/README.md) · [Documentation overview](../README.md) · [Next: Connection →](../03-connection/README.md)

This chapter describes everything between the oscilloscope and the PC: the communication module, the cable,
USB adapters and the RS-232 settings on the instrument.

## Contents

- [Overview](#overview)
- [Communication modules](#communication-modules)
- [The cable: null-modem!](#the-cable-null-modem)
- [USB-RS-232 adapters](#usb-rs-232-adapters)
- [RS-232 settings on the oscilloscope](#rs-232-settings-on-the-oscilloscope)
- [Choosing the baud rate](#choosing-the-baud-rate)
- [Hard flagging (RTS/CTS)](#hard-flagging-rtscts)
- [EOL string](#eol-string)
- [The RS-232 debug window](#the-rs-232-debug-window)
- [Safety notes](#safety-notes)

## Overview

```text
┌──────────────────────┐      null-modem cable       ┌───────────────────┐
│  TDS 3014            │      DB-9 F  ⇄  DB-9 F      │  PC                │
│  rear panel:         │◄───────────────────────────►│  COM port or       │
│  TDS3GM/TDS3VM/TDS3EM│                             │  USB-RS-232 adapter│
│  RS-232 (DB-9 male)  │                             │                    │
└──────────────────────┘                             └───────────────────┘
```

The TDS 3014 itself has **no** RS-232 port. The port is provided by an optional **communication module** that is
plugged into the slot at the rear of the instrument.

## Communication modules

| Module | Ports | Notes |
| --- | --- | --- |
| **TDS3GM** | GPIB + **RS-232** | the classic "GPIB/RS-232 communication module" |
| **TDS3VM** | VGA + **RS-232** | also provides a VGA output for an external monitor (real-time picture, see [Live view](../05-live-view/README.md#why-is-there-no-video-stream)) |
| **TDS3EM** | Ethernet + **RS-232** | 10BASE-T for network printers, plus RS-232 |
| TDS3GV | GPIB + RS-232 + VGA | combined module for the later TDS3000B/C series |

According to the TDS3000 specifications the RS-232 interface uses a **DB-9 male connector**. The module can be
installed by the user: switch the instrument **off**, remove the blank cover at the rear, slide the module in until it
locks, and switch the instrument on again. The module's ports are active immediately.

> **How do I know which module is installed?** Look at the labels at the rear, or connect and look at the
> **Modules** line on the [connection page](../03-connection/README.md) – the identification string (`*IDN?`) lists
> the installed modules, e.g. `TDS3GM:v1.00`.

## The cable: null-modem!

The oscilloscope behaves like a computer (a "DTE"). Connecting two DTEs requires a **null-modem cable**, in which
transmit and receive lines are crossed. The TDS3000 user manual states: *"Most computers require a null-modem
connection to the oscilloscope."* A normal straight-through ("1:1") extension cable does **not** work – the most
common reason for "no answer" errors.

Buy a **DB-9 female / DB-9 female null-modem cable** with full handshake. Pin assignment of such a cable:

| Scope (DB-9) | Signal | | PC (DB-9) | Signal |
| --- | --- | --- | --- | --- |
| 2 | RxD (receive) | ⇄ | 3 | TxD (transmit) |
| 3 | TxD (transmit) | ⇄ | 2 | RxD (receive) |
| 5 | GND | ⇄ | 5 | GND |
| 7 | RTS | ⇄ | 8 | CTS |
| 8 | CTS | ⇄ | 7 | RTS |
| 4 | DTR | ⇄ | 6 + 1 | DSR + DCD |
| 6 + 1 | DSR + DCD | ⇄ | 4 | DTR |

- With **hard flagging on**, the RTS/CTS lines (pins 7 and 8) must be connected and crossed.
- A minimal 3-wire cable (2-3, 3-2, 5-5) only works with **hard flagging off** – and then the transfer of large
  screenshots can lose data at high baud rates. Use a full null-modem cable if possible.

## USB-RS-232 adapters

Modern PCs rarely have a serial port. Any USB-RS-232 adapter works; recommended:

- adapters with an **FTDI** chip (very reliable, support RTS/CTS),
- a **DB-9 male** connector on the adapter (standard),
- the **null-modem cable** between adapter and scope (or a null-modem adapter plug).

Driver notes are in [01 – Installation](../01-installation/README.md#usb-rs-232-adapter-drivers).

## RS-232 settings on the oscilloscope

On the instrument press:

**UTILITY → System** (press repeatedly until **I/O** is selected) **→ RS-232**

The side menu then shows:

| Menu item | Meaning | Default |
| --- | --- | --- |
| **Baud Rate** | transmission speed, 1200 … 38400 baud | 9600 |
| **Hard Flagging** | RTS/CTS hardware flow control on/off | On |
| **EOL** | line terminator of the scope's answers: CR, LF, CR/LF, LF/CR | LF |
| **Debug** | shows a window with the received and sent characters | Off |
| **Set RS-232 Parameters to Default Values** | sets 9600 baud, hard flagging on, EOL LF | – |

The other parameters are fixed: **8 data bits, no parity, 1 stop bit**.

> The settings are stored in the instrument and survive power cycles. The application can also change them
> remotely – see [System → RS-232 parameters](../17-system/README.md#rs-232-parameters-of-the-instrument).

## Choosing the baud rate

The baud rate determines how fast data moves. Roughly 10 bits are needed per byte, so the throughput is
*baud rate ÷ 10* bytes per second:

| Baud rate | Bytes/s | Colour screenshot (BMP, ~300 KB) | Mono screenshot (BMP, ~38 KB) | One 10 000-point waveform |
| --- | --- | --- | --- | --- |
| 9 600 | ≈ 960 | ≈ 5 min 20 s | ≈ 40 s | ≈ 10 s |
| 19 200 | ≈ 1 920 | ≈ 2 min 40 s | ≈ 20 s | ≈ 5 s |
| **38 400** | ≈ 3 840 | ≈ 80 s | ≈ 10 s | ≈ 2.6 s |

**Recommendation:** use **38 400 baud** with **hard flagging on** and a full null-modem cable. If you see transfer
errors with a long or cheap cable, reduce to 19 200 baud.

## Hard flagging (RTS/CTS)

Hard flagging lets each side pause the other one when its receive buffer is full. This is important for long
transfers such as screenshots. Rules:

- The setting on the scope and the **Flow control** switch in the application must be **identical**.
- Hard flagging requires the RTS/CTS lines in the cable (see pin-out above).
- If you only have a 3-wire cable, switch hard flagging **off** on both sides.

## EOL string

The EOL ("end of line") setting determines which characters the scope appends to its **answers**. The application
accepts all four variants automatically. For the commands the application sends, **LF** works with every scope setting
and is recommended.

## The RS-232 debug window

When **Debug** is switched on in the scope's RS-232 menu, the instrument shows a window with the RS-232 status,
errors and the characters it receives and sends. This is very helpful when the connection does not work: if you see
garbage characters, the baud rate does not match; if you see nothing, check the cable.

## Safety notes

- Switch the oscilloscope **off** before installing or removing a communication module.
- Do not connect or disconnect the RS-232 cable while a transfer is running.
- The RS-232 ground is connected to the protective earth of the oscilloscope. When the PC and the scope are powered
  from different outlets, ground loops are possible – this is normal for RS-232 but keep it in mind for sensitive
  measurements.

---

[← Installation](../01-installation/README.md) · [Documentation overview](../README.md) · [Next: Connection →](../03-connection/README.md)
