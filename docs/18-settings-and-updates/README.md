# 18 – Settings & updates

[← System](../17-system/README.md) · [Documentation overview](../README.md) · [Next: Simulator →](../19-simulator/README.md)

The **Settings** page contains the options of the application itself (not of the oscilloscope): language, theme,
safety prompts, the update notifier and information about the program.

![Settings](../screenshots/settings.png)

## Contents

- [Language](#language)
- [Theme](#theme)
- [Safety prompts](#safety-prompts)
- [Update notifier](#update-notifier)
- [About](#about)
- [Where are the settings stored?](#where-are-the-settings-stored)

## Language

The user interface is available in **English** and **German**:

| Setting | Behaviour |
| --- | --- |
| *Automatic (system language)* | German on German systems, English on all others (default) |
| Deutsch | always German |
| English | always English |

The **🌐 DE/EN** button in the top bar switches the language instantly on every page.

| English | Deutsch |
| --- | --- |
| ![English](../screenshots/live-view.png) | ![Deutsch](../screenshots/live-view-de.png) |

## Theme

Choose between a **dark** (default, easy on the eyes in the lab) and a **light** theme – also with the ☀/🌙 button in the
top bar.

![Light theme](../screenshots/dashboard-light.png)

## Safety prompts

With **Confirm actions that change many settings** switched on (default), the application asks before
*Default setup*, *Reset*, recalling or overwriting setups, loading setup files and changing the baud rate of the
instrument.

## Update notifier

The application can check GitHub for a newer version.

| Setting | Description |
| --- | --- |
| **Check for updates automatically** | checks a few seconds after start-up (default: on) |
| **Check now** | checks immediately and shows the result |
| **Skipped version** | the version you chose to skip; **Reset** shows it again |
| **All releases** | opens the release page on GitHub |

When a newer version exists, the **update dialog** appears:

![Update dialog](../screenshots/update-dialog.png)

- The dialog shows the installed and the available version.
- **Changes since your version** lists the release notes of **every** release between your version and the newest one,
  newest first.
- The name of the installer that fits your system is shown below (e.g. the `.dmg` for Apple Silicon).

| Button | Effect |
| --- | --- |
| **Cancel** | closes the dialog; you will be asked again at the next start |
| **Download update** | opens the release page of the new version in your browser – download the installer for your system and install it over the old version (your settings are kept) |
| **Skip this version** | does not show this version again. A later, even newer version is offered again. |

**Privacy:** the update check is a single anonymous request to the public GitHub API
(`https://api.github.com/repos/Ujap1994/Tektronix-TDS-3014-Control-Terminal/releases`). No personal data, no usage
statistics and no device information are transmitted. Switch the automatic check off if you do not want any network
access.

## About

Shows the version of the application, the versions of Electron, Chromium and Node.js, the platform and the license, plus
links to the documentation, the GitHub repository and the issue tracker.

## Where are the settings stored?

All settings (connection parameters, language, theme, terminal history and script, export folder, …) are stored in a
`settings.json` file in the user profile:

| System | Folder |
| --- | --- |
| Windows | `%APPDATA%\TDS3014 Control Terminal\` |
| macOS | `~/Library/Application Support/TDS3014 Control Terminal/` |
| Linux | `~/.config/TDS3014 Control Terminal/` |

Delete the file to reset the application to its defaults.

---

[← System](../17-system/README.md) · [Documentation overview](../README.md) · [Next: Simulator →](../19-simulator/README.md)
