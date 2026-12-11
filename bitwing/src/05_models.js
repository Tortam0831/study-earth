/* ============================================================
   low-poly mesh builder + models
   ============================================================ */
function MB(seed) {
  this.P = []; this.N = []; this.C = []; this.E = []; this.T = [];
  this.m = new M4(); this.stack = []; this.uvs = 0.25; this.jit = 0.05; this.rng = RNG(seed || 1);
}
var _ta = new V3(), _tb = new V3(), _tc = new V3(), _tn = new V3(), _te = new THREE.Euler(0, 0, 0, 'YXZ'), _tm = new M4();
MB.prototype.push = function () { this.stack.push(this.m.clone()); return this; };
MB.prototype.pop = function () { this.m = this.stack.pop(); return this; };
MB.prototype.tr = function (x, y, z) { this.m.multiply(_tm.makeTranslation(x, y, z)); return this; };
MB.prototype.rot = function (x, y, z) { _te.set(x, y, z, 'YXZ'); this.m.multiply(_tm.makeRotationFromEuler(_te)); return this; };
MB.prototype.sc = function (x, y, z) { this.m.multiply(_tm.makeScale(x, y === undefined ? x : y, z === undefined ? x : z)); return this; };
MB.prototype._v = function (out, p) { out.set(p[0], p[1], p[2]).applyMatrix4(this.m); return out; };
MB.prototype.triW = function (a, b, c, col, em, k) {
  // a,b,c already in builder space (V3)
  _tn.subVectors(b, a).cross(_tc.subVectors(c, a));
  var len = _tn.length(); if (len < 1e-9) return;
  _tn.multiplyScalar(1 / len);
  var rgb = hexRGB(col), kk = k === undefined ? 1 + (this.rng() - 0.5) * this.jit : k;
  var ax = Math.abs(_tn.x), ay = Math.abs(_tn.y), az = Math.abs(_tn.z), s = this.uvs;
  var pts = [a, b, c];
  for (var i = 0; i < 3; i++) {
    var p = pts[i];
    this.P.push(p.x, p.y, p.z); this.N.push(_tn.x, _tn.y, _tn.z);
    this.C.push(clamp(rgb[0] * kk, 0, 1), clamp(rgb[1] * kk, 0, 1), clamp(rgb[2] * kk, 0, 1)); this.E.push(em || 0);
    if (ay >= ax && ay >= az) this.T.push(p.x * s, p.z * s); else if (ax >= az) this.T.push(p.z * s, p.y * s); else this.T.push(p.x * s, p.y * s);
  }
};
MB.prototype.tri = function (a, b, c, col, em) {
  var A = this._v(new V3(), a), B = this._v(new V3(), b), C = this._v(new V3(), c);
  this.triW(A, B, C, col, em);
};
/* quad with outward orientation relative to a centre point (local coords) */
MB.prototype.quadC = function (a, b, c, d, center, col, em) {
  var A = this._v(new V3(), a), B = this._v(new V3(), b), C = this._v(new V3(), c), D = this._v(new V3(), d), O = this._v(new V3(), center);
  _tn.subVectors(B, A).cross(_tc.subVectors(C, A));
  var mid = new V3().add(A).add(B).add(C).add(D).multiplyScalar(0.25).sub(O);
  var k = 1 + (this.rng() - 0.5) * this.jit;
  if (_tn.dot(mid) < 0) { this.triW(A, C, B, col, em, k); this.triW(A, D, C, col, em, k); }
  else { this.triW(A, B, C, col, em, k); this.triW(A, C, D, col, em, k); }
};
MB.prototype.triC = function (a, b, c, center, col, em) {
  var A = this._v(new V3(), a), B = this._v(new V3(), b), C = this._v(new V3(), c), O = this._v(new V3(), center);
  _tn.subVectors(B, A).cross(_tc.subVectors(C, A));
  var mid = new V3().add(A).add(B).add(C).multiplyScalar(1 / 3).sub(O);
  if (_tn.dot(mid) < 0) this.triW(A, C, B, col, em); else this.triW(A, B, C, col, em);
};
/* frustum box. o: {tx,tz (top scale), ox,oz (top offset), top:col, bot:false, em, side:col} */
MB.prototype.box = function (w, h, d, col, o) {
  o = o || {};
  var tx = o.tx === undefined ? 1 : o.tx, tz = o.tz === undefined ? 1 : o.tz, ox = o.ox || 0, oz = o.oz || 0;
  var hw = w / 2, hh = h / 2, hd = d / 2;
  var b0 = [-hw, -hh, -hd], b1 = [hw, -hh, -hd], b2 = [hw, -hh, hd], b3 = [-hw, -hh, hd];
  var t0 = [-hw * tx + ox, hh, -hd * tz + oz], t1 = [hw * tx + ox, hh, -hd * tz + oz], t2 = [hw * tx + ox, hh, hd * tz + oz], t3 = [-hw * tx + ox, hh, hd * tz + oz];
  var c = [ox * 0.5, 0, oz * 0.5], em = o.em || 0, sc = o.side === undefined ? col : o.side;
  this.quadC(t0, t1, t2, t3, c, o.top === undefined ? col : o.top, em);
  if (o.bot !== false) this.quadC(b0, b1, b2, b3, c, o.bottom === undefined ? shadeHex(col, 0.8) : o.bottom, em);
  this.quadC(b0, b1, t1, t0, c, o.front === undefined ? sc : o.front, em);
  this.quadC(b2, b3, t3, t2, c, o.back === undefined ? sc : o.back, em);
  this.quadC(b1, b2, t2, t1, c, sc, em);
  this.quadC(b3, b0, t0, t3, c, sc, em);
  return this;
};
/* cylinder / cone along Y. r1 bottom, r2 top */
MB.prototype.cyl = function (r1, r2, h, n, col, o) {
  o = o || {};
  var hh = h / 2, c = [0, 0, 0], em = o.em || 0, a0 = o.a0 || 0;
  for (var i = 0; i < n; i++) {
    var a = a0 + i / n * TAU, b = a0 + (i + 1) / n * TAU;
    var p0 = [Math.cos(a) * r1, -hh, Math.sin(a) * r1], p1 = [Math.cos(b) * r1, -hh, Math.sin(b) * r1];
    var q0 = [Math.cos(a) * r2, hh, Math.sin(a) * r2], q1 = [Math.cos(b) * r2, hh, Math.sin(b) * r2];
    if (r2 > 1e-4 && r1 > 1e-4) this.quadC(p0, p1, q1, q0, c, col, em);
    else if (r2 <= 1e-4) this.triC(p0, p1, [0, hh, 0], c, col, em);
    else this.triC(q0, q1, [0, -hh, 0], c, col, em);
    if (o.caps !== false) {
      if (r2 > 1e-4 && o.top !== false) this.triC(q0, q1, [0, hh, 0], [0, -hh * 4, 0], o.capCol === undefined ? col : o.capCol, em);
      if (r1 > 1e-4 && o.bot !== false) this.triC(p0, p1, [0, -hh, 0], [0, hh * 4, 0], o.capCol === undefined ? col : o.capCol, em);
    }
  }
  return this;
};
/* flat polygon slab in XZ with thickness t (convex poly, points [[x,z],...]) */
MB.prototype.slab = function (pts, t, col, o) {
  o = o || {};
  var n = pts.length, cx = 0, cz = 0, i;
  for (i = 0; i < n; i++) { cx += pts[i][0]; cz += pts[i][1]; } cx /= n; cz /= n;
  var c = [cx, 0, cz], h = t / 2, em = o.em || 0;
  for (i = 1; i < n - 1; i++) {
    this.triC([pts[0][0], h, pts[0][1]], [pts[i][0], h, pts[i][1]], [pts[i + 1][0], h, pts[i + 1][1]], [cx, -1e3, cz], o.top === undefined ? col : o.top, em);
    this.triC([pts[0][0], -h, pts[0][1]], [pts[i][0], -h, pts[i][1]], [pts[i + 1][0], -h, pts[i + 1][1]], [cx, 1e3, cz], o.bottom === undefined ? shadeHex(col, 0.82) : o.bottom, em);
  }
  for (i = 0; i < n; i++) {
    var a = pts[i], b = pts[(i + 1) % n];
    this.quadC([a[0], -h, a[1]], [b[0], -h, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], c, o.edge === undefined ? shadeHex(col, 0.9) : o.edge, em);
  }
  return this;
};
/* irregular blob (low poly rock / foliage) */
MB.prototype.blob = function (r, col, o) {
  o = o || {};
  var det = o.det || 1, jit = o.jit === undefined ? 0.25 : o.jit, sy = o.sy || 1;
  var g = new THREE.IcosahedronBufferGeometry(1, det - 1 < 0 ? 0 : det - 1);
  var p = g.attributes.position, map = {}, rr = this.rng;
  var keyOf = function (x, y, z) { return Math.round(x * 1000) + '_' + Math.round(y * 1000) + '_' + Math.round(z * 1000); };
  var pts = [];
  for (var i = 0; i < p.count; i++) {
    var x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = keyOf(x, y, z);
    if (!map[k]) map[k] = 1 + (rr() - 0.5) * 2 * jit;
    var s = map[k] * r;
    pts.push([x * s, y * s * sy, z * s]);
  }
  for (i = 0; i < pts.length; i += 3) {
    var cy = (pts[i][1] + pts[i + 1][1] + pts[i + 2][1]) / 3;
    var cc = (o.top !== undefined && cy > r * sy * 0.25) ? o.top : col;
    this.triC(pts[i], pts[i + 1], pts[i + 2], [0, 0, 0], cc, o.em || 0);
  }
  g.dispose();
  return this;
};
MB.prototype.append = function (o) {
  // append another builder's data transformed by the current matrix
  var n3 = new M4().copy(this.m), nm = new THREE.Matrix3().getNormalMatrix(n3);
  for (var i = 0; i < o.P.length; i += 3) {
    _ta.set(o.P[i], o.P[i + 1], o.P[i + 2]).applyMatrix4(n3); this.P.push(_ta.x, _ta.y, _ta.z);
    _tb.set(o.N[i], o.N[i + 1], o.N[i + 2]).applyMatrix3(nm).normalize(); this.N.push(_tb.x, _tb.y, _tb.z);
  }
  Array.prototype.push.apply(this.C, o.C); Array.prototype.push.apply(this.E, o.E); Array.prototype.push.apply(this.T, o.T);
  return this;
};
MB.prototype.build = function () {
  var g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
  g.setAttribute('emis', new THREE.Float32BufferAttribute(this.E, 1));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(this.T, 2));
  g.computeBoundingSphere();
  return g;
};
MB.prototype.count = function () { return this.P.length / 3; };

/* ---------------- aircraft ---------------- */
var PAINTS = [
  { id: 0, name: 'スタンダード', body: 0xc9ced6, wing: 0xa9b0bc, acc: 0x2f6fd6, stripe: 0xf2f2f2, cost: 0 },
  { id: 1, name: 'サンダーバード', body: 0xe8e6df, wing: 0xd23a2e, acc: 0x1b2a6b, stripe: 0xf3c12c, cost: 1500 },
  { id: 2, name: 'ナイトオウル', body: 0x2e3340, wing: 0x23272f, acc: 0x7cff5a, stripe: 0x4a5060, cost: 2500 },
  { id: 3, name: 'デザートフォックス', body: 0xc9a46a, wing: 0xa98652, acc: 0x6b3d1d, stripe: 0xe9d6a6, cost: 3500 },
  { id: 4, name: 'サクラ', body: 0xf3e9ee, wing: 0xf2a6c4, acc: 0xc0306a, stripe: 0xffffff, cost: 5000 },
  { id: 5, name: 'ゴールドウイング', body: 0x2a2320, wing: 0xd9a32c, acc: 0xfff1b0, stripe: 0xb07a16, cost: 9000 },
  { id: 6, name: 'ネオンラン', body: 0x1a1530, wing: 0x2a1f52, acc: 0x3ff2ff, stripe: 0xff4fd8, cost: 12000 }
];
function buildPlayerJet(paint) {
  var p = paint || PAINTS[0], m = new MB(7), body = p.body, wing = p.wing, acc = p.acc, dark = 0x2a2d33, glass = 0x24384a;
  m.uvs = 0.35;
  // fuselage segments (forward = -Z)
  m.push().tr(0, 0, -6.6).rot(-PI / 2, 0, 0).cyl(0.62, 0.02, 2.4, 6, body, { a0: PI / 6 }).pop();
  m.push().tr(0, 0, -4.2).box(1.25, 1.05, 2.4, body, { tx: 1.05, tz: 1 }).pop();
  m.push().tr(0, 0, -0.6).box(1.5, 1.15, 4.8, body).pop();
  m.push().tr(0, 0.05, 3.2).box(1.9, 1.0, 2.8, body, { tx: 0.95 }).pop();
  m.push().tr(0, -0.05, 5.0).box(1.8, 0.85, 1.2, shadeHex(body, 0.9)).pop();
  // canopy
  m.push().tr(0, 0.72, -3.2).box(0.82, 0.5, 2.6, glass, { tx: 0.55, tz: 0.7, oz: 0.2, em: 0.25 }).pop();
  m.push().tr(0, 0.62, -1.6).box(0.9, 0.36, 0.8, body, { tx: 0.7, tz: 0.6 }).pop();
  // intakes
  [-1, 1].forEach(function (s) {
    m.push().tr(s * 1.0, -0.15, -1.2).box(0.55, 0.8, 2.6, shadeHex(body, 0.92), { tz: 1 }).pop();
    m.push().tr(s * 1.0, -0.15, -2.55).box(0.42, 0.62, 0.12, 0x0c0e12).pop();
  });
  // wings
  m.push().tr(0, -0.05, 0).slab([[0.7, -2.2], [5.6, 2.2], [5.6, 3.3], [0.7, 3.6]], 0.22, wing).pop();
  m.push().tr(0, -0.05, 0).slab([[-0.7, -2.2], [-0.7, 3.6], [-5.6, 3.3], [-5.6, 2.2]], 0.22, wing).pop();
  // wingtip accents
  m.push().tr(5.5, -0.02, 2.75).box(0.28, 0.32, 1.3, acc).pop();
  m.push().tr(-5.5, -0.02, 2.75).box(0.28, 0.32, 1.3, acc).pop();
  // leading edge extensions
  m.push().tr(0, 0.0, 0).slab([[0.72, -4.4], [1.2, -2.0], [0.72, -1.8]], 0.16, body).pop();
  m.push().tr(0, 0.0, 0).slab([[-0.72, -4.4], [-0.72, -1.8], [-1.2, -2.0]], 0.16, body).pop();
  // horizontal stabs
  m.push().tr(0, -0.1, 0).slab([[0.8, 4.1], [3.1, 5.7], [3.1, 6.4], [0.8, 6.1]], 0.16, wing).pop();
  m.push().tr(0, -0.1, 0).slab([[-0.8, 4.1], [-0.8, 6.1], [-3.1, 6.4], [-3.1, 5.7]], 0.16, wing).pop();
  // twin tails (canted)
  [-1, 1].forEach(function (s) {
    m.push().tr(s * 0.85, 0.5, 0).rot(0, 0, -s * 0.28).rot(0, 0, PI / 2);
    m.slab([[0, 2.6], [2.4, 4.4], [2.4, 5.4], [0, 5.6]], 0.16, body);
    m.pop();
    m.push().tr(s * 0.85, 0.5, 0).rot(0, 0, -s * 0.28).tr(0, 2.0, 4.6).box(0.2, 0.5, 1.0, acc).pop();
  });
  // nozzles
  [-1, 1].forEach(function (s) {
    m.push().tr(s * 0.48, -0.05, 6.0).rot(PI / 2, 0, 0).cyl(0.46, 0.4, 1.2, 8, dark, { caps: false }).pop();
    m.push().tr(s * 0.48, -0.05, 6.55).rot(PI / 2, 0, 0).cyl(0.36, 0.36, 0.1, 8, 0xff8a2a, { em: 1 }).pop();
  });
  // stripe on spine
  m.push().tr(0, 0.6, 1.6).box(0.3, 0.06, 4.0, p.stripe).pop();
  return m.build();
}
function buildEnemyJet(kind) {
  var m = new MB(11 + (kind === 'ace' ? 3 : 0)), body, wing, acc, eye;
  m.uvs = 0.35;
  if (kind === 'ace') { body = 0xe9e4d8; wing = 0xd8d1c0; acc = 0xd9a32c; eye = 0xffd24a; }
  else { body = 0x3a3d47; wing = 0x30333b; acc = 0xc8302a; eye = 0xff3b30; }
  m.push().tr(0, 0, -5.4).rot(-PI / 2, 0, 0).cyl(0.55, 0.02, 2.2, 5, body).pop();
  m.push().tr(0, 0, -1.6).box(1.3, 1.1, 5.6, body, { tx: 0.8 }).pop();
  m.push().tr(0, 0, 2.6).box(1.6, 1.0, 3.0, body).pop();
  m.push().tr(0, 0.6, -2.8).box(0.7, 0.45, 1.8, eye, { tx: 0.5, tz: 0.6, em: 0.9 }).pop();
  // forward-swept wings
  m.push().slab([[0.6, 1.8], [5.0, -0.4], [5.0, 0.8], [0.6, 3.6]], 0.2, wing).pop();
  m.push().slab([[-0.6, 1.8], [-0.6, 3.6], [-5.0, 0.8], [-5.0, -0.4]], 0.2, wing).pop();
  m.push().tr(4.9, 0, 0.2).box(0.3, 0.3, 1.2, acc, { em: 0.4 }).pop();
  m.push().tr(-4.9, 0, 0.2).box(0.3, 0.3, 1.2, acc, { em: 0.4 }).pop();
  if (kind === 'ace') {
    m.push().slab([[0.6, -3.6], [2.0, -2.6], [2.0, -2.2], [0.6, -2.4]], 0.14, wing).pop();
    m.push().slab([[-0.6, -3.6], [-0.6, -2.4], [-2.0, -2.2], [-2.0, -2.6]], 0.14, wing).pop();
  }
  m.push().tr(0, 0.5, 0).rot(0, 0, PI / 2).slab([[0, 2.4], [2.3, 4.0], [2.3, 4.9], [0, 4.8]], 0.16, body).pop();
  m.push().slab([[0.7, 3.4], [2.6, 4.6], [2.6, 5.2], [0.7, 5.0]], 0.14, wing).pop();
  m.push().slab([[-0.7, 3.4], [-0.7, 5.0], [-2.6, 5.2], [-2.6, 4.6]], 0.14, wing).pop();
  m.push().tr(0, 0.58, 0.8).box(0.25, 0.05, 3.2, acc).pop();
  m.push().tr(0, 0, 4.2).rot(PI / 2, 0, 0).cyl(0.5, 0.42, 0.6, 6, 0x1a1a1e, { caps: false }).pop();
  m.push().tr(0, 0, 4.5).rot(PI / 2, 0, 0).cyl(0.38, 0.38, 0.08, 6, 0xff7a2a, { em: 1 }).pop();
  return m.build();
}
function buildDrone() {
  var m = new MB(21); m.uvs = 0.5;
  m.push().rot(0, PI / 4, 0).box(2.6, 1.0, 2.6, 0x4a4f5c, { tx: 0.55, tz: 0.55, bottom: 0x2e323c }).pop();
  m.push().tr(0, -0.7, 0).rot(0, PI / 4, 0).box(2.6, 0.4, 2.6, 0x3a3e48, { tx: 1, tz: 1 }).pop();
  m.push().tr(0, 0, -1.4).box(0.8, 0.5, 0.5, 0x52f2ff, { em: 1 }).pop();
  [0, 1, 2, 3].forEach(function (i) {
    var a = i * PI / 2 + PI / 4;
    m.push().rot(0, a, 0).tr(0, -0.2, 2.0).box(0.3, 0.12, 1.8, 0x8a90a0).pop();
  });
  m.push().tr(0, 0.6, 0).box(0.3, 0.6, 0.3, 0xff4fd8, { em: 1 }).pop();
  return m.build();
}
function buildBomber() {
  var m = new MB(31); m.uvs = 0.18;
  var body = 0x5a5f52, wing = 0x4c5146, dark = 0x24261f;
  m.push().tr(0, 0, -10).rot(-PI / 2, 0, 0).cyl(2.0, 0.6, 4, 8, body, { a0: PI / 8 }).pop();
  m.push().tr(0, 0, 0).rot(PI / 2, 0, 0).cyl(2.2, 2.0, 16, 8, body, { a0: PI / 8 }).pop();
  m.push().tr(0, 0.2, 10.5).rot(PI / 2, 0, 0).cyl(2.0, 0.8, 6, 8, body, { a0: PI / 8 }).pop();
  m.push().tr(0, 1.4, -8.5).box(1.8, 0.8, 2.2, 0xffc04a, { tx: 0.7, tz: 0.7, em: 0.8 }).pop();
  m.push().slab([[1.8, -3], [17, 0], [17, 3], [1.8, 4]], 0.5, wing).pop();
  m.push().slab([[-1.8, -3], [-1.8, 4], [-17, 3], [-17, 0]], 0.5, wing).pop();
  [-11, -5.5, 5.5, 11].forEach(function (x) {
    m.push().tr(x, -0.6, -0.5).rot(PI / 2, 0, 0).cyl(0.9, 0.9, 5, 6, dark).pop();
    m.push().tr(x, -0.6, 2.1).rot(PI / 2, 0, 0).cyl(0.6, 0.6, 0.2, 6, 0xff7a2a, { em: 1 }).pop();
  });
  m.push().tr(0, 1.2, 0).rot(0, 0, PI / 2).slab([[0, 9], [5, 11.5], [5, 13.5], [0, 13.2]], 0.3, body).pop();
  m.push().tr(0, 0.6, 0).slab([[1.5, 10], [7, 12], [7, 13.6], [1.5, 13.2]], 0.25, wing).pop();
  m.push().tr(0, 0.6, 0).slab([[-1.5, 10], [-1.5, 13.2], [-7, 13.6], [-7, 12]], 0.25, wing).pop();
  m.push().tr(0, 2.3, -2).cyl(1.0, 0.7, 0.8, 6, 0xc8302a, { em: 0.5 }).pop();
  m.push().tr(0, -2.2, 3).cyl(0.7, 1.0, 0.8, 6, 0xc8302a, { em: 0.5 }).pop();
  return m.build();
}
function buildGunship() {
  var m = new MB(41); m.uvs = 0.12;
  var hull = 0x8a3a32, band = 0x3a2a24;
  var segs = [[-22, 0.2], [-18, 0.6], [-12, 0.9], [-4, 1], [6, 1], [14, 0.85], [20, 0.5], [24, 0.15]];
  for (var i = 0; i < segs.length - 1; i++) {
    var a = segs[i], b = segs[i + 1], len = b[0] - a[0];
    m.push().tr(0, 0, (a[0] + b[0]) / 2).rot(PI / 2, 0, 0).cyl(7 * a[1], 7 * b[1], len, 10, i % 2 ? hull : shadeHex(hull, 0.9), { a0: PI / 10, caps: i === 0 || i === segs.length - 2 }).pop();
  }
  m.push().tr(0, -7.6, 1).box(4, 2.6, 12, band, { tx: 0.8 }).pop();
  m.push().tr(0, -9.2, 1).box(2.4, 1.2, 4, 0xffd25a, { em: 1 }).pop();
  [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(function (d) {
    m.push().tr(d[0] * 5.5, d[1] * 5.5, 20).rot(0, 0, Math.atan2(d[1], d[0])).box(6, 0.5, 5, band, { tz: 0.6 }).pop();
  });
  m.push().tr(0, 6.8, -4).cyl(1.4, 1.4, 1.2, 8, 0x2a2a2a).pop();
  m.push().tr(7.2, 0, -2).rot(0, 0, PI / 2).cyl(1.2, 1.2, 1.2, 8, 0x2a2a2a).pop();
  m.push().tr(-7.2, 0, -2).rot(0, 0, PI / 2).cyl(1.2, 1.2, 1.2, 8, 0x2a2a2a).pop();
  return m.build();
}
function buildTurretBase() {
  var m = new MB(51); m.uvs = 0.3;
  m.cyl(5, 4, 2.4, 8, 0x5c6068, { a0: PI / 8 });
  m.push().tr(0, 1.4, 0).cyl(3.2, 3.2, 0.6, 8, 0x3a3e46).pop();
  return m.build();
}
function buildTurretHead(col) {
  var m = new MB(52); m.uvs = 0.3;
  m.box(4.2, 2.4, 4.6, col || 0x6a6f78, { tx: 0.8, tz: 0.8 });
  m.push().tr(0.7, 0.2, -3.6).rot(PI / 2, 0, 0).cyl(0.35, 0.35, 4.4, 6, 0x24262a).pop();
  m.push().tr(-0.7, 0.2, -3.6).rot(PI / 2, 0, 0).cyl(0.35, 0.35, 4.4, 6, 0x24262a).pop();
  m.push().tr(0, 0.6, -2.3).box(1.2, 0.5, 0.2, 0xff3b30, { em: 1 }).pop();
  return m.build();
}
function buildMissile() {
  var m = new MB(61); m.uvs = 1;
  m.push().rot(PI / 2, 0, 0).cyl(0.22, 0.22, 2.6, 6, 0xe8e8e8).pop();
  m.push().tr(0, 0, -1.6).rot(-PI / 2, 0, 0).cyl(0.22, 0.02, 0.6, 6, 0xc83a2a).pop();
  m.push().tr(0, 0, 1.1).box(1.0, 0.06, 0.5, 0x9aa0a8).pop();
  m.push().tr(0, 0, 1.1).box(0.06, 1.0, 0.5, 0x9aa0a8).pop();
  return m.build();
}

/* ---------------- bosses ---------------- */
function buildAirshipParts() {
  // returns { hull: geo, core: geo, engine: geo, turret: geo }
  var hull = new MB(71); hull.uvs = 0.06;
  var skin = 0x7b8a96, skin2 = 0x6a7884, rib = 0x3c434c;
  var segs = [[-100, 0.15], [-88, 0.55], [-70, 0.85], [-40, 1], [30, 1], [60, 0.85], [82, 0.55], [100, 0.12]];
  for (var i = 0; i < segs.length - 1; i++) {
    var a = segs[i], b = segs[i + 1];
    hull.push().tr(0, 0, (a[0] + b[0]) / 2).rot(PI / 2, 0, 0).cyl(24 * a[1], 24 * b[1], b[0] - a[0], 12, i % 2 ? skin : skin2, { a0: PI / 12, caps: i === 0 || i === segs.length - 2 }).pop();
  }
  for (var r = -60; r <= 60; r += 30) hull.push().tr(0, 0, r).rot(PI / 2, 0, 0).cyl(24.6, 24.6, 2, 12, rib, { a0: PI / 12, caps: false }).pop();
  [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(function (d) {
    hull.push().tr(d[0] * 16, d[1] * 16, 86).rot(0, 0, Math.atan2(d[1], d[0])).box(24, 2, 22, 0x8a2f2a, { tz: 0.55, oz: 4 }).pop();
  });
  hull.push().tr(0, -24, -6).box(16, 8, 60, 0x4a4f57, { tx: 0.8, tz: 0.9 }).pop();
  hull.push().tr(0, -27, -34).box(12, 4, 8, 0xffd25a, { em: 0.9 }).pop();
  hull.push().tr(0, 24.5, -20).box(8, 2, 80, 0xc8302a).pop();
  var core = new MB(72); core.blob(7, 0xff3a6a, { det: 2, jit: 0.12, em: 1 });
  var cage = new MB(73); cage.uvs = 0.2;
  for (var k = 0; k < 6; k++) cage.push().rot(0, k * PI / 3, 0).tr(0, 0, 9).box(3, 14, 2, 0x3a3e46).pop();
  cage.push().tr(0, 7, 0).cyl(10, 10, 2, 6, 0x3a3e46).pop();
  var eng = new MB(74); eng.uvs = 0.2;
  eng.push().rot(PI / 2, 0, 0).cyl(5, 4, 16, 8, 0x4a4f57).pop();
  eng.push().tr(0, 0, 8.2).rot(PI / 2, 0, 0).cyl(3.4, 3.4, 0.4, 8, 0x52f2ff, { em: 1 }).pop();
  eng.push().tr(0, 0, -8.6).box(1, 22, 1.2, 0x2a2d33).pop();
  eng.push().tr(0, 0, -8.6).box(22, 1, 1.2, 0x2a2d33).pop();
  return { hull: hull.build(), core: core.build(), cage: cage.build(), engine: eng.build() };
}
function buildBattleshipParts() {
  var h = new MB(81); h.uvs = 0.05;
  var gray = 0x6c727c, dgray = 0x4a4f58, red = 0x8a2a26;
  // hull: long hex-ish body, bow tapered
  h.push().tr(0, 0, 0).box(44, 26, 230, gray, { tx: 0.85, tz: 1, bottom: dgray }).pop();
  h.push().tr(0, -2, -150).box(44, 22, 70, gray, { tx: 0.6, tz: 0.15, oz: -20, bottom: dgray }).pop();
  h.push().tr(0, -18, 0).box(30, 10, 210, red, { tx: 1.4 }).pop();
  h.push().tr(0, 16, 20).box(30, 6, 150, dgray).pop();
  // bridge tower
  h.push().tr(0, 30, 40).box(18, 24, 30, gray, { tx: 0.7, tz: 0.7 }).pop();
  h.push().tr(0, 46, 44).box(12, 8, 16, dgray).pop();
  h.push().tr(0, 46, 35.5).box(10, 2.5, 1, 0x7ff6ff, { em: 1 }).pop();
  h.push().tr(0, 60, 48).box(1.5, 24, 1.5, 0x2a2d33).pop();
  // stern engines block
  h.push().tr(0, 4, 120).box(50, 30, 20, dgray).pop();
  // wings / fins
  h.push().tr(0, 0, 40).slab([[22, -30], [70, 20], [70, 34], [22, 40]], 3, dgray).pop();
  h.push().tr(0, 0, 40).slab([[-22, -30], [-22, 40], [-70, 34], [-70, 20]], 3, dgray).pop();
  for (var z = -90; z <= 90; z += 30) h.push().tr(0, 13.5, z).box(46, 1, 2, 0x3a3e46).pop();
  var core = new MB(82); core.blob(9, 0xff2a4a, { det: 2, jit: 0.1, em: 1 });
  var hatch = new MB(83); hatch.uvs = 0.1; hatch.box(16, 3, 16, 0x5a606a, { tx: 0.9, tz: 0.9 });
  hatch.push().tr(0, -1.6, 0).box(10, 0.5, 10, 0xffc04a, { em: 0.6 }).pop();
  var eng = new MB(84); eng.uvs = 0.2;
  eng.push().rot(PI / 2, 0, 0).cyl(8, 7, 14, 8, 0x3a3e46).pop();
  eng.push().tr(0, 0, 7.2).rot(PI / 2, 0, 0).cyl(6, 6, 0.6, 8, 0xff8a2a, { em: 1 }).pop();
  var tur = new MB(85); tur.uvs = 0.2;
  tur.cyl(6, 5, 3, 8, 0x5a606a);
  tur.push().tr(0, 2.6, 0).box(8, 3.4, 9, 0x6c727c, { tx: 0.8, tz: 0.8 }).pop();
  tur.push().tr(1.6, 2.8, -7).rot(PI / 2, 0, 0).cyl(0.6, 0.6, 8, 6, 0x24262a).pop();
  tur.push().tr(-1.6, 2.8, -7).rot(PI / 2, 0, 0).cyl(0.6, 0.6, 8, 6, 0x24262a).pop();
  tur.push().tr(0, 3.8, -4.1).box(3, 0.8, 0.4, 0xff3b30, { em: 1 }).pop();
  return { hull: h.build(), core: core.build(), hatch: hatch.build(), engine: eng.build(), turret: tur.build() };
}

/* ---------------- props ---------------- */
var PROPS = {};
function buildProps() {
  var m;
  m = new MB(101); m.uvs = 0.5;
  for (var i = 0; i < 5; i++) m.push().tr(Math.sin(i * 0.5) * 0.6 * i * 0.3, i * 2.4 + 1.2, 0).rot(0, 0, -0.06 * i).cyl(0.45 - i * 0.04, 0.4 - i * 0.04, 2.5, 5, 0x8a6a44).pop();
  for (i = 0; i < 7; i++) m.push().tr(0.7, 12.2, 0).rot(0, i / 7 * TAU, 0).rot(0.35, 0, 0).slab([[-0.6, 0], [0.6, 0], [0.2, 6.2], [-0.2, 6.2]], 0.12, i % 2 ? 0x3e9a3a : 0x2f8a34).pop();
  PROPS.palm = m.build();
  m = new MB(102); m.uvs = 0.5;
  m.push().tr(0, 1.5, 0).cyl(0.5, 0.4, 3, 5, 0x5c4630).pop();
  m.push().tr(0, 5, 0).cyl(3.6, 0.1, 5, 7, 0x2e6a3c).pop();
  m.push().tr(0, 8, 0).cyl(2.8, 0.1, 4.5, 7, 0x357a44).pop();
  m.push().tr(0, 10.6, 0).cyl(1.8, 0.05, 3.6, 7, 0x3c8a4c).pop();
  PROPS.pine = m.build();
  m = new MB(103); m.uvs = 0.5;
  m.push().tr(0, 5, 0).cyl(3.6, 0.1, 5, 7, 0xe8eef2).pop();
  m.push().tr(0, 8, 0).cyl(2.8, 0.1, 4.5, 7, 0xf2f6f8).pop();
  m.push().tr(0, 1.5, 0).cyl(0.5, 0.4, 3, 5, 0x5c4630).pop();
  m.push().tr(0, 10.6, 0).cyl(1.8, 0.05, 3.6, 7, 0xffffff).pop();
  PROPS.snowpine = m.build();
  m = new MB(104); m.uvs = 0.5;
  m.push().tr(0, 2, 0).cyl(0.6, 0.45, 4, 5, 0x6a4a30).pop();
  m.push().tr(0, 6.5, 0).blob(4, 0x3d8a3a, { det: 1, jit: 0.25, top: 0x4ea446 }).pop();
  PROPS.tree = m.build();
  m = new MB(105); m.uvs = 0.5;
  m.push().tr(0, 2, 0).cyl(0.6, 0.45, 4, 5, 0x4a3426).pop();
  m.push().tr(0, 6.5, 0).blob(4.4, 0xf2a6c4, { det: 1, jit: 0.25, top: 0xffc8dc }).pop();
  PROPS.sakura = m.build();
  m = new MB(106); m.uvs = 0.3;
  m.blob(6, 0x8a8478, { det: 1, jit: 0.35, sy: 0.7 });
  PROPS.rock = m.build();
  m = new MB(107); m.uvs = 0.4;
  m.push().tr(0, 1.5, 0).cyl(0.5, 0.35, 3, 5, 0x6a5a40).pop();
  m.push().tr(0, 4.6, 0).blob(3, 0x7a8a3a, { det: 1, jit: 0.3, sy: 0.8, top: 0x8a9a46 }).pop();
  PROPS.shrub = m.build();
  m = new MB(108); m.uvs = 0.3;
  m.cyl(0.6, 0.6, 6, 4, 0x2a2d33, { a0: PI / 4 }); m.push().tr(0, 3.4, 0).cyl(1.2, 0.2, 1.2, 4, 0x3ff2ff, { em: 1, a0: PI / 4 }).pop();
  PROPS.beacon = m.build();
  m = new MB(109); m.uvs = 0.25;
  m.push().tr(0, 1, 0).cyl(4, 3, 2, 6, 0xd9e6f2).pop();
  m.push().tr(0, 4.5, 0).cyl(2, 0.1, 7, 5, 0xc2d6ea).pop();
  m.push().tr(2, 2.6, 1).rot(0.2, 0, 0.3).cyl(1.2, 0.05, 4, 5, 0xe8f2ff).pop();
  PROPS.icespike = m.build();
  m = new MB(110); m.uvs = 0.25;
  m.push().tr(0, 2, 0).blob(3, 0x2a2224, { det: 1, jit: 0.35, sy: 0.6 }).pop();
  m.push().tr(0, 3.4, 0).cyl(1, 0.1, 1.5, 5, 0xff6a20, { em: 1 }).pop();
  PROPS.lavarock = m.build();
  m = new MB(111); m.uvs = 0.3;
  m.push().tr(0, 5, 0).cyl(0.5, 0.5, 10, 6, 0xcfc4ae).pop();
  m.push().tr(0, 10.2, 0).box(1.6, 0.6, 1.6, 0xbfb49e).pop();
  PROPS.column = m.build();
  m = new MB(112); m.uvs = 0.3;
  m.push().tr(0, 1.5, 0).cyl(0.2, 0.2, 3, 4, 0x6a8a3a).pop();
  m.push().tr(0, 3.2, 0).cyl(0.35, 0.05, 0.9, 4, 0xe8c45a).pop();
  PROPS.wheat = m.build();
}
/* windmill / turbine / tower helpers returning MB (to be merged per-area) */
function mbWindmill(m) {
  m.push().tr(0, 9, 0).cyl(4, 2.4, 18, 8, 0xe8e2d4).pop();
  m.push().tr(0, 19.5, 0).cyl(2.8, 0.1, 4, 8, 0x8a3a2a).pop();
  for (var i = 0; i < 4; i++) m.push().tr(0, 16, -3).rot(0, 0, i * PI / 2 + 0.3).tr(0, 6, 0).box(1.6, 12, 0.3, 0xd8cfb9).pop();
}
function mbTurbine(m) {
  m.push().tr(0, 30, 0).cyl(1.6, 0.9, 60, 6, 0xf2f2f2).pop();
  m.push().tr(0, 60, -1).box(2.4, 2.4, 6, 0xe8e8e8).pop();
  for (var i = 0; i < 3; i++) m.push().tr(0, 60, -4.2).rot(0, 0, i * TAU / 3).tr(0, 12, 0).box(1.4, 24, 0.3, 0xffffff).pop();
}
function mbLighthouse(m) {
  m.push().tr(0, 16, 0).cyl(5, 3.4, 32, 8, 0xf2f0ea).pop();
  m.push().tr(0, 10, 0).cyl(4.6, 4.2, 4, 8, 0xd23b32, { caps: false }).pop();
  m.push().tr(0, 22, 0).cyl(3.8, 3.5, 4, 8, 0xd23b32, { caps: false }).pop();
  m.push().tr(0, 34, 0).cyl(3, 3, 4, 8, 0xfff2a0, { em: 1 }).pop();
  m.push().tr(0, 37.5, 0).cyl(3.6, 0.2, 3, 8, 0xd23b32).pop();
}
function mbRadar(m) {
  m.push().tr(0, 4, 0).cyl(4, 4, 8, 8, 0xd0d4d8).pop();
  m.push().tr(0, 10, 0).blob(6, 0xf2f2f2, { det: 2, jit: 0.02 }).pop();
}
function mbPagoda(m, floors) {
  for (var i = 0; i < floors; i++) {
    var y = i * 7, w = 16 - i * 2.4;
    m.push().tr(0, y + 2.5, 0).box(w * 0.7, 5, w * 0.7, 0xe8dcc8, { side: 0xc8392e }).pop();
    m.push().tr(0, y + 5.6, 0).box(w * 1.15, 1.6, w * 1.15, 0x3a3a44, { tx: 0.55, tz: 0.55 }).pop();
  }
  m.push().tr(0, floors * 7 + 3, 0).cyl(0.3, 0.3, 6, 4, 0xd9a32c).pop();
}
function mbCastleTower(m, h, r) {
  m.push().tr(0, h / 2, 0).cyl(r, r * 0.9, h, 8, 0xb8bcc4).pop();
  for (var i = 0; i < 8; i++) m.push().rot(0, i * PI / 4, 0).tr(0, h + 1.5, r * 0.9).box(r * 0.5, 3, 1.4, 0xa8acb4).pop();
  m.push().tr(0, h + 7, 0).cyl(r * 1.05, 0.2, 10, 8, 0x3a5aa8).pop();
}
function mbNeonTower(m, h, col) {
  m.push().tr(0, h / 2, 0).box(14, h, 14, 0x15172a, { tx: 0.6, tz: 0.6 }).pop();
  for (var y = 20; y < h; y += 24) m.push().tr(0, y, 0).box(14 * (1 - y / h * 0.4) + 0.6, 2, 14 * (1 - y / h * 0.4) + 0.6, col, { em: 1 }).pop();
  m.push().tr(0, h + 8, 0).cyl(0.6, 0.6, 16, 4, col, { em: 1 }).pop();
}
function mbPyramid(m, s) {
  m.push().tr(0, s * 0.32, 0).box(s, s * 0.64, s, 0xd6b27e, { tx: 0.02, tz: 0.02 }).pop();
}
function mbArch(m, w, h) {
  m.push().tr(-w / 2, h / 2, 0).box(w * 0.2, h, w * 0.25, 0xb4573a).pop();
  m.push().tr(w / 2, h / 2, 0).box(w * 0.2, h, w * 0.25, 0xb4573a).pop();
  m.push().tr(0, h + w * 0.1, 0).box(w * 1.25, w * 0.22, w * 0.25, 0xa44c32).pop();
}
function mbFloatIsland(m, r, rng, grass, rock) {
  var a0 = rng() * TAU;
  m.push().tr(0, -r * 0.18, 0).cyl(r * 0.82, r, r * 0.36, 7, rock || 0x6e6458, { a0: a0 }).pop();
  m.push().tr(0, -r * 0.78, 0).cyl(r * 0.25, r * 0.82, r * 0.84, 7, shadeHex(rock || 0x6e6458, 0.9), { a0: a0 + 0.2 }).pop();
  m.push().tr(0, -r * 1.45, 0).cyl(0.1, r * 0.25, r * 0.5, 5, shadeHex(rock || 0x6e6458, 0.75), { a0: a0 }).pop();
  m.push().tr(0, 0.2, 0).cyl(r * 1.02, r * 0.98, 1.4, 7, grass || 0x5aa04a, { a0: a0 }).pop();
}
function mbCrane(m) {
  m.push().tr(0, 20, 0).box(2, 40, 2, 0xe8a42c).pop();
  m.push().tr(0, 40, -8).box(1.6, 1.6, 30, 0xe8a42c).pop();
  m.push().tr(0, 32, 10).box(3, 3, 3, 0x3a3e46).pop();
}
