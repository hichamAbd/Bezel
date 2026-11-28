/* ============================================================
   Bezel — settings, kept only on this TV.
   Browser storage under keys starting with "bezel." (every app on
   hichamabd.github.io shares one storage area in a browser).
   Every value is checked when loaded, so a damaged or hand-edited
   entry falls back to its default instead of breaking the screen.
   ============================================================ */
(function (Bezel) {
  'use strict';

  var KEY = 'bezel.config.v2';
  var OLD_KEYS = ['bezel.config.v1'];
  var APP_ID = /^[\w.\-]{1,128}$/;
  var INPUT_KEY = /^HDMI:\d{1,2}$/;
  var IDLE_CHOICES = [0, 10, 30];
  var METHOD = /^((launch|main|default):[\w.\-]{1,128}|setting:)$/;

  var DEFAULTS = {
    pins: null,              // app ids on the home row, in order; null = never chosen
    hiddenApps: [],          // app ids hidden from All apps
    letterIcons: [],         // app ids shown with a letter instead of the TV's picture
    inputs: {},              // 'HDMI:1' -> { device: 'auto' | catalog key, hidden: bool }
    hideEmptyPorts: true,    // hide ports with nothing known plugged in
    accent: 'calendar',      // 'calendar' or a key of Bezel.themes.ACCENTS
    moments: { seasons: true, holidays: true, engineer: true, birthday: true },
    clock24: true,
    idleMinutes: 10,         // 0 = never dim
    name: '',
    birthMonth: 0,           // 1..12, 0 = not set
    privacyDone: {},         // checklist id -> true
    homeAppId: '',           // override for "Samsung Home"
    settingsAppId: '',       // override for "TV settings" (an app ID)
    settingsMethod: ''       // or a way found with "Find the TV settings screen", e.g. 'main:<app id>'
  };

  function copyDefaults() { return JSON.parse(JSON.stringify(DEFAULTS)); }
  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function cleanText(v, max) {
    return typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max) : '';
  }
  function idList(v) {
    if (!Array.isArray(v)) return null;
    var seen = {};
    return v.filter(function (id) {
      if (typeof id !== 'string' || !APP_ID.test(id) || seen[id]) return false;
      seen[id] = true; return true;
    }).slice(0, 64);
  }

  // Returns a fully valid config built from anything (saved JSON, defaults).
  function sanitize(raw) {
    var c = copyDefaults();
    if (!isObj(raw)) return c;
    var pins = idList(raw.pins);
    if (pins) c.pins = pins;
    c.hiddenApps = idList(raw.hiddenApps) || [];
    c.letterIcons = idList(raw.letterIcons) || [];
    if (isObj(raw.inputs)) {
      Object.keys(raw.inputs).slice(0, 16).forEach(function (k) {
        var v = raw.inputs[k];
        if (!INPUT_KEY.test(k) || !isObj(v)) return;
        var device = typeof v.device === 'string' && (v.device === 'auto' || Bezel.catalog.device(v.device)) ? v.device : 'auto';
        c.inputs[k] = { device: device, hidden: v.hidden === true };
      });
    }
    if (typeof raw.hideEmptyPorts === 'boolean') c.hideEmptyPorts = raw.hideEmptyPorts;
    if (typeof raw.accent === 'string' && (raw.accent === 'calendar' || Bezel.themes.ACCENTS[raw.accent])) c.accent = raw.accent;
    if (isObj(raw.moments)) {
      Object.keys(c.moments).forEach(function (k) {
        if (typeof raw.moments[k] === 'boolean') c.moments[k] = raw.moments[k];
      });
    }
    if (typeof raw.clock24 === 'boolean') c.clock24 = raw.clock24;
    if (IDLE_CHOICES.indexOf(raw.idleMinutes) >= 0) c.idleMinutes = raw.idleMinutes;
    c.name = cleanText(raw.name, 24);
    if (Number.isInteger(raw.birthMonth) && raw.birthMonth >= 0 && raw.birthMonth <= 12) c.birthMonth = raw.birthMonth;
    if (isObj(raw.privacyDone)) {
      Object.keys(raw.privacyDone).slice(0, 32).forEach(function (k) {
        if (/^[a-z0-9-]{1,32}$/.test(k) && raw.privacyDone[k] === true) c.privacyDone[k] = true;
      });
    }
    if (typeof raw.homeAppId === 'string' && APP_ID.test(raw.homeAppId)) c.homeAppId = raw.homeAppId;
    if (typeof raw.settingsAppId === 'string' && APP_ID.test(raw.settingsAppId)) c.settingsAppId = raw.settingsAppId;
    if (typeof raw.settingsMethod === 'string' && METHOD.test(raw.settingsMethod)) c.settingsMethod = raw.settingsMethod;
    return c;
  }

  var cfg = null;

  function load() {
    var raw = null, saved = false;
    try {
      var text = localStorage.getItem(KEY);
      if (text) { raw = JSON.parse(text); saved = true; }
      OLD_KEYS.forEach(function (k) { localStorage.removeItem(k); });
    } catch (e) { Bezel.log.report('settings load', e); }
    cfg = sanitize(raw);
    // First start on the TV: take the personal touches built into this copy.
    var personal = window.BEZEL_PERSONAL;
    if (!saved && isObj(personal)) {
      cfg.name = cleanText(personal.name, 24);
      if (Number.isInteger(personal.birthMonth) && personal.birthMonth >= 0 && personal.birthMonth <= 12) cfg.birthMonth = personal.birthMonth;
      save();
    }
    return cfg;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(cfg)); return true; }
    catch (e) { Bezel.log.report('settings save', e); return false; }
  }

  Bezel.store = {
    load: load,
    all: function () { return cfg; },
    get: function (k) { return cfg[k]; },
    set: function (k, v) {
      var next = JSON.parse(JSON.stringify(cfg));
      next[k] = v;
      cfg = sanitize(next);
      save();
      Bezel.events.emit('settings', k);
    },
    reset: function () {
      cfg = copyDefaults();
      save();
      Bezel.events.emit('settings', '*');
    },
    sanitize: sanitize
  };
})(window.Bezel);
