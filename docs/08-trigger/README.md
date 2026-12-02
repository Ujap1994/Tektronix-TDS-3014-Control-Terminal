# 08 – Trigger

[← Horizontal](../07-horizontal/README.md) · [Documentation overview](../README.md) · [Next: Acquisition →](../09-acquisition/README.md)

The trigger decides **when** the oscilloscope records a waveform. A correctly set trigger produces a stable picture.
The **Trigger** page sets the trigger type, mode, source, slope, level, holdoff and coupling and shows the trigger state
live.

![Trigger](../screenshots/trigger.png)

## Contents

- [Common settings](#common-settings)
- [Trigger state](#trigger-state)
- [Edge trigger](#edge-trigger)
- [Video trigger](#video-trigger)
- [Pulse trigger](#pulse-trigger)
- [Logic trigger](#logic-trigger)
- [Buttons](#buttons)
- [Tips](#tips)

## Common settings

| Field | Options | Command |
| --- | --- | --- |
| **Type** | Edge, Pulse, Video, Logic | `TRIGger:A:TYPe EDGe\|PULse\|VIDeo\|LOGIc` |
| **Mode** | Auto, Normal | `TRIGger:A:MODe AUTO\|NORMal` |
| **Level** | voltage | `TRIGger:A:LEVel <V>` |
| **Holdoff** | 250.8 ns … 10 s | `TRIGger:A:HOLDoff:TIMe <s>` |

**Auto** acquires even if no trigger event occurs (the picture "runs through"); use it to find a signal.
**Normal** only acquires on a valid trigger event – the screen freezes when the signal disappears; use it for rare or
single events.

**Holdoff** is the time after a trigger during which new trigger events are ignored. It stabilises the display of
complex signals such as bursts or digital words.

## Trigger state

The chip in the card header shows the trigger state, read every 1.5 s:

| Display | Meaning |
| --- | --- |
| 🟢 *Trig'd* | the trigger works – stable picture |
| ⚪ *Auto (untriggered)* | no trigger event, auto mode is acquiring anyway → check source and level |
| 🟡 *Ready (waiting)* | normal mode, waiting for a trigger event |
| ⚪ *Stopped* | acquisition stopped |

## Edge trigger

The standard trigger: fires when the signal crosses the level in the selected direction.

| Field | Options | Command |
| --- | --- | --- |
| **Source** | CH1 … CH4, AC line | `TRIGger:A:EDGE:SOUrce` |
| **Slope** | rising, falling | `TRIGger:A:EDGE:SLOpe RISe\|FALL` |
| **Coupling** | DC, AC, HF reject, LF reject, noise reject | `TRIGger:A:EDGE:COUPling` |

| Coupling | Effect |
| --- | --- |
| DC | all frequency components |
| AC | DC blocked |
| HF reject | attenuates components above about 30 kHz – triggers on the slow part of noisy signals |
| LF reject | attenuates components below about 80 kHz – triggers on fast edges riding on mains hum |
| Noise reject | larger hysteresis – less false triggering on noisy signals |

> The four-channel TDS 3014 has **no external trigger input** (EXT is only available on the two-channel models).
> **AC line** triggers synchronously with the mains frequency – useful for power electronics.

## Video trigger

Triggers on the synchronisation pulses of analogue video signals:

| Field | Options | Command |
| --- | --- | --- |
| Source | CH1 … CH4 | `TRIGger:A:VIDeo:SOUrce` |
| Standard | NTSC, PAL, SECAM | `TRIGger:A:VIDeo:STANdard` |
| Trigger on | all fields, all lines, odd fields, even fields | `TRIGger:A:VIDeo:FIELD` |

Extended video functions (line number selection, HDTV) require the **TDS3VID** application module and can be used via
the [SCPI terminal](../16-scpi-terminal/README.md).

## Pulse trigger

Triggers on pulses of a certain width – ideal for glitches or too short/too long pulses. Requires the
**TDS3TRG** advanced trigger module.

| Field | Options | Command |
| --- | --- | --- |
| Source | CH1 … CH4 | `TRIGger:A:PULse:SOUrce` |
| Class | width, runt, slew rate | `TRIGger:A:PULse:CLAss` |
| Polarity | positive, negative | `TRIGger:A:PULse:WIDth:POLarity` |
| Condition | less than, more than, equal, not equal | `TRIGger:A:PULse:WIDth:WHEN` |
| Width | time | `TRIGger:A:PULse:WIDth:WIDth` |

Example: *positive pulses shorter than 100 ns* finds glitches in a 1 µs pulse train.

## Logic trigger

The logic trigger (pattern and state trigger across several channels) also needs the **TDS3TRG** module. Because of the
many parameters it is configured in the [SCPI terminal](../16-scpi-terminal/README.md), e.g.:

```text
TRIGger:A:TYPe LOGIc
TRIGger:A:LOGIc:CLAss PATtern
```

Refer to the TDS3000 programmer manual for all logic trigger commands.

## Buttons

| Button | Effect |
| --- | --- |
| **Level to 50 %** | sets the level to the middle between minimum and maximum of the trigger signal (`TRIGger:A SETLevel`) |
| **Force trigger** | forces a single acquisition (`TRIGger FORCe`) |

## Tips

- The trigger level marker ◀ on the right edge of the [live view](../05-live-view/README.md) shows where the level is.
- No stable picture? Press **Level to 50 %**, check the source and use **DC** coupling first.
- Noisy signal? Try **HF reject** or **noise reject** coupling and increase the holdoff.

---

[← Horizontal](../07-horizontal/README.md) · [Documentation overview](../README.md) · [Next: Acquisition →](../09-acquisition/README.md)
