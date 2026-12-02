# 17 – System

[← SCPI terminal](../16-scpi-terminal/README.md) · [Documentation overview](../README.md) · [Next: Settings & updates →](../18-settings-and-updates/README.md)

The **System** page bundles instrument-wide functions: identification, clock, front-panel lock, maintenance, the event
queue and the RS-232 parameters of the oscilloscope itself.

![System](../screenshots/system.png)

## Contents

- [Identification](#identification)
- [Date and time](#date-and-time)
- [Front panel lock](#front-panel-lock)
- [Maintenance](#maintenance)
- [Event queue](#event-queue)
- [RS-232 parameters of the instrument](#rs-232-parameters-of-the-instrument)

## Identification

Shows the raw `*IDN?` answer and the decoded model, firmware and installed modules (e.g. `TDS3GM` communication
module, `TDS3FFT` FFT module, `TDS3TRG` advanced trigger module).

## Date and time

The instrument has a battery-backed clock that is used for time stamps on the screen
([Display → Show date/time](../10-display/README.md)) and in files saved on its floppy disk.

| Button | Effect | Commands |
| --- | --- | --- |
| **Set to PC time** | copies date and time of the PC into the instrument | `DATE "2026-12-02"`, `TIME "15:45:12"` |
| **Refresh** | reads the clock again | `DATE?`, `TIME?` |

## Front panel lock

**Lock front panel** (`LOCk ALL`) disables all buttons and knobs of the instrument – useful when the scope is controlled
remotely and nobody should change the settings by accident. Switch it off again (`UNLock ALL`) before you use the
instrument by hand. The lock is also released when the instrument is switched off.

## Maintenance

| Button | Effect | Command |
| --- | --- | --- |
| **Self test** | runs the internal self test (can take a while) and reports *passed* or the error code | `*TST?` |
| **Clear status** | clears the event queue and the status registers | `*CLS` |
| **Device clear** | sends an RS-232 BREAK: clears the output queue and aborts running operations | BREAK signal |
| **Reset** | resets the instrument settings (`*RST`), asks for confirmation | `*RST` |
| **Default setup** | loads the factory setup, asks for confirmation | `FACtory` |

## Event queue

The card **Event queue** shows the standard event status register (`*ESR?`) and all queued events (`ALLEv?`) with code
and message. Reading the queue empties it. Error codes are explained in the
[SCPI terminal chapter](../16-scpi-terminal/README.md#error-codes).

## RS-232 parameters of the instrument

This card changes the interface settings **of the oscilloscope** – the same as in **UTILITY → System: I/O → RS-232** on
the instrument.

| Field | Command | Note |
| --- | --- | --- |
| **Baud rate** + **Change** | `RS232:BAUd <rate>` | the application switches the PC side to the new rate and verifies the connection with `*IDN?` |
| **Hard flagging** | `RS232:HARDFlagging ON\|OFF` | ⚠ change the flow control on the connection page accordingly (reconnect) |
| **EOL string** | `RS232:TRANsmit:TERMinator LF\|CR\|CRLf\|LFCr` | the application understands all variants |

> ⚠️ Wrong values interrupt the connection. If that happens, use [Auto-detect](../03-connection/README.md#auto-detect)
> or reset the parameters at the instrument (**Set RS-232 Parameters to Default Values**).

**Tip:** change the baud rate to **38 400** once – screenshots and waveforms are then four times faster than at the
default of 9 600 baud. The setting is stored in the instrument.

---

[← SCPI terminal](../16-scpi-terminal/README.md) · [Documentation overview](../README.md) · [Next: Settings & updates →](../18-settings-and-updates/README.md)
