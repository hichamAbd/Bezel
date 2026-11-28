/* ============================================================
   Bezel — capabilities: the one place that talks to the TV.

   Every TV action has up to three backends, tried in this order:
     1. ROOT  — empty on purpose. A rooted TV can do what apps can't
               (bind the Home button, stop telemetry services,
               install updates itself). Fill RootBackend in, and
               nothing else in Bezel changes.
     2. TIZEN — Samsung's Web Device APIs, available because Bezel is
               a packaged app (hosted apps get none of these).
     3. DEMO  — a plain browser (the GitHub Pages preview).

   The Tizen recipes follow what is proven on retail Samsung TVs:
   - switch input natively: tvwindow.setSource(MAIN) then open the
     TV's own viewer app (org.tizen.tv-viewer), so Game Mode, HDR,
     VRR and HDMI-CEC control behave exactly as with the Source menu;
   - Samsung's home screen is the app com.samsung.tv.csfs;
   - store apps keep their artwork in /opt/share/webappservice/apps_icon.
   Each recipe fails soft, and the TV check screen (Settings ›
   Advanced) shows what this TV supports.
   ============================================================ */
(function (Bezel) {
  'use strict';

  var call = Bezel.util.call;
  var catalog = Bezel.catalog;
  var T = Bezel.env.tv ? window.tizen : null;

  var VIEWER_APP = 'org.tizen.tv-viewer';
  var SAMSUNG_HOME_APP = 'com.samsung.tv.csfs';
  // The settings screen: app IDs seen on Samsung TVs (only those installed on
  // this TV are tried), then the standard Tizen request. On an S92D with
  // Tizen 9, com.samsung.tv.quicksetting is the current settings panel (the
  // remote's gear button; All Settings is its first entry) and
  // com.samsung.tv.coba.setting an older full-screen menu.
  var SETTINGS_OPERATION = 'http://tizen.org/appcontrol/operation/setting';
  var SETTINGS_APPS = ['com.samsung.tv.quicksetting', 'com.samsung.tv.coba.setting',
    'org.tizen.settings-tv-ref', 'org.tizen.settings', 'com.samsung.tv.settings', 'org.tizen.tv-settings'];
  var SETTINGS_LIKE = /setting|ajuste|configura/i;
  var HIDDEN_APP = /service|emanual|companion|dummy|widget|tv-viewer|hbbtv|csfs/i;
  // A TV reports hundreds of apps (520 on an S92D), most of them Samsung's own
  // plumbing. Store apps have numeric IDs or a 10-character package ID; a few
  // preinstalled apps people use have system IDs. Everything else is "system"
  // and stays behind "Show system apps" in All apps.
  var STORE_APP_ID = /^(\d{6,}|[A-Za-z0-9]{10}\.[\w\-]+)$/;
  var USEFUL_SYSTEM_APPS = ['org.tizen.browser', 'com.samsung.tv.store', 'org.tizen.netflix-app'];
  var PLUMBING_NAME = /service|daemon|widget|popup|dummy|test|engine|agent|framework|resources|launcher|helper|watcher|plugin|^app$/i;
  var ICON_CACHE = '/opt/share/webappservice/apps_icon/';
  var ICON_CACHE_ID = /\/apps_icon\/(?:all|FirstScreen)\/(\d+)\//;
  var FULLSCREEN = ['0px', '0px', '1920px', '1080px'];
  var OPTIONAL_KEYS = ['ColorF0Red', 'ColorF1Green', 'ColorF2Yellow', 'ColorF3Blue', '1', '2', '3', '4'];

  /* ---- ROOT backend: intentionally empty until the TV is rooted ---- */
  var RootBackend = null; // e.g. { setHomeApp(id), stopTelemetry(), installPackage(path) } — each returns a Promise

  function has(path) {
    var o = T;
    for (var i = 0; i < path.length; i++) { if (!o || !(path[i] in o)) return false; o = o[path[i]]; }
    return true;
  }
  function launch(id) {
    return call(function (ok, fail) { T.application.launch(id, ok, fail); });
  }
  function appExists(id) {
    try { return !!T.application.getAppInfo(id); } catch (e) { return false; }
  }
  function selfId() {
    try { return T.application.getCurrentApplication().appInfo.id; } catch (e) { return ''; }
  }

  /* ---------- inputs ---------- */
  function readPorts() {
    if (RootBackend && RootBackend.listPorts) return RootBackend.listPorts();
    if (!T || !has(['systeminfo', 'getPropertyValue'])) return Promise.resolve(toPorts({ connected: catalog.MOCK_PORTS.filter(function (p) { return p.connected; }), disconnected: catalog.MOCK_PORTS.filter(function (p) { return !p.connected; }) }, null));
    return call(function (ok, fail) { T.systeminfo.getPropertyValue('VIDEOSOURCE', ok, fail); })
      .then(function (info) {
        var current = null;
        try { current = T.tvwindow && T.tvwindow.getSource('MAIN'); } catch (e) { /* no TV window yet */ }
        return toPorts(info, current);
      });
  }
  function toPorts(info, current) {
    var ports = {};
    function add(list, connected) {
      (Array.isArray(list) ? list : []).forEach(function (s) {
        if (!s || s.type !== 'HDMI' || typeof s.number !== 'number' || !isFinite(s.number)) return;
        var key = 'HDMI:' + s.number;
        var signal = connected || s.signal === true;
        var prev = ports[key];
        if (prev && (prev.connected || !signal)) return;
        ports[key] = {
          key: key, number: s.number, label: 'HDMI ' + s.number,
          detected: catalog.cleanDetected(s.editName) || (prev ? prev.detected : ''),
          connected: signal,
          active: !!(signal && current && current.type === 'HDMI' && Number(current.number) === s.number),
          raw: s
        };
      });
    }
    add(info && info.connected, true);
    add(info && info.disconnected, false);
    return Object.keys(ports).map(function (k) { return ports[k]; })
      .sort(function (a, b) { return a.number - b.number; });
  }

  // Calls back whenever a cable or device changes (where the TV reports it).
  function watchPorts(onChange) {
    if (!T || !has(['systeminfo', 'addPropertyValueChangeListener'])) return function () {};
    var id = null;
    try { id = T.systeminfo.addPropertyValueChangeListener('VIDEOSOURCE', function () { onChange(); }); }
    catch (e) { Bezel.log.report('watch inputs', e); }
    return function () {
      try { if (id !== null) T.systeminfo.removePropertyValueChangeListener(id); } catch (e) {}
    };
  }

  // Resolves { mode: 'native' } when the TV's own viewer took over,
  // { mode: 'embedded' } when the input is shown inside Bezel instead,
  // or { mode: 'demo' } in a browser.
  function switchInput(input) {
    if (RootBackend && RootBackend.switchInput) return RootBackend.switchInput(input);
    if (!T || !has(['tvwindow', 'setSource']) || !input.raw) return Promise.resolve({ mode: 'demo' });
    return call(function (ok, fail) { T.tvwindow.setSource(input.raw, ok, fail, 'MAIN'); })
      .then(function () {
        return launch(VIEWER_APP).then(function () { return { mode: 'native' }; }, function (err) {
          Bezel.log.report('open TV viewer', err);
          return call(function (ok, fail) { T.tvwindow.show(ok, fail, FULLSCREEN, 'MAIN'); })
            .then(function () { return { mode: 'embedded' }; });
        });
      });
  }
  function hideInput() {
    if (!T || !has(['tvwindow', 'hide'])) return;
    try { T.tvwindow.hide(function () {}, function () {}, 'MAIN'); } catch (e) { /* already hidden */ }
  }

  /* ---------- apps ---------- */
  function iconSources(app) {
    var list = [];
    var cached = (app.iconPath || '').match(ICON_CACHE_ID);
    var storeId = cached ? cached[1] : (/^\d+$/.test(app.id) ? app.id : '');
    // The app's own icon first: the store's cached artwork is sometimes a
    // promotional picture rather than the logo (YouTube showed a pinwheel).
    if (app.iconPath && !ICON_CACHE_ID.test(app.iconPath)) list.push(app.iconPath);
    if (storeId) {
      list.push(ICON_CACHE + 'FirstScreen/' + storeId + '/250x250.png');
      list.push(ICON_CACHE + 'all/' + storeId + '/304x304.png');
    }
    if (app.iconPath && list.indexOf(app.iconPath) < 0) list.push(app.iconPath);
    return list;
  }
  function listApps() {
    if (RootBackend && RootBackend.listApps) return RootBackend.listApps();
    if (!T || !has(['application', 'getAppsInfo'])) return Promise.resolve(catalog.MOCK_APPS.slice());
    var me = selfId();
    return call(function (ok, fail) { T.application.getAppsInfo(ok, fail); }).then(function (list) {
      return (list || []).filter(function (a) {
        var name = String(a && a.name || '').trim();
        return a && a.id && name && a.show !== false && a.id !== me &&
          !HIDDEN_APP.test(a.id) && !HIDDEN_APP.test(name) && !PLUMBING_NAME.test(name);
      }).map(function (a) {
        var system = !STORE_APP_ID.test(a.id) && USEFUL_SYSTEM_APPS.indexOf(a.id) < 0;
        return { id: a.id, name: String(a.name).trim().slice(0, 40), icons: iconSources(a), system: system };
      }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    });
  }
  // Everything the TV reports, unfiltered (for the TV check and app pickers).
  function listAllApps() {
    if (!T || !has(['application', 'getAppsInfo'])) return Promise.resolve(catalog.MOCK_APPS.slice());
    return call(function (ok, fail) { T.application.getAppsInfo(ok, fail); }).then(function (list) {
      return (list || []).filter(function (a) { return a && a.id; }).map(function (a) {
        return { id: a.id, name: String(a.name || a.id).slice(0, 40), show: a.show !== false, icons: iconSources(a) };
      }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    });
  }
  function launchApp(id) {
    if (RootBackend && RootBackend.launchApp) return RootBackend.launchApp(id);
    if (!T || !has(['application', 'launch'])) return Promise.resolve({ mode: 'demo' });
    return launch(id).then(function () { return { mode: 'native' }; });
  }
  function launchFirst(ids) {
    var list = ids.filter(Boolean);
    return list.reduce(function (p, id) {
      return p.catch(function () { return launch(id).then(function () { return id; }); });
    }, Promise.reject(new Error('no app to open')));
  }
  function openSamsungHome() {
    if (!T || !has(['application', 'launch'])) return Promise.resolve({ mode: 'demo' });
    return launchFirst([Bezel.store.get('homeAppId'), SAMSUNG_HOME_APP]).then(function () { return { mode: 'native' }; });
  }
  // Stops Bezel completely (it starts again from scratch next time), after
  // putting Samsung's home on screen so the TV is never left blank.
  function closeBezel() {
    if (!T || !has(['application', 'getCurrentApplication'])) return Promise.resolve({ mode: 'demo' });
    return openSamsungHome().catch(function () { /* exit anyway */ }).then(function () {
      T.application.getCurrentApplication().exit();
      return { mode: 'native' };
    });
  }
  // operation: an app-control operation URI; id: the app, or null to let the TV choose.
  function launchOperation(operation, id) {
    return call(function (ok, fail) {
      T.application.launchAppControl(new T.ApplicationControl(operation, null, null, null, null), id || null, ok, fail, null);
    });
  }
  var OPERATIONS = { main: 'http://tizen.org/appcontrol/operation/main', default: 'http://tizen.org/appcontrol/operation/default' };
  // A "way" is 'launch:<id>', 'main:<id>', 'default:<id>' or 'setting:' (the standard request).
  function runMethod(method) {
    if (!T || !has(['application', 'launch'])) return Promise.resolve({ mode: 'demo' });
    var i = method.indexOf(':'), kind = method.slice(0, i), id = method.slice(i + 1);
    var run = kind === 'launch' ? launch(id)
      : kind === 'setting' ? launchOperation(SETTINGS_OPERATION, null)
      : launchOperation(OPERATIONS[kind], id);
    return run.then(function () { return { mode: 'native' }; });
  }
  // Ways to try for the TV's settings screen, on this TV.
  function settingsTrials() {
    var list = [];
    function add(id, label) {
      if (!T || !appExists(id)) return;
      ['main', 'default', 'launch'].forEach(function (kind, n) {
        list.push({ method: kind + ':' + id, label: label + ', way ' + (n + 1) });
      });
    }
    add('com.samsung.tv.coba.setting', 'Settings panel');
    add('org.tizen.homesetting', 'Home settings');
    add('com.samsung.tv.quicksetting', 'Quick settings bar');
    list.push({ method: 'setting:', label: 'Standard settings request' });
    return list;
  }
  function openTvSettings() {
    if (!T || !has(['application', 'launch'])) return Promise.resolve({ mode: 'demo' });
    var method = Bezel.store.get('settingsMethod'), chosen = Bezel.store.get('settingsAppId');
    var first = method ? runMethod(method) : chosen ? launch(chosen) : Promise.reject(new Error('no app chosen'));
    return first.catch(function () {
      return launchFirst(SETTINGS_APPS.filter(appExists));
    }).catch(function () {
      if (!has(['application', 'launchAppControl']) || !T.ApplicationControl) throw new Error('no app control');
      return launchOperation(SETTINGS_OPERATION);
    }).then(function () { return { mode: 'native' }; });
  }

  /* ---------- lifecycle and keys ---------- */
  function registerKeys() {
    if (!T || !has(['tvinputdevice', 'registerKey'])) return;
    OPTIONAL_KEYS.forEach(function (k) {
      try { T.tvinputdevice.registerKey(k); } catch (e) { /* not on this remote */ }
    });
  }
  function onVisible(fn) {
    document.addEventListener('visibilitychange', function () { if (!document.hidden) fn(); });
  }
  // Fired when the TV re-opens Bezel (Home, autorun) without reloading it.
  function onRelaunch(fn) { window.addEventListener('appcontrol', fn); }

  /* ---------- what this TV supports (TV check screen) ---------- */
  function capability(key) {
    try { return String(T.systeminfo.getCapability(key)); } catch (e) { return '—'; }
  }
  function report() {
    var lines = [];
    var mode = RootBackend ? 'root' : (T ? 'tizen' : 'browser');
    lines.push(['Backend', mode]);
    if (T) {
      lines.push(['Tizen version', capability('http://tizen.org/feature/platform.version')]);
      lines.push(['Model', capability('http://tizen.org/system/model_name')]);
      ['application', 'systeminfo', 'tvwindow', 'tvinputdevice'].forEach(function (api) {
        lines.push(['API ' + api, has([api]) ? 'yes' : 'NO']);
      });
      lines.push(['Samsung Home app', SAMSUNG_HOME_APP + (appExists(SAMSUNG_HOME_APP) ? ' · found' : ' · NOT FOUND')]);
      lines.push(['TV viewer app', VIEWER_APP + (appExists(VIEWER_APP) ? ' · found' : ' · NOT FOUND')]);
      lines.push(['Settings app', SETTINGS_APPS.filter(appExists).join(', ') || 'none of the usual IDs']);
      lines.push(['This app', selfId() || '—']);
    }
    var settingsLike = !T ? Promise.resolve() : listAllApps().then(function (apps) {
      var ids = apps.filter(function (a) { return SETTINGS_LIKE.test(a.id + ' ' + a.name); }).map(function (a) { return a.id; });
      lines.push(['Settings-like apps', ids.join(', ') || 'none']);
    }, function () {});
    return settingsLike.then(readPorts).then(function (ports) {
      lines.push(['HDMI ports', ports.map(function (p) {
        return p.label + (p.detected ? ' "' + p.detected + '"' : '') + (p.connected ? ' on' : ' off') + (p.active ? ' (active)' : '');
      }).join(' · ') || 'none reported']);
      return lines;
    }, function (e) {
      lines.push(['HDMI ports', 'error: ' + (e && e.message || e)]);
      return lines;
    });
  }

  Bezel.caps = {
    get mode() { return RootBackend ? 'root' : (T ? 'tizen' : 'browser'); },
    readPorts: readPorts, watchPorts: watchPorts, switchInput: switchInput, hideInput: hideInput,
    listApps: listApps, listAllApps: listAllApps, launchApp: launchApp,
    openSamsungHome: openSamsungHome, openTvSettings: openTvSettings,
    runMethod: runMethod, settingsTrials: settingsTrials, closeBezel: closeBezel,
    registerKeys: registerKeys, onVisible: onVisible, onRelaunch: onRelaunch, report: report,
    SAMSUNG_HOME_APP: SAMSUNG_HOME_APP, SETTINGS_APPS: SETTINGS_APPS, SETTINGS_LIKE: SETTINGS_LIKE
  };
})(window.Bezel);
