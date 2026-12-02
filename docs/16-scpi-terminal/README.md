# 16 – SCPI terminal

[← Setups](../15-setups/README.md) · [Documentation overview](../README.md) · [Next: System →](../17-system/README.md)

The **SCPI terminal** gives direct access to the instrument: send any command of the TDS3000 programmer manual, see
every answer and follow the complete communication of the application. A small script runner executes command
sequences.

![SCPI terminal](../screenshots/terminal.png)

## Contents

- [Sending commands](#sending-commands)
- [The log](#the-log)
- [Options](#options)
- [Scripts](#scripts)
- [Command syntax in a nutshell](#command-syntax-in-a-nutshell)
- [Useful examples](#useful-examples)
- [Error codes](#error-codes)

## Sending commands

- Type the command into the input field and press **Enter** (or **Send**).
- Commands containing a **`?`** (outside of quotes) are *queries*: the terminal waits for the answer.
  All other commands are sent without waiting.
- **↑ / ↓** browse the history (the last 100 commands are kept across restarts).
- The input offers **autocompletion** for frequently used commands.
- The buttons above the log send common queries with one click: `*IDN?`, `*ESR?`, `ALLEv?`, `*CLS`,
  `ACQuire:STATE?`, `HORizontal:MAIn:SCAle?`, `TRIGger:STATE?`, `SET?`.
- `CURVe?` with a binary encoding is detected; the terminal reports the size of the received binary block instead of
  printing binary data.

## The log

| Colour/prefix | Meaning |
| --- | --- |
| **→** blue | command sent to the instrument |
| **←** green | answer from the instrument |
| **✖** red | error (timeout, instrument error) |
| **·** grey | information (e.g. script pauses) |

Every line has a time stamp with milliseconds. The log keeps the last 3 000 lines; 💾 saves it as a text file and
🗑 clears it.

## Options

| Option | Effect |
| --- | --- |
| **Check for errors after each command** | queries `*ESR?` and `ALLEv?` after every command and shows errors in red – ideal when trying out commands |
| **Show background queries** | also shows the automatic queries of the other pages (dashboard refresh, live view, …) in grey. Off by default to keep the log readable. |
| **Break / device clear** | sends an RS-232 BREAK. The instrument clears its output queue and aborts the current operation. Use it when the instrument hangs. |

## Scripts

The script card on the right executes several commands one after the other:

```text
# Prepare a ripple measurement on CH2
*RST
# wait 2000
CH2:COUPling AC
CH2:SCAle 0.02
CH2:BANdwidth TWEnty
HORizontal:MAIn:SCAle 4E-3
MEASUrement:MEAS1:SOUrce1 CH2
MEASUrement:MEAS1:TYPe PK2pk
MEASUrement:MEAS1:STATE ON
# wait 1000
MEASUrement:MEAS1:VALue?
```

- one command per line,
- lines starting with `#` are comments,
- `# wait <ms>` pauses the script,
- errors are shown in the log; the script continues with the next line.

The script is saved automatically and is available again after a restart.

## Command syntax in a nutshell

| Rule | Example |
| --- | --- |
| Upper-case letters are mandatory, lower-case letters optional | `HORizontal:MAIn:SCAle` = `HOR:MAI:SCA` = `horizontal:main:scale` |
| Query = command + `?` | `CH1:SCAle?` → `1.0E0` |
| Set = command + space + value | `CH1:SCAle 0.5` |
| Numbers in any notation | `0.5`, `5E-1`, `500E-3` |
| Several commands in one line with `;` | `CH1:SCAle 1;POSition 0` (second command relative to `CH1:`) |
| Absolute path after `;` with `:` | `CH1:SCAle 1;:CH2:SCAle 2` |
| Common IEEE-488.2 commands start with `*` | `*IDN?`, `*RST`, `*CLS`, `*ESR?`, `*OPC?` |
| Strings in double quotes | `MESSage:SHOW "Hello"` |

> The application switches the response headers off (`HEADer OFF`) and verbose answers on (`VERBose ON`).
> If you change these in the terminal, the other pages may show wrong values – switch them back or reconnect.

## Useful examples

| Command | Effect |
| --- | --- |
| `*IDN?` | identification |
| `ACQuire:NUMACq?` | number of acquisitions since start |
| `CH1?` | all settings of channel 1 at once |
| `TRIGger?` | all trigger settings |
| `MEASUrement:IMMed:TYPe FREQuency` + `MEASUrement:IMMed:VALue?` | immediate frequency measurement |
| `DATa:SOUrce CH1;:DATa:ENCdg ASCIi;:DATa:STOP 20` + `CURVe?` | first 20 sample points as text |
| `WFMPre?` | complete waveform preamble |
| `SAVe:WAVEform CH1,REF1` | store CH1 in REF1 |
| `DISplay:PERSistence INFInite` | infinite persistence |
| `LOCk ALL` / `UNLock ALL` | lock/unlock the front panel |
| `RS232?` | all RS-232 settings |

All commands used by the application are listed in the [command reference](../20-command-reference/README.md).

## Error codes

Errors are collected in the event queue of the instrument (`ALLEv?`). The most common ones:

| Code | Meaning | Typical cause |
| --- | --- | --- |
| 100–199 | **command error** | typo, unknown command, wrong syntax |
| 113 | undefined header | the command does not exist (or needs an option module) |
| 200–299 | **execution error** | valid command, but it cannot be executed |
| 220 | parameter error | invalid value, e.g. `CH1:COUPling XY` |
| 221 | settings conflict | e.g. transferring a waveform that is not displayed |
| 222 | data out of range | value outside the allowed range – the scope uses the nearest valid value |
| 400–499 | query error | e.g. a new command was sent before the answer to the previous query was read |

`*ESR?` returns the standard event status register: bit 5 (32) = command error, bit 4 (16) = execution error,
bit 2 (4) = query error, bit 0 (1) = operation complete. Reading it clears it.

---

[← Setups](../15-setups/README.md) · [Documentation overview](../README.md) · [Next: System →](../17-system/README.md)
