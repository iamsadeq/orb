<div align="center">

<img src="src-tauri/icons/icon.svg" alt="" width="96">

# Orb

**Your whole day, on your desktop.**

A free app for Windows 10 and 11. It asks for your three most important things in the morning,
keeps them on your desktop, and shows you in the evening where the day went.

[**Download for Windows**](https://github.com/iamsadeq/orb/releases/latest/download/Orb-setup.exe) ·
[Try it in the browser](https://iamsadeq.dev/orb#try) ·
[iamsadeq.dev/orb](https://iamsadeq.dev/orb)

</div>

![The Today page of Orb: three signals, tasks, the calendar and habits](.github/media/today.png)

## What it does

- **Signals.** Up to three things that matter today (you can change the number). Orb asks once, when you first use the computer.
- **Widget.** The day stays on the desktop, floats above other windows, or waits as a thin strip at the edge of the screen.
- **Tasks.** Today, this week and later, with the time each one needs. Any task can become a signal.
- **Focus.** A full-screen timer for one signal, or a small one in the corner.
- **Habits.** One click a day, a streak, and the whole year at a glance.
- **Calendar.** Gregorian, Persian and Hijri dates, special days, your own plans and reminders.
- **Screen time.** Which apps you used and for how long, in five groups.
- **End of the day.** Decide what is done and what moves to tomorrow. Orb can then shut the computer down. It never forces a program to close.

In English, Turkish, Arabic and Persian. Light and dark.

## Your data stays on your computer

Orb makes no internet requests. There is no account, no cloud and no tracking.

For screen time it saves the name of the app, its path and the minutes. It never saves window titles, web addresses, screenshots or keys.

Everything is in one SQLite file in `%APPDATA%\local.sinyal`, with a daily backup next to it.

## Install

1. Download [`Orb-setup.exe`](https://github.com/iamsadeq/orb/releases/latest/download/Orb-setup.exe) (about 3 MB) and open it.
2. Windows may say that it protected your PC, because the installer is not signed with a paid certificate. Choose **More info**, then **Run anyway**.
3. Orb starts and asks for your language, your theme and your name.

Orb starts with Windows. You can turn that off in Settings. To update, run the new installer over the old one.

## Build it yourself

You need [Node.js](https://nodejs.org) 22 or newer, [Rust](https://rustup.rs) and the [Tauri requirements for Windows](https://v2.tauri.app/start/prerequisites/).

```powershell
npm ci
npm run dev              # the app, with its own test data
npm test                 # the Rust tests
npm run build:installer  # Orb-setup.exe
npm run build:demo       # the demo on iamsadeq.dev/orb
```

Orb is made with [Tauri](https://tauri.app), Rust, React and SQLite. `src-tauri/src/modules` and `src/modules` hold one folder for each part of the app. `SPEC.md` and `CLAUDE.md` are the working notes, in Turkish.

Releases are built by GitHub: a version tag starts the [release workflow](.github/workflows/release.yml), which also installs, starts and removes Orb on a clean Windows before it publishes anything.

## Thanks

Icons by [Phosphor](https://phosphoricons.com) (MIT). Type: [Rethink Sans](https://fonts.google.com/specimen/Rethink+Sans) and [JetBrains Mono](https://www.jetbrains.com/lp/mono/) (OFL).

Made by [Sadeq](https://iamsadeq.dev).
