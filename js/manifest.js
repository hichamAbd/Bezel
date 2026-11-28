/* Bezel — what this build of the screen is made of.
   Single source of truth for the version: bump "version" (and add notes) for
   every release, then run `python tools/release.py` to refresh version.json,
   which the on-TV updater reads. "minBase" is the oldest installed base
   (js/boot.js + tizen/config.xml) this screen can run on; raise it only when a
   change needs a reinstall from the PC. */
window.BEZEL_MANIFEST = {
  "version": "0.3.0",
  "date": "2026-11-28",
  "minBase": "0.3.0",
  "notes": [
    "Now a real TV app: the screen is inside the package, so it works offline and can control the TV.",
    "Gallery look: the highlighted input or app fills the screen.",
    "Inputs switch the TV for real, are recognised automatically and update live.",
    "Pin your own apps; All apps shows the rest with the TV's real icons.",
    "Updates download on the TV when you press Check, with automatic rollback.",
    "Dims after 10 minutes to protect the OLED panel."
  ],
  "styles": ["css/fonts.css", "css/bezel.css"],
  "scripts": [
    "js/core.js", "js/store.js", "js/catalog.js", "js/themes.js", "js/caps.js",
    "js/nav.js", "js/updater.js", "js/home.js", "js/apps.js", "js/settings.js",
    "js/idle.js", "js/main.js"
  ]
};
