# Bezel

A fast, private, offline launcher for Samsung Tizen TVs — inputs, apps and
settings on one calm **instrument-style** home screen, with themes that shift
quietly through the seasons.

**Live:** https://hichamabd.github.io/Bezel/

![Bezel home](icons/bezel-512.png)

## What it does

- **Inputs** — your HDMI sources (Xbox, Switch 2, Shield, PS5, …) as big picture
  tiles you pick with the remote. Choosing one switches the TV to it. Each device
  has its own studio-style picture, and the highlighted one fades into the whole
  background. Pick which device sits on which port in Settings.
- **Apps** — your installed TV apps, auto-detected.
- **Settings** — one tap to the TV's own settings.
- **Tizen Home** — a small, deliberate button back to Samsung's hub.
- **Ambient background** that follows whatever tile you're on.
- **Calendar themes** — subtle accent/background shifts for the seasons, New
  Year, and your August birthday. The accent is also a plain setting.
- **No tracking** — nothing is collected, no accounts, no outside servers
  (the only network call is the update check you press, against this repo).
- **Offline** — works with no internet once it has loaded.
- **Update check** — pulls new builds from this GitHub with no PC reinstall.

## Try it now (no install)

Open **https://hichamabd.github.io/Bezel/** in your TV's web browser to see the
full UI, themes and settings. (Switching inputs and launching apps only work in
the installed app — see below — because only an installed Tizen app may use
those TV controls.)

## Install as a real launcher

See **[INSTALL.md](INSTALL.md)** — install once from a Windows PC, then it runs
on the TV by itself and can take over the Home button (no root, reversible).

## Privacy & what needs root

See **[PRIVACY.md](PRIVACY.md)** — the no-root privacy checklist Bezel guides you
through, and the short list of things that can only be switched off by rooting.

## How it's built

Plain HTML/CSS/JS, no build step — the repo is exactly what runs.

```
index.html            the launcher screen
css/bezel.css         the Instrument design system (all colours are tokens)
js/app.js             rendering, actions, settings
js/capabilities.js    the seam: Tizen APIs now, root-ready stubs for later
js/themes.js          the calendar theme engine
js/nav.js             remote-control spatial navigation
js/storage.js         local, on-device settings (+ export/import)
js/update.js          GitHub update check
sw.js                 offline cache
img/devices/          the device pictures (+ soft background versions)
tools/render/         the 3D renderer that makes those pictures
tizen/                the installable .wgt wrapper (config + icon)
```

The device pictures are original renders of generic device shapes, made by a
small ray-marching renderer in `tools/render/` — no product photos, no logos.

The **capabilities layer** is the important part: every privileged action
(switch input, launch app, list apps) goes through `js/capabilities.js`, which
tries a *root* backend, then the *Tizen* Web APIs, then a *mock* so the UI runs
in any browser. Rooting the TV later = fill in the root backend; nothing else
changes.

## Your data

Everything you set stays in the TV's own browser storage, namespaced `bezel.*`.
A TV can clear that, so **Settings › Data › Export** saves a backup you can
re-import.
