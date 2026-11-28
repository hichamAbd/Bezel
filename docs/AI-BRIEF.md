# Bezel — brief for an AI taking over the UI overhaul

> **How to use this file.** Paste it (or point the AI at it) at the start of a
> new session on the `hichamAbd/Bezel` repository. It is the full context an
> assistant needs to overhaul Bezel's interface and tweak its features without
> breaking what already works on the real TV. It complements `CLAUDE.md`
> (short operating notes) and the user guides `README.md`, `INSTALL.md`,
> `PRIVACY.md`. Everything here was true at **v0.3.6 (28 Nov 2026)**.

---

## 1. Your role and mission

You are taking over **Bezel**, a custom home screen (launcher) for one specific
Samsung TV. The owner wants you to **overhaul the UI and make functionality
tweaks**. Your job is to:

1. Understand the platform limits below *before* proposing anything — many
   "obvious" launcher features are impossible on a non-rooted Samsung TV.
2. **Interview the owner first** (see §3) until the goal is unambiguous, then
   propose a plan, then build in small, safe releases.
3. Keep every release installable **from the TV itself** (the on-TV updater),
   keep the rollback path intact, and never ship something you have not run
   against the fake TV and looked at in a 1920×1080 screenshot.
4. Report in plain language what changed, what you verified, and what only the
   owner can verify on the TV, with exact steps for them.

Success = the owner opens Bezel on the TV, it feels **instant**, looks
**classy-engineer** (not cute, not "gamer"), everything fits on screen, and the
few actions he uses daily are one or two presses away.

---

## 2. The product in one paragraph

Bezel is a **packaged Tizen web app** (`.wgt`) that replaces the clutter of
Samsung's Smart Hub with one calm screen: the TV's **HDMI inputs** (shown with
original 3D-rendered device pictures, recognised from the names the TV detects),
the owner's **pinned apps**, **All apps**, **TV settings**, and a small
deliberate **Samsung Home** button. The highlighted tile fills the screen
("Gallery" look). It works **offline**, contacts **nothing** unless the owner
presses *Check for updates*, and updates itself from GitHub Pages **on the TV**
with automatic rollback. It is designed so a future **root** backend can add
what Samsung forbids (Home-button binding, killing telemetry, self-install).

- Repo: https://github.com/hichamAbd/Bezel (single branch **`gh-pages`**)
- Web preview (demo data, runs in any browser): https://hichamabd.github.io/Bezel/
- Fake-TV test page: https://hichamabd.github.io/Bezel/tools/tv-test.html
- Installable package: https://github.com/hichamAbd/Bezel/releases/latest (`bezel.wgt`)

---

## 3. The owner (how to work with him)

- **Not a developer.** Works mostly from an iPhone; a Windows 11 PC (French
  locale, PowerShell) is used for installs. Git + GitHub CLI are installed and
  signed in on that PC.
- Write **short, plain messages**; explain a technical term once, briefly.
  Keep code and logs out of the chat unless asked.
- He prefers **tap questions** (multiple choice, your recommendation first and
  marked "Recommended") over open questions, in rounds of 3–4, with a visible
  end ("2 points left").
- He chose **depth over speed**: interview until nothing that would change the
  result is open, then build. If he says "you decide", decide and say what you
  chose.
- He tests on the real TV and reports back in a few words ("it lags", "it
  overflows"). Give him **numbered, exact remote steps** to test each release.
- For diagnostics, ask him to open **Settings › Advanced › TV check › Show as
  QR code**, scan it with his phone and paste the text (one code, ~1.2 KB).
- He is privacy-conscious and likes a "classy, software-engineer cool"
  aesthetic: restrained, typographic, instrument-like. Not cute, not teenage.
- **Never put personal details in the public repo** (name, birthday, serial
  numbers, MAC/DUID, LAN IPs). Personal touches go only into the copy built for
  his TV (`tizen/personal.js`, gitignored).

---

## 4. The TV (hard facts)

| Item | Value |
|---|---|
| Model | Samsung **S92D** 55" QD-OLED (2024 model, made 2025), EU/Spain |
| Platform string | `24_PTM_QD_T09` |
| OS | **Tizen 9.0** (2024 sets moved from Tizen 8 to 9 with firmware ≥ 2106; this TV runs 2130) |
| Web engine | Chromium-based Tizen WRT (modern: ES2018+, CSS `min()`, variable fonts, `TextEncoder`, IndexedDB all fine; **no** `BarcodeDetector`) |
| Screen | 1920×1080 CSS viewport for web apps (4K panel, UI at 1080p). OLED → burn-in care matters |
| Remote | Samsung SolarCell: arrows, OK, Back, Home, play/pause, volume/channel, mic. **No number or colour keys** (only via the on-screen "123" pad) |
| HDMI (as the TV names them) | HDMI 1 "Nvidia Shield", HDMI 2 "XBOX", HDMI 3 "HT-RT3" (a Samsung home theatre), HDMI 4 empty |
| Apps reported | **~520** by `getAppsInfo` (mostly Samsung system plumbing; ACR/ad services such as `com.samsung.tv.acr`, `adplatform.ADPlayer` are visible but untouchable) |

Install path used (works): Developer Mode on the TV (Apps → 1 2 3 4 5, Host PC
IP = the PC) → **Apps2Samsung** v3.3.1 on Windows → *Install tab › Install a
file…* → signs with the owner's Samsung certificate → installed as
**`BezelHome1.Bezel`**. Later screen updates come from the TV itself.

---

## 5. Platform constraints you must respect (read twice)

These are the reasons the architecture looks the way it does. Each was
researched or confirmed on the real TV.

1. **Packaged, not hosted.** A `.wgt` whose `<content src>` is a remote URL gets
   **no Tizen APIs** ("For security reasons, Tizen APIs are not supported in
   hosted applications" — Samsung FAQ). v0.1–0.2 made that mistake. The screen
   must live inside the package (or be loaded by the packaged loader, see §6).
2. **No default-launcher API.** A third-party app cannot replace Samsung's Home
   or bind the Home key without root. Today: *Start Screen Option › Autorun Last
   App: On* makes the TV power on into Bezel. A background "watcher" service that
   relaunches Bezel when Samsung Home appears is the known no-root workaround
   (AeroTizen does it by polling `http://127.0.0.1:8001/api/v2/applications/<id>`
   from a Tizen web *service*). **Not built yet** (§13).
3. **Input switching.** Native switch = `tizen.tvwindow.setSource(src, ok, err,
   'MAIN')` then `tizen.application.launch('org.tizen.tv-viewer')`. This is the
   TV's own viewer, so Game Mode/HDR/VRR/HDMI-CEC behave like the Source menu.
   **Confirmed working on the TV.** Fallback: `tvwindow.show()` full screen
   inside Bezel (untested on TV).
4. **No HDMI-CEC API** for apps. You cannot "force CEC". The TV already sends
   CEC routing when its viewer switches source; device wake depends on Anynet+
   and each device's CEC settings.
5. **Cannot kill other apps / "clear RAM".** `tizen.application.kill` needs a
   partner/platform privilege. Root-only, and risky (Samsung restarts services;
   some are in the display pipeline).
6. **Cannot install packages.** `tizen.package.install` is platform-level. Hence
   the custom on-TV *screen* updater (§6.3); changes to `config.xml` still need a
   PC reinstall.
7. **Network policy (WARP):** `config.xml` allows only
   `https://hichamabd.github.io`. Anything else is blocked on the TV — by design.
8. **Privileges declared (all public):** `internet`, `application.launch`,
   `application.info`, `tv.window`, `tv.inputdevice`. Adding any privilege is a
   **base change** (PC reinstall). Don't add privileges casually.
9. **Keys:** arrows 37–40, OK 13, Back 10009 (also Esc 27 / Backspace 8 in a
   browser). Colour keys 403–406 and digits 48–57 must be registered
   (`tvinputdevice.registerKey`) and are rarely reachable on his remote. Home,
   Source, Exit, volume are system keys — you never receive them. **Long-press OK
   is only detected after the remote has shown it sends key-up events**
   (`nav.js`), because some remotes don't.
10. **Lifecycle:** `prelaunch.support=true` (Bezel is started hidden at boot),
    `<tizen:app-control … reload="disable">` (re-opening Bezel does **not**
    reload it; an `appcontrol` event fires instead). Code must survive running
    for days, being hidden/shown, and being re-entered via `appcontrol`.
11. **Files:** the packaged page runs from `file://`; images from the TV's file
    system (`/opt/share/webappservice/apps_icon/...`, `iconPath`) load as plain
    `<img src="/opt/...">`. Canvas reading them may be tainted — test before
    relying on pixel sampling.
12. **CSP:** the web preview has a strict CSP (no inline scripts/styles,
    `'self'` only). `tools/build_wgt.py` **strips** that meta tag from the TV
    package (CSP with `file:` + `blob:` was never verified on the TV). Set styles
    via CSSOM (`el.style.setProperty`), never `setAttribute('style')`, or the
    preview breaks.

---

## 6. Architecture

### 6.1 Two layers: the *base* and the *screen*

| Layer | Files | Changes reach the TV by |
|---|---|---|
| **Base** | `index.html`, `css/boot.css`, `js/manifest.js`, `js/boot.js`, `tizen/config.xml`, `tizen/icon.png` | **PC reinstall** only (Apps2Samsung). Bump `BASE_VERSION` in `boot.js` **and** `version` in `config.xml` together, and raise `minBase` in `manifest.js`. |
| **Screen** | everything listed in `manifest.js` (`styles`, `scripts`) + `fonts/*.woff2` + `img/devices/*.webp` | **On-TV update** (Settings › Updates › Check for updates). |

Rule of thumb for the overhaul: **stay inside the screen layer** unless you
truly need a new privilege, a new `config.xml` setting, or a loader change.
Base changes cost the owner a PC session.

### 6.2 Boot sequence (`js/boot.js`, the loader)

1. Detect env: `Bezel.env.tv` (a `window.tizen` exists) and
   `Bezel.env.packaged` (not http/https, or `?simulateTv=1`).
2. On the TV only, load `personal.js` if present (name, birth month).
3. Decide what to run: the **built-in** screen (files in the package) or a
   **downloaded** one (IndexedDB `bezel-ui`/`bundles`) if its version is newer
   than built-in and not marked bad.
4. Load styles then scripts **in manifest order** (classic scripts, not
   modules). Downloaded copies run from `blob:` URLs; CSS `url(...)` is
   rewritten to blob/installed URLs.
5. Call `Bezel.main()`. The screen must call **`Bezel.bootDone()`** once the
   home screen is drawn. Script error, no `bootDone` within 15 s, or 2 failed
   starts ⇒ the downloaded copy is marked bad and Bezel reloads on the built-in
   copy. Pressing Back ×3 during start-up also forces the built-in copy.
6. `Bezel.asset(path)` maps a repo path to the right URL (installed file or blob)
   — **always use it for images**.

### 6.3 Update pipeline

- `js/manifest.js` = single source of truth (version, date, minBase, notes,
  styles, scripts).
- `python tools/release.py` writes `version.json` = manifest + every screen file
  with size and SHA-256.
- On the TV, *Check for updates* fetches `version.json` (only on press), and
  *Install now* downloads each file, verifies its hash (retries once after 4 s,
  because GitHub Pages' CDN may serve a mix during deploys), stores the set in
  IndexedDB atomically, marks it on trial, reloads. Keeps 2 downloaded copies.
- Path allow-list, size caps (2 MB/file, 8 MB total) and version format are
  validated (`updater.js`).
- **Confirmed working on the real TV** (v0.3.1 → 0.3.6 were all installed this
  way).

### 6.4 Modules (all attach to `window.Bezel`)

| File | Lines | Responsibility |
|---|---|---|
| `js/core.js` | 134 | `Bezel.dom` (`el()` — text is always text, never HTML; `icon()` constant SVGs; `img()` with fallbacks; `screen()` = the 16:9 `#screen` box), `Bezel.util` (`debounce`, `pad2`, `clamp`, `call` = Tizen callback→Promise), `Bezel.events`, `Bezel.log` (ring buffer shown in TV check), `Bezel.toast` |
| `js/store.js` | 130 | Settings in `localStorage['bezel.config.v2']`, **fully sanitized on load** (`sanitize()`); personal preset on first run |
| `js/catalog.js` | 114 | Device catalogue (14 picture keys + recognition regexes), generic-name filter, `describeInput()`, app hue map, `monogram()`, demo data |
| `js/themes.js` | 125 | Calendar themes: equinox/solstice maths (Meeus), Christmas→Reyes, engineer days (Pi Day, Ada Lovelace Day, Programmers' Day), birth month; `--accent` only |
| `js/caps.js` | 299 | **The only file that talks to the TV.** Order: `RootBackend` (empty) → Tizen → demo. Ports, input switch, apps (with `system` flag), launch, Samsung Home, TV settings (with *ways*), close Bezel, keys, visibility, TV check report |
| `js/nav.js` | 184 | Spatial navigation by geometry, layers (`push`/`pop`/`restore`), per-group focus memory, long-press, `onArrow` hook for value pickers |
| `js/updater.js` | 168 | Update check/install, SHA-256 (WebCrypto + pure-JS fallback) |
| `js/qr.js` | 270 | QR encoder (byte mode, level L, auto version/mask), verified against spec vectors, SVG output |
| `js/home.js` | 481 | Home screen: top bar, hero (text + art + backdrop), the row, actions with a one-at-a-time guard, options menus, clock/theme, shared dialogs (`Bezel.dialog`) |
| `js/apps.js` | 123 | All apps grid; pin/hide/letter-icon; system apps toggle; Edit pins mode |
| `js/settings.js` | 475 | Settings sheet (rows: toggle/choice/link), device picker, app pickers, *Find the TV settings screen*, TV check + QR, update flow, Close Bezel, reset |
| `js/idle.js` | 63 | Dim after N minutes to a drifting clock (OLED care) |
| `js/main.js` | 71 | Start-up, root font size from the real window, visibility/relaunch handling, web-preview test hooks |
| `css/bezel.css` | 260 | The whole design system (tokens, layout, components, `.tv` light mode) |
| `css/fonts.css` | — | IBM Plex Sans (variable 400–600) + Plex Mono 400/500, bundled, OFL |

### 6.5 Settings data model (`store.js`)

`pins` (ordered app IDs; `null` = never chosen) · `hiddenApps` · `letterIcons` ·
`inputs` (`'HDMI:n' → {device:'auto'|key, hidden}`) · `hideEmptyPorts` ·
`accent` (`'calendar'` or a key) · `moments` {seasons, holidays, engineer,
birthday} · `clock24` · `idleMinutes` (0/10/30) · `name` · `birthMonth` ·
`privacyDone` · `homeAppId` · `settingsAppId` · `settingsMethod`
(`'main:<id>'|'default:<id>'|'launch:<id>'|'setting:'`).

Every new field must be added to `DEFAULTS` **and** validated in `sanitize()`.
Loader keys: `bezel.ui.active`, `bezel.ui.trial`, `bezel.ui.bad`,
`bezel.ui.lastFailure`. All keys start with `bezel.` (shared origin with the
owner's other apps on `hichamabd.github.io`).

### 6.6 UI structure (DOM)

`body > #screen` (120 × 67.5 rem, centred; `1rem` = window width / 120, set in
`main.js`) containing: `.stage` (`.backdrop` with two `.bd` layers, `.shade`,
`.hero-art`, `header.topbar`, `section.hero`, `nav.rail > .track > .group >
.tiles > .tile`), `#sourceview`, `#toast`, and overlay layers appended on demand
(`.apps-layer`, `.settings-layer > .sheet`, `.veil > .dialog`, `.idle-clock`).
Focusables have class `focusable`, a **stable `data-fid`** (focus survives
re-renders) and usually `data-group` (focus memory per group).

---

## 7. What is verified where

| Behaviour | Fake TV / browser | Real TV |
|---|---|---|
| Install via Apps2Samsung, start offline | — | **Yes** |
| Inputs listed with TV names, native switch | Yes | **Yes** |
| On-TV update download + install | Yes (simulated) | **Yes** (5 times) |
| Automatic rollback of a broken update | Yes (simulated) | Not triggered yet |
| Samsung Home button | Yes | **Yes** |
| TV settings tile | Yes | Opens *something*, not the panel he wants (§11) |
| QR code scan | Spec vectors | **Yes** (phone read it) |
| Embedded input fallback, Back×3 rescue, prelaunch, `appcontrol` relaunch | Partly | **Unverified** |
| v0.3.6 fit/overflow fixes, icon order, letter icons, Close Bezel | Yes | **Pending his test** |
| Performance | n/a | **Still laggy** at v0.3.4 ("better, still slow"); 0.3.5/0.3.6 changes pending feedback |

---

## 8. House rules (non-negotiable)

- **No tracking, no accounts, no outside servers.** The only network call is the
  update check the owner presses, to `hichamabd.github.io`. No CDNs, no web
  fonts, no analytics, no weather/IP lookups.
- **Fonts, icons, libraries are copied into the repo.** Prefer writing small
  code yourself over adding libraries.
- **Text via `Bezel.dom.el()`** (textContent). No `innerHTML` with any data
  (app names come from the TV; settings come from storage).
- **Sanitize everything loaded from storage**; a damaged entry must fall back to
  a default, never crash the home screen (it *is* the TV's home screen).
- **Public repo:** no personal data in code, docs, commit messages.
- Commits are authored `Claude <noreply@anthropic.com>` and end with the
  co-author trailer your environment specifies.
- **Dark UI by design** (TV). Minimum text size **1.25 rem (20 px on the TV)**.
- **Fewest presses:** the owner's main actions must stay 1–2 presses away.
- **Borrow ideas, not code**, from other launchers (AeroTizen is MIT but the
  owner's rule is ideas only).

---

## 9. Design system today ("Gallery")

- **Mood:** cinematic, calm, engineered. The focused tile fills the screen:
  device render on the right (soft masked edges), big title on the left,
  colour glow behind (device hue or app hue), one row of slim tiles at the
  bottom. Samsung Home chip + gear at the top; clock top-right with date and
  calendar label.
- **Tokens** (`:root` in `bezel.css`): `--bg #07080a`, ink ramp `--ink`
  `--ink-2` `--ink-3` `--ink-4`, `--tile`, `--tile-2`, `--focus #fff`,
  `--accent` (calendar-driven, small doses only), `--sans` IBM Plex Sans,
  `--mono` IBM Plex Mono, `--side: 6rem` margins.
- **Type scale (rem):** hero title 6.5 · section titles 3–4 · rows 1.625 ·
  body 1.5–1.75 · labels/eyebrows 1.25 mono, letter-spaced.
- **Focus:** white ring (`0 0 0 .25rem #fff`), never colour-only. On the TV
  (`html.tv`) there is **no zoom, no transitions, no fades**: instant changes.
- **Pictures:** `img/devices/<key>.webp` 960×640 tiles + `<key>-bg.webp`
  384×216 soft backdrops, rendered by `tools/render` (headless Chrome WebGL2
  ray-marcher). Generic shapes, no logos or product photos.
- **App icons:** the app's own `iconPath` first, then the store cache
  (`FirstScreen/…/250x250`, `all/…/304x304`), then a monogram on a solid hue
  square. Per-app "letter instead of picture" exists because the cache can hold
  promotional art (YouTube showed a pinwheel).

---

## 10. How to develop and test (this matters — the TV is not on your desk)

- **Serve the repo root** (`python -m http.server 8765`) and open:
  - `/` — demo data (sample devices/apps), "Preview" chip shown.
  - `/tools/tv-test.html` — the real Tizen code paths against
    `tools/fake-tizen.js` (ports with names, 500-app-like noise, settings apps,
    icons, `launch`/`launchAppControl` recorded in `fakeTizen.calls`,
    `fakeTizen.plugIn(n)`, `fakeTizen.failLaunch(idOrOperation)`).
  - `/tools/tv-test.html?simulateTv=1` — exercises the downloaded-update path;
    set `Bezel.updater.UPDATE_BASE = location.origin + '/'` then
    `Bezel.updater.install(remote)`.
- **Preview test hooks** (web only): `?moves=right,right,down,ok,hold,back`,
  `?open=apps|settings`, `?idle=1`, `?still=1` (no motion, for screenshots).
- **Screenshots:** headless Chrome at `--window-size=1920,1080`, a **fresh
  `--user-data-dir` each time** (it caches JS otherwise), `?still=1`,
  `--virtual-time-budget=6000`. Hooks wait for `document.fonts.ready`.
- **Pitfalls learned:**
  - A hidden browser pane doesn't run CSS transitions — computed transforms look
    stuck; that's not a bug in Bezel.
  - The preview's CSP blocks injected `<style>`; debug via CSSOM.
  - `offsetParent` is `null` for `position:fixed` elements → don't make
    focusables fixed; a transformed ancestor becomes the `offsetParent`.
  - Windows paths in this workspace are long: Chrome/Python may hit MAX_PATH;
    keep temp output short.
  - PowerShell 5.1 mangles quotes in native args (`gh --jq`); use Bash or
    `ConvertFrom-Json`.
- **Real-device profiling (not done yet, do it early in an overhaul):** with
  Developer Mode on, Tizen web apps can be debugged remotely. With Tizen Studio
  (or an SDB client) the usual route is `sdb connect <tv-ip>`, then
  `sdb shell 0 debug BezelHome1.Bezel` (prints a port), `sdb forward tcp:<port>
  tcp:<port>`, and Chrome DevTools via `chrome://inspect`. Verify this on his
  TV; it is the only way to get real FPS/paint data instead of guessing.

## 11. Releasing

1. Bump `version` (+ plain-language `notes`) in `js/manifest.js`.
2. `python tools/release.py` → `version.json` (hashes).
3. Commit, push to **`gh-pages`** (standing permission for his app repos).
4. Wait for the "pages build and deployment" run to succeed (`gh api
   repos/hichamAbd/Bezel/actions/runs`), check
   `https://hichamabd.github.io/Bezel/version.json` shows the new version.
5. Tell him: *gear › Updates › Check for updates › Install now*, then the exact
   things to try.
6. The workflow `.github/workflows/build-wgt.yml` rebuilds the public
   `bezel.wgt` on the `launcher` release when manifest/boot/tizen change.
7. Personal TV build (never public):
   `python tools/build_wgt.py --personal tizen/personal.js --out dist/bezel-tv.wgt`.

---

## 12. Open problems and feedback to address

1. **Lag (top priority).** He said "lags so much" (v0.3.3), "better, still slow"
   (v0.3.4). Since then: row redraw only on real port changes (TV fires
   `VIDEOSOURCE` events constantly), no zoom/transitions on TV, static layers
   promoted, apps re-read at most every 5 min. Remaining suspects, in likely
   order:
   - **Hero swap cost per move**: new `<img>` (960×640 WebP decode) with a CSS
     **mask** (two gradients) + two full-screen backdrop layers + full-screen
     gradient `.shade`. Consider pre-baked hero images with the fade already in
     the pixels (or transparent PNG/WebP with alpha), smaller decode sizes,
     reusing two persistent `<img>` elements, or skipping the hero update until
     focus rests ~200 ms.
   - **Rounded `overflow:hidden` tiles** (mask layers when composited).
   - **Fonts**: variable font rasterisation of 6.5 rem titles on every change.
   - **Layout reads** in `keepInView` / `nav.move` (cheap, but measure).
   - Measure on the device (§10) before redesigning around guesses.
2. **TV settings tile opens the wrong screen.** `com.samsung.tv.quicksetting`
   = the full-width quick bar; `com.samsung.tv.coba.setting` = an older
   full-screen menu. He wants **"the newer rectangle on the left"** (Tizen 9
   One UI settings panel). *Settings › Advanced › Find the TV settings screen*
   lets him try `main`/`default`/`launch` on each candidate and save one. Ideas:
   read `getAppMetaData()` of the settings-like apps, try app-control data
   keys, or accept the quick bar (he said he "can make this work").
   Settings-like apps on his TV: `com.samsung.tv.coba.setting` (+
   `.networksettings`, `.screenratio`, `.btdevicelist`, `.aitech`,
   `.MultiControl`), `com.samsung.tv.quicksetting`, `org.tizen.homesetting`,
   `org.tizen.NetworkSetting-Tizen`, `com.samsung.tv.kmx-setting-app`, …
3. **Overflow** — fixed in v0.3.6 (root size from window, `minmax(0,1fr)`
   grids, capped dialogs, ellipsis). Confirm on the TV; keep a rule that every
   new component must fit 120 × 67.5 rem with buttons always visible.
4. **Icons** — some store-cache art is wrong (YouTube pinwheel). v0.3.6 tries
   the app's own icon first + per-app letter fallback. A curated icon map for
   his ~10 real apps (by ID) is an option.
5. **"Remove transparency from generated icons"** — interpreted as solid
   pictures for off devices + brighter monograms (v0.3.6). Ask him to confirm
   what he meant; the device renders themselves could be re-rendered with
   cleaner, consistent backgrounds.
6. **"Settings not really what I wanted"** — he accepted it for now; revisit.

---

## 13. Ideas and next steps worth considering

**High value**
- **Home-return watcher** (no root): a Tizen web *service* inside the same
  package (`<tizen:service on-boot="true" auto-restart="true">`) that polls the
  TV's local API and relaunches Bezel when Samsung Home comes to the front.
  Needs `config.xml` changes (base change → PC reinstall) and careful handling of
  apps that don't report visibility (YouTube, etc.). Big UX win: Home → Bezel.
- **Performance pass on the device** with real profiling (§10), then a "light"
  hero (no mask, pre-baked art) if needed.
- **Live TV tile** (`VIDEOSOURCE` type `TV`) if he watches broadcast TV.
- **Rename inputs** and **reorder inputs** (today: picture choice + hide only).
- **Last-used input first** (offered in the interview, not chosen — ask again).
- **First-run onboarding**: pin apps, confirm input pictures, set name/birth
  month, start-screen and privacy steps — one guided flow.

**UI overhaul directions to propose (let him pick, with mock-ups)**
- *Gallery, refined*: keep the cinematic hero but cheaper; larger tile art,
  better hierarchy, a quieter top bar, clearer "OFF" state.
- *Instrument*: the original matte-black hairline-grid style he first picked,
  now with real readability (he approved this direction before switching).
- *Blueprint*: navy technical-drawing style with line-art devices.
- Whatever is chosen: one accent, max two typefaces, 20 px minimum text,
  instant focus feedback, everything inside 16:9.

**Functionality tweaks**
- Colour/number-key shortcuts exist but his remote lacks those keys — consider
  **long-press OK menus everywhere** and a **quick-actions sheet** instead.
- Settings information architecture: it's one long sheet; group into tabs or
  pages (Inputs, Home row, Look, Privacy, Updates, Advanced).
- Per-app backdrop colours sampled from the real icon (check canvas tainting on
  `file://`), instead of the hue table.
- Privacy page: link each checklist item to the right settings screen once a
  working "way" is known.
- QR-based **settings backup/restore** (scan to save; restore needs a typed or
  phone-assisted path — think it through).
- Device renders: regenerate with consistent lighting/backgrounds; add HT/
  soundbar and Switch 2 dock variants.

**Root-only (keep in `RootBackend`, document, don't fake)**
- Bind Home to Bezel, stop ACR/telemetry services, remove bloat, kill
  non-essential apps ("clear RAM"), self-install `.wgt` updates. Public root
  routes for Tizen ≤ 9 exist (AeroTizen root helper tested on a 2024 Frame;
  Bishop Fox advisory), but they are young and patched by firmware updates.
  Recommend waiting.

---

## 14. Things that did not get enough time (good targets for an overhaul)

- **On-device performance profiling** — everything so far was educated
  guessing.
- **Automated tests**: pure functions (`sanitize`, `describeInput`,
  `cleanDetected`, `monogram`, theme resolution, `qr` encoding, updater
  validation) deserve a small test page or Node-free test harness.
- **Typography and spacing at 2.5 m**: sizes were set by rule (≥ 20 px), never
  reviewed on the actual 55" OLED from the sofa.
- **OLED care beyond idle dimming**: pixel-shift of static chrome (clock,
  brand mark), lower-luminance static elements.
- **Empty, error and offline states**: designed minimally (toasts). A proper
  error surface for "couldn't open X" with next steps would help.
- **Accessibility**: Samsung's voice guide (`use.voiceguide` metadata), ARIA on
  focusables, high-contrast check.
- **Internationalisation**: UI is English; TV menus he follows are in Spanish
  or English — privacy paths may differ in Spanish.
- **CSP on the TV**: currently stripped; test a CSP that allows `file:` and
  `blob:` and re-enable it.
- **Embedded-input fallback, Back×3 rescue, prelaunch and `appcontrol`
  relaunch**: written but unverified on the TV.
- **Docs**: INSTALL/PRIVACY were written before the real-TV learnings in §12;
  refresh menu paths and IDs.
- **`PLUMBING_NAME` filter** can hide a real app whose name contains "service",
  "engine", etc. Consider an allow-list of his real app IDs instead.

---

## 15. Definition of done for any change

- Runs in `/tools/tv-test.html` with **no console errors** and `Bezel.log`
  empty; demo `/` still works (CSP intact).
- 1920×1080 screenshots of every touched screen, looked at (and at an odd window
  size: nothing spills outside `#screen`, buttons visible).
- Remote-only navigation works (arrows/OK/Back; hold OK where used); focus
  survives re-renders (stable `data-fid`).
- No new network calls, no personal data, settings sanitized.
- Version bumped, `release.py` run, Pages deployed, `version.json` live.
- Owner given exact TV steps; his result recorded in `CLAUDE.md`'s
  "Learned on the real TV".

---

## 16. Quick reference

- App IDs: Samsung Home `com.samsung.tv.csfs` · TV viewer `org.tizen.tv-viewer`
  · quick settings `com.samsung.tv.quicksetting` · older settings
  `com.samsung.tv.coba.setting` · store `com.samsung.tv.store` · browser
  `org.tizen.browser` · Bezel `BezelHome1.Bezel`.
- Icon cache: `/opt/share/webappservice/apps_icon/{FirstScreen|all}/<storeId>/{250x250|304x304}.png`.
- Store app IDs: numeric (e.g. YouTube `111299001912`) or 10-char package
  (`AbCdEfGhIj.Name`).
- Update base: `https://hichamabd.github.io/Bezel/`.
- Useful references: Samsung TVWindow API, Application API, hosted-app FAQ
  (developer.samsung.com); AeroTizen (github.com/helalaou/AeroTizen) for
  ideas; Apps2Samsung (github.com/Apps2Samsung/Apps2Samsung) for installs.
