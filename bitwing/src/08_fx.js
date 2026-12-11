/* ============================================================
   particles, tracers, popups, weather
   ============================================================ */
var FX = { n: 0, max: 3200, popups: [], shake: 0, slow: 0, slowT: 0, hitstop: 0 };
(function () {
  var M = FX.max;
  var px = new Float32Array(M), py = new Float32Array(M), pz = new Float32Array(M);
  var vx = new Float32Array(M), vy = new Float32Array(M), vz = new Float32Array(M);
  var life = new Float32Array(M), lmax = new Float32Array(M), s0 = new Float32Array(M), s1 = new Float32Array(M);
  var fr = new Float32Array(M), fn = new Float32Array(M), cr = new Float32Array(M), cg = new Float32Array(M), cb = new Float32Array(M);
  var a0 = new Float32Array(M), drag = new Float32Array(M), grav = new Float32Array(M), rot = new Float32Array(M), spin = new Float32Array(M), apow = new Float32Array(M);
  FX.init = function () {
    FX.bb = new BillboardBuffer(4600, {});
    FX.lines = new LineBuffer(2600, {});
    FX.bbNoFog = new BillboardBuffer(800, { fogK: 0.3 });
    GFX.scene.add(FX.bb.mesh); GFX.scene.add(FX.lines.mesh); GFX.scene.add(FX.bbNoFog.mesh);
  };
  FX.clear = function () { FX.n = 0; FX.popups.length = 0; };
  FX.spawn = function (x, y, z, vxx, vyy, vzz, size0, size1, lf, frame, frames, r, g, b, alpha, o) {
    if (FX.n >= M) return -1;
    var i = FX.n++;
    px[i] = x; py[i] = y; pz[i] = z; vx[i] = vxx; vy[i] = vyy; vz[i] = vzz;
    life[i] = lf; lmax[i] = lf; s0[i] = size0; s1[i] = size1; fr[i] = frame; fn[i] = frames || 1;
    cr[i] = r; cg[i] = g; cb[i] = b; a0[i] = alpha === undefined ? 1 : alpha;
    o = o || {};
    drag[i] = o.drag || 0; grav[i] = o.grav || 0; rot[i] = o.rot === undefined ? Math.random() * TAU : o.rot; spin[i] = o.spin || 0; apow[i] = o.apow || 1.6;
    return i;
  };
  function kill(i) {
    var j = --FX.n;
    if (i === j) return;
    px[i] = px[j]; py[i] = py[j]; pz[i] = pz[j]; vx[i] = vx[j]; vy[i] = vy[j]; vz[i] = vz[j];
    life[i] = life[j]; lmax[i] = lmax[j]; s0[i] = s0[j]; s1[i] = s1[j]; fr[i] = fr[j]; fn[i] = fn[j];
    cr[i] = cr[j]; cg[i] = cg[j]; cb[i] = cb[j]; a0[i] = a0[j]; drag[i] = drag[j]; grav[i] = grav[j]; rot[i] = rot[j]; spin[i] = spin[j]; apow[i] = apow[j];
  }
  FX.update = function (dt) {
    for (var i = FX.n - 1; i >= 0; i--) {
      life[i] -= dt;
      if (life[i] <= 0) { kill(i); continue; }
      var d = drag[i] ? Math.exp(-drag[i] * dt) : 1;
      vx[i] *= d; vy[i] = vy[i] * d - grav[i] * dt; vz[i] *= d;
      px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt;
      rot[i] += spin[i] * dt;
    }
    for (var k = FX.popups.length - 1; k >= 0; k--) { var p = FX.popups[k]; p.t += dt; if (p.t > p.life) FX.popups.splice(k, 1); }
    FX.shake = Math.max(0, FX.shake - dt * 2.2);
  };
  FX.draw = function () {
    var bb = FX.bb;
    for (var i = 0; i < FX.n; i++) {
      var t = 1 - life[i] / lmax[i];
      var f = fn[i] > 1 ? fr[i] + Math.min(fn[i] - 1, Math.floor(t * fn[i])) : fr[i];
      var a = a0[i] * Math.pow(1 - t, apow[i]);
      bb.push(px[i], py[i], pz[i], s0[i] + (s1[i] - s0[i]) * t, f, cr[i], cg[i], cb[i], a, rot[i]);
    }
  };

  /* ---------- presets ---------- */
  FX.explode = function (p, size, o) {
    o = o || {};
    var s = size || 1, x = p.x, y = p.y, z = p.z, vxx = o.vx || 0, vyy = o.vy || 0, vzz = o.vz || 0;
    var nf = Math.round(3 + s * 3);
    for (var i = 0; i < nf; i++) {
      var r = s * (i === 0 ? 0 : rnd(2, 7));
      FX.spawn(x + rnd(-r, r), y + rnd(-r, r), z + rnd(-r, r), vxx * 0.3 + rnd(-6, 6) * s, vyy * 0.3 + rnd(-2, 8) * s, vzz * 0.3 + rnd(-6, 6) * s,
        s * rnd(9, 14), s * rnd(20, 30), rnd(0.55, 0.9) * (0.8 + s * 0.15), SPR.EXPL, 8, 1, 1, 1, 1.3, { drag: 2, apow: 0.6 });
    }
    for (i = 0; i < Math.round(2 + s * 3); i++) {
      FX.spawn(x + rnd(-4, 4) * s, y + rnd(-3, 3) * s, z + rnd(-4, 4) * s, vxx * 0.2 + rnd(-5, 5), rnd(2, 9) * s, vzz * 0.2 + rnd(-5, 5),
        s * 10, s * rnd(34, 50), rnd(1.6, 3.2) * (0.7 + s * 0.2), SPR.SMOKE + rndi(0, 3), 1, 0.36, 0.33, 0.33, 1.1, { drag: 1.2, apow: 1.2, spin: rnd(-0.6, 0.6) });
    }
    var ns = Math.round(6 + s * 8);
    for (i = 0; i < ns; i++) {
      var a = rnd(0, TAU), e = rnd(-0.6, 1), sp = rnd(40, 110) * Math.sqrt(s);
      FX.spawn(x, y, z, Math.cos(a) * Math.cos(e) * sp + vxx * 0.5, Math.sin(e) * sp + vyy * 0.5, Math.sin(a) * Math.cos(e) * sp + vzz * 0.5,
        rnd(2, 3.5) * Math.sqrt(s), 0.5, rnd(0.35, 0.8), SPR.SPARK, 1, 1, rnd(0.75, 1), 0.45, 1.2, { drag: 1.5, grav: 30 });
    }
    if (o.debris !== false) for (i = 0; i < Math.round(2 + s * 3); i++) {
      var a2 = rnd(0, TAU), sp2 = rnd(20, 60);
      FX.spawn(x, y, z, Math.cos(a2) * sp2 + vxx * 0.6, rnd(10, 45), Math.sin(a2) * sp2 + vzz * 0.6, rnd(2, 4) * Math.sqrt(s), rnd(2, 4) * Math.sqrt(s), rnd(1.2, 2.4), SPR.DEBRIS, 1, 0.8, 0.8, 0.8, 1.2, { grav: 40, spin: rnd(-8, 8), apow: 0.3 });
    }
    if (s >= 1.4) FX.spawn(x, y, z, 0, 0, 0, s * 8, s * 70, 0.45, SPR.RING, 1, 1, 0.85, 0.6, 1, { apow: 1.2, rot: 0 });
    FX.spawn(x, y, z, vxx * 0.5, vyy * 0.5, vzz * 0.5, s * 22, s * 34, 0.12, SPR.STAR, 1, 1, 0.95, 0.75, 1.2, { apow: 0.5 });
  };
  FX.spark = function (x, y, z, n, col) {
    col = col || [1, 0.85, 0.4];
    for (var i = 0; i < (n || 4); i++) FX.spawn(x, y, z, rnd(-50, 50), rnd(-20, 50), rnd(-50, 50), rnd(1.5, 2.5), 0.4, rnd(0.15, 0.35), SPR.SPARK, 1, col[0], col[1], col[2], 1.2, { drag: 3, grav: 20 });
    FX.spawn(x, y, z, 0, 0, 0, 5, 8, 0.07, SPR.STAR, 1, col[0], col[1], col[2], 1.2);
  };
  FX.puff = function (x, y, z, size, col, lf) {
    col = col || [0.6, 0.6, 0.62];
    FX.spawn(x, y, z, rnd(-2, 2), rnd(0, 3), rnd(-2, 2), size * 0.5, size, lf || 1.2, SPR.SMOKE + rndi(0, 3), 1, col[0], col[1], col[2], 0.95, { drag: 1, apow: 1.3, spin: rnd(-1, 1) });
  };
  FX.splash = function (x, y, z, s) {
    for (var i = 0; i < 14 * s; i++) { var a = rnd(0, TAU), sp = rnd(5, 26) * s; FX.spawn(x + rnd(-3, 3), y, z + rnd(-3, 3), Math.cos(a) * sp, rnd(18, 50) * s, Math.sin(a) * sp, rnd(2, 4) * s, rnd(4, 7) * s, rnd(0.6, 1.2), SPR.DOT, 1, 0.92, 0.97, 1, 1.2, { grav: 45, apow: 0.8 }); }
    FX.spawn(x, y + 2, z, 0, 0, 0, 6 * s, 40 * s, 0.6, SPR.RING, 1, 0.9, 0.95, 1, 1, { rot: 0 });
  };
  FX.popup = function (pos, text, color, big) {
    FX.popups.push({ x: pos.x, y: pos.y, z: pos.z, text: text, col: color || '#ffd84a', t: 0, life: big ? 1.6 : 1.1, big: !!big });
    if (FX.popups.length > 24) FX.popups.shift();
  };
  FX.addShake = function (v) { FX.shake = Math.min(1.6, FX.shake + v); };
  FX.slowmo = function (t, k) { FX.slowT = Math.max(FX.slowT, t); FX.slow = k; };
})();

/* ---------- weather around the camera ---------- */
var WX = { kind: 'clear', t: 0, flashT: 0, nextBolt: 8 };
function wrapm(v, m) { return ((v % m) + m) % m; }
WX.set = function (kind) { WX.kind = kind; WX.t = 0; WX.nextBolt = rnd(5, 12); };
WX.update = function (dt, cam, vel) {
  WX.t += dt; var k = WX.kind;
  var cx = cam.position.x, cy = cam.position.y, cz = cam.position.z, i, x, y, z;
  var R = 90;
  if (k === 'rain' || k === 'storm') {
    var n = k === 'storm' ? 420 : 220, wind = k === 'storm' ? 18 : 2;
    for (i = 0; i < n; i++) {
      var hs = (i * 7919) % 997 / 997, hs2 = (i * 104729) % 991 / 991, hs3 = (i * 1299709) % 983 / 983;
      x = cx - R + wrapm(hs * 2 * R - cx + WX.t * wind, 2 * R);
      z = cz - R + wrapm(hs3 * 2 * R - cz, 2 * R);
      y = cy - R + wrapm(hs2 * 2 * R - cy - WX.t * 150, 2 * R);
      var ex = 0.025;
      FX.lines.push(x, y, z, x + (vel.x - wind) * ex, y + (vel.y + 150) * ex * 0.6, z + vel.z * ex, 0.6, 0.68, 0.78, 1);
    }
  } else if (k === 'snow' || k === 'ash' || k === 'petals' || k === 'data' || k === 'stars' || k === 'mist') {
    var cnt = k === 'mist' ? 40 : k === 'stars' ? 60 : 130, frame = k === 'snow' ? SPR.DOT : k === 'ash' ? SPR.EMBER : k === 'petals' ? SPR.PETAL : k === 'data' ? SPR.DOT : k === 'stars' ? SPR.STAR : SPR.SMOKE;
    var col = k === 'snow' ? [1, 1, 1] : k === 'ash' ? [1, 0.6, 0.3] : k === 'petals' ? [1, 0.8, 0.9] : k === 'data' ? [0.3, 1, 0.9] : k === 'stars' ? [0.8, 0.85, 1] : [0.9, 0.95, 0.95];
    var sz = k === 'snow' ? 0.7 : k === 'ash' ? 0.9 : k === 'petals' ? 1.3 : k === 'data' ? 0.6 : k === 'stars' ? 1.6 : 26;
    var fall = k === 'snow' ? 6 : k === 'ash' ? -3 : k === 'petals' ? 3 : k === 'data' ? 24 : 0;
    var RR = k === 'mist' ? 260 : 70;
    for (i = 0; i < cnt; i++) {
      var a = (i * 7919) % 997 / 997, b = (i * 104729) % 991 / 991, c = (i * 1299709) % 983 / 983;
      x = cx - RR + wrapm(a * 2 * RR - cx, 2 * RR) + Math.sin(WX.t * 0.7 + i) * 3;
      z = cz - RR + wrapm(c * 2 * RR - cz, 2 * RR);
      y = cy - RR + wrapm(b * 2 * RR - cy - WX.t * fall, 2 * RR);
      FX.bb.push(x, y, z, sz, frame, col[0], col[1], col[2], k === 'mist' ? 0.5 : 1, WX.t * (k === 'petals' ? 2 : 0) + i);
    }
  }
  if (k === 'storm') {
    WX.nextBolt -= dt;
    if (WX.nextBolt <= 0) { WX.nextBolt = rnd(5, 14); WX.flashT = 0.35; setTimeout(function () { AU.sfx('thunder'); }, rnd(200, 1400)); }
  }
  if (WX.flashT > 0) { WX.flashT -= dt; GFX.post.mat.uniforms.uWhite.value = WX.flashT > 0.25 ? 0.6 : WX.flashT > 0.15 ? 0 : WX.flashT > 0.08 ? 0.4 : 0; }
  else GFX.post.mat.uniforms.uWhite.value = 0;
};
