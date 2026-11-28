/* ============================================================
   Bezel — All apps.
   Every app on the TV in a grid. OK opens an app; holding OK (or
   "Edit" mode, for remotes that can't hold) offers Pin to home and
   Hide. Pins and hidden apps are stored on the TV only.
   ============================================================ */
(function (Bezel) {
  'use strict';

  var D = Bezel.dom, el = D.el;
  var nav = Bezel.nav, store = Bezel.store, home = Bezel.home;
  var GRID_MARGIN_PX = 140;

  var layer = null, showHidden = false, showSystem = false, editMode = false, scroll = 0;

  function open(opts) {
    if (layer) return;
    editMode = !!(opts && opts.edit);
    showHidden = false;
    showSystem = false;
    scroll = 0;
    var root = el('div', { class: 'layer apps-layer', id: 'apps-layer' });
    D.screen().appendChild(root);
    layer = { root: root, memory: {}, onBack: close, onLongPress: options, onFocus: keepInView, close: close };
    build();
    nav.push(layer);
    home.refreshApps().then(function () { if (layer) rebuild(); });   // pick up newly installed apps
  }
  function close() {
    if (!layer) return;
    layer.root.remove();
    layer = null;
    nav.pop();
  }
  function rebuild(fid) {
    var cur = nav.current();
    build();
    nav.restore(fid || (cur && cur.dataset.fid));
  }

  function build() {
    var root = D.clear(layer.root);
    var hidden = store.get('hiddenApps'), pins = home.pins();
    var all = home.state.apps;
    var systemCount = all.filter(function (a) { return a.system; }).length;
    var mine = all.filter(function (a) { return showSystem || !a.system; });
    var apps = mine.filter(function (a) { return showHidden || hidden.indexOf(a.id) < 0; });
    var hiddenCount = mine.filter(function (a) { return hidden.indexOf(a.id) >= 0; }).length;

    root.appendChild(el('header', { class: 'apps-head' }, [
      el('div', { class: 'eyebrow', text: editMode ? 'LIBRARY · EDITING' : 'LIBRARY' }),
      el('h2', { class: 'apps-title', text: showSystem ? 'All apps, with Samsung system apps' : showHidden ? 'All apps, with hidden ones' : 'All apps' }),
      el('div', { class: 'apps-sub', text: apps.length + ' apps · ' +
        (editMode ? 'OK to pin or hide an app' : 'OK opens · Hold OK to pin or hide') })
    ]));

    var grid = el('div', { class: 'apps-grid', id: 'apps-grid' });
    apps.forEach(function (app) {
      var pinned = pins.indexOf(app.id) >= 0, isHidden = hidden.indexOf(app.id) >= 0;
      var tile = el('div', { class: 'atile focusable' + (isHidden ? ' is-hidden' : ''), fid: 'lib-' + app.id, group: 'grid',
        onclick: function () { if (editMode) options(tile); else home.openApp(app); } }, [
        home.appIcon(app, 'atile-icon'),
        el('div', { class: 'atile-label', text: app.name }),
        pinned ? D.icon('pin', 'atile-pin') : null
      ]);
      grid.appendChild(tile);
    });
    if (!apps.length) grid.appendChild(el('div', { class: 'apps-empty', text: 'No apps found on this TV.' }));
    root.appendChild(el('div', { class: 'apps-viewport' }, [grid]));
    grid.style.transform = 'translateY(' + (-scroll) + 'px)';

    root.appendChild(el('footer', { class: 'apps-foot' }, [
      el('button', { class: 'chip focusable' + (editMode ? ' on' : ''), fid: 'lib-edit', group: 'foot',
        onclick: function () { editMode = !editMode; rebuild('lib-edit'); } },
        [D.icon('pin'), editMode ? 'Done editing' : 'Edit pins']),
      hiddenCount ? el('button', { class: 'chip focusable', fid: 'lib-hidden', group: 'foot',
        onclick: function () { showHidden = !showHidden; rebuild('lib-hidden'); } },
        [D.icon('eye'), showHidden ? 'Hide hidden apps' : 'Show hidden apps (' + hiddenCount + ')']) : null,
      systemCount ? el('button', { class: 'chip focusable', fid: 'lib-system', group: 'foot',
        onclick: function () { showSystem = !showSystem; scroll = 0; rebuild('lib-system'); } },
        [D.icon('tv'), showSystem ? 'Hide system apps' : 'Show system apps (' + systemCount + ')']) : null,
      el('button', { class: 'chip focusable', fid: 'lib-close', group: 'foot', onclick: close }, [D.icon('home'), 'Back to home'])
    ]));
  }

  function keepInView(n) {
    var grid = document.getElementById('apps-grid');
    if (!grid || !grid.contains(n)) return;
    var viewport = grid.parentNode;
    var top = n.offsetTop, bottom = top + n.offsetHeight, height = viewport.clientHeight;
    if (bottom - scroll > height - GRID_MARGIN_PX) scroll = bottom - height + GRID_MARGIN_PX;
    if (top - scroll < GRID_MARGIN_PX / 2) scroll = top - GRID_MARGIN_PX / 2;
    scroll = Bezel.util.clamp(scroll, 0, Math.max(0, grid.scrollHeight - height));
    grid.style.transform = 'translateY(' + (-scroll) + 'px)';
  }

  function options(n) {
    var fid = n.dataset.fid || '';
    if (fid.indexOf('lib-') !== 0) return;
    var app = home.state.appsById[fid.slice(4)];
    if (!app) return;
    var pins = home.pins(), hidden = store.get('hiddenApps');
    var pinned = pins.indexOf(app.id) >= 0, isHidden = hidden.indexOf(app.id) >= 0;
    Bezel.dialog.menu(app.name, 'APP', [
      { label: pinned ? 'Remove from home' : 'Pin to home', primary: !pinned, run: function () {
        home.setPins(pinned ? pins.filter(function (id) { return id !== app.id; }) : pins.concat([app.id]));
        home.render();
        rebuild(fid);
        Bezel.toast(pinned ? app.name + ' removed from home' : app.name + ' pinned to home');
      } },
      { label: isHidden ? 'Show in All apps' : 'Hide from All apps', run: function () {
        store.set('hiddenApps', isHidden ? hidden.filter(function (id) { return id !== app.id; }) : hidden.concat([app.id]));
        if (!isHidden && pinned) home.setPins(pins.filter(function (id) { return id !== app.id; }));
        home.render();
        rebuild(fid);
      } },
      { label: home.iconToggleLabel(app), run: function () { home.toggleLetterIcon(app); rebuild(fid); } },
      { label: 'Open', run: function () { home.openApp(app); } }
    ]);
  }

  Bezel.appsView = { open: open, close: close };
})(window.Bezel);
