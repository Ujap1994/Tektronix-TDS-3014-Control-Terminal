# 06 – Channels

[← Live view](../05-live-view/README.md) · [Documentation overview](../README.md) · [Next: Horizontal →](../07-horizontal/README.md)

The **Channels** page contains the vertical settings of the four inputs CH1–CH4, the math waveform and the four
reference memories. Every change is sent to the oscilloscope immediately; **Read from instrument** updates the page
with the current values of the scope (for example after you changed something at the instrument itself).

![Channels](../screenshots/channels.png)

## Contents

- [Channel settings](#channel-settings)
- [Scale, position and offset explained](#scale-position-and-offset-explained)
- [Coupling](#coupling)
- [Bandwidth limit](#bandwidth-limit)
- [Termination (input impedance)](#termination-input-impedance)
- [Probe attenuation](#probe-attenuation)
- [Math waveform](#math-waveform)
- [Reference waveforms](#reference-waveforms)
- [Unsupported settings](#unsupported-settings)

## Channel settings

Each channel card has the colour of the channel on the scope screen:

| Field | Range / options | Command |
| --- | --- | --- |
| **Display** | on / off | `SELect:CH<x> ON\|OFF` |
| **Scale** | 1 mV/div … 10 V/div (1-2-5 steps) | `CH<x>:SCAle <volts>` |
| **Position** | −5 … +5 divisions | `CH<x>:POSition <div>` |
| **Offset** | depends on the scale (see below) | `CH<x>:OFFSet <volts>` |
| **Coupling** | DC, AC, GND | `CH<x>:COUPling DC\|AC\|GND` |
| **Bandwidth** | Full (100 MHz), 20 MHz | `CH<x>:BANdwidth FULl\|TWEnty` |
| **Termination** | 1 MΩ, 50 Ω | `CH<x>:IMPedance MEG\|FIFty` |
| **Invert** | on / off | `CH<x>:INVert ON\|OFF` |
| **Probe** | 1×, 10×, 20×, 50×, 100×, 1000× | `CH<x>:PRObe <factor>` |

Values are entered with SI prefixes: `250m` = 0.25, `2u` = 2 µ, `-1.5` = −1.5. Press **Enter** or leave the field
to send the value.

## Scale, position and offset explained

The screen has **8 vertical divisions**. The voltage at the probe tip is converted into a screen position like this:

```text
divisions on screen = (voltage − offset) / scale + position
```

- **Scale** (V/div) determines how many volts one division represents. With 1 V/div the screen shows 8 V
  from top to bottom.
- **Position** moves the trace on the screen (in divisions) without changing the measured voltage. The ground
  marker on the left edge moves with it.
- **Offset** subtracts a DC voltage *before* the signal is scaled. Use it to look at small ripple on a large DC
  voltage: e.g. 12 V supply, offset 12 V, scale 10 mV/div.

Offset range of the TDS 3014 (from the specifications):

| Scale | Offset range |
| --- | --- |
| 1 mV/div … 9.95 mV/div | ±100 mV |
| 10 mV/div … 99.5 mV/div | ±1 V |
| 100 mV/div … 995 mV/div | ±10 V |
| 1 V/div … 10 V/div | ±100 V |

> Signals beyond about ±5 divisions from the centre are **clipped** by the digitiser. Measurements on clipped
> signals are wrong – use a larger scale or [Autoset](../04-dashboard/README.md#front-panel-buttons).

## Coupling

| Coupling | Effect | Typical use |
| --- | --- | --- |
| **DC** | the complete signal including its DC component is shown | most measurements, logic signals |
| **AC** | the DC component is blocked (high-pass, about 7 Hz at 1 MΩ) | ripple on supply voltages, audio |
| **GND** | the input is disconnected internally; the trace shows 0 V | find the ground reference |

## Bandwidth limit

**20 MHz** activates a low-pass filter that removes high-frequency noise – useful for power supplies and slow signals.
**Full** uses the complete 100 MHz bandwidth of the TDS 3014. (The 150 MHz limit of the faster TDS3000 models is not
available on the TDS 3014.)

## Termination (input impedance)

| Termination | Use |
| --- | --- |
| **1 MΩ** | standard for passive probes and most signals |
| **50 Ω** | for 50 Ω sources and coaxial cables (signal generators, RF). Maximum scale 1 V/div. |

> ⚠️ **The 50 Ω input is limited to 5 V RMS.** Higher voltages can damage the input. The scope switches back to 1 MΩ
> automatically when an overload is detected.

## Probe attenuation

The probe factor tells the scope by how much the probe divides the signal so that all values are shown at the probe
tip. A 10× probe divides by 10 – the scope multiplies by 10 again. Probes with **TekProbe interface** (e.g. P3010,
P6139A) set the factor automatically.

## Math waveform

| Field | Description |
| --- | --- |
| **Display** | shows the math waveform (red) |
| **Expression** | `CH1+CH2`, `CH1-CH2`, `CH1*CH2`, `CH3+CH4`, `CH3-CH4`, `CH3*CH4`, `FFT(CH1)`, `FFT(CH2)` |

`CH1-CH2` is very useful for a *differential measurement* with two normal probes (both ground clips to ground).
FFT requires the **TDS3FFT** application module. Other expressions can be set in the
[SCPI terminal](../16-scpi-terminal/README.md), e.g. `MATH:DEFINE "CH2-CH4"`.

## Reference waveforms

The TDS 3014 has four reference memories **REF1 … REF4**. They keep a waveform even after switching off.

- The switches **REF1 … REF4** show or hide the stored waveforms.
- **Save** (source → REF) copies the current waveform of a channel into a reference memory
  (`SAVe:WAVEform CH1,REF1`). A typical use is a "golden" reference to which the live signal is compared.

Reference waveforms can be transferred to the PC on the [Waveform data](../13-waveform-data/README.md) page.

## Unsupported settings

If the instrument does not know a command (other firmware version, missing option module), the application marks the
affected field with ⚠ and shows the tooltip *"This setting is not supported by the instrument"*. All other fields keep
working.

---

[← Live view](../05-live-view/README.md) · [Documentation overview](../README.md) · [Next: Horizontal →](../07-horizontal/README.md)
