/* ============================================================
   Bezel — shared helpers.
   Everything Bezel draws goes through el(): text always goes in
   as text, never as HTML, so an app name or a saved setting can
   never inject markup. The only markup strings are the constant
   icons below.
   ============================================================ */
(function (Bezel) {
  'use strict';

  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'class') n.className = v;
        else if (k === 'text') n.textContent = v;
        else if (k === 'style') Object.keys(v).forEach(function (p) { n.style.setProperty(p, v[p]); });
        else if (k === 'fid') n.dataset.fid = v;
        else if (k === 'group') n.dataset.group = v;
        else if (k.indexOf('on') === 0 && typeof v === 'function') n.addEventListener(k.slice(2), v);
        else n.setAttribute(k, v === true ? '' : v);
      });
    }
    append(n, children);
    return n;
  }
  function append(n, children) {
    if (children === null || children === undefined) return n;
    (Array.isArray(children) ? children : [children]).forEach(function (c) {
      if (c === null || c === undefined || c === false) return;
      n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return n;
  }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); return n; }
  // The 16:9 box everything is drawn in (the whole TV screen).
  function screen() {
    var s = document.getElementById('screen');
    if (!s) { s = el('div', { id: 'screen' }); document.body.appendChild(s); }
    return s;
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* Constant line icons (24px grid, stroke = currentColor). */
  var ICONS = {
    gear: '<circle cx="12" cy="12" r="5.8"/><circle cx="12" cy="12" r="2.2"/><path stroke-width="2.8" stroke-linecap="butt" d="M12 3.4v2.9M12 17.7v2.9M3.4 12h2.9M17.7 12h2.9M5.9 5.9l2.1 2.1M16 16l2.1 2.1M18.1 5.9 16 8M8 16l-2.1 2.1"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    home: '<path d="M3.5 11.2 12 4.5l8.5 6.7"/><path d="M6 9.8V19.5h12V9.8"/>',
    pin: '<path d="M9 3.5h6l-1 6 3.5 3.5h-11L10 9.5z"/><path d="M12 13v7.5"/>',
    check: '<path d="M4.5 12.5l5 5 10-11"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
    refresh: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4.2h-4.2"/>',
    hdmi: '<path d="M4 8.5h16v4.5l-2.5 3h-11L4 13z"/><path d="M8 11.5h8"/>',
    tv: '<rect x="3" y="4.5" width="18" height="12" rx="1.8"/><path d="M8.5 20h7"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    shield: '<path d="M12 3.2 19 6v5.6c0 4.6-3 8-7 9.2-4-1.2-7-4.6-7-9.2V6z"/>'
  };
  function icon(name, cls) {
    var wrap = document.createElement('span');
    wrap.className = 'ico' + (cls ? ' ' + cls : '');
    wrap.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.hdmi) + '</svg>';
    return wrap;
  }

  /* Image with fallbacks: tries each source in turn, then calls onFail. */
  function img(sources, cls, onFail) {
    var list = (sources || []).filter(Boolean);
    var n = el('img', { class: cls || null, alt: '', decoding: 'async' });
    var i = 0;
    function next() {
      if (i >= list.length) { n.removeEventListener('error', next); if (onFail) onFail(n); return; }
      n.src = list[i++];
    }
    n.addEventListener('error', next);
    next();
    return n;
  }

  /* Tiny event hub so modules stay independent. */
  var handlers = {};
  function on(name, fn) { (handlers[name] = handlers[name] || []).push(fn); }
  function emit(name, data) {
    (handlers[name] || []).forEach(function (fn) {
      try { fn(data); } catch (e) { report('event ' + name, e); }
    });
  }

  /* A short in-memory log of problems, shown on the TV check screen. */
  var problems = [];
  function report(where, err) {
    problems.push({ at: new Date(), where: where, message: String(err && err.message || err).slice(0, 200) });
    if (problems.length > 25) problems.shift();
    try { console.warn('[bezel]', where, err); } catch (e) {}
  }

  function debounce(fn, ms) {
    var t = null;
    return function () {
      var args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, ms);
    };
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  /* Promise wrapper for Tizen's (success, error) callback style. */
  function call(fn) {
    return new Promise(function (resolve, reject) {
      try { fn(resolve, reject); } catch (e) { reject(e); }
    });
  }

  var toastTimer = null;
  function toast(message) {
    var t = $('#toast');
    if (!t) return;
    clear(t).appendChild(document.createTextNode(message));
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  Bezel.dom = { el: el, append: append, clear: clear, screen: screen, $: $, $$: $$, icon: icon, img: img };
  Bezel.util = { debounce: debounce, pad2: pad2, clamp: clamp, call: call };
  Bezel.events = { on: on, emit: emit };
  Bezel.log = { report: report, entries: function () { return problems.slice(); } };
  Bezel.toast = toast;
})(window.Bezel);
