/* ============================================================
   juice: fever, medals, kill punch, near misses, speed lines
   everything that makes a kill feel like a kill
   ============================================================ */
var JU = {
  gauge: 0, fever: false, feverT: 0, feverLen: 9, feverScore: 0, feverKills: 0, feverN: 0,
  medals: [], shown: 0, scorePop: 0, nearCd: 0, idleT: 0,
  pick: 0, pickT: 0, streakIdx: 0, lines: [], beat: 0, perfects: 0
};
(function () {
  var STREAK = [[3, 'NICE', '#7dff8a'], [5, 'GREAT', '#5ee8ff'], [8, 'EXCELLENT', '#ffd84a'], [12, 'AMAZING', '#ffb13b'], [16, 'INCREDIBLE', '#ff8a3a'],
    [20, 'UNSTOPPABLE', '#ff6af0'], [30, 'GODLIKE', '#ff4a6a'], [45, 'LEGENDARY', '#ffffff'], [70, 'BEYOND', '#ffffff']];
  var MED = 160, _m = new V3(), _n = new V3();

  JU.reset = function () {
    JU.gauge = 0; JU.fever = false; JU.feverT = 0; JU.feverScore = 0; JU.feverKills = 0;
    JU.medals.length = 0; JU.shown = Game.score || 0; JU.scorePop = 0; JU.nearCd = 0; JU.idleT = 0;
    JU.pick = 0; JU.pickT = 0; JU.streakIdx = 0; JU.lines.length = 0; JU.perfects = 0;
    JU.setTint(0);
  };
  JU.scoreMul = function () { return JU.fever ? 2 : 1; };

  /* ---------- fever ---------- */
  JU.addGauge = function (v) {
    if (Game.mode === 'title' || !PL || PL.dead) return;
    JU.idleT = 0;
    if (JU.fever) { JU.feverT = Math.min(JU.feverLen + 3, JU.feverT + v * 4); return; }
    JU.gauge = Math.min(1, JU.gauge + v);
    if (JU.gauge >= 1) JU.startFever();
  };
  JU.startFever = function () {
    JU.fever = true; JU.feverT = JU.feverLen; JU.gauge = 1; JU.feverScore = Game.score; JU.feverKills = 0; JU.feverN++;
    FX.slowmo(0.55, 0.22); FX.hitstop = Math.max(FX.hitstop, 0.08);
    GFX.flash = 0.6; GFX.flashCol.setRGB(1, 0.95, 0.7);
    FX.addShake(0.6);
    HUD.flash('FEVER!!', '#ffd84a', 4, 'SCORE x2   FIRE RATE UP   INFINITE BOOST', 1.8);
    AU.sfx('fever');
    if (PL) {
      PL.boostE = 1;
      for (var i = 0; i < 26; i++) {
        var a = i / 26 * TAU;
        FX.spawn(PL.pos.x, PL.pos.y, PL.pos.z, Math.cos(a) * 90, rnd(-20, 20), Math.sin(a) * 90, 2.5, 0.5, 0.6, SPR.STAR, 1, 1, rnd(0.6, 1), rnd(0.2, 0.9), 1.4, { drag: 2 });
      }
      FX.spawn(PL.pos.x, PL.pos.y, PL.pos.z, 0, 0, 0, 8, 160, 0.45, SPR.RING, 1, 1, 0.85, 0.3, 1.2, { rot: 0 });
    }
  };
  JU.endFever = function () {
    JU.fever = false; JU.gauge = 0; JU.setTint(0);
    var got = Game.score - JU.feverScore;
    Game.toast('FEVER END   +' + fmtNum(got) + '   ' + JU.feverKills + ' KILLS');
    AU.sfx('feverEnd');
  };
  // fever saturates the picture; the area's own grade is restored afterwards
  var baseSat = 1, tinted = false;
  JU.worldChanged = function () { tinted = false; };
  JU.setTint = function (k) {
    if (!GFX.post) return;
    var u = GFX.post.mat.uniforms;
    if (k <= 0) { if (tinted) { u.uSat.value = baseSat; tinted = false; } return; }
    if (!tinted) { baseSat = u.uSat.value; tinted = true; }
    u.uSat.value = baseSat * (1 + 0.32 * k);
  };

  /* ---------- kill punch ---------- */
  JU.onKill = function (e, big, pts) {
    var P = PL; if (!P) return;
    var d = e.pos.distanceTo(P.pos);
    // flash + freeze frame, stronger up close and for big targets
    var near = clamp(1.2 - d / 900, 0.2, 1);
    GFX.flash = Math.max(GFX.flash, (big ? 0.55 : 0.28) * near); GFX.flashCol.setRGB(1, 0.82, 0.55);
    FX.hitstop = Math.max(FX.hitstop, big ? 0.11 : 0.055);
    FX.addShake((big ? 0.5 : 0.22) * near);
    // shockwave + sparks
    var s = big ? 2.2 : 1;
    FX.spawn(e.pos.x, e.pos.y, e.pos.z, 0, 0, 0, 6 * s, 70 * s, 0.32, SPR.RING, 1, 1, 0.9, 0.55, 1.3, { rot: 0 });
    for (var i = 0; i < (big ? 26 : 12); i++) FX.spawn(e.pos.x, e.pos.y, e.pos.z, rnd(-1, 1) * 120 * s, rnd(-0.6, 1) * 110 * s, rnd(-1, 1) * 120 * s, 1.6 * s, 0.4, rnd(0.25, 0.55), SPR.SPARK, 1, 1, rnd(0.75, 1), rnd(0.3, 0.6), 1.4, { drag: 3.5 });
    AU.sfx('thump', { vol: near, big: big });
    // medals burst out and home in
    var n = big ? 14 : e.type === 'drone' ? 3 : 6;
    if (JU.fever) n = Math.round(n * 1.6);
    for (var k = 0; k < n && JU.medals.length < MED; k++) {
      JU.medals.push({ x: e.pos.x, y: e.pos.y, z: e.pos.z, vx: rnd(-1, 1) * 70 + e.vel.x * 0.4, vy: rnd(-0.4, 1.2) * 60 + e.vel.y * 0.4, vz: rnd(-1, 1) * 70 + e.vel.z * 0.4, t: 0, ph: rnd(0, TAU), v: big ? 3 : 1 });
    }
    // streak names
    var c = Game.combo;
    for (var si = STREAK.length - 1; si >= 0; si--) {
      if (c === STREAK[si][0]) { HUD.flash(STREAK[si][1], STREAK[si][2], c >= 20 ? 4 : 3, c + ' CHAIN   SCORE x' + Game.comboMul().toFixed(1), 1.3); AU.sfx('streak', { n: si }); break; }
    }
    if (JU.fever) JU.feverKills++;
    JU.addGauge(big ? 0.28 : 0.13 + Math.min(0.08, c * 0.005));
  };
  JU.onMulti = function (n) { JU.addGauge(0.06 * n); };
  JU.onRing = function (perfect) { JU.addGauge(perfect ? 0.12 : 0.07); };
  // ring gate: kick of speed, burst, and a PERFECT for threading the middle
  JU.ringPass = function (off) {
    var P = PL; if (!P) return false;
    var perfect = off !== undefined && off < 0.42;
    P.speed = Math.max(P.speed, perfect ? 215 : 185);
    P.boostE = Math.min(1, P.boostE + (perfect ? 0.35 : 0.2));
    FX.spawn(P.pos.x, P.pos.y, P.pos.z, 0, 0, 0, 10, perfect ? 110 : 70, 0.4, SPR.RING, 1, perfect ? 1 : 0.4, 1, perfect ? 0.6 : 1, 1.2, { rot: 0 });
    for (var i = 0; i < (perfect ? 22 : 10); i++) {
      var a = i / (perfect ? 22 : 10) * TAU;
      _m.set(Math.cos(a) * 14, Math.sin(a) * 14, -10).applyQuaternion(P.q).add(P.pos);
      FX.spawn(_m.x, _m.y, _m.z, P.vel.x * 0.6 + rnd(-30, 30), P.vel.y * 0.6 + rnd(-30, 30), P.vel.z * 0.6 + rnd(-30, 30), 2, 0.3, 0.5, perfect ? SPR.STAR : SPR.SPARK, 1, perfect ? 1 : 0.5, 1, perfect ? 0.7 : 1, 1.3, { drag: 2.5 });
    }
    GFX.flash = Math.max(GFX.flash, perfect ? 0.4 : 0.18); GFX.flashCol.setRGB(perfect ? 1 : 0.5, 1, 1);
    FX.addShake(perfect ? 0.25 : 0.1);
    if (perfect) {
      JU.perfects++;
      FX.popup(_m.copy(P.pos).addScaledVector(P.fwd, 50).addScaledVector(P.up, 10), JU.perfects > 1 ? 'PERFECT x' + JU.perfects : 'PERFECT', '#ffffff', true);
      AU.sfx('perfect');
    } else JU.perfects = 0;
    JU.onRing(perfect);
    return perfect;
  };
  // wave clear: every medal still in the air comes home at once
  JU.waveClear = function () {
    JU.vacuum();
    FX.slowmo(0.7, 0.35);
    GFX.flash = Math.max(GFX.flash, 0.35); GFX.flashCol.setRGB(1, 1, 1);
    JU.addGauge(0.15);
  };

  /* ---------- per frame ---------- */
  JU.update = function (dt, P, W) {
    if (!P || Game.mode === 'title') return;
    JU.beat += dt;
    // score counter rolls up instead of jumping
    var diff = Game.score - JU.shown;
    if (diff > 0) { JU.shown += Math.max(1, diff * Math.min(1, dt * 9)); if (JU.shown > Game.score) JU.shown = Game.score; JU.scorePop = Math.min(0.18, JU.scorePop + dt * 2); }
    else { JU.shown = Game.score; JU.scorePop = Math.max(0, JU.scorePop - dt); }
    // fever
    if (JU.fever) {
      JU.feverT -= dt;
      P.boostE = 1;
      JU.setTint(0.6 + 0.4 * Math.sin(JU.beat * 10));
      if (Game.frame % 2 === 0 && !P.dead) {
        var hue = (JU.beat * 2) % 1, col = hsv(hue);
        for (var w = -1; w <= 1; w += 2) {
          _m.set(w * 5.4, 0, 2.5).applyQuaternion(P.q).add(P.pos);
          FX.spawn(_m.x, _m.y, _m.z, 0, 0, 0, 1.4, 0.4, 0.55, SPR.ORB, 1, col[0], col[1], col[2], 1.2, { apow: 1 });
        }
      }
      if (JU.feverT <= 0) JU.endFever();
    } else {
      JU.idleT += dt;
      if (JU.idleT > 8) JU.gauge = Math.max(0, JU.gauge - dt * 0.015);
    }
    // low flying keeps the meter alive
    if (P.lowLv && !P.dead) JU.addGauge(dt * 0.012 * P.lowLv);
    // near misses: skim past buildings, pillars and rocks without touching
    JU.nearCd -= dt;
    if (!P.dead && !P.onGround && P.speed > 95 && JU.nearCd <= 0 && W.collide(P.pos.x, P.pos.y, P.pos.z, 17) && !W.collide(P.pos.x, P.pos.y, P.pos.z, 5)) {
      JU.nearCd = 0.9;
      var pts = Game.addScore(150, null);
      FX.popup(_m.copy(P.pos).addScaledVector(P.fwd, 40).addScaledVector(P.up, 6), 'NEAR MISS +' + pts, '#7fe8ff');
      AU.sfx('whoosh'); FX.addShake(0.18); GFX.flash = Math.max(GFX.flash, 0.12); GFX.flashCol.setRGB(0.7, 0.95, 1);
      JU.addGauge(0.07);
    }
    // medals
    JU.pickT -= dt; if (JU.pickT <= 0) JU.pick = 0;
    for (var i = JU.medals.length - 1; i >= 0; i--) {
      var m = JU.medals[i]; m.t += dt;
      if (m.t < 0.3) { var dd = Math.exp(-2.5 * dt); m.vx *= dd; m.vy = m.vy * dd - 30 * dt; m.vz *= dd; }
      else {
        // home in, faster and faster
        _n.set(P.pos.x - m.x, P.pos.y - m.y, P.pos.z - m.z); var L = _n.length();
        if (L < 7 || P.dead) { if (!P.dead) collect(m); JU.medals.splice(i, 1); continue; }
        var sp = 90 + (m.t - 0.3) * 520 + P.speed;
        _n.multiplyScalar(1 / L);
        var k = Math.min(1, dt * 9);
        m.vx += (_n.x * sp - m.vx) * k; m.vy += (_n.y * sp - m.vy) * k; m.vz += (_n.z * sp - m.vz) * k;
      }
      m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
      if (m.t > 6) JU.medals.splice(i, 1);
    }
  };
  function collect(m) {
    JU.pick++; JU.pickT = 0.6;
    var v = m.v * 10 * (JU.fever ? 2 : 1);
    Game.score += Math.round(v * Game.comboMul());
    Game.addCredits(m.v);
    AU.sfx('medal', { n: JU.pick });
  }
  JU.vacuum = function () { JU.medals.forEach(function (m) { m.t = Math.max(m.t, 0.3); }); };
  function hsv(h) {
    var i = Math.floor(h * 6), f = h * 6 - i, q = 1 - f;
    switch (i % 6) { case 0: return [1, f, 0.2]; case 1: return [q, 1, 0.2]; case 2: return [0.2, 1, f]; case 3: return [0.2, q, 1]; case 4: return [f, 0.2, 1]; default: return [1, 0.2, q]; }
  }

  /* ---------- 3D draw: medals ---------- */
  JU.draw = function () {
    var bb = FX.bbNoFog;
    for (var i = 0; i < JU.medals.length; i++) {
      var m = JU.medals[i], tw = 0.55 + 0.45 * Math.abs(Math.sin(m.ph + m.t * 9));
      var big = m.v > 1;
      bb.push(m.x, m.y, m.z, (big ? 3.6 : 2.6) * (0.7 + tw * 0.5), SPR.COIN, 1, big ? 0.6 : 0.86, big ? 0.25 : 0.3, 1, 0);
      if (tw > 0.95) bb.push(m.x, m.y, m.z, big ? 7 : 5, SPR.STAR, 1, 1, 0.8, 0.9, m.t * 3);
    }
  };

  /* ---------- HUD: speed lines, fever frame, gauge ---------- */
  JU.drawHud = function (ctx, P, top) {
    if (!P || P.dead) return;
    var iw = GFX.iw, ih = GFX.ih, cx = iw / 2, cy = Math.min(ih / 2, top * 0.5);
    // speed lines: boost, very low flight, fever
    var sp = (P.boosting ? 0.75 : 0) + (P.lowLv >= 2 ? 0.45 : P.lowLv ? 0.2 : 0) + (JU.fever ? 0.6 : 0);
    sp = Math.min(1.2, sp);
    var want = Math.round(sp * 26);
    while (JU.lines.length < want) JU.lines.push({ a: rnd(0, TAU), r: rnd(0.35, 0.9), v: rnd(0.9, 1.6), l: rnd(0.08, 0.2) });
    if (JU.lines.length > want) JU.lines.length = want;
    if (want) {
      var R = Math.hypot(iw, ih) * 0.55;
      for (var i = 0; i < JU.lines.length; i++) {
        var L = JU.lines[i]; L.r += L.v * (1 / 60) * (0.8 + sp);
        if (L.r > 1.1) { L.r = rnd(0.35, 0.5); L.a = rnd(0, TAU); }
        var r0 = L.r * R, r1 = (L.r + L.l) * R, ca = Math.cos(L.a), sa = Math.sin(L.a);
        ctx.globalAlpha = clamp((L.r - 0.35) * 2.2, 0, 0.55);
        PX.col(JU.fever ? (i % 3 === 0 ? '#ffd84a' : i % 3 === 1 ? '#ff6af0' : '#ffffff') : '#ffffff');
        PX.line(cx + ca * r0, cy + sa * r0 * 0.8, cx + ca * r1, cy + sa * r1 * 0.8);
      }
      ctx.globalAlpha = 1;
    }
    // fever frame pulses on the beat
    if (JU.fever) {
      var ph = (JU.beat * 2.5) % 1, th = ph < 0.5 ? 3 : 2;
      var cols = ['#ffd84a', '#ff6af0', '#5ee8ff'], c = cols[Math.floor(JU.beat * 5) % 3];
      ctx.globalAlpha = 0.75; PX.col(c);
      PX.fill(0, 0, iw, th); PX.fill(0, ih - th, iw, th); PX.fill(0, 0, th, ih); PX.fill(iw - th, 0, th, ih);
      ctx.globalAlpha = 1;
    }
  };
  JU.drawGauge = function (T, x, y) {
    // fever meter, top left under the timer
    var w = 58, f = JU.fever ? clamp(JU.feverT / JU.feverLen, 0, 1) : JU.gauge;
    var full = JU.fever, blink = (JU.beat * 8) % 1 < 0.5, ready = !full && JU.gauge > 0.8;
    T(full ? 'FEVER ' + Math.ceil(JU.feverT) : ready ? 'FEVER READY' : 'FEVER', x, y, full ? '#ffd84a' : ready && blink ? '#ffffff' : '#c89a50');
    PX.col('rgba(0,0,0,0.55)'); PX.fill(x - 1, y + 7, w + 2, 6);
    PX.col(full ? (blink ? '#ffd84a' : '#ff6af0') : ready && blink ? '#ffffff' : '#ffb13b');
    PX.fill(x, y + 8, Math.round(w * f), 4);
  };
})();
