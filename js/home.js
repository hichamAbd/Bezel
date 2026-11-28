/* ============================================================
   Bezel — the home screen ("Gallery").
   The highlighted tile fills the screen: its picture on the right,
   its name in large type on the left, its colour in the background.
   One row at the bottom: inputs, then pinned apps, All apps and
   TV settings. Samsung Home and Bezel's settings sit at the top.
   Also hosts the small shared dialogs (options menu, confirm).
   ============================================================ */
(function (Bezel) {
  'use strict';

  var D = Bezel.dom, el = D.el, $ = D.$;
  var catalog = Bezel.catalog, caps = Bezel.caps, store = Bezel.store, nav = Bezel.nav;
  var DIGIT_1 = 49, DIGIT_4 = 52;
  var RAIL_MARGIN_PX = 120;
  var DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  var MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

  var state = { ports: [], inputs: [], apps: [], appsById: {}, theme: null, layer: null, scroll: 0 };
  var views = {};   // fid -> what the hero shows for that tile

  /* ---------- shell ---------- */
  function buildShell() {
    var root = el('div', { id: 'stage', class: 'stage' }, [
      el('div', { class: 'backdrop' }, [el('div', { class: 'bd', id: 'bd-a' }), el('div', { class: 'bd', id: 'bd-b' })]),
      el('div', { class: 'shade' }),
      el('div', { class: 'hero-art', id: 'hero-art' }),
      el('header', { class: 'topbar' }, [
        el('div', { class: 'brand' }, [
          el('span', { class: 'mark' }),
          el('div', {}, [el('div', { class: 'word', text: 'BEZEL' }), el('div', { class: 'greet', id: 'greet' })])
        ]),
        el('button', { class: 'chip focusable', fid: 'top-samsung', group: 'top', onclick: openSamsungHome },
          [D.icon('home'), 'Samsung Home']),
        caps.mode === 'browser' ? el('span', { class: 'chip static', text: 'Preview' }) : null,
        el('div', { class: 'spacer' }),
        el('div', { class: 'when' }, [el('div', { class: 'clock', id: 'clock' }), el('div', { class: 'date', id: 'date' })]),
        el('button', { class: 'chip square focusable', fid: 'top-settings', group: 'top', 'aria-label': 'Bezel settings',
          onclick: function () { Bezel.settingsView.open(); } }, [D.icon('gear')])
      ]),
      el('section', { class: 'hero', id: 'hero' }, [
        el('div', { class: 'eyebrow', id: 'hero-eyebrow' }),
        el('h1', { class: 'title', id: 'hero-title' }),
        el('div', { class: 'meta', id: 'hero-meta' })
      ]),
      el('nav', { class: 'rail', id: 'rail' }, [el('div', { class: 'track', id: 'track' })])
    ]);
    var source = el('div', { id: 'sourceview', class: 'sourceview' }, [
      el('div', { class: 'sv-card' }, [
        el('div', { class: 'eyebrow', id: 'sv-eyebrow' }),
        el('div', { class: 'sv-title', id: 'sv-title' }),
        el('div', { class: 'sv-hint', id: 'sv-hint' })
      ])
    ]);
    var screen = D.screen();
    screen.appendChild(root);
    screen.appendChild(source);
    screen.appendChild(el('div', { id: 'toast', class: 'toast', role: 'status' }));
  }

  /* ---------- data ---------- */
  function computeInputs() {
    var cfg = store.all();
    state.inputs = state.ports.map(function (p) { return catalog.describeInput(p, cfg.inputs[p.key]); })
      .filter(function (i) { return !i.hidden && !(cfg.hideEmptyPorts && !i.connected && !i.known); });
  }
  // The TV reports port changes often (HDMI-CEC chatter); redrawing the row
  // each time made Bezel lag. Redraw only when something visible changed.
  var portsShown = '';
  function refreshInputs() {
    return caps.readPorts().then(function (ports) {
      state.ports = ports;
      var sig = JSON.stringify(ports.map(function (p) { return [p.key, p.detected, p.connected, p.active]; }));
      if (sig === portsShown) return;
      portsShown = sig;
      computeInputs();
      render();
    }).catch(function (e) { Bezel.log.report('read inputs', e); });
  }
  // The TV lists hundreds of apps; reading them is slow. Coming back to Bezel
  // re-reads them at most every few minutes (All apps always re-reads).
  var APPS_REFRESH_MS = 5 * 60000;
  var appsReadAt = 0;
  function refreshApps(lazy) {
    if (lazy && Date.now() - appsReadAt < APPS_REFRESH_MS) return Promise.resolve();
    appsReadAt = Date.now();
    return caps.listApps().then(function (apps) {
      state.apps = apps;
      state.appsById = {};
      apps.forEach(function (a) { state.appsById[a.id] = a; });
      render();
    }).catch(function (e) { Bezel.log.report('read apps', e); render(); });
  }
  function pins() {
    var list = store.get('pins');
    if (list === null && caps.mode === 'browser') list = catalog.MOCK_PINS;   // demo row for the preview
    return list || [];
  }
  function setPins(list) { store.set('pins', list); }
  function pinnedApps() {
    return pins().map(function (id) { return state.appsById[id]; }).filter(Boolean);
  }

  /* ---------- tiles ---------- */
  function appIcon(app, cls) {
    var box = el('div', { class: cls, style: { '--h': String(catalog.appHue(app.name)) } });
    var mono = el('span', { class: 'mono', text: catalog.monogram(app.name) });
    if (app.icons && app.icons.length && store.get('letterIcons').indexOf(app.id) < 0) {
      box.appendChild(D.img(app.icons, null, function (img) { img.remove(); box.appendChild(mono); }));
    } else {
      box.appendChild(mono);
    }
    return box;
  }

  function inputTile(input) {
    var fid = 'in-' + input.key;
    views[fid] = {
      eyebrow: input.port + (input.active ? ' · ON SCREEN' : '') + ' · INPUT',
      title: input.label,
      meta: (input.connected ? 'Connected' : 'No signal') + ' · Press OK to switch',
      art: { kind: 'device', src: input.picture, icon: 'hdmi' },
      backdrop: { image: input.backdrop, hue: input.hue }
    };
    var cover = el('div', { class: 'cover' });
    if (input.picture) {
      cover.appendChild(D.img([Bezel.asset(input.picture)], null, function (img) {
        img.remove(); cover.appendChild(D.icon('hdmi', 'fallback'));
      }));
    } else {
      cover.appendChild(D.icon('hdmi', 'fallback'));
    }
    return el('div', { class: 'tile input focusable' + (input.connected ? '' : ' off'), fid: fid, group: 'rail',
      onclick: function () { activateInput(input); } }, [
      cover,
      el('div', { class: 'tile-text' }, [
        el('div', { class: 'tile-label', text: input.label }),
        el('div', { class: 'tile-sub' }, [el('span', { class: 'dot' + (input.connected ? ' on' : '') }), input.port])
      ])
    ]);
  }

  function appTile(app) {
    var fid = 'app-' + app.id;
    views[fid] = {
      eyebrow: 'APP',
      title: app.name,
      meta: 'Press OK to open · Hold OK for options',
      art: { kind: 'app', app: app },
      backdrop: { hue: catalog.appHue(app.name) }
    };
    return el('div', { class: 'tile app focusable', fid: fid, group: 'rail', onclick: function () { openApp(app); } }, [
      appIcon(app, 'app-icon'),
      el('div', { class: 'tile-label', text: app.name })
    ]);
  }

  function utilTile(fid, iconName, label, view, onclick) {
    views[fid] = view;
    return el('div', { class: 'tile util focusable', fid: fid, group: 'rail', onclick: onclick }, [
      D.icon(iconName, 'util-icon'),
      el('div', { class: 'tile-label', text: label })
    ]);
  }

  function render() {
    var track = $('#track');
    if (!track) return;
    var cur = nav.current();
    var focusedFid = cur && $('#stage').contains(cur) ? cur.dataset.fid : null;
    views = {
      'top-samsung': { eyebrow: 'SAMSUNG', title: 'Samsung Home', meta: "Opens Samsung's own home screen", art: { kind: 'icon', icon: 'home' }, backdrop: { hue: 220 } },
      'top-settings': { eyebrow: 'BEZEL', title: 'Settings', meta: 'Inputs, look, privacy and updates', art: { kind: 'icon', icon: 'gear' }, backdrop: { hue: 200 } }
    };
    D.clear(track);

    var inputs = state.inputs.map(inputTile);
    if (!inputs.length) {
      inputs.push(utilTile('no-inputs', 'hdmi', 'No inputs',
        { eyebrow: 'INPUTS', title: 'No inputs', meta: 'Nothing is plugged in, or every input is hidden. Press OK to choose.', art: { kind: 'icon', icon: 'hdmi' }, backdrop: { hue: 200 } },
        function () { Bezel.settingsView.open('inputs'); }));
    }
    track.appendChild(el('div', { class: 'group' }, [el('div', { class: 'glabel', text: 'INPUTS' }), el('div', { class: 'tiles' }, inputs)]));

    var apps = pinnedApps().map(appTile);
    if (!apps.length) {
      apps.push(utilTile('pin-hint', 'plus', 'Pin apps',
        { eyebrow: 'APPS', title: 'Pin your apps', meta: 'Open All apps, hold OK on an app, then choose Pin to home.', art: { kind: 'icon', icon: 'pin' }, backdrop: { hue: 200 } },
        function () { Bezel.appsView.open(); }));
    }
    apps.push(utilTile('all-apps', 'grid', 'All apps',
      { eyebrow: 'LIBRARY', title: 'All apps', meta: state.apps.filter(function (a) { return !a.system; }).length + ' apps · Pin your favourites here', art: { kind: 'icon', icon: 'grid' }, backdrop: { hue: 200 } },
      function () { Bezel.appsView.open(); }));
    apps.push(utilTile('tv-settings', 'tv', 'TV settings',
      { eyebrow: 'SYSTEM', title: 'TV settings', meta: 'Picture, sound, network and privacy', art: { kind: 'icon', icon: 'gear' }, backdrop: { hue: 210 } },
      openTvSettings));
    track.appendChild(el('div', { class: 'group' }, [el('div', { class: 'glabel', text: 'APPS' }), el('div', { class: 'tiles' }, apps)]));

    if (state.layer && nav.top() === state.layer) nav.restore(focusedFid);
  }

  /* ---------- hero (follows focus) ---------- */
  var bdFront = 'a', heroKey = '';
  function setBackdrop(b) {
    var key = b.image ? 'img:' + b.image : 'hue:' + b.hue;
    if (key === heroKey) return;
    heroKey = key;
    $('#bd-' + bdFront).classList.remove('on');
    bdFront = bdFront === 'a' ? 'b' : 'a';
    var next = $('#bd-' + bdFront);
    next.style.setProperty('--h', String(b.hue || 200));
    next.style.backgroundImage = b.image ? 'url("' + Bezel.asset(b.image) + '")' : '';
    next.classList.toggle('glow', !b.image);
    next.classList.add('on');
  }
  function setArt(art) {
    var box = $('#hero-art');
    Array.prototype.slice.call(box.children).forEach(function (old) {
      old.classList.add('out');
      setTimeout(function () { old.remove(); }, 450);
    });
    var node;
    if (art.kind === 'device' && art.src) {
      node = el('div', { class: 'art device' }, [D.img([Bezel.asset(art.src)], null, function (img) { img.remove(); })]);
    } else if (art.kind === 'app') {
      node = el('div', { class: 'art app', style: { '--h': String(catalog.appHue(art.app.name)) } }, [appIcon(art.app, 'app-hero')]);
    } else {
      node = el('div', { class: 'art glyph' }, [D.icon(art.icon || 'hdmi')]);
    }
    box.appendChild(node);
  }
  var showHero = Bezel.util.debounce(function (fid) {
    var v = views[fid];
    if (!v) return;
    $('#hero-eyebrow').textContent = v.eyebrow;
    $('#hero-title').textContent = v.title;
    $('#hero-meta').textContent = v.meta;
    setArt(v.art);
    setBackdrop(v.backdrop);
  }, 120);

  function keepInView(n) {
    var rail = $('#rail'), track = $('#track');
    if (!rail.contains(n)) return;
    var left = 0, p = n;
    while (p && p !== track) { left += p.offsetLeft; p = p.offsetParent; }
    // The row starts after the rail's left padding; only the rest is visible.
    var right = left + n.offsetWidth;
    var width = rail.clientWidth - parseFloat(getComputedStyle(rail).paddingLeft);
    var max = Math.max(0, track.scrollWidth - width + RAIL_MARGIN_PX);
    if (right - state.scroll > width - RAIL_MARGIN_PX) state.scroll = right - width + RAIL_MARGIN_PX;
    if (left - state.scroll < RAIL_MARGIN_PX) state.scroll = left - RAIL_MARGIN_PX;
    state.scroll = Bezel.util.clamp(state.scroll, 0, max);
    track.style.transform = 'translateX(' + (-state.scroll) + 'px)';
  }
  function onFocus(n) {
    keepInView(n);
    showHero(n.dataset.fid);
  }

  /* ---------- actions ---------- */
  // One thing at a time: the TV can take a few seconds to open an app or an
  // input, and more presses meanwhile would queue more launches. They are
  // ignored (with a reminder) until the first one finishes.
  var BUSY_MS = 6000;
  var busyUntil = 0;
  function once(label, start) {
    var now = Date.now();
    if (now < busyUntil) { Bezel.toast('Opening ' + label + '…'); return; }
    busyUntil = now + BUSY_MS;
    if (caps.mode !== 'browser') Bezel.toast('Opening ' + label + '…');
    start().then(notBusy, notBusy);
  }
  function notBusy() { busyUntil = 0; }

  function activateInput(input) {
    once(input.label, function () {
      return caps.switchInput(input).then(function (r) {
        if (r.mode === 'demo' || r.mode === 'embedded') showSource(input, r.mode);
      }, function (e) {
        Bezel.log.report('switch input', e);
        Bezel.toast("Couldn't switch to " + input.port);
      });
    });
  }
  function showSource(input, mode) {
    var v = $('#sourceview');
    $('#sv-eyebrow').textContent = input.port + (mode === 'demo' ? ' · PREVIEW' : '');
    $('#sv-title').textContent = input.label;
    $('#sv-hint').textContent = mode === 'demo'
      ? 'On your TV, the screen switches to this input. Press Back to return.'
      : 'Press Back to return to Bezel.';
    v.classList.toggle('embedded', mode === 'embedded');
    v.classList.add('open');
    nav.push({ root: v, onBack: closeSource, isSource: true });
  }
  function closeSource() {
    var v = $('#sourceview');
    if (!v.classList.contains('open')) return;
    caps.hideInput();
    v.classList.remove('open');
    nav.pop();
  }
  function openApp(app) {
    once(app.name, function () {
      return caps.launchApp(app.id).then(function (r) {
        if (r.mode === 'demo') Bezel.toast('Opens ' + app.name + ' on your TV');
      }, function (e) {
        Bezel.log.report('open app', e);
        Bezel.toast("Couldn't open " + app.name);
      });
    });
  }
  function openSamsungHome() {
    once('Samsung Home', function () {
      return caps.openSamsungHome().then(function (r) {
        if (r.mode === 'demo') Bezel.toast("Opens Samsung's home screen on your TV");
      }, function (e) {
        Bezel.log.report('samsung home', e);
        Bezel.toast("Couldn't open Samsung Home. Choose its app in Settings › Advanced.");
      });
    });
  }
  function openTvSettings() {
    once('TV settings', function () {
      return caps.openTvSettings().then(function (r) {
        if (r.mode === 'demo') Bezel.toast("Opens the TV's Settings on your TV");
      }, function (e) {
        Bezel.log.report('tv settings', e);
        Bezel.toast("Couldn't find the TV's Settings app. Choose it in Settings › Advanced.");
      });
    });
  }

  /* ---------- options (hold OK) ---------- */
  function movePin(id, delta) {
    var list = pins().slice(), i = list.indexOf(id), j = i + delta;
    if (i < 0 || j < 0 || j >= list.length) return;
    list.splice(i, 1);
    list.splice(j, 0, id);
    setPins(list);
    render();
  }
  function onLongPress(n) {
    var fid = n.dataset.fid || '';
    if (fid.indexOf('in-') === 0) {
      var input = state.inputs.filter(function (i) { return 'in-' + i.key === fid; })[0];
      if (!input) return;
      dialog.menu(input.label, input.port, [
        { label: 'Switch to ' + input.port, run: function () { activateInput(input); } },
        { label: 'Change picture', run: function () { Bezel.settingsView.pickDevice(input.key); } },
        { label: 'Hide this input', run: function () { setInputChoice(input.key, { hidden: true }); } }
      ]);
    } else if (fid.indexOf('app-') === 0) {
      var app = state.appsById[fid.slice(4)];
      if (!app) return;
      dialog.menu(app.name, 'ON YOUR HOME ROW', [
        { label: 'Open', run: function () { openApp(app); } },
        { label: 'Move left', run: function () { movePin(app.id, -1); nav.restore(fid); } },
        { label: 'Move right', run: function () { movePin(app.id, 1); nav.restore(fid); } },
        { label: 'Remove from home', run: function () { setPins(pins().filter(function (id) { return id !== app.id; })); render(); } },
        { label: iconToggleLabel(app), run: function () { toggleLetterIcon(app); nav.restore(fid); } }
      ]);
    }
  }
  function iconToggleLabel(app) {
    return store.get('letterIcons').indexOf(app.id) < 0 ? 'Use a letter instead of its picture' : 'Use its picture again';
  }
  function toggleLetterIcon(app) {
    var list = store.get('letterIcons');
    store.set('letterIcons', list.indexOf(app.id) < 0 ? list.concat([app.id]) : list.filter(function (id) { return id !== app.id; }));
    render();
  }
  function setInputChoice(key, patch) {
    var inputs = JSON.parse(JSON.stringify(store.get('inputs')));
    var cur = inputs[key] || { device: 'auto', hidden: false };
    Object.keys(patch).forEach(function (k) { cur[k] = patch[k]; });
    inputs[key] = cur;
    store.set('inputs', inputs);
    computeInputs();
    render();
  }

  function onKey(code) {
    if (code >= DIGIT_1 && code <= DIGIT_4) {
      var n = code - DIGIT_1 + 1;
      var input = state.inputs.filter(function (i) { return i.number === n; })[0];
      if (input) activateInput(input);
      return true;
    }
    var K = nav.KEY;
    if (code === K.RED) { openSamsungHome(); return true; }
    if (code === K.GREEN) { Bezel.appsView.open(); return true; }
    if (code === K.YELLOW) { openTvSettings(); return true; }
    if (code === K.BLUE) { Bezel.settingsView.open(); return true; }
    return false;
  }

  /* ---------- clock, greeting, theme ---------- */
  function applyTheme() {
    state.theme = Bezel.themes.resolve(store.all(), new Date());
    Bezel.themes.apply(state.theme);
  }
  function tick() {
    var d = new Date(), cfg = store.all();
    var h = d.getHours(), m = Bezel.util.pad2(d.getMinutes());
    $('#clock').textContent = cfg.clock24 ? Bezel.util.pad2(h) + ':' + m : ((h % 12) || 12) + ':' + m + (h < 12 ? ' AM' : ' PM');
    var label = state.theme && state.theme.label ? ' · ' + state.theme.label.toUpperCase() : '';
    $('#date').textContent = DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + label;
    var greet = state.theme && state.theme.birthdayMonth ? 'BIRTHDAY MONTH'
      : (h < 5 ? 'GOOD NIGHT' : h < 12 ? 'GOOD MORNING' : h < 19 ? 'GOOD AFTERNOON' : 'GOOD EVENING');
    $('#greet').textContent = greet + (cfg.name ? ' · ' + cfg.name.toUpperCase() : '');
  }
  function scheduleTick() {
    tick();
    setTimeout(function () {
      if (new Date().getMinutes() === 0) applyTheme();   // new hour: the calendar may have moved on
      scheduleTick();
    }, 60000 - (Date.now() % 60000) + 50);
  }

  /* ---------- shared dialogs ---------- */
  var dialog = {
    // items: [{ label, run }] — a vertical list of actions.
    menu: function (title, eyebrow, items, text) {
      var veil = el('div', { class: 'veil' });
      var close = function () { if (!veil.parentNode) return; veil.remove(); nav.pop(); };
      var box = el('div', { class: 'dialog', role: 'dialog', 'aria-label': title }, [
        el('div', { class: 'eyebrow', text: eyebrow || 'OPTIONS' }),
        el('h2', { class: 'd-title', text: title }),
        text ? el('p', { class: 'd-text', text: text }) : null,
        el('div', { class: 'd-actions' }, items.map(function (it, i) {
          return el('button', { class: 'd-btn focusable' + (it.primary ? ' primary' : ''), fid: 'dlg-' + i,
            onclick: function () { close(); if (it.run) it.run(); } }, it.label);
        }))
      ]);
      veil.appendChild(box);
      D.screen().appendChild(veil);
      // Long lists (app pickers) scroll inside the dialog to follow focus.
      nav.push({ root: veil, onBack: close, onFocus: function (n) { if (box.classList.contains('scrolling')) n.scrollIntoView({ block: 'nearest' }); } });
      return { close: close, box: box };
    },
    confirm: function (title, text, yesLabel, onYes) {
      return dialog.menu(title, 'CONFIRM', [
        { label: 'Cancel' },
        { label: yesLabel, run: onYes, primary: true }
      ], text);
    }
  };
  Bezel.dialog = dialog;

  /* ---------- public ---------- */
  function start() {
    buildShell();
    applyTheme();
    scheduleTick();
    state.layer = { root: $('#stage'), memory: {}, onBack: function () {}, onFocus: onFocus, onLongPress: onLongPress, onKey: onKey };
    return Promise.all([refreshInputs(), refreshApps()]).then(function () {
      var first = $('#track .tile');
      nav.push(state.layer, first ? first.dataset.fid : null);
      caps.watchPorts(Bezel.util.debounce(refreshInputs, 400));
    });
  }
  function backToHome() {
    while (nav.depth() > 1) {
      var top = nav.top();
      if (top.isSource) { closeSource(); continue; }
      if (top.root && top.root.classList.contains('veil')) { top.root.remove(); nav.pop(); continue; }
      if (top.close) { top.close(); continue; }
      nav.pop();
    }
  }

  Bezel.home = {
    start: start, render: render, refreshInputs: refreshInputs, refreshApps: refreshApps,
    applyTheme: applyTheme, tick: tick, computeInputs: computeInputs, closeSource: closeSource,
    backToHome: backToHome, pins: pins, setPins: setPins, setInputChoice: setInputChoice,
    openApp: openApp, openTvSettings: openTvSettings, appIcon: appIcon, notBusy: notBusy,
    iconToggleLabel: iconToggleLabel, toggleLetterIcon: toggleLetterIcon, state: state
  };
})(window.Bezel);
