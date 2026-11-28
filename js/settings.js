/* ============================================================
   Bezel — Settings (a sheet on the right).
   Up/Down moves between rows. On a row with a value, Left/Right
   changes it; OK toggles or opens. Everything is saved at once
   and stays on this TV.
   Also: the device picker, app pickers, the TV check screen and
   the update flow.
   ============================================================ */
(function (Bezel) {
  'use strict';

  var D = Bezel.dom, el = D.el;
  var nav = Bezel.nav, store = Bezel.store, home = Bezel.home, catalog = Bezel.catalog, caps = Bezel.caps;
  var themes = Bezel.themes, dialog = Bezel.dialog;
  var SHEET_MARGIN_PX = 160;

  var layer = null, scroll = 0, choices = {};

  var PRIVACY = [
    { id: 'acr', title: 'Viewing Information Services: Off', path: 'Settings › All Settings › General & Privacy › Terms & Privacy › Privacy Choices' },
    { id: 'ads', title: 'Interest-Based Advertisements: Off', path: 'Same menu (Privacy Choices)' },
    { id: 'voice', title: 'Voice Recognition Services: Off', path: 'Same menu. Leave on only if you talk to the remote.' },
    { id: 'custom', title: 'Personalised content and recommendations: Off', path: 'Same menu, if your TV lists them' },
    { id: 'dns', title: 'DNS server: 94.140.14.14 (AdGuard)', path: 'Settings › All Settings › Connection › Network › Network Status › IP Settings › DNS Setting: Enter manually. Undo: Obtain automatically.' },
    { id: 'start', title: 'Start with Smart Hub Home: Off · Autorun Last App: On', path: 'Settings › All Settings › General & Privacy › Start Screen Option' },
    { id: 'tvplus', title: 'Autorun Samsung TV Plus: Off', path: 'Same menu (Start Screen Option), if listed' },
    { id: 'remote', title: 'Power On with Mobile and IP Remote: Off', path: 'Settings › All Settings › Connection › Expert Settings (names vary)' }
  ];
  var ROOT_ONLY = [
    { title: 'Viewing data still sent after opting out', why: 'Testing has found traffic continues. The AdGuard DNS step blocks the known servers; only root can stop the service itself.' },
    { title: 'The voice wake-word microphone path', why: 'Settings can turn voice features off, but only root can stop the services behind them.' },
    { title: 'Samsung system apps and background services', why: 'Most can be hidden, few can be removed. Root can stop them.' }
  ];

  /* ---------- open / close ---------- */
  function open(section) {
    if (layer) return;
    var root = el('div', { class: 'layer settings-layer', id: 'settings-layer' }, [
      el('div', { class: 'sheet', id: 'sheet' }, [el('div', { class: 'sheet-body', id: 'sheet-body' })])
    ]);
    D.screen().appendChild(root);
    layer = { root: root, memory: {}, onBack: close, onFocus: keepInView, onArrow: onArrow, close: close };
    scroll = 0;
    build();
    nav.push(layer, section === 'inputs' ? firstInputFid() : null);
  }
  function close() {
    if (!layer) return;
    layer.root.remove();
    layer = null;
    nav.pop();
    home.applyTheme();
    home.tick();
    home.computeInputs();
    home.render();
  }
  function rebuild(fid) {
    var cur = nav.current();
    build();
    nav.restore(fid || (cur && cur.dataset.fid));
  }
  function firstInputFid() {
    var p = home.state.ports[0];
    return p ? 'set-in-' + p.key : 'set-empty-ports';
  }
  function keepInView(n) {
    var body = document.getElementById('sheet-body');
    if (!body || !body.contains(n)) return;
    var sheet = body.parentNode;
    var top = n.offsetTop, bottom = top + n.offsetHeight, height = sheet.clientHeight;
    if (bottom - scroll > height - SHEET_MARGIN_PX) scroll = bottom - height + SHEET_MARGIN_PX;
    if (top - scroll < SHEET_MARGIN_PX) scroll = top - SHEET_MARGIN_PX;
    scroll = Bezel.util.clamp(scroll, 0, Math.max(0, body.offsetHeight - height + 80));
    body.style.transform = 'translateY(' + (-scroll) + 'px)';
  }
  function onArrow(n, delta) {
    var fn = choices[n.dataset.fid];
    if (!fn) return false;
    fn(delta);
    return true;
  }

  /* ---------- row builders ---------- */
  function section(title, rows) {
    return el('section', { class: 'sgroup' }, [
      el('div', { class: 'sg-label' }, [el('span', { text: title }), el('div', { class: 'rule' })])
    ].concat(rows));
  }
  function row(fid, title, desc, value, onclick, extraClass) {
    return el('div', { class: 'srow' + (fid ? ' focusable' : '') + (extraClass ? ' ' + extraClass : ''), fid: fid, onclick: onclick }, [
      el('div', { class: 'srow-text' }, [
        el('div', { class: 'srow-title', text: title }),
        desc ? el('div', { class: 'srow-desc', text: desc }) : null
      ]),
      value === null || value === undefined ? null : el('div', { class: 'srow-value' }, value)
    ]);
  }
  function toggle(fid, title, desc, on, onChange) {
    return row(fid, title, desc, el('span', { class: 'switch' + (on ? ' on' : ''), role: 'switch', 'aria-checked': on ? 'true' : 'false' }),
      function () { onChange(!on); rebuild(fid); });
  }
  // A value picked with Left/Right from a list of { value, label }.
  // OK steps to the next value, unless onOk is given.
  function choice(fid, title, desc, options, value, onChange, swatch, onOk) {
    var i = Math.max(0, options.map(function (o) { return o.value; }).indexOf(value));
    choices[fid] = function (delta) {
      var next = options[(i + delta + options.length) % options.length];
      onChange(next.value);
      rebuild(fid);
    };
    var o = options[i];
    return row(fid, title, desc, el('span', { class: 'picker' }, [
      el('span', { class: 'arrow', text: '‹' }),
      swatch && o.color ? el('span', { class: 'swatch', style: { background: o.color } }) : null,
      el('span', { class: 'picker-value', text: o.label }),
      el('span', { class: 'arrow', text: '›' })
    ]), onOk || function () { choices[fid](1); });
  }
  function link(fid, title, desc, valueText, onclick) {
    return row(fid, title, desc, el('span', { class: 'link' }, [el('span', { class: 'link-text', text: valueText || '' }), el('span', { class: 'arrow', text: '›' })]), onclick);
  }

  /* ---------- the sheet ---------- */
  function build() {
    var body = D.clear(document.getElementById('sheet-body'));
    var cfg = store.all();
    choices = {};
    var ui = Bezel.ui;

    body.appendChild(el('header', { class: 'sheet-head' }, [
      el('div', { class: 'eyebrow', text: 'BEZEL' }),
      el('h2', { class: 'sheet-title', text: 'Settings' }),
      el('div', { class: 'sheet-sub', text: 'v' + ui.version + (ui.source === 'update' ? ' · downloaded update' : ' · built-in') +
        ' · ' + (caps.mode === 'browser' ? 'web preview' : 'on your TV') })
    ]));

    /* Inputs */
    var deviceOptions = [{ value: 'auto', label: 'Automatic' }].concat(catalog.DEVICES.map(function (d) { return { value: d.key, label: d.label }; }));
    var inputRows = home.state.ports.map(function (p) {
      var c = cfg.inputs[p.key] || { device: 'auto', hidden: false };
      var info = catalog.describeInput(p, c);
      var fid = 'set-in-' + p.key;
      var desc = (p.detected ? 'Your TV calls it "' + p.detected + '"' : 'Not recognised by the TV') +
        ' · ' + (p.connected ? 'signal' : 'no signal') + (c.hidden ? ' · hidden' : '') + ' · ‹ › picture · OK more';
      var title = info.label === p.label ? p.label : p.label + ' · ' + info.label;
      return choice(fid, title, desc, deviceOptions, c.device, function (v) {
        home.setInputChoice(p.key, { device: v });
      }, false, function () { inputMenu(p, c); });
    });
    if (!inputRows.length) inputRows.push(row('set-in-none', 'No HDMI inputs reported', 'Plug a device in and it appears here.', null, function () {}));
    inputRows.push(toggle('set-empty-ports', 'Hide empty HDMI ports',
      'Ports with no signal and nothing recognised stay off the home row.', cfg.hideEmptyPorts,
      function (v) { store.set('hideEmptyPorts', v); }));
    body.appendChild(section('INPUTS', inputRows));

    /* Home row */
    var pinCount = home.pins().length;
    body.appendChild(section('HOME ROW', [
      link('set-pins', 'Pinned apps', 'Choose apps in All apps. To reorder, hold OK on an app in the home row.',
        pinCount + ' pinned', function () { close(); Bezel.appsView.open({ edit: true }); })
    ]));

    /* Look */
    var accentOptions = [{ value: 'calendar', label: 'Calendar', color: 'var(--accent)' }].concat(Object.keys(themes.ACCENTS).map(function (k) {
      return { value: k, label: themes.ACCENTS[k].label, color: themes.ACCENTS[k].color };
    }));
    var m = cfg.moments;
    function setMoment(key) { return function (v) { var next = JSON.parse(JSON.stringify(store.get('moments'))); next[key] = v; store.set('moments', next); home.applyTheme(); }; }
    body.appendChild(section('LOOK', [
      choice('set-accent', 'Accent colour', 'Follow the calendar, or keep one colour.', accentOptions, cfg.accent,
        function (v) { store.set('accent', v); home.applyTheme(); }, true),
      toggle('set-m-seasons', 'Seasons and solstices', 'Quiet colour shifts through the year.', m.seasons, setMoment('seasons')),
      toggle('set-m-holidays', 'Christmas to Reyes', '20 December to 6 January, New Year included.', m.holidays, setMoment('holidays')),
      toggle('set-m-engineer', 'Engineer days', "Pi Day, Ada Lovelace Day, Programmers' Day.", m.engineer, setMoment('engineer')),
      toggle('set-m-birthday', 'Birthday month', 'A gold accent through your birth month (set below).', m.birthday, setMoment('birthday')),
      toggle('set-clock24', '24-hour clock', null, cfg.clock24, function (v) { store.set('clock24', v); home.tick(); }),
      choice('set-idle', 'Dim when idle', 'Protects the OLED panel: fades to a drifting clock. Any key wakes it.',
        [{ value: 10, label: 'After 10 min' }, { value: 30, label: 'After 30 min' }, { value: 0, label: 'Never' }],
        cfg.idleMinutes, function (v) { store.set('idleMinutes', v); })
    ]));

    /* You */
    var monthOptions = [{ value: 0, label: 'Not set' }].concat(themes.MONTHS.map(function (name, i) { return { value: i + 1, label: name }; }));
    var nameInput = el('input', { class: 'text-input', type: 'text', maxlength: '24', value: cfg.name, placeholder: 'Your name', 'aria-label': 'Your name' });
    nameInput.addEventListener('blur', function () {
      if (nameInput.value !== store.get('name')) { store.set('name', nameInput.value); home.tick(); rebuild('set-name'); }
    });
    var nameRow = row('set-name', 'Name', 'Shown in the greeting. Press OK to type.', nameInput, function () { nameInput.focus(); });
    body.appendChild(section('YOU · KEPT ON THIS TV ONLY', [
      nameRow,
      choice('set-birth', 'Birth month', 'For the birthday-month look.', monthOptions, cfg.birthMonth,
        function (v) { store.set('birthMonth', v); home.applyTheme(); })
    ]));

    /* Privacy */
    var done = cfg.privacyDone;
    var privacyRows = [link('set-privacy-open', 'Open the TV settings', 'Then follow the list below. Tick each step as you go.', '', home.openTvSettings)];
    PRIVACY.forEach(function (p) {
      var isDone = !!done[p.id];
      privacyRows.push(el('div', { class: 'srow check focusable' + (isDone ? ' done' : ''), fid: 'set-priv-' + p.id, onclick: function () {
        var next = JSON.parse(JSON.stringify(store.get('privacyDone')));
        if (next[p.id]) delete next[p.id]; else next[p.id] = true;
        store.set('privacyDone', next);
        rebuild('set-priv-' + p.id);
      } }, [
        el('span', { class: 'box' }, isDone ? [D.icon('check')] : null),
        el('div', { class: 'srow-text' }, [el('div', { class: 'srow-title', text: p.title }), el('div', { class: 'srow-desc mono', text: p.path })])
      ]));
    });
    ROOT_ONLY.forEach(function (r, i) {
      privacyRows.push(el('div', { class: 'srow check locked focusable', fid: 'set-root-' + i }, [
        el('span', { class: 'box' }, [D.icon('lock')]),
        el('div', { class: 'srow-text' }, [
          el('div', { class: 'srow-title' }, [r.title, el('span', { class: 'tag', text: 'ROOT ONLY' })]),
          el('div', { class: 'srow-desc', text: r.why })
        ])
      ]));
    });
    body.appendChild(section('PRIVACY · NO ROOT NEEDED', privacyRows));

    /* Updates */
    var updateRows = [link('set-update', 'Check for updates', 'Looks at Bezel on GitHub, only when you press this.', '', runUpdateCheck)];
    if (ui.source === 'update') {
      updateRows.push(link('set-builtin', 'Go back to the installed version',
        'Runs v' + Bezel.builtin.version + ', the copy installed from the PC.', '', function () {
          dialog.confirm('Go back to v' + Bezel.builtin.version + '?', 'Bezel restarts on the version installed from the PC. You can update again later.',
            'Go back', function () { Bezel.useBuiltin(); });
        }));
    }
    var failure = Bezel.lastBundleFailure && Bezel.lastBundleFailure();
    if (failure) {
      updateRows.push(row('set-update-failed', 'Update v' + failure.version + ' was rolled back',
        'It did not start on this TV (' + failure.why + '), so Bezel went back by itself.', null, function () {}));
    }
    body.appendChild(section('UPDATES', updateRows));

    /* Advanced */
    body.appendChild(section('ADVANCED', [
      link('set-check', 'TV check', 'What this TV supports. Take a photo of it if something does not work.', '', openTvCheck),
      link('set-home-app', 'Samsung Home app', 'Used by the Samsung Home button.', cfg.homeAppId || 'Automatic', function () { pickApp('homeAppId', 'Samsung Home app'); }),
      link('set-find-settings', 'Find the TV settings screen', 'Tries each way of opening the TV’s settings; keep the one you want for the TV settings tile.',
        cfg.settingsMethod ? 'Chosen' : 'Automatic', findSettings),
      link('set-settings-app', 'TV Settings app', 'Or pick the app it opens yourself.', cfg.settingsAppId || 'Automatic', function () { pickApp('settingsAppId', 'TV Settings app'); }),
      link('set-close', 'Close Bezel', 'Stops Bezel completely and shows Samsung’s home. It starts fresh the next time you open it.', '', function () {
        dialog.confirm('Close Bezel?', 'Bezel stops and Samsung’s home appears. Open Bezel again from Apps (or switch the TV off and on).', 'Close Bezel', function () {
          caps.closeBezel().then(function (r) { if (r.mode === 'demo') Bezel.toast('On your TV, Bezel closes and Samsung Home appears'); },
            function (e) { Bezel.log.report('close', e); Bezel.toast("Couldn't close Bezel"); });
        });
      }),
      link('set-reset', 'Reset Bezel', 'Back to defaults: pins, inputs and look. The TV and its apps are untouched.', '', function () {
        dialog.confirm('Reset Bezel?', 'Your pins, input pictures and look go back to defaults.', 'Reset', function () {
          store.reset();
          home.applyTheme(); home.tick(); home.computeInputs(); home.render();
          rebuild('set-reset');
          Bezel.toast('Bezel reset');
        });
      })
    ]));
  }

  /* ---------- input options ---------- */
  function inputMenu(port, choiceNow) {
    dialog.menu(port.label, 'INPUT', [
      { label: 'Change picture', primary: true, run: function () { pickDevice(port.key); } },
      { label: choiceNow.hidden ? 'Show on home' : 'Hide from home', run: function () {
        home.setInputChoice(port.key, { hidden: !choiceNow.hidden });
        if (layer) rebuild('set-in-' + port.key);
      } }
    ]);
  }

  // A grid of device pictures; also used from the home row (hold OK on an input).
  function pickDevice(key) {
    var current = (store.get('inputs')[key] || {}).device || 'auto';
    var veil = el('div', { class: 'veil' });
    var close = function () { if (!veil.parentNode) return; veil.remove(); nav.pop(); };
    var tiles = [{ key: 'auto', label: 'Automatic' }].concat(catalog.DEVICES).map(function (d) {
      var pic = d.key === 'auto' ? null : Bezel.asset('img/devices/' + d.key + '.webp');
      return el('div', { class: 'ptile focusable' + (d.key === current ? ' chosen' : ''), fid: 'pick-' + d.key, onclick: function () {
        close();
        home.setInputChoice(key, { device: d.key });
        if (layer) rebuild('set-in-' + key);
      } }, [
        pic ? D.img([pic], 'ptile-img') : D.icon('refresh', 'ptile-auto'),
        el('div', { class: 'ptile-label', text: d.label })
      ]);
    });
    veil.appendChild(el('div', { class: 'dialog wide' }, [
      el('div', { class: 'eyebrow', text: key.replace(':', ' ') }),
      el('h2', { class: 'd-title', text: 'Choose a picture' }),
      el('div', { class: 'pick-grid' }, tiles)
    ]));
    D.screen().appendChild(veil);
    nav.push({ root: veil, onBack: close }, 'pick-' + current);
  }

  /* ---------- app pickers (Samsung Home / TV Settings) ---------- */
  // Shows only the likely matches first; "Show all apps" lists everything.
  function pickApp(key, title, showAll) {
    caps.listAllApps().then(function (apps) {
      var hint = key === 'settingsAppId' ? caps.SETTINGS_LIKE : /home|hub|csfs|launcher/i;
      var likely = apps.filter(function (a) { return hint.test(a.name + ' ' + a.id); });
      var list = showAll || !likely.length ? apps : likely;
      var items = [{ label: 'Automatic', primary: !store.get(key), run: function () { store.set(key, ''); if (layer) rebuild(); } }]
        .concat(list.slice(0, 120).map(function (a) {
          return { label: a.name + '  ·  ' + a.id, primary: store.get(key) === a.id, run: function () { store.set(key, a.id); if (layer) rebuild(); } };
        }));
      if (!showAll && likely.length) {
        items.push({ label: 'Show all apps (' + apps.length + ')…', run: function () { pickApp(key, title, true); } });
      }
      var text = showAll || !likely.length ? 'Every app on this TV.'
        : 'Apps that look right. Pick one, then try the tile; Automatic undoes it.';
      var d = dialog.menu(title, 'CHOOSE AN APP', items, text);
      d.box.classList.add('scrolling');
    }, function (e) { Bezel.toast("Couldn't read the app list"); Bezel.log.report('pick app', e); });
  }

  /* ---------- TV check ---------- */
  function openTvCheck() {
    caps.report().then(function (lines) {
      var ui = Bezel.ui;
      lines.unshift(['Bezel', 'v' + ui.version + ' (' + ui.source + '), base v' + Bezel.BASE_VERSION]);
      var failure = Bezel.lastBundleFailure && Bezel.lastBundleFailure();
      if (failure) lines.push(['Rolled back', 'v' + failure.version + ': ' + failure.why]);
      Bezel.log.entries().slice(-8).forEach(function (p) {
        lines.push(['Problem', p.at.toTimeString().slice(0, 8) + ' ' + p.where + ': ' + p.message]);
      });
      var veil = el('div', { class: 'veil' });
      var close = function () { if (!veil.parentNode) return; veil.remove(); nav.pop(); };
      veil.appendChild(el('div', { class: 'dialog wide' }, [
        el('div', { class: 'eyebrow', text: 'ADVANCED' }),
        el('h2', { class: 'd-title', text: 'TV check' }),
        el('div', { class: 'tvcheck' }, lines.map(function (l) {
          return el('div', { class: 'tvcheck-row' }, [el('span', { class: 'k', text: l[0] }), el('span', { class: 'v', text: l[1] })]);
        })),
        el('div', { class: 'd-actions row' }, [
          el('button', { class: 'd-btn primary focusable', fid: 'tvcheck-qr', onclick: function () { close(); showQr(lines); } }, 'Show as QR code'),
          el('button', { class: 'd-btn focusable', fid: 'tvcheck-ok', onclick: close }, 'Close')
        ])
      ]));
      D.screen().appendChild(veil);
      nav.push({ root: veil, onBack: close });
    });
  }

  // The TV check as a QR code to scan with a phone (one code; a long check is
  // split over a few). The full app list is left out: a TV has hundreds.
  function showQr(lines) {
    Promise.resolve().then(function () {
      var text = ['Bezel TV check, ' + new Date().toISOString().slice(0, 16).replace('T', ' ')]
        .concat(lines.map(function (l) { return l[0] + ': ' + l[1]; }))
        .join('\n');
      var parts = Bezel.qr.pages(text, 1400), page = 0;
      var veil = el('div', { class: 'veil' }), box = el('div', { class: 'dialog qr-dialog' });
      var close = function () { if (!veil.parentNode) return; veil.remove(); nav.pop(); };
      function go(delta) { page = Bezel.util.clamp(page + delta, 0, parts.length - 1); draw(delta > 0 ? 'qr-next' : 'qr-prev'); }
      function draw(focusFid) {
        D.clear(box);
        var code = el('div', { class: 'qr-code' });
        try { code.appendChild(Bezel.qr.svg(parts[page])); }
        catch (e) { code.appendChild(el('div', { class: 'd-text', text: 'Could not make the code: ' + e.message })); }
        box.appendChild(code);
        box.appendChild(el('div', { class: 'qr-side' }, [
          el('div', { class: 'eyebrow', text: 'TV CHECK · CODE ' + (page + 1) + ' OF ' + parts.length }),
          el('h2', { class: 'd-title', text: 'Scan with your phone' }),
          el('p', { class: 'd-text', text: 'Point your phone camera at the code, open the text, copy it, and paste it in your Claude chat.' +
            (parts.length > 1 ? ' Then show the next code.' : '') }),
          el('div', { class: 'd-actions' }, [
            page < parts.length - 1 ? el('button', { class: 'd-btn primary focusable', fid: 'qr-next', onclick: function () { go(1); } }, 'Next code') : null,
            page > 0 ? el('button', { class: 'd-btn focusable', fid: 'qr-prev', onclick: function () { go(-1); } }, 'Previous code') : null,
            el('button', { class: 'd-btn focusable', fid: 'qr-close', onclick: close }, 'Close')
          ])
        ]));
        nav.restore(focusFid);
      }
      veil.appendChild(box);
      D.screen().appendChild(veil);
      nav.push({ root: veil, onBack: close });
      draw('qr-next');
    });
  }

  /* ---------- updates ---------- */
  function runUpdateCheck() {
    Bezel.toast('Checking GitHub for updates…');
    Bezel.updater.check().then(function (r) {
      var remote = r.remote;
      if (r.status === 'available') {
        dialog.menu('Update available', 'v' + Bezel.ui.version + ' → v' + remote.version, [
          { label: 'Later' },
          { label: 'Install now', primary: true, run: function () { install(remote); } }
        ], (remote.notes || []).map(function (n) { return '• ' + n; }).join('\n') || 'Improvements and fixes.');
      } else if (r.status === 'current') {
        dialog.menu("You're up to date", 'UPDATES', [{ label: 'OK', primary: true }], 'Bezel v' + Bezel.ui.version + ' is the newest build.');
      } else if (r.status === 'reinstall') {
        dialog.menu('Update needs the PC', 'v' + remote.version, [{ label: 'OK', primary: true }],
          'This version changes what Bezel may do on your TV, so it must be installed from the PC: ' +
          'download the new bezel.wgt from Bezel’s GitHub Releases page and install it with Apps2Samsung (Install a file…).');
      } else if (r.status === 'offline') {
        dialog.menu('No connection', 'UPDATES', [{ label: 'OK', primary: true }], 'Bezel works offline, but checking for updates needs the internet.');
      } else {
        dialog.menu("Couldn't check", 'UPDATES', [{ label: 'OK', primary: true }], 'GitHub could not be reached just now (' + (r.error || 'unknown error') + ').');
      }
    });
  }
  function install(remote) {
    var veil = el('div', { class: 'veil' });
    var text = el('p', { class: 'd-text', text: 'Downloading…' });
    veil.appendChild(el('div', { class: 'dialog' }, [
      el('div', { class: 'eyebrow', text: 'UPDATING TO v' + remote.version }),
      el('h2', { class: 'd-title', text: 'Installing the update' }),
      text
    ]));
    D.screen().appendChild(veil);
    nav.push({ root: veil, onBack: function () {} });
    Bezel.updater.install(remote, function (doneCount, total) {
      text.textContent = 'Downloaded and checked ' + doneCount + ' of ' + total + ' files…';
    }).then(function () {
      text.textContent = 'Installed. Restarting Bezel…';
      setTimeout(function () { location.reload(); }, 900);
    }, function (e) {
      Bezel.log.report('install update', e);
      veil.remove();
      nav.pop();
      dialog.menu('Update failed', 'NOTHING CHANGED', [{ label: 'OK', primary: true }],
        'Bezel is still on v' + Bezel.ui.version + '. Reason: ' + (e && e.message || e));
    });
  }

  /* ---------- finding the TV's settings screen ----------
     Each way is tried for real; the TV then shows whatever opened. Back in
     Bezel, it asks whether that was the right screen and keeps it if so. */
  var trial = null;   // { method, label, at }
  var TRIAL_ANSWER_MS = 10 * 60000;
  function findSettings() {
    var ways = caps.settingsTrials();
    var items = [{ label: 'Automatic (forget my choice)', run: function () {
      store.set('settingsMethod', ''); store.set('settingsAppId', '');
      if (layer) rebuild('set-find-settings');
      Bezel.toast('The TV settings tile is back to automatic');
    } }].concat(ways.map(function (w) {
      return { label: w.label + (store.get('settingsMethod') === w.method ? '  ✓' : ''), run: function () { tryWay(w); } };
    }));
    var d = dialog.menu('Find the TV settings screen', 'ADVANCED', items,
      'Pick a way: the TV opens whatever it leads to. Come back to Bezel (Home, then Bezel) and say whether it was the screen you want.');
    d.box.classList.add('scrolling');
  }
  function tryWay(w) {
    trial = { method: w.method, label: w.label, at: Date.now() };
    caps.runMethod(w.method).then(function (r) {
      if (r.mode === 'demo') { Bezel.toast('On your TV, this opens: ' + w.label); trial = null; }
    }, function (e) {
      trial = null;
      Bezel.log.report('try ' + w.method, e);
      Bezel.toast(w.label + ' did not open (' + (e && (e.name || e.message) || 'error') + '). Try the next one.');
      findSettings();
    });
  }
  // Called when Bezel comes back to the front.
  function onReturn() {
    if (!trial || Date.now() - trial.at > TRIAL_ANSWER_MS) { trial = null; return; }
    var t = trial;
    trial = null;
    dialog.menu('Was that the settings screen you want?', t.label.toUpperCase(), [
      { label: 'Yes, use this one', primary: true, run: function () {
        store.set('settingsMethod', t.method);
        if (layer) rebuild('set-find-settings');
        Bezel.toast('Saved: the TV settings tile opens it now');
      } },
      { label: 'No, try another way', run: findSettings }
    ]);
  }

  Bezel.settingsView = { open: open, close: close, pickDevice: pickDevice, runUpdateCheck: runUpdateCheck, onReturn: onReturn };
})(window.Bezel);
