/* ============================================================
   Bezel — updates, only when you press "Check for updates".

   On the TV: reads version.json from Bezel's GitHub Pages site. If
   it is newer, "Install" downloads every file it lists, checks each
   one against its SHA-256 (so a half-deployed or corrupted file is
   never installed), stores the set on the TV and restarts Bezel on
   it. The loader (js/boot.js) keeps the built-in copy as a fallback.
   Changes that need new TV permissions set "minBase" and are
   installed from the PC instead.

   In a browser (the web preview) an update is just a page reload.
   ============================================================ */
(function (Bezel) {
  'use strict';

  var UPDATE_BASE = 'https://hichamabd.github.io/Bezel/';
  var VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;
  var SAFE_PATH = /^(css|js|fonts|img)\/[a-z0-9][a-z0-9_\-]*(\/[a-z0-9][a-z0-9_\-]*)*\.(js|css|woff2|webp|png|svg)$/i;
  var HASH = /^[a-f0-9]{64}$/;
  var MAX_FILE_BYTES = 2 * 1024 * 1024;
  var MAX_TOTAL_BYTES = 8 * 1024 * 1024;
  var KEEP_BUNDLES = 2;

  function base() { return Bezel.env.packaged ? Bezel.updater.UPDATE_BASE : './'; }
  function running() { return Bezel.ui.version; }

  function validManifest(m) {
    if (!m || typeof m !== 'object' || !VERSION.test(m.version)) return false;
    if (!Array.isArray(m.files) || !Array.isArray(m.styles) || !Array.isArray(m.scripts)) return false;
    var total = 0, paths = {};
    for (var i = 0; i < m.files.length; i++) {
      var f = m.files[i];
      if (!f || !SAFE_PATH.test(f.path) || f.path.indexOf('..') >= 0 || !HASH.test(f.sha256) ||
          typeof f.bytes !== 'number' || f.bytes < 0 || f.bytes > MAX_FILE_BYTES) return false;
      total += f.bytes;
      paths[f.path] = true;
    }
    if (total > MAX_TOTAL_BYTES) return false;
    return m.styles.concat(m.scripts).every(function (p) { return paths[p] === true; });
  }

  // -> { status: 'available' | 'current' | 'reinstall' | 'offline' | 'error', remote?, error? }
  function check() {
    if (navigator.onLine === false) return Promise.resolve({ status: 'offline' });
    return fetch(base() + 'version.json?t=' + Date.now(), { cache: 'no-store', credentials: 'omit' })
      .then(function (res) {
        if (!res.ok) throw new Error('GitHub answered ' + res.status);
        return res.json();
      })
      .then(function (remote) {
        if (!validManifest(remote)) throw new Error('the update description looks wrong');
        if (Bezel.cmpVersion(remote.version, running()) <= 0) return { status: 'current', remote: remote };
        if (Bezel.env.packaged && remote.minBase && Bezel.cmpVersion(remote.minBase, Bezel.BASE_VERSION) > 0) {
          return { status: 'reinstall', remote: remote };
        }
        return { status: 'available', remote: remote };
      })
      .catch(function (e) {
        Bezel.log.report('update check', e);
        return { status: navigator.onLine === false ? 'offline' : 'error', error: String(e && e.message || e) };
      });
  }

  /* ---- SHA-256: WebCrypto when present, otherwise a small fallback ---- */
  function hex(buf) {
    return Array.prototype.map.call(new Uint8Array(buf), function (b) { return (b < 16 ? '0' : '') + b.toString(16); }).join('');
  }
  var K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function sha256Fallback(buffer) {
    var bytes = new Uint8Array(buffer), len = bytes.length;
    var blocks = ((len + 9 + 63) >> 6) << 6;
    var m = new Uint8Array(blocks);
    m.set(bytes); m[len] = 0x80;
    var bits = len * 8, view = new DataView(m.buffer);
    view.setUint32(blocks - 4, bits >>> 0);
    view.setUint32(blocks - 8, Math.floor(bits / 0x100000000));
    var h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var w = new Array(64);
    function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
    for (var off = 0; off < blocks; off += 64) {
      for (var i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
      for (i = 16; i < 64; i++) {
        var s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        var s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      var a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], k = h[7];
      for (i = 0; i < 64; i++) {
        var t1 = (k + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
        var t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        k = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
      h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + k) | 0;
    }
    return h.map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
  }
  function sha256(buffer) {
    if (window.crypto && crypto.subtle && crypto.subtle.digest) {
      return crypto.subtle.digest('SHA-256', buffer).then(hex, function () { return sha256Fallback(buffer); });
    }
    return Promise.resolve(sha256Fallback(buffer));
  }

  function download(remote, file, attempt) {
    var url = base() + file.path + '?v=' + encodeURIComponent(remote.version) + (attempt ? '&r=' + Date.now() : '');
    return fetch(url, { cache: 'no-store', credentials: 'omit' }).then(function (res) {
      if (!res.ok) throw new Error(file.path + ': GitHub answered ' + res.status);
      return res.arrayBuffer();
    }).then(function (buf) {
      if (buf.byteLength > MAX_FILE_BYTES) throw new Error(file.path + ' is too large');
      return sha256(buf).then(function (digest) {
        if (digest !== file.sha256) {
          // GitHub may still be publishing: wait a moment and try once more.
          if (!attempt) return new Promise(function (r) { setTimeout(r, 4000); }).then(function () { return download(remote, file, 1); });
          throw new Error(file.path + ' did not match its checksum');
        }
        var type = { js: 'text/javascript;charset=utf-8', css: 'text/css;charset=utf-8', woff2: 'font/woff2',
          webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml' }[file.path.split('.').pop().toLowerCase()];
        return new Blob([buf], { type: type });
      });
    });
  }

  // Downloads, verifies and activates remote; resolves when ready to restart.
  function install(remote, onProgress) {
    if (!Bezel.env.packaged) { location.reload(); return Promise.resolve(); }
    var files = {}, done = 0;
    return remote.files.reduce(function (p, file) {
      return p.then(function () {
        return download(remote, file, 0).then(function (blob) {
          files[file.path] = blob;
          done++;
          if (onProgress) onProgress(done, remote.files.length);
        });
      });
    }, Promise.resolve()).then(function () {
      return Bezel.bundles.put({
        version: remote.version,
        manifest: { version: remote.version, date: remote.date || '', notes: remote.notes || [], styles: remote.styles, scripts: remote.scripts },
        files: files,
        installedAt: Date.now()
      });
    }).then(function () {
      Bezel.activateBundle(remote.version);
      return prune(remote.version);
    });
  }

  // Keep the new copy and the one before it; drop older downloads.
  function prune(newest) {
    return Bezel.bundles.keys().then(function (keys) {
      var old = keys.filter(function (v) { return v !== newest; })
        .sort(function (a, b) { return Bezel.cmpVersion(b, a); }).slice(KEEP_BUNDLES - 1);
      return Promise.all(old.map(function (v) { return Bezel.bundles.remove(v); }));
    }).catch(function (e) { Bezel.log.report('prune updates', e); });
  }

  Bezel.updater = { check: check, install: install, UPDATE_BASE: UPDATE_BASE, sha256Fallback: sha256Fallback };
})(window.Bezel);
