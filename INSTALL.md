# Installing Bezel on your Samsung TV

You install Bezel **once from a Windows PC**. After that it lives on the TV and
needs no PC again — even updates come straight from GitHub.

Your TV: **Samsung S92D (2025, Tizen 9)**. Everything below is no-root and
reversible.

> First time through, some menu names vary by firmware. If a step looks
> different on your TV, stop and tell me what you see — I'll adjust.

---

## Part 1 — Turn on Developer Mode (on the TV)

1. Open **Apps** on the TV.
2. Type **12345** on the remote. A small *Developer Mode* box appears.
3. Turn **Developer mode ON**.
4. For **Host PC IP**, enter your **Windows PC's local IP** (on the PC: open
   Command Prompt, type `ipconfig`, use the *IPv4 Address*, e.g. `192.168.1.23`).
5. Restart the TV (or unplug 30 seconds).

Guide with pictures: https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html

The PC and TV must be on the **same Wi-Fi / network**.

---

## Part 2 — Put Bezel on the TV

Bezel is a tiny "hosted" app: the installed file just points at your GitHub
page, so the download is tiny and updates don't need reinstalling.

Download **`bezel.wgt`** — either from the
[Releases page](https://github.com/hichamAbd/Bezel/releases/latest), or directly:
**https://github.com/hichamAbd/Bezel/raw/gh-pages/bezel.wgt**

### Easiest: Apps2Samsung (recommended)

A free, open-source installer that handles the Samsung certificate for you.

1. Download it (Windows): https://github.com/Apps2Samsung/Apps2Samsung/releases
2. Run it. It finds your TV on the network automatically.
3. When asked, **sign in once with a free Samsung account** — this creates the
   certificate your TV needs to accept the app. (2024/2025 TVs require this; the
   tool does it for you.)
4. Choose **install a custom `.wgt`** and pick `bezel.wgt`.
5. Done — **Bezel** appears in your TV's Apps list.

### Official alternative: Tizen Studio

If you'd rather use Samsung's own tool: install
[Tizen Studio](https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/installing-tv-sdk.html),
create a Samsung certificate in *Certificate Manager*, then from the `tizen/`
folder run `tizen package -t wgt` and `tizen install`. (Heavier, but fully
supported.)

---

## Part 3 — Make Bezel your start screen

Two ways. Do **A first** — it's safe and needs no tools. Add **B** later if you
want the Home *button* itself to open Bezel.

### A. Start on Bezel at power-on (safe, reversible, recommended)

1. On the TV: **Settings › General & Privacy › Start Screen Option**.
2. Turn **"Start with Smart Hub Home" OFF**.
3. Turn **"Autorun Last App" ON**.

Now the TV powers on into the last app you used. Keep Bezel as your last app and
it greets you at switch-on. To undo: switch these back.

Reference: https://www.samsung.com/sg/support/tv-audio-video/enable-or-disable-the-start-screen-option-on-your-2025-samsung-smart-tv/

### B. Home *button* → Bezel (advanced, still no root, reversible)

This rebinds the remote's **Home** button to open Bezel instead of Samsung's
hub. The cleanest no-root way is the open-source **AeroTizen** CLI (MIT), which
backs up your current Home setting, then points Home at any installed app.

1. Download the `aerotizen` CLI: https://github.com/helalaou/AeroTizen
2. **Back up first:** `./aerotizen --tv <TV_IP> home backup` — keep the folder.
3. Point Home at Bezel, then power-cycle the TV and test the Home button.
4. **To undo:** restore from the backup *before* you ever uninstall Bezel.

> Why a separate tool: Samsung doesn't offer a "set default launcher" switch, so
> this edits the setting that the Home button reads. It's reversible, but do the
> backup step. Full background:
> https://github.com/helalaou/AeroTizen/wiki

Inside Bezel, the small **Tizen Home** button (bottom-left) always takes you
back to Samsung's hub.

---

## Part 4 — Updating (no PC)

Press **Check Updates** on Bezel (bottom-right). When I ship a new build to
GitHub, your TV picks it up — no reinstall. Bezel keeps working offline in
between.

---

## Part 5 — Removing Bezel

1. If you did Part 3B, **restore the Home backup first** (`aerotizen ... home
   restore`), or the Home button could point at a missing app.
2. If you did Part 3A, switch those two settings back.
3. Remove the app: TV **Apps › (hold Bezel) › Delete**, or uninstall via
   Apps2Samsung / Tizen Studio.

---

## Troubleshooting

- **Installer can't see the TV** — same network? Developer Mode on with your PC's
  IP? TV restarted after enabling it?
- **"Invalid certificate" / won't install** — redo the Samsung account sign-in
  in the installer so it issues a fresh certificate for this TV.
- **Bezel opens but inputs/apps don't switch** — that's the TV-side controls;
  tell me and we'll confirm the app IDs for your firmware (Settings › About).
- **A menu name is different** — send me what you see; firmware wording varies.
