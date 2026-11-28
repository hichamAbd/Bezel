/* Bezel — what this build of the screen is made of.
   Single source of truth for the version: bump "version" (and add notes) for
   every release, then run `python tools/release.py` to refresh version.json,
   which the on-TV updater reads. "minBase" is the oldest installed base
   (js/boot.js + tizen/config.xml) this screen can run on; raise it only when a
   change needs a reinstall from the PC. */
window.BEZEL_MANIFEST = {
  "version": "0.3.2",
  "date": "2026-11-28",
  "minBase": "0.3.0",
  "notes": [
    "TV check: Show as QR code. Scan it with your phone to copy the TV's details and app list.",
    "TV settings tile: asks the TV for its settings screen the standard way, then tries known app IDs.",
    "Settings › Advanced › TV Settings app: shows only likely matches, with Show all apps."
  ],
  "styles": ["css/fonts.css", "css/bezel.css"],
  "scripts": [
    "js/core.js", "js/store.js", "js/catalog.js", "js/themes.js", "js/caps.js",
    "js/nav.js", "js/updater.js", "js/qr.js", "js/home.js", "js/apps.js", "js/settings.js",
    "js/idle.js", "js/main.js"
  ]
};
