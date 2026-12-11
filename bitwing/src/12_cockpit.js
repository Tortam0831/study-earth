/* ============================================================
   pixel drawing helpers for the low-res HUD / panel canvases
   ============================================================ */
var PX = {
  c: null,
  use: function (ctx) { PX.c = ctx; return PX; },
  col: function (s) { PX.c.fillStyle = s; return PX; },
  fill: function (x, y, w, h) { PX.c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); },
  rect: function (x, y, w, h) { x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); var c = PX.c; c.fillRect(x, y, w, 1); c.fillRect(x, y + h - 1, w, 1); c.fillRect(x, y, 1, h); c.fillRect(x + w - 1, y, 1, h); },
  line: function (x0, y0, x1, y1, dash) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy, c = PX.c, n = 0;
    if (dx > 4000 || -dy > 4000) return;
    for (;;) {
      if (!dash || ((n >> dash) & 1) === 0) c.fillRect(x0, y0, 1, 1);
      n++;
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  },
  circle: function (cx, cy, r, step) {
    cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
    var x = r, y = 0, e = 1 - r, c = PX.c, k = 0; step = step || 0;
    while (x >= y) {
      if (!step || (k++ % step) === 0) {
        c.fillRect(cx + x, cy + y, 1, 1); c.fillRect(cx - x, cy + y, 1, 1); c.fillRect(cx + x, cy - y, 1, 1); c.fillRect(cx - x, cy - y, 1, 1);
        c.fillRect(cx + y, cy + x, 1, 1); c.fillRect(cx - y, cy + x, 1, 1); c.fillRect(cx + y, cy - x, 1, 1); c.fillRect(cx - y, cy - x, 1, 1);
      }
      y++;
      if (e < 0) e += 2 * y + 1; else { x--; e += 2 * (y - x) + 1; }
    }
  },
  disc: function (cx, cy, r) {
    cx = Math.round(cx); cy = Math.round(cy);
    for (var y = -r; y <= r; y++) { var w = Math.floor(Math.sqrt(r * r - y * y + r * 0.8)); PX.c.fillRect(cx - w, cy + y, w * 2 + 1, 1); }
  },
  arc: function (cx, cy, r, a0, a1) {
    var n = Math.max(4, Math.ceil(Math.abs(a1 - a0) * r)), lx = null, ly = null;
    for (var i = 0; i <= n; i++) { var a = a0 + (a1 - a0) * i / n, x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r); if (x !== lx || y !== ly) PX.c.fillRect(x, y, 1, 1); lx = x; ly = y; }
  },
  text: function (t, x, y, col, s, align, sh) { return Font.draw(PX.c, t, x, y, col, s || 1, align, sh === undefined ? false : sh); }
};

/* ============================================================
   cockpit: 3D pit (pixel lit), instrument panel, canopy effects
   ============================================================ */
var Cockpit = { t: 0, drops: [], cracks: [], streaks: [], frost: 0, wet: 0, visible: true, panelTopY: 0, wsPoly: [], blink: 0 };
(function () {
  var CU = {}, root, frame, stickPivot, thrPivot, panelMesh, panelTex = null, panelCv, pctx, baseCv, bctx, frostCv = null;
  var PZ = -0.78, PT = -0.25, PH = 0.36, PW = 1.5, ppm = 300;
  var C = { dark: '#16181d', mid: '#2a2f37', mid2: '#30353e', light: '#3d434d', hi: '#59616e', lbl: '#8a92a2', scr: '#07110b', scr2: '#0c1c12', grn: '#7dff8a', grnD: '#2f7a3c', amb: '#ffb13b', red: '#ff4d5a', cyan: '#5ee8ff', white: '#eef3ff', sky: '#3f8fd8', gnd: '#8a5a32', yel: '#ffe15a' };
  Cockpit.C = C;

  function beam(m, a, b, w, d, col, em) {
    var A = new V3(a[0], a[1], a[2]), B = new V3(b[0], b[1], b[2]);
    var t = new V3().subVectors(B, A).normalize();
    var s = new V3().crossVectors(t, new V3(0, 0, 1)); if (s.lengthSq() < 1e-6) s.set(1, 0, 0); s.normalize().multiplyScalar(w / 2);
    var n = new V3().crossVectors(s, t).normalize().multiplyScalar(d / 2);
    var mid = new V3().addVectors(A, B).multiplyScalar(0.5);
    function P(o, ss, nn) { return [o.x + s.x * ss + n.x * nn, o.y + s.y * ss + n.y * nn, o.z + s.z * ss + n.z * nn]; }
    var c = [mid.x, mid.y, mid.z];
    var a0 = P(A, -1, -1), a1 = P(A, 1, -1), a2 = P(A, 1, 1), a3 = P(A, -1, 1), b0 = P(B, -1, -1), b1 = P(B, 1, -1), b2 = P(B, 1, 1), b3 = P(B, -1, 1);
    m.quadC(a0, a1, b1, b0, c, col, em); m.quadC(a1, a2, b2, b1, c, shadeHex(col, 1.12), em); m.quadC(a2, a3, b3, b2, c, col, em); m.quadC(a3, a0, b0, b3, c, shadeHex(col, 0.85), em);
    m.quadC(a0, a1, a2, a3, c, col, em); m.quadC(b0, b1, b2, b3, c, col, em);
  }
  function glove(m, mirror) {
    var g = 0x2f2b27, k = 0x433d36, s = mirror ? -1 : 1;
    m.box(0.075, 0.07, 0.08, g, { tx: 0.92, tz: 0.9 });
    for (var i = 0; i < 4; i++) m.push().tr(-s * 0.035, 0.027 - i * 0.018, -0.012).box(0.022, 0.015, 0.07, i % 2 ? g : k).pop();
    m.push().tr(s * 0.012, 0.045, 0.0).rot(0, 0, s * 0.5).box(0.024, 0.04, 0.03, k).pop();
    m.push().tr(0, -0.02, 0.05).box(0.07, 0.05, 0.05, 0x3a3530).pop();
    m.push().tr(0, -0.02, 0.07).box(0.074, 0.054, 0.012, 0x6a6a5a).pop(); // cuff strap
  }
  Cockpit.init = function () {
    for (var k in U) CU[k] = U[k];
    CU.uSunDir = { value: new V3(0, 1, 0) };
    CU.uAmb = { value: 0.7 };
    var mat = litMat({ uniforms: CU, noFog: true, detail: TEX.panel, detAmt: 0.45 });
    root = new THREE.Group(); frame = new THREE.Group(); root.add(frame);
    GFX.cockScene.add(root);
    var m = new MB(201); m.uvs = 9; m.jit = 0.02;
    var dk = 0x24282f, md = 0x2e333b, lt = 0x3a4049;
    // panel body behind the face (sides and bottom)
    m.push().tr(0, PT - PH / 2, PZ - 0.06).box(PW, PH, 0.12, md, { bot: false }).pop();
    // glare shield with a rounded lip
    m.push().tr(0, PT + 0.012, -0.76).box(1.16, 0.028, 0.07, 0x1c1f24, { tx: 0.98, top: 0x22262c }).pop();
    m.push().tr(0, PT + 0.002, -0.727).box(1.12, 0.012, 0.012, 0x121418).pop();
    // HUD combiner posts + glass frame
    [-1, 1].forEach(function (s) { beam(m, [s * 0.085, PT + 0.02, -0.745], [s * 0.078, PT + 0.17, -0.71], 0.008, 0.01, 0x2a2e35); });
    beam(m, [-0.082, PT + 0.17, -0.71], [0.082, PT + 0.17, -0.71], 0.007, 0.01, 0x2a2e35);
    // side consoles
    [-1, 1].forEach(function (s) {
      m.push().tr(s * 0.6, -0.5, -0.45).box(0.26, 0.12, 0.6, dk, { top: md }).pop();
      for (var i = 0; i < 4; i++) m.push().tr(s * (0.56 + (i % 2) * 0.06), -0.437, -0.62 + i * 0.08).box(0.03, 0.006, 0.03, i === 1 ? 0xffb13b : 0x8a92a2, { em: i === 1 ? 0.7 : 0 }).pop();
    });
    root.add(new THREE.Mesh(m.build(), mat));
    // canopy frame (separate group: shakes harder on boost)
    var f = new MB(202); f.uvs = 9; f.jit = 0.02;
    [-1, 1].forEach(function (s) {
      beam(f, [s * 0.72, PT - 0.02, -0.79], [s * 0.5, 0.56, -0.42], 0.05, 0.035, lt);
      beam(f, [s * 0.75, PT - 0.03, -0.8], [s * 0.86, -0.27, 0.15], 0.06, 0.05, dk);
      beam(f, [s * 0.69, PT - 0.03, -0.78], [s * 0.73, PT - 0.03, -0.78], 0.04, 0.04, 0x1a1c20);
    });
    beam(f, [-0.5, 0.56, -0.42], [0.5, 0.56, -0.42], 0.06, 0.04, lt);
    frame.add(new THREE.Mesh(f.build(), mat));
    // stick (right side) with gloved hand
    stickPivot = new THREE.Group(); stickPivot.position.set(0.3, -0.43, -0.37); root.add(stickPivot);
    var st = new MB(203); st.uvs = 12; st.jit = 0.02;
    st.push().tr(0, 0.0, 0).box(0.07, 0.03, 0.07, 0x111214, { tx: 0.7, tz: 0.7 }).pop();
    st.push().tr(0, 0.09, 0).cyl(0.012, 0.012, 0.18, 6, 0x2a2c30).pop();
    st.push().tr(0, 0.2, 0).box(0.045, 0.085, 0.05, 0x1c1d20, { tx: 0.9, tz: 0.85 }).pop();
    st.push().tr(0, 0.245, -0.005).box(0.03, 0.01, 0.032, 0x3a3c42).pop();
    st.push().tr(0.0, 0.25, -0.004).box(0.01, 0.008, 0.01, 0xd03a2a, { em: 0.4 }).pop();
    st.push().tr(0.0, 0.205, -0.03).box(0.016, 0.026, 0.012, 0xb02a20).pop();
    st.push().tr(0.006, 0.2, 0.014).rot(0, 0.15, 0).sc(1, 1, 1); glove(st, false); st.pop();
    beam(st, [0.02, 0.17, 0.06], [0.14, -0.08, 0.42], 0.085, 0.08, 0x4a5240);
    stickPivot.add(new THREE.Mesh(st.build(), mat));
    // throttle (left) with gloved hand
    thrPivot = new THREE.Group(); thrPivot.position.set(-0.36, -0.42, -0.38); root.add(thrPivot);
    var th = new MB(204); th.uvs = 12; th.jit = 0.02;
    th.push().tr(0, 0.09, 0).box(0.02, 0.18, 0.03, 0x2a2c30).pop();
    th.push().tr(0.005, 0.2, -0.005).box(0.06, 0.05, 0.07, 0x1c1d20, { tx: 0.85 }).pop();
    th.push().tr(-0.02, 0.228, -0.02).box(0.012, 0.008, 0.012, 0x59e8ff, { em: 0.6 }).pop();
    th.push().tr(0.0, 0.21, 0.02).rot(0, -0.1, 0); glove(th, true); th.pop();
    beam(th, [-0.01, 0.19, 0.07], [-0.14, -0.1, 0.42], 0.085, 0.08, 0x4a5240);
    thrPivot.add(new THREE.Mesh(th.build(), mat));
    var tq = new MB(205); tq.uvs = 9; tq.push().tr(-0.36, -0.44, -0.4).box(0.1, 0.03, 0.22, 0x1c1f24, { top: 0x23272e }).pop();
    root.add(new THREE.Mesh(tq.build(), mat));
    // panel face (canvas texture, rebuilt on resize)
    panelMesh = new THREE.Mesh(new THREE.PlaneBufferGeometry(PW, PH), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    panelMesh.position.set(0, PT - PH / 2, PZ);
    root.add(panelMesh);
    Cockpit.onResize();
  };
  /* -------- resize: pixel-exact panel texture -------- */
  Cockpit.onResize = function () {
    if (!panelMesh) return;
    var cam = GFX.cockCam;
    ppm = GFX.ih / (2 * Math.tan(cam.fov * DEG / 2) * -PZ);
    var w = Math.max(16, Math.round(PW * ppm)), h = Math.max(8, Math.round(PH * ppm));
    panelCv = mkCanvas(w, h); pctx = panelCv.getContext('2d'); pctx.imageSmoothingEnabled = false;
    baseCv = mkCanvas(w, h); bctx = baseCv.getContext('2d');
    if (panelTex) panelTex.dispose();
    panelTex = new THREE.CanvasTexture(panelCv);
    panelTex.magFilter = THREE.NearestFilter; panelTex.minFilter = THREE.NearestFilter; panelTex.generateMipmaps = false;
    panelMesh.material.map = panelTex; panelMesh.material.needsUpdate = true;
    paintBase();
    frostCv = null;
  };
  function PXX(x) { return Math.round((x + PW / 2) * ppm); }
  function PXY(y) { return Math.round((PT - y) * ppm); }
  function R(x0, y0, x1, y1) { var a = PXX(x0), b = PXY(y0); return { x: a, y: b, w: PXX(x1) - a, h: PXY(y1) - b }; }
  var L = {};
  function layout() {
    L.lamps = R(-0.4, -0.274, 0.4, -0.302);
    L.radar = R(-0.125, -0.31, 0.125, -0.535);
    L.adi = R(-0.43, -0.312, -0.15, -0.52);
    L.sms = R(0.15, -0.312, 0.43, -0.52);
    L.asi = { x: PXX(-0.6), y: PXY(-0.336), r: Math.round(0.058 * ppm) };
    L.alt = { x: PXX(0.6), y: PXY(-0.336), r: Math.round(0.058 * ppm) };
    L.asiTxt = { x: PXX(-0.6), y: PXY(-0.408) };
    L.altTxt = { x: PXX(0.6), y: PXY(-0.408) };
    L.eject = R(-0.05, -0.545, 0.05, -0.575);
  }
  function bevel(g, r, pad) {
    g.fillStyle = '#121418'; g.fillRect(r.x - pad, r.y - pad, r.w + pad * 2, r.h + pad * 2);
    g.fillStyle = C.hi; g.fillRect(r.x - pad, r.y + r.h + pad, r.w + pad * 2, 1); g.fillRect(r.x + r.w + pad, r.y - pad, 1, r.h + pad * 2 + 1);
    g.fillStyle = '#0a0b0d'; g.fillRect(r.x - pad - 1, r.y - pad - 1, r.w + pad * 2 + 1, 1); g.fillRect(r.x - pad - 1, r.y - pad - 1, 1, r.h + pad * 2 + 1);
  }
  function screw(g, x, y) { g.fillStyle = '#0d0e10'; g.fillRect(x - 1, y - 1, 3, 3); g.fillStyle = C.hi; g.fillRect(x - 1, y - 1, 2, 1); g.fillStyle = '#7a8290'; g.fillRect(x, y, 1, 1); }
  function paintBase() {
    layout();
    var g = bctx, w = baseCv.width, h = baseCv.height;
    // brushed panel with banding
    for (var y = 0; y < h; y++) { var t = y / h; g.fillStyle = t < 0.08 ? '#2f343d' : t < 0.5 ? C.mid : t < 0.8 ? '#272b33' : '#23272e'; g.fillRect(0, y, w, 1); }
    var r = RNG(99);
    g.fillStyle = 'rgba(255,255,255,0.035)'; for (var i = 0; i < w * h / 60; i++) g.fillRect(r.int(0, w), r.int(0, h), r.int(2, 8), 1);
    // section seams
    g.fillStyle = '#1a1d22';
    [-0.47, -0.14, 0.14, 0.47].forEach(function (x) { g.fillRect(PXX(x), 0, 1, h); });
    g.fillStyle = '#3a404a';
    [-0.47, -0.14, 0.14, 0.47].forEach(function (x) { g.fillRect(PXX(x) + 1, 0, 1, h); });
    // screws at section corners
    [-0.74, -0.48, -0.13, 0.13, 0.48, 0.74].forEach(function (x) { screw(g, PXX(x) + (x < 0 ? 4 : -4), PXY(-0.29)); screw(g, PXX(x) + (x < 0 ? 4 : -4), PXY(-0.55)); });
    // screens
    bevel(g, L.radar, 2); bevel(g, L.adi, 2); bevel(g, L.sms, 2);
    // dial bezels
    [L.asi, L.alt].forEach(function (d) {
      PX.use(g); PX.col('#0d0e10'); PX.disc(d.x, d.y, d.r + 3); PX.col('#40464f'); PX.circle(d.x, d.y, d.r + 2); PX.col('#0a0b0c'); PX.disc(d.x, d.y, d.r);
    });
    // MFD side buttons
    [L.adi, L.sms].forEach(function (s) {
      for (var k = 0; k < 4; k++) { var by = s.y + 4 + k * Math.floor((s.h - 8) / 3); g.fillStyle = '#121418'; g.fillRect(s.x - 8, by - 2, 4, 4); g.fillRect(s.x + s.w + 4, by - 2, 4, 4); g.fillStyle = '#4a515c'; g.fillRect(s.x - 8, by - 2, 4, 1); g.fillRect(s.x + s.w + 4, by - 2, 4, 1); }
    });
    // labels
    Font.draw(g, 'AIRSPEED', L.asiTxt.x, L.asiTxt.y, C.lbl, 1, 'center', '#111');
    Font.draw(g, 'ALTITUDE', L.altTxt.x, L.altTxt.y, C.lbl, 1, 'center', '#111');
    Font.draw(g, 'KM/H', L.asiTxt.x, L.asiTxt.y + 8, '#5c6370', 1, 'center', false);
    Font.draw(g, 'METERS', L.altTxt.x, L.altTxt.y + 8, '#5c6370', 1, 'center', false);
    // eject handle
    var e = L.eject;
    for (var xx = 0; xx < e.w; xx++) for (var yy = 0; yy < e.h; yy++) { g.fillStyle = ((xx + yy) >> 2) & 1 ? '#111' : '#f0c020'; g.fillRect(e.x + xx, e.y + yy, 1, 1); }
    // lamp wells
    lampWells(g);
  }
  var LAMPS = ['MASTER', 'PULL UP', 'STALL', 'MISSILE', 'DAMAGE', 'GEAR', 'LOW ALT', 'OVERHEAT'];
  var LAMPS_S = ['WARN', 'PULL', 'STALL', 'MSL', 'DMG', 'GEAR', 'LOW', 'HEAT'];
  function lampLabel(i, w) { return Font.width(LAMPS[i]) <= w - 2 ? LAMPS[i] : LAMPS_S[i]; }
  function lampRect(i) { var r = L.lamps, n = LAMPS.length, gap = 2, w = Math.floor((r.w - gap * (n - 1)) / n); return { x: r.x + i * (w + gap), y: r.y, w: w, h: r.h }; }
  function lampWells(g) {
    for (var i = 0; i < LAMPS.length; i++) {
      var q = lampRect(i);
      g.fillStyle = '#0d0e11'; g.fillRect(q.x - 1, q.y - 1, q.w + 2, q.h + 2);
      g.fillStyle = '#1b1d22'; g.fillRect(q.x, q.y, q.w, q.h);
      Font.draw(g, lampLabel(i, q.w), q.x + q.w / 2, q.y + Math.floor((q.h - 5) / 2), '#3a3f47', 1, 'center', false);
    }
  }
  /* -------- per-frame -------- */
  var _ql = new QT(), _sl = new V3(), _pp = new V3();
  Cockpit.update = function (dt, P, W, ctl, cam) {
    Cockpit.t += dt; Cockpit.blink = (Cockpit.t * 4) % 1 < 0.55;
    var vis = Game.view === 'cockpit' && P && !P.dead;
    root.visible = vis; Cockpit.visible = vis;
    if (!P) return;
    // lighting in cockpit space
    _ql.copy(cam.quaternion).invert();
    CU.uSunDir.value.copy(U.uSunDir.value).applyQuaternion(_ql);
    CU.uAmb.value = U.uAmb.value * 0.85;
    // stick & throttle
    var sx = ctl ? ctl.x : 0, sy = ctl ? ctl.y : 0;
    stickPivot.rotation.x = damp(stickPivot.rotation.x, sy * 0.32, 14, dt);
    stickPivot.rotation.z = damp(stickPivot.rotation.z, -sx * 0.3, 14, dt);
    thrPivot.rotation.x = damp(thrPivot.rotation.x, -(P.thr - 0.6) * 0.9, 8, dt);
    // shake: hit/boost/turbulence
    var sh = FX.shake * 0.012 + (P.boosting ? 0.0018 : 0) + (P.lowLv ? 0.001 * P.lowLv : 0);
    root.position.set(rnd(-sh, sh), rnd(-sh, sh) - Math.min(0.02, Math.max(0, P.g - 3) * 0.002), 0);
    var fs = P.boosting ? 0.0045 : 0;
    frame.position.set(rnd(-fs, fs), rnd(-fs, fs) * 0.5, 0);
    root.updateMatrixWorld(true);
    // windscreen geometry for HUD clipping
    GFX.cockCam.updateMatrixWorld();
    var a = proj(-0.6, PT + 0.026, -0.725), b = proj(0.6, PT + 0.026, -0.725);
    Cockpit.panelTopY = Math.min(a.y, b.y);
    var pl = proj(-0.7, PT - 0.02, -0.79, frame), pr = proj(0.7, PT - 0.02, -0.79, frame), tl = proj(-0.48, 0.56, -0.42, frame), tr = proj(0.48, 0.56, -0.42, frame);
    Cockpit.wsPoly = [pl, a, b, pr, tr, tl];
    // canopy wetness
    var cd = W.cloudDensity ? W.cloudDensity(P.pos) : 0;
    var rain = (W.A.weather === 'rain' || W.A.weather === 'storm') ? (P.pos.y < 1400 ? 0.55 : 0.1) : 0;
    var spray = P.agl < 6 && W.fluidAt(P.pos.x, P.pos.z) > W.groundAt(P.pos.x, P.pos.z) && !W.lava ? 1 : 0;
    Cockpit.wet = Math.max(cd * 1.4, rain, spray, P.inSea ? 1 : 0);
    updateDrops(dt, P);
    updateCracks(dt, P);
    updateStreaks(dt, P);
    var cold = W.A.type === 'ice' || (W.A.weather === 'snow') ? 0.35 : 0;
    if (P.pos.y > 2100) cold = Math.max(cold, (P.pos.y - 2100) / 900);
    Cockpit.frost = damp(Cockpit.frost, clamp(cold - (P.boosting ? 0.15 : 0), 0, 0.85), 0.6, dt);
    if (vis) drawPanel(P, W);
  };
  function proj(x, y, z, obj) {
    _pp.set(x, y, z).applyMatrix4((obj || root).matrixWorld).project(GFX.cockCam);
    return { x: (_pp.x * 0.5 + 0.5) * GFX.iw, y: (-_pp.y * 0.5 + 0.5) * GFX.ih };
  }

  /* -------- droplets -------- */
  function inWs(x, y) {
    var p = Cockpit.wsPoly; if (!p.length) return y < Cockpit.panelTopY;
    var c = false;
    for (var i = 0, j = p.length - 1; i < p.length; j = i++) { if (((p[i].y > y) !== (p[j].y > y)) && (x < (p[j].x - p[i].x) * (y - p[i].y) / (p[j].y - p[i].y) + p[i].x)) c = !c; }
    return c;
  }
  function updateDrops(dt, P) {
    var iw = GFX.iw, ih = GFX.ih, cx = iw / 2, cy = ih * 0.4, D = Cockpit.drops;
    var rate = Cockpit.wet * 90;
    var n = rate * dt; if (Math.random() < n - Math.floor(n)) n = Math.ceil(n); else n = Math.floor(n);
    for (var i = 0; i < n && D.length < 160; i++) {
      var x = rnd(0, iw), y = rnd(0, Cockpit.panelTopY || ih * 0.7);
      D.push({ x: x, y: y, r: Math.random() < 0.25 ? 2 : 1, life: rnd(1.2, 3.5), vx: 0, vy: 0, px: x, py: y });
    }
    var f = clamp(P.speed / 160, 0, 1.6);
    for (i = D.length - 1; i >= 0; i--) {
      var d = D[i]; d.life -= dt * (Cockpit.wet > 0.05 ? 0.6 : 1.4);
      d.px = d.x; d.py = d.y;
      var dx = (d.x - cx) / iw, dy = (d.y - cy) / ih;
      d.vx += dx * f * 260 * dt; d.vy += (dy * f * 160 - f * 46) * dt + (1.6 - f) * 14 * dt;
      d.vx *= Math.exp(-1.5 * dt); d.vy *= Math.exp(-1.5 * dt);
      if (d.r === 1 && f > 0.6) { d.x += d.vx * dt * 1.6; d.y += d.vy * dt * 1.6; } else { d.x += d.vx * dt; d.y += d.vy * dt; }
      if (d.life <= 0 || d.x < -4 || d.x > iw + 4 || d.y < -4 || d.y > ih) D.splice(i, 1);
    }
  }
  /* -------- cracks -------- */
  Cockpit.crack = function (amt) {
    if (amt < 5 && Math.random() > amt / 8) return;
    var C2 = Cockpit.cracks; if (C2.length >= 8) C2.shift();
    var r = Math.random, ih = GFX.ih, iw = GFX.iw;
    var cx = rnd(0.12, 0.88) * iw, cy = rnd(0.08, 0.5) * ih, segs = [], arms = 4 + Math.floor(r() * 4), base = r() * TAU;
    function walk(x, y, a, len, depth) {
      var steps = 3 + Math.floor(r() * 4), sl = len / steps;
      for (var i = 0; i < steps; i++) {
        a += rnd(-0.5, 0.5);
        var nx = x + Math.cos(a) * sl, ny = y + Math.sin(a) * sl;
        segs.push([x, y, nx, ny, depth]);
        if (depth < 2 && r() < 0.28) walk(nx, ny, a + rnd(-1.2, 1.2), len * 0.45, depth + 1);
        x = nx; y = ny;
      }
    }
    var size = (0.08 + Math.min(0.14, amt / 160)) * ih;
    for (var k = 0; k < arms; k++) walk(cx, cy, base + k / arms * TAU + rnd(-0.3, 0.3), size * rnd(0.6, 1.3), 0);
    var rr = size * 0.18;
    for (k = 0; k < 7; k++) { var a0 = k / 7 * TAU + rnd(0, 0.5), a1 = a0 + rnd(0.4, 0.8); segs.push([cx + Math.cos(a0) * rr, cy + Math.sin(a0) * rr, cx + Math.cos(a1) * rr, cy + Math.sin(a1) * rr, 1]); }
    C2.push({ x: cx, y: cy, segs: segs, a: 1, t: 0, iw: iw, ih: ih });
  };
  function updateCracks(dt, P) {
    var allowed = Math.ceil((1 - P.hp / P.stats.hpMax) * 9);
    var C2 = Cockpit.cracks;
    for (var i = 0; i < C2.length; i++) { C2[i].t += dt; if (i < C2.length - allowed) C2[i].a -= dt * 0.7; }
    for (i = C2.length - 1; i >= 0; i--) if (C2[i].a <= 0) C2.splice(i, 1);
  }
  /* -------- speed streaks -------- */
  function updateStreaks(dt, P) {
    var S = Cockpit.streaks, on = P.boosting || P.speed > 200 || P.lowLv >= 2;
    if (on && S.length < 40) for (var k = 0; k < 3; k++) { var a = rnd(0, TAU); S.push({ a: a, r: rnd(0.18, 0.45), v: rnd(1.4, 2.6), l: rnd(0.04, 0.12), life: rnd(0.25, 0.5) }); }
    for (var i = S.length - 1; i >= 0; i--) { var s = S[i]; s.r += s.v * dt; s.life -= dt; if (s.life <= 0) S.splice(i, 1); }
  }
  Cockpit.reset = function () { Cockpit.drops.length = 0; Cockpit.cracks.length = 0; Cockpit.streaks.length = 0; Cockpit.frost = 0; };

  /* -------- canopy overlay (drawn on HUD canvas) -------- */
  function buildFrost() {
    var iw = GFX.iw, ih = GFX.ih; frostCv = mkCanvas(iw, ih);
    var g = frostCv.getContext('2d'), img = g.createImageData(iw, ih), d = img.data, nz = Noise(77);
    for (var y = 0; y < ih; y++) for (var x = 0; x < iw; x++) {
      var ex = Math.min(x, iw - x) / iw, ey = Math.min(y, ih - y) / ih, e = Math.min(ex * 1.3, ey * 1.6);
      var n = nz.fbm(x * 0.06, y * 0.06, 3) * 0.5 + 0.5, v = (0.2 - e) * 5 + (n - 0.5) * 1.3;
      var th = (((x & 3) * 4 + (y & 3)) * 7 % 16) / 16;
      if (v > th) { var o = (y * iw + x) * 4; d[o] = 220; d[o + 1] = 236; d[o + 2] = 255; d[o + 3] = v > th + 0.5 ? 200 : 120; }
    }
    g.putImageData(img, 0, 0);
  }
  Cockpit.drawCanopy = function (ctx, P) {
    var iw = GFX.iw, ih = GFX.ih, cock = Cockpit.visible;
    ctx.save();
    if (cock && Cockpit.wsPoly.length) { ctx.beginPath(); var p = Cockpit.wsPoly; ctx.moveTo(p[0].x, p[0].y); for (var i = 1; i < p.length; i++) ctx.lineTo(p[i].x, p[i].y); ctx.closePath(); ctx.clip(); }
    // speed streaks
    if (Cockpit.streaks.length) {
      PX.use(ctx);
      Cockpit.streaks.forEach(function (s) {
        var c = Math.cos(s.a), sn = Math.sin(s.a), r0 = s.r * ih, r1 = (s.r + s.l) * ih;
        ctx.globalAlpha = clamp(s.life * 2.2, 0, 0.55); PX.col('#ffffff');
        PX.line(iw / 2 + c * r0 * 1.3, ih * 0.42 + sn * r0, iw / 2 + c * r1 * 1.3, ih * 0.42 + sn * r1);
      });
      ctx.globalAlpha = 1;
    }
    if (cock) {
      // frost
      if (Cockpit.frost > 0.02) { if (!frostCv || frostCv.width !== iw || frostCv.height !== ih) buildFrost(); ctx.globalAlpha = Cockpit.frost; ctx.drawImage(frostCv, 0, 0); ctx.globalAlpha = 1; }
      // drops
      var D = Cockpit.drops;
      for (var k = 0; k < D.length; k++) {
        var d = D[k], a = clamp(d.life, 0, 1);
        var mv = Math.abs(d.x - d.px) + Math.abs(d.y - d.py);
        if (mv > 1.2) { ctx.globalAlpha = 0.28 * a; PX.use(ctx).col('#d8ecff'); PX.line(d.x, d.y, d.x - (d.x - d.px) * 3, d.y - (d.y - d.py) * 3); }
        var x = Math.round(d.x), y = Math.round(d.y);
        if (d.r === 1) { ctx.globalAlpha = 0.6 * a; ctx.fillStyle = '#e6f3ff'; ctx.fillRect(x, y, 1, 1); }
        else {
          ctx.globalAlpha = 0.35 * a; ctx.fillStyle = '#9fc4e8'; ctx.fillRect(x - 1, y - 1, 3, 3);
          ctx.globalAlpha = 0.85 * a; ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 1, 1, 1);
          ctx.globalAlpha = 0.5 * a; ctx.fillStyle = '#1a2a3a'; ctx.fillRect(x + 1, y + 1, 1, 1);
        }
      }
      ctx.globalAlpha = 1;
      // cracks
      PX.use(ctx);
      Cockpit.cracks.forEach(function (c) {
        var sx = iw / c.iw, sy = ih / c.ih, grow = clamp(c.t * 9, 0, 1);
        ctx.globalAlpha = 0.45 * c.a; PX.col('#000814');
        c.segs.forEach(function (s, i) { if (i / c.segs.length > grow) return; PX.line(s[0] * sx + 1, s[1] * sy + 1, s[2] * sx + 1, s[3] * sy + 1); });
        ctx.globalAlpha = 0.85 * c.a; PX.col('#e8f4ff');
        c.segs.forEach(function (s, i) { if (i / c.segs.length > grow) return; if (s[4] > 1) ctx.globalAlpha = 0.5 * c.a; PX.line(s[0] * sx, s[1] * sy, s[2] * sx, s[3] * sy); ctx.globalAlpha = 0.85 * c.a; });
        ctx.globalAlpha = c.a; PX.col('#ffffff'); PX.fill(c.x * sx - 1, c.y * sy - 1, 3, 3);
      });
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  };

  /* -------- instrument panel -------- */
  function drawPanel(P, W) {
    var g = pctx;
    g.drawImage(baseCv, 0, 0);
    PX.use(g);
    drawLamps(g, P, W);
    drawRadar(g, L.radar, P, W, false);
    drawADI(g, L.adi, P);
    drawSMS(g, L.sms, P);
    drawASI(g, L.asi, P);
    drawALT(g, L.alt, P);
    panelTex.needsUpdate = true;
  }
  Cockpit.warnings = function (P, W) {
    var w = {};
    var vs = P.vel.y, agl = P.agl;
    w.pullup = !P.onGround && ((agl < 90 && vs < -18 && agl / -vs < 3.2) || (agl < 40 && vs < -6 && !P.gear));
    w.stall = P.stall && !P.onGround;
    w.missile = P.mslWarn > 0.05;
    w.damage = P.hp / P.stats.hpMax < 0.3;
    w.gear = P.gear;
    w.gearWarn = !P.gear && P.base === null && false;
    w.lowalt = P.lowLv > 0;
    w.overheat = P.overheat;
    w.master = w.pullup || w.stall || w.missile || w.damage;
    return w;
  };
  function drawLamps(g, P, W) {
    var w = Cockpit.warnings(P, W), bl = Cockpit.blink, fast = (Cockpit.t * 8) % 1 < 0.5;
    var st = [w.master && bl ? C.amb : 0, w.pullup && fast ? C.red : 0, w.stall && bl ? C.amb : 0, w.missile && fast ? C.red : 0, w.damage && bl ? C.red : 0, w.gear ? C.grn : 0, w.lowalt ? C.cyan : 0, w.overheat && bl ? C.amb : 0];
    for (var i = 0; i < LAMPS.length; i++) {
      if (!st[i]) continue;
      var q = lampRect(i);
      g.fillStyle = st[i]; g.fillRect(q.x, q.y, q.w, q.h);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(q.x, q.y, q.w, 1);
      Font.draw(g, lampLabel(i, q.w), q.x + q.w / 2, q.y + Math.floor((q.h - 5) / 2), '#120a04', 1, 'center', false);
    }
  }
  /* radar: heading-up, blips refresh as the sweep passes */
  var sweep = 0, blipMem = {};
  function drawRadar(g, r, P, W, compact) {
    var cx = r.x + Math.floor(r.w / 2), cy = r.y + Math.floor(r.h / 2), rad = Math.floor(Math.min(r.w, r.h) / 2) - 1;
    g.fillStyle = C.scr; g.fillRect(r.x, r.y, r.w, r.h);
    var range = Game.radarRange || 3000, sc = rad / range;
    var hd = Math.atan2(P.fwd.x, -P.fwd.z);
    var ch = Math.cos(hd), sh = Math.sin(hd);
    function toR(x, z) { var dx = x - P.pos.x, dz = z - P.pos.z; var rx = dx * ch + dz * sh, rz = -dx * sh + dz * ch; return [cx + rx * sc, cy + rz * sc]; }
    g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
    // terrain map underlay
    if (W.mapCanvas) {
      var span = W.limit * 2, ms = span * sc / W.mapCanvas.width;
      g.globalAlpha = 0.33;
      g.translate(cx, cy); g.rotate(-hd);
      g.drawImage(W.mapCanvas, (-W.limit - P.pos.x) * sc, (-W.limit - P.pos.z) * sc, span * sc, span * sc);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      // scanline darkening
      g.fillStyle = 'rgba(0,0,0,0.28)'; for (var yy = r.y; yy < r.y + r.h; yy += 2) g.fillRect(r.x, yy, r.w, 1);
    }
    PX.use(g); PX.col(C.grnD);
    PX.circle(cx, cy, rad, 2); PX.circle(cx, cy, Math.round(rad / 2), 3);
    PX.line(cx, r.y + 1, cx, r.y + r.h - 2, 1); PX.line(r.x + 1, cy, r.x + r.w - 2, cy, 1);
    // sweep
    sweep = (sweep + 0.05) % TAU;
    var sa = sweep - PI / 2;
    for (var k = 0; k < 6; k++) { g.globalAlpha = 0.5 - k * 0.08; PX.col(C.grn); PX.line(cx, cy, cx + Math.cos(sa - k * 0.06) * rad, cy + Math.sin(sa - k * 0.06) * rad); }
    g.globalAlpha = 1;
    // limit ring
    var lim = toR(0, 0);
    PX.col('#1e5a2a'); if (W.limit * sc < rad * 6) PX.circle(lim[0], lim[1], W.limit * sc, 2);
    // base
    W.bases.forEach(function (b) {
      var p = toR(b.x, b.z), q = toR(b.x + Math.sin(b.hd) * b.len / 2, b.z + Math.cos(b.hd) * b.len / 2), q2 = toR(b.x - Math.sin(b.hd) * b.len / 2, b.z - Math.cos(b.hd) * b.len / 2);
      PX.col(C.cyan); PX.line(q[0], q[1], q2[0], q2[1]); PX.fill(p[0] - 1, p[1] - 1, 2, 2);
    });
    // mission markers
    var marks = Game.markers || [];
    for (var i = 0; i < marks.length; i++) {
      var m = marks[i]; if (!m.pos) continue;
      var p = toR(m.pos.x, m.pos.z), dx = p[0] - cx, dy = p[1] - cy, dd = Math.hypot(dx, dy);
      if (dd > rad - 2) { p[0] = cx + dx / dd * (rad - 2); p[1] = cy + dy / dd * (rad - 2); }
      PX.col(m.col || C.yel);
      if (m.kind === 'ring') { PX.circle(p[0], p[1], m.next ? 3 : 2); }
      else { PX.fill(p[0], p[1] - 2, 1, 5); PX.fill(p[0] - 2, p[1], 5, 1); }
    }
    // enemies (blips with afterglow)
    var ens = CB.enemies;
    for (i = 0; i < ens.length; i++) {
      var e = ens[i]; if (!e.alive) continue;
      var pe = toR(e.pos.x, e.pos.z), ex = pe[0] - cx, ey = pe[1] - cy;
      if (ex * ex + ey * ey > rad * rad) continue;
      var ang = Math.atan2(ey, ex), diff = wrapAng(sa - ang);
      var mem = blipMem[e.id] || (blipMem[e.id] = { b: 0 });
      if (diff > 0 && diff < 0.12) mem.b = 1; else mem.b = Math.max(0.25, mem.b - 0.012);
      g.globalAlpha = mem.b;
      PX.col(e.part ? C.amb : e.ground ? '#ff9a5a' : C.red);
      var s = e.part || e.type === 'bomber' || e.type === 'gunship' ? 3 : 2;
      PX.fill(pe[0] - (s >> 1), pe[1] - (s >> 1), s, s);
      if (P.soft === e) { g.globalAlpha = 1; PX.col(C.white); PX.rect(pe[0] - 3, pe[1] - 3, 7, 7); }
    }
    g.globalAlpha = 1;
    // missiles
    PX.col(Cockpit.blink ? '#ffffff' : C.red);
    CB.missiles.forEach(function (m) { if (m.owner !== 'e') return; var pm = toR(m.pos.x, m.pos.z); PX.fill(pm[0], pm[1], 1, 1); });
    // online peers
    if (Game.peers) Game.peers.forEach(function (pp) { if (!pp.pos) return; var p2 = toR(pp.pos.x, pp.pos.z); PX.col(pp.col || C.cyan); PX.fill(p2[0] - 1, p2[1] - 1, 3, 3); });
    // own ship
    PX.col(C.white); PX.fill(cx, cy - 2, 1, 5); PX.fill(cx - 2, cy, 5, 1); PX.fill(cx - 1, cy + 2, 3, 1);
    g.restore();
    if (!compact) {
      PX.text('RNG ' + (range / 1000) + 'K', r.x + 2, r.y + 2, C.grn);
      PX.text(pad(Math.round(P.heading()), 3), r.x + r.w - 2, r.y + 2, C.grn, 1, 'right');
      var cnt = 0; ens.forEach(function (e) { if (e.alive && e.lockable) cnt++; });
      if (cnt) PX.text('TGT ' + cnt, r.x + 2, r.y + r.h - 7, C.red);
    }
  }
  Cockpit.drawRadar = drawRadar;
  /* attitude director */
  function drawADI(g, r, P) {
    g.fillStyle = '#05070a'; g.fillRect(r.x, r.y, r.w, r.h);
    var cw = Math.floor(r.w * 0.68), cx = r.x + Math.floor(cw / 2) + 2, cy = r.y + Math.floor(r.h / 2), rad = Math.min(Math.floor(cw / 2) - 3, Math.floor(r.h / 2) - 3);
    var bank = P.bank(), pitch = P.pitch(), inv = P.up.y < 0;
    var nx = Math.sin(-bank), ny = -Math.cos(-bank);
    var off = pitch / (PI / 2) * rad * 1.6;
    // fill disc by scanline: sky where dot((x,y),n) > -off
    for (var y = -rad; y <= rad; y++) {
      var w = Math.floor(Math.sqrt(rad * rad - y * y + rad * 0.8));
      for (var x = -w; x <= w; x++) {
        var d = x * nx + y * ny;
        var sky = d > -off;
        var tone = Math.floor((d + off) / 6);
        g.fillStyle = sky ? (tone % 2 ? '#3a86cc' : C.sky) : (tone % 2 ? '#7a4e2a' : C.gnd);
        // run-length: extend while same side
        var x2 = x; while (x2 < w) { var d2 = (x2 + 1) * nx + y * ny; if ((d2 > -off) !== sky || Math.floor((d2 + off) / 6) !== tone) break; x2++; }
        g.fillRect(cx + x, cy + y, x2 - x + 1, 1); x = x2;
      }
    }
    PX.use(g);
    // horizon line
    PX.col('#ffffff');
    var hx = -nx * -off, hy = -ny * -off, tx = -ny, ty = nx;
    var hl = rad;
    PX.line(cx + hx - tx * hl, cy + hy - ty * hl, cx + hx + tx * hl, cy + hy + ty * hl);
    // pitch marks
    for (var pdg = -30; pdg <= 30; pdg += 10) { if (!pdg) continue; var o2 = (pitch - pdg * DEG) / (PI / 2) * rad * 1.6, mx = cx + nx * o2, my = cy + ny * o2, ll = pdg % 20 ? 3 : 6; if (Math.hypot(mx - cx, my - cy) < rad - 3) PX.line(mx - tx * ll, my - ty * ll, mx + tx * ll, my + ty * ll); }
    // fixed plane symbol
    PX.col(C.yel); PX.fill(cx - 9, cy, 6, 1); PX.fill(cx + 4, cy, 6, 1); PX.fill(cx - 3, cy, 1, 3); PX.fill(cx + 3, cy, 1, 3); PX.fill(cx - 3, cy + 2, 7, 1); PX.fill(cx, cy, 1, 1);
    // bank pointer
    PX.col(C.white); PX.circle(cx, cy, rad + 1, 3);
    var ba = -PI / 2 - bank; PX.fill(cx + Math.cos(ba) * (rad - 2) - 1, cy + Math.sin(ba) * (rad - 2) - 1, 3, 3);
    if (inv && Cockpit.blink) PX.text('INV', cx, cy + rad - 8, C.amb, 1, 'center');
    // right column: VSI + G
    var vx = r.x + cw + 4, vw = r.w - cw - 7, vt = r.y + 9, vh = r.h - 20, vm = vt + Math.floor(vh / 2);
    PX.col('#1c2230'); PX.fill(vx + Math.floor(vw / 2) - 1, vt, 3, vh);
    var vs = clamp(P.vel.y / 60, -1, 1);
    PX.col(vs >= 0 ? C.grn : C.amb);
    if (vs >= 0) PX.fill(vx + Math.floor(vw / 2) - 1, vm - vs * vh / 2, 3, Math.max(1, vs * vh / 2)); else PX.fill(vx + Math.floor(vw / 2) - 1, vm, 3, Math.max(1, -vs * vh / 2));
    PX.col(C.white); PX.fill(vx, vm, vw, 1);
    PX.text('VS', vx + vw / 2, r.y + 2, C.lbl, 1, 'center');
    var gg = Math.max(0, P.g);
    PX.text(gg.toFixed(1) + 'G', vx + vw / 2 + 1, r.y + r.h - 7, gg > 6 ? C.red : gg > 4 ? C.amb : C.grn, 1, 'center');
  }
  /* stores / status page */
  function drawSMS(g, r, P) {
    g.fillStyle = '#05070a'; g.fillRect(r.x, r.y, r.w, r.h);
    PX.use(g);
    var S = P.stats, hpF = clamp(P.hp / S.hpMax, 0, 1);
    // aircraft silhouette (top view), tinted by health
    var col = hpF > 0.6 ? C.grn : hpF > 0.3 ? C.amb : (Cockpit.blink ? C.red : '#5a1a1e');
    var ax = r.x + 16, ay = r.y + Math.floor(r.h / 2) - 1;
    PX.col(col);
    var sil = ['....#....', '....#....', '...###...', '...###...', '..#####..', '#########', '#########', '...###...', '...###...', '..#####..', '.##.#.##.'];
    var ps = Math.max(1, Math.floor((r.h - 12) / 22));
    for (var j = 0; j < sil.length; j++) for (var i = 0; i < sil[j].length; i++) if (sil[j][i] === '#') PX.fill(ax - 9 * ps / 2 + i * ps * 1.0, ay - sil.length * ps / 2 + j * ps, ps, ps);
    PX.text(Math.ceil(P.hp) + '', ax, r.y + r.h - 7, col, 1, 'center');
    // shield
    if (S.shield) { PX.col(C.cyan); var sh = P.shieldV / S.shield; PX.fill(ax - 10, r.y + 3, Math.round(20 * sh), 2); }
    // weapons column
    var wx = r.x + 33, wy = r.y + 3, lh = 9;
    PX.text('GUN', wx, wy, C.lbl); PX.text('x' + S.gunCount, r.x + r.w - 3, wy, C.grn, 1, 'right');
    wy += lh;
    PX.text('MSL', wx, wy, C.lbl); PX.text(P.mslAmmo + '/' + S.mslAmmo, r.x + r.w - 3, wy, P.mslAmmo ? C.grn : C.red, 1, 'right');
    wy += 7;
    var maxIcons = Math.min(S.mslAmmo, 12), iw2 = Math.max(2, Math.floor((r.w - 36) / Math.max(1, maxIcons)) - 1);
    for (var k = 0; k < maxIcons; k++) { PX.col(k < P.mslAmmo ? C.white : '#2a3040'); PX.fill(wx + k * (iw2 + 1), wy, iw2, 3); }
    if (P.mslAmmo < S.mslAmmo) { PX.col(C.grnD); PX.fill(wx, wy + 4, Math.round((r.w - 36) * P.mslT), 1); }
    wy += 8;
    if (S.micro || S.salvo20) { PX.text('MICRO', wx, wy, C.lbl); PX.text('x' + (S.micro * 2 + (S.salvo20 ? 20 : 0)), r.x + r.w - 3, wy, C.cyan, 1, 'right'); wy += lh; }
    if (S.laser) {
      PX.text('LASER', wx, wy, C.lbl); wy += 7;
      var bw = r.w - 36; PX.col('#2a1a30'); PX.fill(wx, wy, bw, 3);
      PX.col(P.overheat ? (Cockpit.blink ? C.red : '#5a1a1e') : '#ff5ad8'); PX.fill(wx, wy, Math.round(bw * P.heat), 3);
      wy += 6;
    }
    // boost
    var by = r.y + r.h - 10;
    PX.text('BST', wx, by - 1, C.lbl);
    var bw2 = r.w - 56; PX.col('#2a2a18'); PX.fill(wx + 16, by, bw2, 3);
    PX.col(P.boosting ? C.yel : C.amb); PX.fill(wx + 16, by, Math.round(bw2 * P.boostE), 3);
  }
  function needle(g, cx, cy, len, a, col, w) {
    PX.col(col); PX.line(cx, cy, cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    if (w) PX.line(cx + 1, cy, cx + 1 + Math.cos(a) * len * 0.8, cy + Math.sin(a) * len * 0.8);
  }
  function drawASI(g, d, P) {
    PX.use(g);
    var kmh = P.speed * 3.6, max = 1000, a0 = PI * 0.75, a1 = PI * 2.25;
    for (var v = 0; v <= max; v += 50) { var a = a0 + (a1 - a0) * v / max, big = v % 200 === 0; PX.col(v >= 700 ? C.amb : v < 200 ? C.red : '#c8ccd4'); PX.line(d.x + Math.cos(a) * (d.r - (big ? 4 : 2)), d.y + Math.sin(a) * (d.r - (big ? 4 : 2)), d.x + Math.cos(a) * (d.r - 1), d.y + Math.sin(a) * (d.r - 1)); }
    needle(g, d.x, d.y, d.r - 3, a0 + (a1 - a0) * clamp(kmh / max, 0, 1), P.boosting ? C.yel : '#ffffff', true);
    PX.col('#555'); PX.fill(d.x - 1, d.y - 1, 3, 3);
    var t = pad(Math.round(kmh), 3);
    PX.col('#000'); PX.fill(d.x - 12, d.y + d.r * 0.45, 25, 7);
    PX.text(t, d.x, d.y + d.r * 0.45 + 1, P.stall ? C.red : C.grn, 1, 'center');
  }
  function drawALT(g, d, P) {
    PX.use(g);
    var alt = Math.max(0, P.alt);
    for (var i = 0; i < 10; i++) { var a = -PI / 2 + i / 10 * TAU; PX.col('#c8ccd4'); PX.line(d.x + Math.cos(a) * (d.r - 4), d.y + Math.sin(a) * (d.r - 4), d.x + Math.cos(a) * (d.r - 1), d.y + Math.sin(a) * (d.r - 1)); }
    needle(g, d.x, d.y, d.r - 3, -PI / 2 + (alt % 1000) / 1000 * TAU, '#ffffff', true);
    needle(g, d.x, d.y, (d.r - 3) * 0.55, -PI / 2 + (alt % 10000) / 10000 * TAU, C.amb, true);
    PX.col('#555'); PX.fill(d.x - 1, d.y - 1, 3, 3);
    PX.col('#000'); PX.fill(d.x - 12, d.y + d.r * 0.45, 25, 7);
    PX.text(pad(Math.round(alt), 4), d.x, d.y + d.r * 0.45 + 1, C.grn, 1, 'center');
    // radar altitude readout
    var agl = P.agl, low = agl < 120;
    PX.col('#000'); PX.fill(d.x - 14, d.y - d.r * 0.55 - 3, 29, 7);
    PX.text('R' + pad(Math.round(clamp(agl, 0, 9999)), 4), d.x, d.y - d.r * 0.55 - 2, P.lowLv ? C.cyan : low ? C.amb : '#4a7a50', 1, 'center');
  }
})();
