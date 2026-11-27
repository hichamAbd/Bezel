# Bezel — notes for future sessions

A custom launcher for Hicham's **Samsung S92D (2025, Tizen 9)**, built with the
app-builder skill. He is not a developer and works from an iPhone; a Windows PC
is available for the one-time install. Keep messages short and plain; explain any
technical term once.

## What it is
A Samsung Tizen **web app** that acts as the TV home screen: HDMI inputs + apps +
settings on one Instrument-style screen. Non-root now, **architected to evolve to
root** later.

## Decisions from the interview
- **Name:** Bezel. **Look:** "Instrument" — matte black, hairline grid, mono
  labels, one accent. **Accent is a user setting** (default follows the theme).
- **Inputs:** picking one **switches the TV fully** to it (tvwindow fullscreen).
- **Home takeover:** full (Home button → Bezel), no root, reversible. Docs lead
  with the safe "autorun last app" path, then AeroTizen CLI for true Home rebind.
- **Updates:** hosted model — the `.wgt` loads the UI from GitHub Pages and caches
  it offline. "Check updates" compares `version.json`; no PC reinstall.
- **Themes:** calendar engine — seasons + New Year + **August birthday**. Classy,
  not cute.
- **Telemetry:** no DNS blocklist for now (he runs no Pi-hole). In-app guided
  Settings checklist + documented root path. See PRIVACY.md.
- **Pictures:** he wants *us* to supply the pictures (no uploads). Each input tile
  shows an original studio-lit render of its device type (img/devices/<key>.webp),
  and the focused input fades its soft version (<key>-bg.webp) into the page
  background. Renders are generic forms — never a brand's real product design,
  photo or logo. Line icons remain only as a load-failure fallback.
  To add/change a device: add a scene in tools/render/devices.html (DEVICE == n)
  + an entry in its DEVICES table and in js/icons.js DEVICE_CATALOG, then run
  `python3 tools/render/render.py --keys <key>` (headless Chrome, WebGL2), add the
  key to DEVICES in sw.js, bump versions.
- **Shelf:** yes, add a Bezel tile.

## Architecture (the important part)
`js/capabilities.js` is the seam. Every privileged action resolves
**root → tizen → mock**. The ROOT backend is intentionally empty; wire it when
the TV is rooted and nothing else changes. The MOCK backend makes the whole UI
testable in a plain browser (and on GitHub Pages).

The Tizen branches are written to the published Web Device APIs but **can only be
verified on the real TV**. They fail soft to mock/no-op. Things to confirm on-device:
- `tizen.systeminfo VIDEOSOURCE` input list + `tizen.tvwindow.setSource/show`
- `tizen.application.getAppsInfo` / `launch` (and the Settings + Samsung-Home app
  IDs — candidates are in capabilities.js; let the user set overrides if wrong).

## House rules (applied)
No tracking, no accounts, no outside servers except the user-pressed update check
(same-origin `version.json`). CSP in `index.html` is `self`-only (+ data:/file:
for images). Local-only storage namespaced `bezel.*`. Export/import for recovery.
Light + dark: the TV UI is dark by design (matte black); fine.

## Publish / how it's hosted
Single branch **`gh-pages`** (auto-enables Pages). Live at
`https://hichamabd.github.io/Bezel/`. To publish a change: edit files, bump
`js/version.js`, `version.json` and the cache name in `sw.js`, push to `gh-pages`,
confirm the pages build succeeded. The `.wgt` wrapper lives in `tizen/` and rarely
changes (it only points at the Pages URL).

## To change Bezel
Edit the relevant `js/` module (they're small and focused). Re-run the headless
test (serve the folder, load in Chrome at 1920×1080, check console + screenshots).
Drive it with **arrow keys + Enter + Escape only** — that is the TV remote. Every
focusable needs a stable `data-fid` so focus survives re-renders; left/right only
move within a row; the home focus root is `#main` (header + rows + footer).
Bump version, push to `gh-pages`. Update the Shelf entry only if the name/purpose
/URL changes.

## Session GitHub note
Only `gh api repos/OWNER/REPO/...` works; `gh pr`/`gh issue`/`gh repo create` and
tag pushes are refused. Push straight to `gh-pages` (standing permission for his
own app repos).
