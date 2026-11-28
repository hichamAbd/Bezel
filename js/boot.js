/* ============================================================
   Bezel — boot loader. Part of the installed base: on-TV updates
   never replace this file (only a reinstall from the PC does).

   It decides which copy of the screen to run:
     - the built-in copy that came inside the installed .wgt, or
     - a newer copy that "Check for updates" downloaded from GitHub,
       verified and stored on the TV (IndexedDB "bezel-ui").
   A downloaded copy runs on trial. If it fails to start (script
   error, or no "started" signal within START_TIMEOUT_MS), Bezel
   marks it bad and falls back to the built-in copy by itself.
   Pressing Back three times while Bezel starts also forces the
   built-in copy.
   ============================================================ */
(function () {
  'use strict';

  var BASE_VERSION = '0.3.0';          // bump together with tizen/config.xml when this file changes
  var DB_NAME = 'bezel-ui';
  var DB_STORE = 'bundles';
  var KEY_ACTIVE = 'bezel.ui.active';   // version of the downloaded copy to run
  var KEY_TRIAL = 'bezel.ui.trial';     // { version, tries } until a downloaded copy has started once
  var KEY_BAD = 'bezel.ui.bad';         // versions that failed to start on this TV
  var KEY_FAILURE = 'bezel.ui.lastFailure';
  var MAX_TRIES = 2;
  var START_TIMEOUT_MS = 15000;
  var RESCUE_PRESSES = 3;
  var RESCUE_WINDOW_MS = 4000;
  var BACK_KEYS = [10009, 27, 8];

  var Bezel = window.Bezel = window.Bezel || {};
  var builtin = window.BEZEL_MANIFEST;
  var env = Bezel.env = {
    tv: typeof window.tizen === 'object' && window.tizen !== null,
    // The TV runs Bezel from its package (not http/https). ?simulateTv=1 lets
    // tools/tv-test.html exercise the downloaded-update path in a browser.
    packaged: !/^https?:$/.test(location.protocol) || /[?&]simulateTv=1(&|$)/.test(location.search)
  };
  Bezel.BASE_VERSION = BASE_VERSION;
  Bezel.builtin = builtin;

  /* ---------- small helpers ---------- */
  function readJSON(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  }
  function writeJSON(key, value) {
    try {
      if (value === null || value === undefined) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    } catch (e) { /* storage unavailable: run without remembering */ }
  }
  function cmpVersion(a, b) {
    var pa = String(a).split('.'), pb = String(b).split('.');
    for (var i = 0; i < 3; i++) {
      var x = parseInt(pa[i], 10) || 0, y = parseInt(pb[i], 10) || 0;
      if (x !== y) return x > y ? 1 : -1;
    }
    return 0;
  }
  Bezel.cmpVersion = cmpVersion;

  /* ---------- bundle storage, shared with js/updater.js ---------- */
  function openDB() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error('IndexedDB unavailable')); return; }
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () { req.result.createObjectStore(DB_STORE, { keyPath: 'version' }); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }
  function tx(mode, work) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var t = db.transaction(DB_STORE, mode);
        var result = work(t.objectStore(DB_STORE));
        t.oncomplete = function () { db.close(); resolve(result && 'result' in result ? result.result : undefined); };
        t.onerror = t.onabort = function () { db.close(); reject(t.error || new Error('IndexedDB transaction failed')); };
      });
    });
  }
  Bezel.bundles = {
    get: function (version) { return tx('readonly', function (s) { return s.get(version); }); },
    keys: function () { return tx('readonly', function (s) { return s.getAllKeys(); }); },
    put: function (record) { return tx('readwrite', function (s) { s.put(record); }); },
    remove: function (version) { return tx('readwrite', function (s) { s.delete(version); }); }
  };
  Bezel.activeBundle = function () { return readJSON(KEY_ACTIVE, null); };
  Bezel.badBundles = function () { return readJSON(KEY_BAD, []); };
  Bezel.lastBundleFailure = function () { return readJSON(KEY_FAILURE, null); };
  Bezel.activateBundle = function (version) {
    var bad = readJSON(KEY_BAD, []).filter(function (v) { return v !== version; });
    writeJSON(KEY_BAD, bad);
    writeJSON(KEY_ACTIVE, version);
    writeJSON(KEY_TRIAL, { version: version, tries: 0 });
  };
  Bezel.useBuiltin = function () {
    writeJSON(KEY_ACTIVE, null);
    writeJSON(KEY_TRIAL, null);
    location.reload();
  };

  /* ---------- rescue: Back x3 during start-up forces the built-in copy ---------- */
  var presses = [];
  function onRescueKey(e) {
    if (BACK_KEYS.indexOf(e.keyCode) < 0 || !readJSON(KEY_ACTIVE, null)) return;
    var now = Date.now();
    presses = presses.filter(function (t) { return now - t < RESCUE_WINDOW_MS; });
    presses.push(now);
    if (presses.length >= RESCUE_PRESSES) Bezel.useBuiltin();
  }
  window.addEventListener('keydown', onRescueKey, true);
  setTimeout(function () { window.removeEventListener('keydown', onRescueKey, true); }, RESCUE_WINDOW_MS);

  /* ---------- loading ---------- */
  var startTimer = null;
  var trialVersion = null;

  function addStyle(href) {
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    document.head.appendChild(link);
  }
  function loadScripts(urls, done) {
    var i = 0;
    (function next() {
      if (i >= urls.length) { done(null); return; }
      var s = document.createElement('script');
      s.src = urls[i++];
      s.async = false;
      s.onload = next;
      s.onerror = function () { done(new Error('could not load ' + s.src)); };
      document.body.appendChild(s);
    })();
  }
  function normalizePath(p) {
    var out = [];
    p.split('/').forEach(function (part) {
      if (part === '..') out.pop();
      else if (part && part !== '.') out.push(part);
    });
    return out.join('/');
  }
  // A stylesheet loaded from a blob: URL cannot resolve its relative url(...)
  // references, so point them at the downloaded copies (or the installed files).
  function rewriteCss(css, cssPath, urls) {
    var dir = cssPath.replace(/[^/]*$/, '');
    return css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, function (match, quote, ref) {
      if (/^(data:|blob:|https?:|#)/i.test(ref)) return match;
      var path = normalizePath(dir + ref);
      return 'url("' + (urls[path] || new URL(path, document.baseURI).href) + '")';
    });
  }

  function fatal(err) {
    try { console.error('[bezel] start failed', err); } catch (e) {}
    var box = document.createElement('div');
    box.className = 'boot-fatal';
    var msg = document.createElement('div');
    msg.textContent = 'Bezel could not start. Press OK to try again.';
    var detail = document.createElement('small');
    detail.textContent = String(err && err.message || err).slice(0, 160);
    box.appendChild(msg); box.appendChild(detail);
    document.body.appendChild(box);
    window.addEventListener('keydown', function (e) { if (e.keyCode === 13) location.reload(); });
  }

  function failActive(version, why) {
    var bad = readJSON(KEY_BAD, []);
    if (bad.indexOf(version) < 0) bad.push(version);
    writeJSON(KEY_BAD, bad.slice(-5));
    writeJSON(KEY_ACTIVE, null);
    writeJSON(KEY_TRIAL, null);
    writeJSON(KEY_FAILURE, { version: version, why: String(why && why.message || why).slice(0, 200), at: Date.now() });
    location.reload();
  }

  // Called by the screen once it has drawn the home screen.
  Bezel.bootDone = function () {
    clearTimeout(startTimer);
    if (trialVersion) { writeJSON(KEY_TRIAL, null); trialVersion = null; }
  };

  function start() {
    if (typeof Bezel.main !== 'function') throw new Error('screen code is incomplete');
    Bezel.main();
  }

  function loadBuiltin() {
    Bezel.ui = { version: builtin.version, date: builtin.date, notes: builtin.notes || [], source: 'builtin' };
    Bezel.asset = function (path) { return path; };
    builtin.styles.forEach(addStyle);
    loadScripts(builtin.scripts, function (err) {
      if (err) { fatal(err); return; }
      try { start(); } catch (e) { fatal(e); }
    });
  }

  function loadBundle(version) {
    trialVersion = version;
    startTimer = setTimeout(function () { failActive(version, 'start-up timed out'); }, START_TIMEOUT_MS);
    window.addEventListener('error', function onError(ev) {
      if (!trialVersion) { window.removeEventListener('error', onError); return; }
      failActive(version, ev.message || 'script error');
    });
    Bezel.bundles.get(version).then(function (rec) {
      if (!rec || !rec.manifest || !rec.files) throw new Error('downloaded copy is missing');
      var m = rec.manifest, urls = {};
      Object.keys(rec.files).forEach(function (p) { urls[p] = URL.createObjectURL(rec.files[p]); });
      Bezel.ui = { version: m.version, date: m.date, notes: m.notes || [], source: 'update' };
      Bezel.asset = function (path) { return urls[path] || path; };
      return Promise.all(m.styles.map(function (p) {
        if (!rec.files[p]) throw new Error('missing ' + p);
        return rec.files[p].text().then(function (css) { return rewriteCss(css, p, urls); });
      })).then(function (sheets) {
        sheets.forEach(function (css) { addStyle(URL.createObjectURL(new Blob([css], { type: 'text/css;charset=utf-8' }))); });
        var scripts = m.scripts.map(function (p) {
          if (!urls[p]) throw new Error('missing ' + p);
          return urls[p];
        });
        loadScripts(scripts, function (err) {
          if (err) { failActive(version, err); return; }
          try { start(); } catch (e) { failActive(version, e); }
        });
      });
    }).catch(function (e) { failActive(version, e); });
  }

  function choose() {
    var active = env.packaged ? readJSON(KEY_ACTIVE, null) : null;
    var usable = active && cmpVersion(active, builtin.version) > 0 &&
      readJSON(KEY_BAD, []).indexOf(active) < 0;
    if (!usable) {
      if (active) writeJSON(KEY_ACTIVE, null);   // same or older than built-in, or known bad
      loadBuiltin();
      return;
    }
    var trial = readJSON(KEY_TRIAL, null);
    if (trial && trial.version === active) {
      if (trial.tries >= MAX_TRIES) { failActive(active, 'did not finish starting'); return; }
      writeJSON(KEY_TRIAL, { version: active, tries: trial.tries + 1 });
    }
    loadBundle(active);
  }

  // Personal touches (name, birth month) live only in the copy built for this
  // TV (tizen/personal.js, never committed). The public build has none.
  function loadPersonal(next) {
    if (!env.packaged) { next(); return; }
    var s = document.createElement('script');
    s.src = 'personal.js';
    s.onload = s.onerror = function () { next(); };
    document.head.appendChild(s);
  }

  if (!builtin || !builtin.scripts) { fatal(new Error('js/manifest.js is missing')); return; }
  loadPersonal(choose);
})();
