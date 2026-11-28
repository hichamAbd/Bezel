/* ============================================================
   Bezel — QR codes, made on the TV (no library, no network).
   Byte mode, error correction level L, smallest version that fits,
   best of the 8 masks: the standard algorithm (ISO/IEC 18004).
   Used by the TV check screen so details can be scanned with a
   phone instead of typed.
   ============================================================ */
(function (Bezel) {
  'use strict';

  // Per version 1..40, error correction level L.
  var ECC_PER_BLOCK = [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28,
    28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30];
  var BLOCKS = [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8,
    8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25];
  var FORMAT_L = 1;   // the two format bits for level L

  function rawModules(ver) {
    var n = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
      var align = Math.floor(ver / 7) + 2;
      n -= (25 * align - 10) * align - 55;
      if (ver >= 7) n -= 36;
    }
    return n;
  }
  function dataCodewords(ver) { return Math.floor(rawModules(ver) / 8) - ECC_PER_BLOCK[ver] * BLOCKS[ver]; }

  /* ---- Reed–Solomon over GF(256), polynomial 0x11D ---- */
  function gfMul(x, y) {
    var z = 0;
    for (var i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11D);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  }
  function rsDivisor(degree) {
    var result = [];
    for (var i = 0; i < degree - 1; i++) result.push(0);
    result.push(1);
    var root = 1;
    for (i = 0; i < degree; i++) {
      for (var j = 0; j < result.length; j++) {
        result[j] = gfMul(result[j], root);
        if (j + 1 < result.length) result[j] ^= result[j + 1];
      }
      root = gfMul(root, 0x02);
    }
    return result;
  }
  function rsRemainder(data, divisor) {
    var result = divisor.map(function () { return 0; });
    data.forEach(function (b) {
      var factor = b ^ result.shift();
      result.push(0);
      divisor.forEach(function (coef, i) { result[i] ^= gfMul(coef, factor); });
    });
    return result;
  }

  /* ---- data: byte mode bits, padded, then blocks + error correction ---- */
  function encodeData(bytes) {
    var ver;
    for (ver = 1; ver <= 40; ver++) {
      var countBits = ver <= 9 ? 8 : 16;
      if (4 + countBits + bytes.length * 8 <= dataCodewords(ver) * 8) break;
    }
    if (ver > 40) throw new Error('too much data for one QR code');
    var bits = [];
    function put(value, len) { for (var i = len - 1; i >= 0; i--) bits.push((value >>> i) & 1); }
    put(4, 4);
    put(bytes.length, ver <= 9 ? 8 : 16);
    bytes.forEach(function (b) { put(b, 8); });
    var capacity = dataCodewords(ver) * 8;
    put(0, Math.min(4, capacity - bits.length));
    put(0, (8 - bits.length % 8) % 8);
    for (var pad = 0xEC; bits.length < capacity; pad ^= 0xEC ^ 0x11) put(pad, 8);
    var data = [];
    for (var i = 0; i < bits.length; i += 8) {
      var byte = 0;
      for (var k = 0; k < 8; k++) byte = (byte << 1) | bits[i + k];
      data.push(byte);
    }
    // Split into blocks, add error correction, interleave.
    var numBlocks = BLOCKS[ver], eccLen = ECC_PER_BLOCK[ver];
    var raw = Math.floor(rawModules(ver) / 8);
    var numShort = numBlocks - raw % numBlocks, shortLen = Math.floor(raw / numBlocks);
    var divisor = rsDivisor(eccLen), blocks = [];
    for (var b = 0, pos = 0; b < numBlocks; b++) {
      var dat = data.slice(pos, pos + shortLen - eccLen + (b < numShort ? 0 : 1));
      pos += dat.length;
      var block = dat.concat(rsRemainder(dat, divisor));
      if (b < numShort) block.splice(shortLen - eccLen, 0, 0);   // placeholder, skipped below
      blocks.push(block);
    }
    var out = [];
    for (i = 0; i < blocks[0].length; i++) {
      for (b = 0; b < blocks.length; b++) {
        if (i !== shortLen - eccLen || b >= numShort) out.push(blocks[b][i]);
      }
    }
    return { version: ver, codewords: out };
  }

  /* ---- format (level + mask) and version information, BCH-protected ---- */
  function formatBits(mask) {
    var data = (FORMAT_L << 3) | mask, rem = data;
    for (var k = 0; k < 10; k++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    return ((data << 10) | rem) ^ 0x5412;
  }
  function versionBits(ver) {
    var rem = ver;
    for (var k = 0; k < 12; k++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
    return (ver << 12) | rem;
  }

  /* ---- the symbol ---- */
  function build(text) {
    var bytes = Array.prototype.slice.call(new TextEncoder().encode(text));
    var enc = encodeData(bytes), ver = enc.version, size = ver * 4 + 17;
    var mod = [], fn = [];
    for (var y = 0; y < size; y++) { mod.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
    function setFn(x, y, dark) { mod[y][x] = dark; fn[y][x] = true; }

    for (var i = 0; i < size; i++) { setFn(6, i, i % 2 === 0); setFn(i, 6, i % 2 === 0); }
    [[3, 3], [size - 4, 3], [3, size - 4]].forEach(function (c) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var xx = c[0] + dx, yy = c[1] + dy, d = Math.max(Math.abs(dx), Math.abs(dy));
        if (xx >= 0 && xx < size && yy >= 0 && yy < size) setFn(xx, yy, d !== 2 && d !== 4);
      }
    });
    var align = [];
    if (ver > 1) {
      var n = Math.floor(ver / 7) + 2;
      var step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2;
      align = [6];
      for (var p = size - 7; align.length < n; p -= step) align.splice(1, 0, p);
    }
    align.forEach(function (ay, ai) {
      align.forEach(function (ax, aj) {
        var corner = (ai === 0 && aj === 0) || (ai === 0 && aj === align.length - 1) || (ai === align.length - 1 && aj === 0);
        if (corner) return;
        for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) setFn(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      });
    });
    function drawFormat(mask) {
      var bits = formatBits(mask), bit = function (k) { return ((bits >>> k) & 1) !== 0; };
      for (var k = 0; k <= 5; k++) setFn(8, k, bit(k));
      setFn(8, 7, bit(6)); setFn(8, 8, bit(7)); setFn(7, 8, bit(8));
      for (k = 9; k < 15; k++) setFn(14 - k, 8, bit(k));
      for (k = 0; k < 8; k++) setFn(size - 1 - k, 8, bit(k));
      for (k = 8; k < 15; k++) setFn(8, size - 15 + k, bit(k));
      setFn(8, size - 8, true);
    }
    drawFormat(0);
    if (ver >= 7) {
      var vbits = versionBits(ver);
      for (i = 0; i < 18; i++) {
        var dark = ((vbits >>> i) & 1) !== 0, a = size - 11 + i % 3, b = Math.floor(i / 3);
        setFn(a, b, dark); setFn(b, a, dark);
      }
    }
    // Codewords, in the zigzag order, skipping the timing column.
    var cw = enc.codewords, bitIndex = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (var j = 0; j < 2; j++) {
          var x = right - j, upward = ((right + 1) & 2) === 0;
          var yy = upward ? size - 1 - vert : vert;
          if (!fn[yy][x] && bitIndex < cw.length * 8) {
            mod[yy][x] = ((cw[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1) !== 0;
            bitIndex++;
          }
        }
      }
    }
    var MASKS = [
      function (x, y) { return (x + y) % 2 === 0; },
      function (x, y) { return y % 2 === 0; },
      function (x) { return x % 3 === 0; },
      function (x, y) { return (x + y) % 3 === 0; },
      function (x, y) { return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; },
      function (x, y) { return x * y % 2 + x * y % 3 === 0; },
      function (x, y) { return (x * y % 2 + x * y % 3) % 2 === 0; },
      function (x, y) { return ((x + y) % 2 + x * y % 3) % 2 === 0; }
    ];
    function applyMask(m) {
      for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) {
        if (!fn[y][x] && MASKS[m](x, y)) mod[y][x] = !mod[y][x];
      }
    }
    var best = 0, bestScore = Infinity;
    for (var m = 0; m < 8; m++) {
      applyMask(m); drawFormat(m);
      var s = penalty(mod, size);
      if (s < bestScore) { bestScore = s; best = m; }
      applyMask(m);   // undo
    }
    applyMask(best); drawFormat(best);
    return { size: size, version: ver, mask: best, modules: mod };
  }

  // Standard penalty rules: long runs, 2x2 blocks, finder look-alikes, dark balance.
  function penalty(mod, size) {
    var score = 0, dark = 0, x, y;
    function lines(get) {
      for (var a = 0; a < size; a++) {
        var run = 1, line = '';
        for (var b = 0; b < size; b++) {
          var v = get(a, b);
          line += v ? '1' : '0';
          if (b > 0) {
            if (v === get(a, b - 1)) { run++; if (run === 5) score += 3; else if (run > 5) score += 1; }
            else run = 1;
          }
        }
        var padded = '0000' + line + '0000', idx = -1;
        while ((idx = padded.indexOf('1011101', idx + 1)) !== -1) {
          if (padded.substr(idx - 4, 4) === '0000' || padded.substr(idx + 7, 4) === '0000') score += 40;
        }
      }
    }
    lines(function (r, c) { return mod[r][c]; });
    lines(function (c, r) { return mod[r][c]; });
    for (y = 0; y < size - 1; y++) for (x = 0; x < size - 1; x++) {
      var v = mod[y][x];
      if (v === mod[y][x + 1] && v === mod[y + 1][x] && v === mod[y + 1][x + 1]) score += 3;
    }
    for (y = 0; y < size; y++) for (x = 0; x < size; x++) if (mod[y][x]) dark++;
    var total = size * size;
    score += (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
    return score;
  }

  // An <svg> element: dark modules on white, with the 4-module quiet zone.
  function svg(text) {
    var q = build(text), border = 4, dim = q.size + border * 2, d = [];
    for (var y = 0; y < q.size; y++) for (var x = 0; x < q.size; x++) {
      if (q.modules[y][x]) d.push('M' + (x + border) + ',' + (y + border) + 'h1v1h-1z');
    }
    var NS = 'http://www.w3.org/2000/svg';
    var s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 ' + dim + ' ' + dim);
    s.setAttribute('shape-rendering', 'crispEdges');
    var bg = document.createElementNS(NS, 'rect');
    bg.setAttribute('width', dim); bg.setAttribute('height', dim); bg.setAttribute('fill', '#ffffff');
    var path = document.createElementNS(NS, 'path');
    path.setAttribute('d', d.join(''));
    path.setAttribute('fill', '#000000');
    s.appendChild(bg); s.appendChild(path);
    return s;
  }

  // Splits text into pieces that each fit one comfortably scannable code.
  function pages(text, maxBytes) {
    var enc = new TextEncoder(), out = [], cur = '';
    text.split('\n').forEach(function (line) {
      var next = cur ? cur + '\n' + line : line;
      if (enc.encode(next).length > maxBytes && cur) { out.push(cur); cur = line; }
      else cur = next;
    });
    if (cur) out.push(cur);
    return out;
  }

  Bezel.qr = { build: build, svg: svg, pages: pages,
    _test: { divisor: rsDivisor, remainder: rsRemainder, formatBits: formatBits, versionBits: versionBits } };
})(window.Bezel);
