/* ============================================================
   Bezel — remote-control navigation.
   Arrows move focus by geometry, OK activates, Back closes the top
   layer. Holding OK opens options (enabled once the remote has
   shown it sends key-up events, so a remote without them still
   works with plain presses). Works with a mouse or keyboard too.

   Layers stack: the home screen is the base, and All apps,
   Settings and dialogs push on top. Each layer remembers which
   item was focused in each of its groups (data-group), so moving
   up and back down returns to the same tile.
   ============================================================ */
(function (Bezel) {
  'use strict';

  var KEY = { LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, ENTER: 13, BACK: 10009, ESC: 27, BACKSPACE: 8,
    RED: 403, GREEN: 404, YELLOW: 405, BLUE: 406 };
  var DIRS = { 37: 'left', 38: 'up', 39: 'right', 40: 'down' };
  var LONG_PRESS_MS = 650;

  var layers = [];
  var current = null;
  var keyupSeen = false;
  var enterTimer = null, enterDown = false, longFired = false;
  var listeners = { focus: [], key: [] };

  function top() { return layers[layers.length - 1] || null; }
  function visible(n) { return n.offsetParent !== null || n === document.activeElement; }
  function items(root) {
    return Array.prototype.slice.call(root.querySelectorAll('.focusable'))
      .filter(function (n) { return visible(n) && !n.hasAttribute('data-disabled'); });
  }

  function focus(n) {
    var layer = top();
    if (!n || !layer) return;
    if (current && current !== n) current.classList.remove('focus');
    current = n;
    n.classList.add('focus');
    if (n.dataset.group) layer.memory[n.dataset.group] = n.dataset.fid || null;
    if (layer.onFocus) { try { layer.onFocus(n); } catch (e) { Bezel.log.report('focus', e); } }
    listeners.focus.forEach(function (fn) { fn(n); });
  }
  function byFid(root, fid) {
    if (!fid) return null;
    var list = items(root);
    for (var i = 0; i < list.length; i++) if (list[i].dataset.fid === fid) return list[i];
    return null;
  }

  function rect(n) { var r = n.getBoundingClientRect(); return { r: r, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; }

  function move(dir) {
    var layer = top();
    if (!layer) return;
    var list = items(layer.root);
    if (!current || list.indexOf(current) < 0) { if (list[0]) focus(list[0]); return; }
    var horizontal = dir === 'left' || dir === 'right';
    // A row with a value picker uses left/right to change the value.
    if (horizontal && layer.onArrow && layer.onArrow(current, dir === 'left' ? -1 : 1) === true) return;
    var from = rect(current);
    var best = null, bestScore = Infinity;
    list.forEach(function (n) {
      if (n === current) return;
      var t = rect(n);
      // left/right stay on the same row: the target must overlap vertically
      if (horizontal && (t.r.bottom <= from.r.top + 4 || t.r.top >= from.r.bottom - 4)) return;
      var dx = t.cx - from.cx, dy = t.cy - from.cy, primary, cross;
      if (dir === 'left') { if (dx > -8) return; primary = -dx; cross = Math.abs(dy); }
      else if (dir === 'right') { if (dx < 8) return; primary = dx; cross = Math.abs(dy); }
      else if (dir === 'up') { if (dy > -8) return; primary = -dy; cross = Math.abs(dx); }
      else { if (dy < 8) return; primary = dy; cross = Math.abs(dx); }
      var score = primary + cross * 2.2;
      if (score < bestScore) { bestScore = score; best = n; }
    });
    if (!best) return;
    // Entering another group: return to the tile last used there.
    var group = best.dataset.group;
    if (!horizontal && group && group !== current.dataset.group && layer.memory[group]) {
      best = byFid(layer.root, layer.memory[group]) || best;
    }
    focus(best);
  }

  function activate() { if (current) current.click(); }
  function longPress() {
    var layer = top();
    if (current && layer && layer.onLongPress) layer.onLongPress(current);
  }
  function back() {
    var layer = top();
    if (layer && layer.onBack) layer.onBack();
  }

  function typing() {
    var a = document.activeElement;
    return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA');
  }

  function onKeyDown(e) {
    for (var i = 0; i < listeners.key.length; i++) {
      if (listeners.key[i](e) === true) { e.preventDefault(); return; }   // consumed (e.g. waking from idle)
    }
    var code = e.keyCode;
    if (typing()) {
      if (code === KEY.BACK || code === KEY.ESC || code === KEY.ENTER) { e.preventDefault(); document.activeElement.blur(); }
      return;
    }
    if (DIRS[code]) { e.preventDefault(); move(DIRS[code]); return; }
    if (code === KEY.ENTER) {
      e.preventDefault();
      if (!keyupSeen) { activate(); return; }
      if (enterDown) return;                     // auto-repeat while held
      enterDown = true; longFired = false;
      enterTimer = setTimeout(function () { longFired = true; longPress(); }, LONG_PRESS_MS);
      return;
    }
    if (code === KEY.BACK || code === KEY.ESC || code === KEY.BACKSPACE) { e.preventDefault(); back(); return; }
    var layer = top();
    if (layer && layer.onKey) { if (layer.onKey(code) === true) e.preventDefault(); }
  }
  function onKeyUp(e) {
    if (e.keyCode !== KEY.ENTER) return;
    if (!keyupSeen) { keyupSeen = true; return; }
    if (!enterDown) return;
    enterDown = false;
    clearTimeout(enterTimer);
    if (!longFired && !typing()) activate();
  }

  function init() {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    // Mouse/pointer remotes: focus follows a moving pointer; a resting
    // cursor never steals focus after the screen redraws.
    var lx = -1, ly = -1;
    document.addEventListener('pointermove', function (e) {
      if (e.clientX === lx && e.clientY === ly) return;
      lx = e.clientX; ly = e.clientY;
      var layer = top();
      var n = e.target.closest && e.target.closest('.focusable');
      if (n && layer && layer.root.contains(n) && n !== current) focus(n);
    });
    document.addEventListener('contextmenu', function (e) {
      var n = e.target.closest && e.target.closest('.focusable');
      if (n) { e.preventDefault(); focus(n); longPress(); }
    });
  }

  // layer: { root, onBack, onFocus?, onLongPress?, onKey?(code), onArrow?(node, delta) }
  function push(layer, fid) {
    layer.memory = layer.memory || {};
    layer.prev = current ? current.dataset.fid : null;
    layers.push(layer);
    restore(fid);
  }
  function pop() {
    var layer = layers.pop();
    var under = top();
    if (current) current.classList.remove('focus');
    current = null;
    if (under) restore(layer && layer.prev);
  }
  // Re-focus after a redraw: the given fid, the last one, or the first item.
  function restore(fid) {
    var layer = top();
    if (!layer) return;
    var keep = current ? current.dataset.fid : null;
    var n = byFid(layer.root, fid) || byFid(layer.root, keep) || items(layer.root)[0];
    if (current && current !== n) current.classList.remove('focus');
    current = null;
    if (n) focus(n);
  }

  Bezel.nav = {
    KEY: KEY,
    init: init, push: push, pop: pop, restore: restore, focus: focus, move: move,
    current: function () { return current; },
    depth: function () { return layers.length; },
    top: top,
    onFocus: function (fn) { listeners.focus.push(fn); },
    onAnyKey: function (fn) { listeners.key.push(fn); }
  };
})(window.Bezel);
