/* ============================================================
   BITWING  -  utilities
   ============================================================ */
var PI = Math.PI, TAU = PI * 2, DEG = PI / 180;
var V3 = THREE.Vector3, QT = THREE.Quaternion, M4 = THREE.Matrix4, COL = THREE.Color;
var _v1 = new V3(), _v2 = new V3(), _v3 = new V3(), _v4 = new V3(), _v5 = new V3(), _v6 = new V3();
var _q1 = new QT(), _q2 = new QT(), _m1 = new M4(), _m2 = new M4();
var UP = new V3(0, 1, 0), FWD = new V3(0, 0, -1), RIGHT = new V3(1, 0, 0);

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function invLerp(a, b, v) { return clamp((v - a) / (b - a), 0, 1); }
function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
function damp(a, b, k, dt) { return lerp(a, b, 1 - Math.exp(-k * dt)); }
function rnd(a, b) { return a + Math.random() * (b - a); }
function rndi(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
function sign(v) { return v < 0 ? -1 : 1; }
function wrapAng(a) { while (a > PI) a -= TAU; while (a < -PI) a += TAU; return a; }
function approach(v, t, s) { return v < t ? Math.min(t, v + s) : Math.max(t, v - s); }
function pad(n, w, c) { n = String(n); while (n.length < w) n = (c || '0') + n; return n; }
function fmtTime(s) { s = Math.max(0, s); var m = Math.floor(s / 60), r = s - m * 60; return m + ':' + pad(r.toFixed(2), 5); }
function fmtNum(n) { return String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function now() { return performance.now() / 1000; }

/* seeded rng (mulberry32) */
function RNG(seed) {
  var s = seed >>> 0;
  var f = function () {
    s = (s + 0x6D2B79F5) | 0;
    var t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = function (a, b) { return a + f() * (b - a); };
  f.int = function (a, b) { return Math.floor(a + f() * (b - a + 1)); };
  f.pick = function (a) { return a[Math.floor(f() * a.length)]; };
  return f;
}
function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/* value noise */
function Noise(seed) {
  var r = RNG(seed), p = new Uint8Array(512), g = new Float32Array(256), i;
  for (i = 0; i < 256; i++) { p[i] = i; g[i] = r() * 2 - 1; }
  for (i = 255; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = p[i]; p[i] = p[j]; p[j] = t; }
  for (i = 0; i < 256; i++) p[i + 256] = p[i];
  function h(x, y) { return g[p[p[x & 255] + (y & 255)]]; }
  function n2(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  return {
    n2: n2,
    fbm: function (x, y, o) { var s = 0, a = 1, f = 1, t = 0; for (var k = 0; k < (o || 4); k++) { s += n2(x * f, y * f) * a; t += a; a *= 0.5; f *= 2.03; } return s / t; },
    ridge: function (x, y, o) { var s = 0, a = 1, f = 1, t = 0; for (var k = 0; k < (o || 4); k++) { var n = 1 - Math.abs(n2(x * f, y * f)); s += n * n * a; t += a; a *= 0.5; f *= 2.07; } return s / t; }
  };
}

/* storage (localStorage with memory fallback) */
var Store = (function () {
  var mem = {};
  return {
    get: function (k, d) { var v = null; try { v = window.localStorage.getItem('bw_' + k); } catch (e) { v = mem[k] === undefined ? null : mem[k]; } if (v === null || v === undefined) return d; try { return JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { var s = JSON.stringify(v); mem[k] = s; try { window.localStorage.setItem('bw_' + k, s); } catch (e) {} },
    del: function (k) { delete mem[k]; try { window.localStorage.removeItem('bw_' + k); } catch (e) {} }
  };
})();

function uid(n) { var c = 'abcdefghijkmnpqrstuvwxyz23456789', s = ''; var a = new Uint8Array(n || 16); try { crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < a.length; i++) a[i] = Math.random() * 256; } for (var j = 0; j < a.length; j++) s += c[a[j] % c.length]; return s; }

/* dom */
function $(id) { return document.getElementById(id); }
function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

/* tiny pool-free list helpers */
function removeAt(arr, i) { var last = arr.pop(); if (i < arr.length) arr[i] = last; }

/* colour helpers */
function hexRGB(h) { return [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]; }
function mixHex(a, b, t) { var A = hexRGB(a), B = hexRGB(b); return (Math.round(lerp(A[0], B[0], t) * 255) << 16) | (Math.round(lerp(A[1], B[1], t) * 255) << 8) | Math.round(lerp(A[2], B[2], t) * 255); }
function shadeHex(h, k) { var A = hexRGB(h); return (Math.round(clamp(A[0] * k, 0, 1) * 255) << 16) | (Math.round(clamp(A[1] * k, 0, 1) * 255) << 8) | Math.round(clamp(A[2] * k, 0, 1) * 255); }
function cssHex(h) { return '#' + pad((h >>> 0).toString(16), 6); }

/* segment / sphere test (returns t in [0,1] or -1) */
function segSphere(ax, ay, az, bx, by, bz, cx, cy, cz, r) {
  var dx = bx - ax, dy = by - ay, dz = bz - az;
  var fx = ax - cx, fy = ay - cy, fz = az - cz;
  var a = dx * dx + dy * dy + dz * dz, b = 2 * (fx * dx + fy * dy + fz * dz), c = fx * fx + fy * fy + fz * fz - r * r;
  if (c <= 0) return 0;
  if (a < 1e-9) return -1;
  var disc = b * b - 4 * a * c;
  if (disc < 0) return -1;
  var t = (-b - Math.sqrt(disc)) / (2 * a);
  return t >= 0 && t <= 1 ? t : -1;
}
