# Bezel — Tizen wrapper (`.wgt`)

This folder is the **installable** part of Bezel. Because Bezel is a *hosted* app,
the wrapper is tiny — just `config.xml` (which points at the GitHub Pages site)
and `icon.png`. The actual UI lives in the repo root and is served from Pages, so
updates don't need a reinstall.

## Build the `.wgt`

A `.wgt` is just a zip of these files with `config.xml` at the root.

```bash
cd tizen
zip -X ../bezel.wgt config.xml icon.png
```

A prebuilt `bezel.wgt` is also attached to the repo's **Releases**.

## Sign + install

The TV only accepts apps signed with a Samsung certificate tied to your TV's
account. You don't do this by hand — a tool does it at install time:

- **Apps2Samsung** (easiest, Windows): https://github.com/Apps2Samsung/Apps2Samsung
  — finds the TV, makes the certificate from a Samsung account sign-in, signs and
  installs `bezel.wgt`.
- **Tizen Studio** (official): create a Samsung certificate in *Certificate
  Manager*, then `tizen package -t wgt -s <profile>` and `tizen install`.

Full walkthrough: [../INSTALL.md](../INSTALL.md).

## Privileges (in `config.xml`)

| Privilege | Why |
|---|---|
| `internet` | load the hosted UI + update check |
| `application.launch`, `application.info` | list & open your TV apps |
| `tv.window`, `tv.audio` | show an HDMI input full screen |
| `tv.inputdevice` | receive remote-control keys |

## Bundled (fully offline) variant

The default wrapper needs **one online launch** before it can run offline (the
hosted UI caches itself on first load). If you'd rather have the UI baked into the
`.wgt` — offline from the very first second, but every update then needs a PC
reinstall — change `config.xml`:

1. Set `<content src="index.html"/>` (local).
2. Copy the repo's `index.html`, `css/`, `js/`, `icons/`, `manifest.webmanifest`,
   `sw.js`, `version.json` into this folder before zipping.
3. Remove the `internet` privilege if you also drop the update check.

We chose the hosted model so updates are one-click. Switch only if offline-on-
first-boot matters more than easy updates.
