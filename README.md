# Bezel

A private, offline home screen for Samsung TVs: your HDMI devices, your apps and
the TV's settings in one calm, cinematic screen.

**Preview:** https://hichamabd.github.io/Bezel/ (a web demo with sample devices
and apps; arrow keys, Enter and Esc work like the remote)

## What it does

- **Inputs**: every HDMI device as a picture tile, recognised from the name the
  TV detects (Xbox, PlayStation, Switch, Shield…). OK switches the TV to it for
  real, like the Source menu, so Game Mode, HDR and the TV remote's control of the
  device keep working. Empty ports are hidden; tiles update when a device turns on.
- **Apps**: only the apps you pin, with the TV's own icons. **All apps** holds the
  rest; hold OK to pin or hide.
- **Gallery look**: the highlighted tile fills the screen with its picture and
  colour, its name in large type.
- **Calendar**: quiet colour shifts for the seasons and solstices, Christmas to
  Reyes, engineer days (Pi Day, Ada Lovelace Day, Programmers' Day) and your
  birth month.
- **Samsung Home** and **TV settings** one press away.
- **OLED care**: dims to a drifting clock after 10 minutes.
- **Updates on the TV**, only when you press Check, with automatic rollback.
- **Privacy**: no tracking, no accounts; see [PRIVACY.md](PRIVACY.md), which also
  lists what to switch off on the TV.

## Install

[INSTALL.md](INSTALL.md): once, from a Windows PC, with Apps2Samsung.

## Your data

Settings stay on the TV (browser storage, keys starting with `bezel.`). Nothing
is sent anywhere. If the TV clears them, Bezel starts with defaults and you pin
your apps again.

## How it's built

Plain HTML, CSS and JavaScript, no build step: the repo is exactly what runs.

```
index.html            the page (loads the loader)
js/boot.js            loader: built-in screen or a downloaded update, with rollback
js/manifest.js        version and the list of screen files
js/caps.js            the only file that talks to the TV (root → Tizen → demo)
js/home.js            home screen;  js/apps.js  All apps;  js/settings.js  Settings
js/nav.js             remote-control navigation;  js/updater.js  updates
js/themes.js          calendar themes;  js/store.js  settings;  js/idle.js  dimming
css/                  Gallery design;  fonts/  IBM Plex (OFL)
img/devices/          original device renders (tools/render makes them)
tizen/config.xml      the TV package description
tools/                build_wgt.py, release.py, a fake TV for testing
```
