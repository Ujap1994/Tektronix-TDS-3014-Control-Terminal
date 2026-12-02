# 04 – Dashboard

[← Connection](../03-connection/README.md) · [Documentation overview](../README.md) · [Next: Live view →](../05-live-view/README.md)

The **Dashboard** shows the most important state of the oscilloscope at a glance and offers the front-panel buttons
you need most often.

![Dashboard](../screenshots/dashboard.png)

## Contents

- [Status tiles](#status-tiles)
- [Channel cards](#channel-cards)
- [Front panel buttons](#front-panel-buttons)
- [Automatic refresh](#automatic-refresh)
- [Quick buttons in the top bar](#quick-buttons-in-the-top-bar)

## Status tiles

| Tile | Shows | Example |
| --- | --- | --- |
| **Acquisition** | whether the scope acquires (green *Running*, red *Stopped*, *Single sequence*), the acquisition mode and the number of acquisitions since the last start | *Running – Sample · 284 acquisitions* |
| **Trigger** | the trigger state and the edge trigger settings (source, slope, level) | *Trig'd – CH1 · Rising · 0 V* |
| **Time base** | horizontal scale, record length and the resulting time window (10 divisions) | *400 µs/div – 10000 points · 4 ms window* |
| **Trigger mode** | Auto or Normal | *Auto* |

Trigger states:

| State | Meaning |
| --- | --- |
| *Trig'd* | the scope found a valid trigger event – the display is stable |
| *Auto (untriggered)* | no trigger event, the scope acquires anyway because the trigger mode is Auto (rolling display) |
| *Ready (waiting)* | trigger mode Normal, the scope waits for a trigger event |
| *Armed* | the scope is acquiring pre-trigger data |
| *Stopped* | acquisition is stopped, the last waveform is shown |

## Channel cards

One card per input channel (colours as on the scope: CH1 yellow, CH2 blue, CH3 magenta, CH4 green):

- **Switch** in the corner: shows or hides the channel on the scope (same as pressing the channel button).
- **Big number**: vertical scale in V/div.
- **Coupling**: DC, AC or GND.

Detailed channel settings are on the [Channels](../06-channels/README.md) page.

## Front panel buttons

| Button | Effect | Instrument commands |
| --- | --- | --- |
| **Run** | starts continuous acquisition | `ACQuire:STOPAfter RUNSTop`, `ACQuire:STATE RUN` |
| **Stop** | stops the acquisition | `ACQuire:STATE STOP` |
| **Single** | acquires one sequence and stops | `ACQuire:STOPAfter SEQuence`, `ACQuire:STATE RUN` |
| **Autoset** | lets the scope find suitable vertical, horizontal and trigger settings automatically | `AUTOSet EXECute` |
| **Force trigger** | forces one acquisition even without a trigger event | `TRIGger FORCe` |
| **Level to 50 %** | sets the trigger level to the middle of the trigger signal | `TRIGger:A SETLevel` |
| **Default setup** | resets the scope to the factory settings (asks for confirmation) | `FACtory` |

> Saved setups and reference waveforms are **not** affected by *Default setup*.

## Automatic refresh

While the dashboard is visible, it reads the status every two seconds. These background queries are combined into a
few compound commands to keep the RS-232 line free. Switch **Auto refresh** off if you want a completely quiet
interface (for example while observing the terminal), and use **Refresh** to update manually.

## Quick buttons in the top bar

The most important actions are also available on every page in the top bar:

| Icon | Action |
| --- | --- |
| ▶ | Run |
| ■ | Stop |
| ⏭ | Single sequence |
| ✨ | Autoset |
| 📷 | open the [Screenshot](../14-screenshots/README.md) page |
| 🌐 DE/EN | switch the language |
| ☀/🌙 | switch between dark and light theme |

---

[← Connection](../03-connection/README.md) · [Documentation overview](../README.md) · [Next: Live view →](../05-live-view/README.md)
