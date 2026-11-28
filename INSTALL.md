# Installing Bezel on your Samsung TV

You install Bezel **once from your Windows PC** (about 15 minutes). After that it
lives on the TV: it starts offline, and later updates install from the TV itself
(**Settings › Updates › Check for updates**).

Written for a Samsung S92D (2024 model, now on Tizen 9). Menu names can differ a
little between firmware versions; if a step looks different, take a photo and ask.

**You need:** the PC and the TV on the same network (not a guest network, no VPN
on the PC), and a free Samsung account (used once to create the certificate the
TV requires).

---

## 1. Turn on Developer Mode (on the TV)

1. Press **Home** and open **Apps**.
2. Type **1 2 3 4 5** with the remote. On the Samsung Smart Remote, press the
   **123** button first to show the on-screen number pad.
3. In the window that opens: **Developer Mode: On**.
4. **Host PC IP**: your PC's address. On the PC, open Command Prompt and type
   `ipconfig`; use the **IPv4 Address** line (for example `192.168.1.188`).
   Press **OK**.
5. Restart the TV fully: hold the remote's **power** button until the Samsung
   logo appears, or unplug the TV for 30 seconds. Standby is not a restart.

Samsung's guide: https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html

## 2. Get the installer and Bezel (on the PC)

1. **Apps2Samsung** (free, open source) installs apps on Samsung TVs and creates
   the Samsung certificate for you:
   https://github.com/Apps2Samsung/Apps2Samsung/releases/latest
   Download the file ending in `-win-x64.zip`, unzip it and run Apps2Samsung.
   Windows may say "Windows protected your PC" because the app is not signed:
   **More info › Run anyway**.
2. **Bezel**: download `bezel.wgt` from
   https://github.com/hichamAbd/Bezel/releases/latest
   (Claude may also have left you a personal copy with your name and birth month
   built in; use that one if you have it.)

## 3. Install Bezel

1. In Apps2Samsung, pick your TV. If it isn't listed, use **Add TV by IP…** in
   the **⋯** menu on the Install tab.
2. On the **Install** tab, choose **Install a file…**, select `bezel.wgt`, and
   press **Install**.
3. The first time, a Samsung sign-in page opens in your browser. Sign in there:
   your password is typed on Samsung's own page. This creates the certificate
   your TV needs; Apps2Samsung reuses it for every later install.
4. **Bezel** appears in the TV's **Apps**. Open it.
5. Close Apps2Samsung when done (while open, it checks its own catalogue online).

## 4. Make Bezel your start screen

On the TV: **Settings › All Settings › General & Privacy › Start Screen Option**

- **Start with Smart Hub Home**: Off
- **Autorun Last App**: On. The TV now powers on into the last app you used;
  finish on Bezel and it greets you at switch-on.
- **Autorun Samsung TV Plus**: Off (if listed)

The remote's **Home** button still opens Samsung's home. Move Bezel to the first
place in its app row so it is one press away: on Samsung Home, highlight Bezel,
press **Down** (or hold **OK**) and choose **Move**.
A background helper that brings you straight back to Bezel after Home is planned
as a later, separate step.

## 5. First run

- Your HDMI devices appear with their pictures (the TV usually recognises them by
  name). If one is wrong: hold **OK** on it, then **Change picture**.
- Pin your apps: open **All apps**, hold **OK** on an app, choose **Pin to home**.
- If something does not work: **Settings (gear, top right) › Advanced › TV check**.
  Take a photo of that screen and share it in a new Claude session.
- Optional: turn Developer Mode **off** again (Apps › 1 2 3 4 5 › Off). Bezel
  stays installed and its updates still work; you only need Developer Mode to
  install from the PC again.

Remote shortcuts on the home screen: number keys **1–4** jump to HDMI 1–4;
colour keys **red** Samsung Home, **green** All apps, **yellow** TV settings,
**blue** Bezel settings.

## 6. Updates

**Settings › Updates › Check for updates.** Bezel only contacts GitHub when you
press this. A new version downloads, is checked file by file, and Bezel restarts
on it. If it ever fails to start, Bezel goes back to the installed version by
itself (or press **Back** three times while Bezel starts).

A rare update that needs new TV permissions says so; install it like section 3
with the new `bezel.wgt`. Your settings are kept.

## 7. Removing Bezel

1. Switch the Start Screen Option settings back (section 4).
2. TV: **Apps › Settings** (gear) › select **Bezel** › **Delete**, or in
   Apps2Samsung: **On the TV › Uninstall**.

## Troubleshooting

- **Apps2Samsung can't see the TV**: same network? Host PC IP correct? TV fully
  restarted after changing it? A guest network or a VPN on the PC often blocks it.
- **"Could not read a valid TV DUID"**: check Host PC IP, restart the TV fully,
  update Apps2Samsung.
- **"Author certificate not match"**: an older Bezel signed with another
  certificate is installed. Delete it on the TV first (its settings go with it).
- **An input opens but the TV doesn't switch**: open **TV check** and share a
  photo; the TV's viewer app ID may differ on your firmware.
