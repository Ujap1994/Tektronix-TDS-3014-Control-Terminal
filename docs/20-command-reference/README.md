# 20 – Command reference

[← Simulator](../19-simulator/README.md) · [Documentation overview](../README.md) · [Next: Troubleshooting →](../21-troubleshooting/README.md)

This chapter lists every instrument command the application uses. The tables of the settings groups are generated from
the central command map in [`src/main/tds/command-map.js`](../../src/main/tds/command-map.js) – the single place where the
spelling of all commands is defined. Every command can also be sent manually in the
[SCPI terminal](../16-scpi-terminal/README.md).

## Contents

- [Notation](#notation)
- [IEEE-488.2 common commands](#ieee-4882-common-commands)
- [Front panel actions](#front-panel-actions)
- [Settings groups](#settings-groups)
- [Waveform transfer](#waveform-transfer)
- [Hard copy](#hard-copy-transfer)
- [Setups, references, messages](#setups-references-messages)
- [Status and events](#status-and-events)
- [Reading many values at once](#reading-many-values-at-once)

## Notation

- Upper-case letters are mandatory, lower-case letters optional: `HORizontal` may be sent as `HOR`, `HORI`, … `HORIZONTAL`.
- `<n>` stands for a number (channel 1 … 4, measurement slot 1 … 4, setup memory 1 … 10).
- **bool** values are written as `ON`/`OFF` and read as `1`/`0`.
- **NR3** numbers are floating point numbers like `1.0E-3`.
- Queries add `?`: `CH1:SCAle?`.

## IEEE-488.2 common commands

| Command | Description |
| --- | --- |
| `*IDN?` | identification: manufacturer, model, serial number, firmware and modules |
| `*RST` | reset the settings |
| `*CLS` | clear status registers and event queue |
| `*ESR?` | read and clear the standard event status register |
| `*OPC?` | returns `1` when all previous operations are complete (used to synchronise) |
| `*TST?` | self test, `0` = passed |
| `*LRN?` / `SET?` | complete setup as a command string |
| `*WAI` | wait until previous commands are complete |
| `HEADer OFF` | answers without headers (set by the application) |
| `VERBose ON` | answers with full keywords (set by the application) |

## Front panel actions

| Action | Command(s) |
| --- | --- |
| Run | `ACQuire:STOPAfter RUNSTop`, `ACQuire:STATE RUN` |
| Stop | `ACQuire:STATE STOP` |
| Single sequence | `ACQuire:STOPAfter SEQuence`, `ACQuire:STATE RUN` |
| Autoset | `AUTOSet EXECute`, then `*OPC?` |
| Force trigger | `TRIGger FORCe` |
| Trigger level to 50 % | `TRIGger:A SETLevel` |
| Default setup | `FACtory`, then `*OPC?` |

## Settings groups

### Channels (`<n>` = 1 … 4)

| Setting | Command | Type | Values |
| --- | --- | --- | --- |
| display | `SELect:CH<n>` | bool | `ON` / `OFF` (query: 1/0) |
| scale | `CH<n>:SCAle` | number | NR3 number |
| position | `CH<n>:POSition` | number | NR3 number |
| offset | `CH<n>:OFFSet` | number | NR3 number |
| coupling | `CH<n>:COUPling` | enum | `DC`, `AC`, `GND` |
| bandwidth | `CH<n>:BANdwidth` | enum | `FULl`, `TWEnty` |
| impedance | `CH<n>:IMPedance` | enum | `MEG`, `FIFty` |
| invert | `CH<n>:INVert` | bool | `ON` / `OFF` (query: 1/0) |
| probe | `CH<n>:PRObe` | number | NR3 number |

### Math

| Setting | Command | Type | Values |
| --- | --- | --- | --- |
| display | `SELect:MATH` | bool | `ON` / `OFF` (query: 1/0) |
| define | `MATH:DEFINE` | string | quoted string |

### Reference waveforms

| Setting | Command | Type | Values |
| --- | --- | --- | --- |
| ref1 | `SELect:REF1` | bool | `ON` / `OFF` (query: 1/0) |
| ref2 | `SELect:REF2` | bool | `ON` / `OFF` (query: 1/0) |
| ref3 | `SELect:REF3` | bool | `ON` / `OFF` (query: 1/0) |
| ref4 | `SELect:REF4` | bool | `ON` / `OFF` (query: 1/0) |

### Horizontal

| Setting | Command | Type | Values |
| --- | --- | --- | --- |
| scale | `HORizontal:MAIn:SCAle` | number | NR3 number |
| triggerPosition | `HORizontal:TRIGger:POSition` | number | NR3 number |
| recordLength | `HORizontal:RECOrdlength` | enum | `500`, `10000` |
| delayState | `HORizontal:DELay:STATe` | bool | `ON` / `OFF` (query: 1/0) |
| delayTime | `HORizontal:DELay:TIMe` | number | NR3 number |

### Trigger (common and edge)

| Setting | Command | Type | Values |
| --- | --- | --- | --- |
| mode | `TRIGger:A:MODe` | enum | `AUTO`, `NORMal` |
| type | `TRIGger:A:TYPe` | enum | `EDGe`, `PULse`, `VIDeo`, `LOGIc` |
| level | `TRIGger:A:LEVel` | number | NR3 number |
| holdoff | `TRIGger:A:HOLDoff:TIMe` | number | NR3 number |
| edgeSource | `TRIGger:A:EDGE:SOUrce` | enum | `CH1`, `CH2`, `CH3`, `CH4`, `LINE` |
| edgeSlope | `TRIGger:A:EDGE:SLOpe` | enum | `RISe`, `FALL` |
| edgeCoupling | `TRIGger:A:EDGE:COUPling` | enum | `DC`, `AC`, `HFRej`, `LFRej`, `NOISErej` |

### Video trigger

| Setting | Command | Type | Values |
| --- | --- | --- | --- |
| videoSource | `TRIGger:A:VIDeo:SOUrce` | enum | `CH1`, `CH2`, `CH3`, `CH4` |
| videoStandard | `TRIGger:A:VIDeo:STANdard` | enum | `NTSc`, `PAL`, `SECAM` |
| videoField | `TRIGger:A:VIDeo:FIELD` | enum | `ALLFields`, `ALLLines`, `ODD`, `EVEN` |

### Pulse trigger (TDS3TRG)

| Setting | Command | Type | Values |
| --- | --- | --- | --- |
| pulseSource | `TRIGger:A:PULse:SOUrce` | enum | `CH1`, `CH2`, `CH3`, `CH4` |
| pulseClass | `TRIGger:A:PULse:CLAss` | enum | `WIDth`, `RUNT`, `SLEWrate` |
| pulsePolarity | `TRIGger:A:PULse:WIDth:POLarity` | enum | `POSITIVe`, `NEGAtive` |
| pulseWhen | `TRIGger:A:PULse:WIDth:WHEN` | enum | `LESSthan`, `MOREthan`, `EQual`, `NOTEqual` |
| pulseWidth | `TRIGger:A:PULse:WIDth:WIDth` | number | NR3 number |

### Acquisition

| Setting | Command | Type | Values |
| --- | --- | --- | --- |
| running | `ACQuire:STATE` | bool | `RUN` / `STOP` (query: 1/0) |
| mode | `ACQuire:MODe` | enum | `SAMple`, `PEAKdetect`, `AVErage`, `ENVelope` |
| numAvg | `ACQuire:NUMAVg` | enum | `2`, `4`, `8`, `16`, `32`, `64`, `128`, `256`, `512` |
| numEnv | `ACQuire:NUMEnv` | enum | `1`, `2`, `4`, `8`, `16`, `32`, `64`, `128`, `256`, `512`, `1000`, `2000`, `INFInite` |
| stopAfter | `ACQuire:STOPAfter` | enum | `RUNSTop`, `SEQuence` |
| numAcq | `ACQuire:NUMACq` | number (query only) | NR3 number |

### Measurement slots (`<n>` = 1 … 4)

| Setting | Command | Type | Values |
| --- | --- | --- | --- |
| type | `MEASUrement:MEAS<n>:TYPe` | enum | `FREQuency`, `PERIod`, `PK2pk`, `AMPlitude`, `MEAN`, `CMEan`, `RMS`, `CRMs`, `MAXimum`, `MINImum`, `HIGH`, `LOW`, `RISe`, `FALL`, `PWIdth`, `NWIdth`, `PDUty`, `NDUty`, `POVershoot`, `NOVershoot`, `BURst`, `AREa`, `CARea`, `DELay`, `PHAse` |
| source | `MEASUrement:MEAS<n>:SOUrce1` | enum | `CH1`, `CH2`, `CH3`, `CH4`, `MATH`, `REF1`, `REF2`, `REF3`, `REF4` |
| source2 | `MEASUrement:MEAS<n>:SOUrce2` | enum | `CH1`, `CH2`, `CH3`, `CH4`, `MATH`, `REF1`, `REF2`, `REF3`, `REF4` |
| state | `MEASUrement:MEAS<n>:STATE` | bool | `ON` / `OFF` (query: 1/0) |

### Measurement values

| Setting | Command | Type | Values |
| --- | --- | --- | --- |
| value | `MEASUrement:MEAS<n>:VALue` | number (query only) | NR3 number |
| units | `MEASUrement:MEAS<n>:UNIts` | string (query only) | quoted string |

### Cursors

| Setting | Command | Type | Values |
| --- | --- | --- | --- |
| function | `CURSor:FUNCtion` | enum | `OFF`, `HBArs`, `VBArs` |
| source | `CURSor:SELect:SOUrce` | enum | `CH1`, `CH2`, `CH3`, `CH4`, `MATH`, `REF1`, `REF2`, `REF3`, `REF4` |
| hbar1 | `CURSor:HBArs:POSITION1` | number | NR3 number |
| hbar2 | `CURSor:HBArs:POSITION2` | number | NR3 number |
| vbar1 | `CURSor:VBArs:POSITION1` | number | NR3 number |
| vbar2 | `CURSor:VBArs:POSITION2` | number | NR3 number |
| vbarUnits | `CURSor:VBArs:UNIts` | enum | `SEConds`, `HERtz` |

### Cursor read-out

| Setting | Command | Type | Values |
| --- | --- | --- | --- |
| hDelta | `CURSor:HBArs:DELTa` | number (query only) | NR3 number |
| vDelta | `CURSor:VBArs:DELTa` | number (query only) | NR3 number |

### Display

| Setting | Command | Type | Values |
| --- | --- | --- | --- |
| graticule | `DISplay:GRAticule` | enum | `FULl`, `GRId`, `CROSSHair`, `FRAme` |
| dotsOnly | `DISplay:STYle:DOTsonly` | bool | `ON` / `OFF` (query: 1/0) |
| persistence | `DISplay:PERSistence` | enum | `OFF`, `0.5`, `1`, `2`, `5`, `10`, `INFInite` |
| backlight | `DISplay:INTENSITy:BACKLight` | enum | `LOW`, `MEDium`, `HIGH` |
| xyMode | `DISplay:XY` | enum | `OFF`, `TRIGger`, `GATEdxyz` |
| xyYChannel | `DISplay:XY:YCHannel` | enum | `CH2`, `CH3`, `CH4` |
| clock | `DISplay:CLOCk` | bool | `ON` / `OFF` (query: 1/0) |

### Hard copy

| Setting | Command | Type | Values |
| --- | --- | --- | --- |
| format | `HARDCopy:FORMat` | enum | `BMPColor`, `BMP`, `PNG`, `TIFf`, `PCXcolor`, `PCX`, `RLE`, `EPSColor`, `EPSMono`, `INTERLeaf` |
| layout | `HARDCopy:LAYout` | enum | `PORTRait`, `LANdscape` |
| inksaver | `HARDCopy:INKSaver` | bool | `ON` / `OFF` (query: 1/0) |
| port | `HARDCopy:PORT` | enum | `RS232`, `GPIb`, `CENtronics`, `FILE`, `ETHERnet` |

### RS-232

| Setting | Command | Type | Values |
| --- | --- | --- | --- |
| baud | `RS232:BAUd` | enum | `1200`, `2400`, `4800`, `9600`, `19200`, `38400` |
| hardFlagging | `RS232:HARDFlagging` | bool | `ON` / `OFF` (query: 1/0) |
| terminator | `RS232:TRANsmit:TERMinator` | enum | `LF`, `CR`, `CRLf`, `LFCr` |

### Date and time

| Setting | Command | Type | Values |
| --- | --- | --- | --- |
| date | `DATE` | string | quoted string |
| time | `TIME` | string | quoted string |

### Front panel lock

| Setting | Command | Type | Values |
| --- | --- | --- | --- |
| lock | `LOCk` | enum | `ALL`, `NONe` |

## Waveform transfer

| Command | Description |
| --- | --- |
| `DATa:SOUrce CH1\|…\|MATH\|REF1…4` | waveform to transfer |
| `DATa:ENCdg RIBinary\|RPBinary\|SRIbinary\|SRPbinary\|ASCIi` | encoding (the application uses `RIBinary` or `ASCIi`) |
| `DATa:WIDth 1\|2` | bytes per point |
| `DATa:STARt <n>`, `DATa:STOP <n>` | range of record points (1 … 10 000) |
| `WFMPre:XINcr?`, `XZEro?`, `PT_Off?`, `YMUlt?`, `YOFf?`, `YZEro?`, `NR_Pt?`, `XUNit?`, `YUNit?`, `WFId?` | scaling information (preamble), see [scaling](../13-waveform-data/README.md#how-the-scaling-works) |
| `WFMPre?` | complete preamble |
| `CURVe?` | the data: `#<x><len><data>` (binary) or comma-separated numbers (ASCII) |

## Hard copy transfer

| Command | Description |
| --- | --- |
| `HARDCopy:FORMat BMPColor\|BMP\|PNG\|TIFf\|PCXcolor\|PCX\|RLE\|EPSColor\|EPSMono\|INTERLeaf` | image format |
| `HARDCopy:LAYout PORTRait\|LANdscape` | orientation |
| `HARDCopy:INKSaver ON\|OFF` | white background |
| `HARDCopy:PORT RS232` | send the image over RS-232 |
| `HARDCopy STARt` | start the hard copy; the image follows as raw bytes |

## Setups, references, messages

| Command | Description |
| --- | --- |
| `SAVe:SETUp <n>` | save the current setup in memory 1 … 10 |
| `RECAll:SETUp <n>\|FACtory` | recall a setup memory or the factory setup |
| `SAVe:WAVEform <source>,REF<n>` | store a waveform in a reference memory |
| `MESSage:SHOW "<text>"`, `MESSage:STATE ON\|OFF` | text box on the screen |
| `MEASUrement:IMMed:TYPe`, `…:SOUrce1`, `…:SOUrce2`, `…:VALue?`, `…:UNIts?` | immediate measurement |

## Status and events

| Command | Description |
| --- | --- |
| `TRIGger:STATE?` | `TRIGGER`, `AUTO`, `READY`, `ARMED` or `SAVE` |
| `ACQuire:NUMACq?` | acquisitions since start |
| `ALLEv?` | all queued events as `code,"message"` pairs |
| `EVMsg?` / `EVENT?` | one event (code and message / code only) |
| `BUSY?` | `1` while an operation is running |
| RS-232 BREAK | device clear: clears the output queue, aborts operations |

## Reading many values at once

To keep the slow RS-232 line efficient, the application combines up to eight queries into one compound command and
splits the answer at the semicolons:

```text
→ TRIGger:STATE?;:ACQuire:STATE?;:ACQuire:NUMACq?;:ACQuire:MODe?;:ACQuire:STOPAfter?;:HORizontal:MAIn:SCAle?;…
← TRIGGER;1;284;SAMPLE;RUNSTOP;4.0E-4;…
```

If the answer does not have the expected number of parts (e.g. because one command is not supported by the firmware),
the values are queried one by one and the unsupported ones are marked in the user interface.

---

[← Simulator](../19-simulator/README.md) · [Documentation overview](../README.md) · [Next: Troubleshooting →](../21-troubleshooting/README.md)
