/* ============================================================
   Bezel — idle dimming, to protect the OLED panel.
   After the chosen time with no key pressed, the screen fades to
   near-black and a small, dim clock drifts to a new spot every
   minute, so nothing bright stays still. Any key wakes Bezel; that
   key does nothing else.
   ============================================================ */
(function (Bezel) {
  'use strict';

  var DRIFT_MS = 60000;
  var timer = null, driftTimer = null, idle = false, clock = null;

  function minutes() { return Bezel.store.get('idleMinutes'); }

  function place() {
    if (!clock) return;
    var d = new Date();
    clock.textContent = Bezel.util.pad2(d.getHours()) + ':' + Bezel.util.pad2(d.getMinutes());
    clock.style.left = (8 + Math.random() * 72) + '%';
    clock.style.top = (10 + Math.random() * 70) + '%';
  }
  function sleep() {
    if (idle || document.hidden) return;
    idle = true;
    document.body.classList.add('idle');
    place();
    driftTimer = setInterval(place, DRIFT_MS);
  }
  function wake() {
    if (!idle) return false;
    idle = false;
    document.body.classList.remove('idle');
    clearInterval(driftTimer);
    arm();
    return true;
  }
  function arm() {
    clearTimeout(timer);
    var m = minutes();
    if (m > 0) timer = setTimeout(sleep, m * 60000);
  }

  function start() {
    clock = Bezel.dom.el('div', { class: 'idle-clock', 'aria-hidden': 'true' });
    Bezel.dom.screen().appendChild(clock);
    Bezel.nav.onAnyKey(function () {
      var wasIdle = wake();
      arm();
      return wasIdle;   // swallow the key that woke the screen
    });
    var lx = -1, ly = -1;
    document.addEventListener('pointermove', function (e) {
      if (e.clientX === lx && e.clientY === ly) return;   // a redraw under a resting cursor is not activity
      lx = e.clientX; ly = e.clientY;
      if (idle) wake(); else arm();
    });
    Bezel.events.on('settings', function (key) { if (key === 'idleMinutes' || key === '*') arm(); });
    arm();
  }

  Bezel.idle = { start: start, wake: wake, arm: arm, sleep: sleep };
})(window.Bezel);
