# Bezel: the TV package (`.wgt`)

`config.xml` here describes the installable package. Bezel is a **packaged** app:
the whole screen is inside the `.wgt`, so it starts offline and may use the TV's
APIs (a "hosted" app that loads a website gets none on Samsung TVs).

## Build

```bash
python tools/build_wgt.py                    # public build -> dist/bezel.wgt
python tools/build_wgt.py --personal tizen/personal.js --out dist/bezel-tv.wgt
```

The GitHub workflow builds the public one and attaches it to the **launcher**
release: https://github.com/hichamAbd/Bezel/releases/latest

`tizen/personal.js` (never committed) adds a name and birth month to the copy
for one TV:

```js
window.BEZEL_PERSONAL = { "name": "Your name", "birthMonth": 8 };
```

## Sign and install

The package is not signed. Apps2Samsung (Install tab › **Install a file…**) signs
it with your Samsung certificate and installs it. Full steps: [../INSTALL.md](../INSTALL.md).

## Privileges

| Privilege | Why |
|---|---|
| `internet` | "Check for updates", limited by `<access>` to hichamabd.github.io |
| `application.launch` | open apps, Samsung Home, TV Settings, the TV's input viewer |
| `application.info` | list installed apps |
| `tv.window` | choose the HDMI source handed to the TV viewer |
| `tv.inputdevice` | colour and number keys |

Changing this file needs a reinstall from the PC: raise `version` here and
`BASE_VERSION` in `js/boot.js` together, and `minBase` in `js/manifest.js`.
