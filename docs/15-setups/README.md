# 15 – Setups

[← Screenshots](../14-screenshots/README.md) · [Documentation overview](../README.md) · [Next: SCPI terminal →](../16-scpi-terminal/README.md)

A *setup* is the complete set of instrument settings (channels, time base, trigger, measurements, display, …). The
**Setups** page saves and restores setups – in the ten internal memories of the oscilloscope or as text files on the
PC.

![Setups](../screenshots/setups.png)

## Contents

- [Internal setup memories](#internal-setup-memories)
- [Factory setup](#factory-setup)
- [Setup files](#setup-files)
- [File format](#file-format)
- [Use cases](#use-cases)

## Internal setup memories

The TDS 3014 has ten non-volatile setup memories. They keep their content when the instrument is switched off.

| Button | Effect | Command |
| --- | --- | --- |
| **Save** | stores the current settings in memory *n* (overwrites it) | `SAVe:SETUp <n>` |
| **Recall** | loads memory *n* | `RECAll:SETUp <n>` |

Both actions ask for confirmation (can be disabled in the [settings](../18-settings-and-updates/README.md)).
Recalling an empty memory produces an error in the [event queue](../17-system/README.md#event-queue).

## Factory setup

**Load factory setup** resets all settings to the factory defaults (`RECAll:SETUp FACtory`). The setup memories and
reference waveforms are kept.

## Setup files

| Button | Effect |
| --- | --- |
| **Read** | reads the complete setup with `SET?` and shows it in the text field (one command per line) |
| **Export to file** | saves the setup as a `.set` text file |
| **Load file & send** | opens a setup file, shows it and sends it to the scope after confirmation |

## File format

A setup file is a plain text file. Lines starting with `#` are comments; all other lines are sent to the
instrument unchanged:

```text
# TDS3014 Control Terminal – instrument setup
# Instrument: TDS 3014 (firmware 3.41)
# Exported: 2026-12-02T15:45:12.000Z
:HEADER 1;:VERBOSE 1;:SELECT:CH1 1;:SELECT:CH2 1;:CH1:SCALE 1.0E0;:CH1:POSITION 1.6E0;…
```

The command list comes directly from the instrument (`SET?`). You can edit the file with any text editor, for example
to create a series of setups that only differ in the time base. After sending a setup file the application switches
the response headers off again (`HEADer OFF`) because the setup string switches them on.

## Use cases

- **Reproducible measurements:** keep one setup file per test in your project folder or in version control.
- **Several scopes:** configure one instrument, export the setup, load it into other TDS3000 instruments.
- **Before experiments:** save the current setup in memory 10, try things, recall memory 10.

---

[← Screenshots](../14-screenshots/README.md) · [Documentation overview](../README.md) · [Next: SCPI terminal →](../16-scpi-terminal/README.md)
