/* ============================================================
   Bezel — start-up. Loads settings, draws the home screen, then
   tells the loader the screen started (which confirms a freshly
   downloaded update). Also refreshes inputs, apps and the theme
   whenever the TV brings Bezel back to the front.
   ============================================================ */
(function (Bezel) {
  'use strict';

  Bezel.main = function () {
    // On the TV: no fades or zoom animations (they cost more than they give there).
    if (Bezel.env.tv) document.documentElement.classList.add('tv');
    // Size everything from the real window (1rem = 1/120 of the width on a
    // 16:9 screen), so the whole 16:9 screen always fits, whatever the TV
    // reports for vw/vh.
    var fit = function () {
      var px = Math.min(window.innerWidth / 120, window.innerHeight / 67.5);
      if (px > 0) document.documentElement.style.fontSize = px + 'px';
    };
    fit();
    window.addEventListener('resize', fit);
    Bezel.store.load();
    Bezel.caps.registerKeys();
    Bezel.nav.init();
    Bezel.home.start().then(function () {
      Bezel.idle.start();
      Bezel.bootDone();
      if (!Bezel.env.packaged) previewHooks();
    }, function (e) {
      Bezel.log.report('start', e);
      Bezel.bootDone();
    });

    // Back from an input, an app or Samsung Home.
    Bezel.caps.onVisible(function () {
      Bezel.home.notBusy();
      Bezel.caps.hideInput();
      Bezel.home.closeSource();
      Bezel.home.applyTheme();
      Bezel.home.tick();
      Bezel.home.refreshInputs();
      Bezel.home.refreshApps(true);
      Bezel.idle.arm();
      Bezel.settingsView.onReturn();
    });
    // Opened again by the TV (autorun, Home): start from the home row.
    Bezel.caps.onRelaunch(function () { Bezel.home.backToHome(); });
  };

  // Web preview only, for screenshots and tests (never on the TV):
  //   ?moves=right,right,down,ok   remote presses, in order
  //   ?open=apps | settings        open a screen   ?idle=1  show the idle clock
  //   ?still=1                     no motion (screenshots capture final states)
  function previewHooks() {
    var q = new URLSearchParams(location.search);
    if (!q.toString()) return;
    if (q.get('still') === '1') document.documentElement.classList.add('still');
    // Wait for the fonts: they change text sizes, and so where rows scroll to.
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(function () {
      if (q.get('open') === 'apps') Bezel.appsView.open();
      if (q.get('open') === 'settings') Bezel.settingsView.open();
      (q.get('moves') || '').split(',').filter(Boolean).forEach(function (m) {
        if (m === 'ok') { var n = Bezel.nav.current(); if (n) n.click(); }
        else if (m === 'hold') { var h = Bezel.nav.top(), c = Bezel.nav.current(); if (h && c && h.onLongPress) h.onLongPress(c); }
        else if (m === 'back') { var t = Bezel.nav.top(); if (t && t.onBack) t.onBack(); }
        else Bezel.nav.move(m);
      });
      if (q.get('idle') === '1') Bezel.idle.sleep();
    });
  }
})(window.Bezel);
