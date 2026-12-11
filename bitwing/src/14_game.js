/* ============================================================
   game core: loop, camera, scoring, world switching
   ============================================================ */
var PL = null;
var Game = {
  running: false, paused: false, mode: 'title', view: 'cockpit', world: null, ctrl: null, frame: 0,
  opts: { ctrl: 0, assist: true, autoFire: false, touchUi: 0, shake: 1 },
  score: 0, combo: 0, comboT: 0, comboMax: 0, comboPop: 0, kills: 0, shots: 0, hits: 0, reflects: 0, runCredits: 0,
  markers: [], radarRange: 3000, hudExtra: null, timerShow: null, landBase: null, peers: null, time: 0
};
(function () {
  var cam, last = 0, ctl = { x: 0, y: 0, fire: false, msl: false, sp: false, boost: false, brake: false, autoFire: false };
  var head = { y: 0, p: 0 }, chasePos = new V3(), deathT = 0, deathPos = new V3(), qv = new QT(), _qr = new QT(), _eu = new THREE.Euler(0, 0, 0, 'YXZ');
  var multi = 0, lastKillT = -9, lowAcc = 0, lowMilestone = 0;
  var shadow, shadowMat, trail = [];
  Game.ctl = ctl;

  Game.init = function () {
    cam = GFX.camera;
    buildGeoCache();
    PL = new Player(Save.data.paint || 0);
    var sg = new MB(300); sg.slab([[0, -7], [1.3, -1], [5.6, 2.6], [5.6, 3.4], [1, 3.4], [2.8, 6.2], [0, 5.6], [-2.8, 6.2], [-1, 3.4], [-5.6, 3.4], [-5.6, 2.6], [-1.3, -1]], 0.01, 0x000000);
    shadowMat = new THREE.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    shadow = new THREE.Mesh(sg.build(), shadowMat); shadow.renderOrder = 2; GFX.scene.add(shadow);
    last = performance.now() / 1000;
    requestAnimationFrame(loop);
  };

  /* ---------- world ---------- */
  Game.setWorld = function (id) {
    if (Game.world && Game.world.id === id) return Game.world;
    if (Game.world) { Game.world.dispose(); }
    CB.clear(); FX.clear();
    var W = buildWorld(id);
    Game.world = W;
    // soft ceiling a good way above the highest ground: the action is down low
    var top = -1e9, n = 24;
    for (var i = 0; i <= n; i++) for (var j = 0; j <= n; j++) top = Math.max(top, W.surfaceAt(-W.limit + i / n * 2 * W.limit, -W.limit + j / n * 2 * W.limit));
    W.ceil = Math.max(1300, top + 900);
    JU.worldChanged();
    WX.set(W.A.weather || 'clear');
    return W;
  };
  Game.baseStats = function () {
    var S = cloneStats(BASE_STATS), h = Save.data.hangar || {};
    HANGAR.forEach(function (u) { var l = h[u.k] || 0; if (l) u.apply(S, l); });
    return S;
  };
  /* ---------- run control ---------- */
  Game.begin = function (ctrl) {
    if (Game.ctrl && Game.ctrl.exit && Game.ctrl !== ctrl) Game.ctrl.exit();
    Game.ctrl = ctrl; Game.mode = ctrl.mode;
    CB.clear(); FX.clear(); FX.slowT = 0; FX.hitstop = 0; FX.shake = 0; HUD.msg = null;
    Game.clearOverlays();
    Game.score = 0; Game.combo = 0; Game.comboT = 0; Game.comboMax = 0; Game.kills = 0; Game.shots = 0; Game.hits = 0; Game.reflects = 0; Game.runCredits = 0;
    Game.markers = []; Game.hudExtra = null; Game.timerShow = null; Game.landBase = null; Game.mission = null; Game.bossHull = null; Game.peers = null;
    multi = 0; lowAcc = 0; lowMilestone = 0;
    JU.reset();
    Game.running = true; Game.paused = false;
    IN.enabled = ctrl.mode !== 'title';
    if (ctrl.start) ctrl.start();
    if (ctrl.mode !== 'title' && Game.opts.ctrl === 2 && (Save.data.hintN || 0) < 4) {
      Save.data.hintN = (Save.data.hintN || 0) + 1;
      Game.toast(IN.touch ? '右半分スワイプで照準 / 左ドラッグで旋回 / 手を離すと水平に戻る' : 'マウス / 矢印キーで照準 / 手を離すと水平に戻る / 地面は自動回避');
    }
  };
  Game.respawn = function (pos, yaw, pitch, stats) {
    if (stats) PL.stats = stats;
    PL.reset(); PL.dead = false; PL.mesh.visible = true;
    PL.place(pos, yaw, pitch || 0);
    Cockpit.reset(); GFX.hurt = 0; HUD.hitDirs.length = 0; deathT = 0;
    chasePos.copy(PL.pos).addScaledVector(PL.fwd, -24).addScaledVector(PL.up, 6);
    CB.setDrones(PL.stats.drones || 0);
  };
  Game.spawnAtBase = function (W) {
    var sp = W.spawn;
    Game.respawn(sp.pos, sp.hd, -0.02);
  };

  /* ---------- scoring ---------- */
  Game.comboMul = function () { return 1 + Math.min(Game.combo, 50) * 0.1; };
  Game.lowMul = function (lv) { return [1, 1.5, 2, 3][lv || 0]; };
  Game.addScore = function (base, pos, col, big) {
    var pts = Math.round(base * Game.comboMul() * Game.lowMul(PL.lowLv) * (PL.stats.scoreMul || 1) * JU.scoreMul());
    Game.score += pts;
    if (pos) FX.popup(pos, '+' + fmtNum(pts), col || '#ffd84a', big);
    return pts;
  };
  Game.addCredits = function (n) { var c = Math.round(n * (PL.stats.creditMul || 1)); Game.runCredits += c; return c; };
  Game.onKill = function (e, src) {
    Game.kills++;
    Game.combo++; Game.comboT = PL.stats.comboTime; Game.comboMax = Math.max(Game.comboMax, Game.combo); Game.comboPop = 0.18;
    var big = e.part || e.type === 'bomber' || e.type === 'gunship' || e.type === 'ace';
    var pts = Game.addScore(e.score, e.pos, PL.lowLv ? '#5ee8ff' : big ? '#ff9a3a' : '#ffd84a', big);
    Game.addCredits(e.cr * (1 + Math.min(Game.combo, 30) * 0.02));
    var t = Game.time;
    multi = t - lastKillT < 0.8 ? multi + 1 : 1; lastKillT = t;
    AU.sfx('combo', { n: Game.combo });
    JU.onKill(e, big, pts);
    if (multi >= 2) { var nm = ['', '', 'DOUBLE KILL', 'TRIPLE KILL', 'QUAD KILL', 'PENTA KILL'][multi] || ('MULTI KILL x' + multi); HUD.flash(nm, multi >= 4 ? '#ff6af0' : '#ffd84a', multi >= 4 ? 4 : 3, '+' + (multi * 100 * JU.scoreMul()) + ' BONUS', 1.2); Game.score += multi * 100 * JU.scoreMul(); JU.onMulti(multi); AU.sfx('streak', { n: Math.min(8, multi + 1) }); }
    if (PL.lowLv && !e.ground) FX.popup(_v1.copy(e.pos).add(_v2.set(0, 12, 0)), 'LOW ALT KILL', '#5ee8ff');
    if (Game.ctrl && Game.ctrl.onKill) Game.ctrl.onKill(e, src, pts);
    if (typeof Net !== 'undefined' && Net.active) Net.onLocalKill(e);
  };
  Game.onPlayerDeath = function () {
    deathT = 0; deathPos.copy(PL.pos);
    Game.combo = 0;
    if (Game.ctrl && Game.ctrl.onDeath) Game.ctrl.onDeath();
  };
  Game.onTouchdown = function (b, vs) { if (Game.ctrl && Game.ctrl.onTouchdown) Game.ctrl.onTouchdown(b, vs); else Game.toast(Math.abs(vs) < 3 ? 'BUTTER LANDING' : 'TOUCHDOWN'); };
  Game.onTakeoff = function () { if (Game.ctrl && Game.ctrl.onTakeoff) Game.ctrl.onTakeoff(); };
  Game.onStopped = function (b) { if (Game.ctrl && Game.ctrl.onStopped) Game.ctrl.onStopped(b); };
  Game.onBossDown = function (b) {
    Game.addScore(5000, b.pos, '#ff6af0', true); Game.addCredits(600);
    HUD.flash(b.name + ' DOWN', '#ff6af0', 3, 'BOSS DESTROYED', 2.4);
    AU.sfx('clearJingle');
    if (Game.ctrl && Game.ctrl.onBossDown) Game.ctrl.onBossDown(b);
  };
  Game.bossHull = null;

  /* ---------- html feedback ---------- */
  var radioT = null;
  Game.banner = function (title, sub, tag) {
    var b = $('banner'); b.classList.remove('show');
    b.querySelector('.k').textContent = tag || 'MISSION'; b.querySelector('.t').textContent = title; b.querySelector('.s').textContent = sub || '';
    void b.offsetWidth; b.classList.add('show');
  };
  Game.radio = function (who, msg, dur) {
    var r = $('radio'); r.querySelector('.who').textContent = who; r.querySelector('.msg').textContent = msg; r.classList.add('on');
    clearTimeout(radioT); radioT = setTimeout(function () { r.classList.remove('on'); }, (dur || 3.6) * 1000);
    AU.sfx('ui');
  };
  Game.clearOverlays = function () {
    clearTimeout(radioT); $('radio').classList.remove('on');
    $('banner').classList.remove('show'); $('toast').classList.remove('show'); Game.objective('');
  };
  Game.toast = function (t) { var e = $('toast'); e.classList.remove('show'); e.textContent = t; void e.offsetWidth; e.classList.add('show'); };
  Game.objective = function (t) { var e = $('objective'); t = t || ''; if (e.textContent !== t) e.textContent = t; };

  /* ---------- control state ---------- */
  function buildCtl(dt) {
    IN.aimMode = Game.opts.ctrl === 2;
    IN.poll(dt);
    if (!Game.running || Game.paused) { IN.aimDX = 0; IN.aimDY = 0; }
    ctl.x = IN.x; ctl.y = IN.y; ctl.fire = IN.fire; ctl.msl = IN.msl; ctl.sp = IN.sp; ctl.boost = IN.boost; ctl.brake = IN.brake;
    ctl.autoFire = Game.opts.autoFire || (IN.mode === 'touch' && Game.opts.autoFire !== false && Game.opts.touchAuto);
    if (Game.ctrl && Game.ctrl.autopilot) Game.ctrl.autopilot(ctl, dt);
  }
  Game.toggleView = function () { Game.view = Game.view === 'cockpit' ? 'chase' : 'cockpit'; AU.sfx('uiMove'); };

  /* ---------- main step ---------- */
  function step(rdt) {
    var W = Game.world, P = PL;
    buildCtl(rdt);
    if (IN.consume('pause')) { if (Game.mode !== 'title') { UI.pause(); return; } UI.back(); }
    if (IN.consume('view')) Game.toggleView();
    if (IN.consume('gear') && !P.onGround) { P.gear = !P.gear; AU.sfx('gear'); }
    if (IN.consume('map')) { Game.radarRange = Game.radarRange === 3000 ? 6000 : Game.radarRange === 6000 ? 1500 : 3000; AU.sfx('uiMove'); }
    if (IN.consume('rollL')) P.doRoll(-1);
    if (IN.consume('rollR')) P.doRoll(1);
    var dt = rdt;
    if (FX.hitstop > 0) { FX.hitstop -= rdt; dt = rdt * 0.08; }
    if (FX.slowT > 0) { FX.slowT -= rdt; dt *= lerp(1, FX.slow, clamp(FX.slowT * 3, 0, 1)); }
    if (P.stats.slowmo && !P.dead && (P.mslWarn > 0.5 || P.hp / P.stats.hpMax < 0.25)) dt *= 0.6;
    Game.dt = dt;
    Game.time += dt;
    if (!P.dead) { P.update(dt, W, ctl); P.weapons(dt, ctl); }
    else deathT += rdt;
    CB.update(dt, W);
    if (Game.ctrl && Game.ctrl.update) Game.ctrl.update(dt);
    JU.update(dt, P, W);
    // combo decay
    if (Game.combo > 0) { Game.comboT -= dt; if (Game.comboT <= 0) { if (Game.combo >= 5) Game.toast('CHAIN END  ' + Game.combo); Game.combo = 0; } }
    Game.comboPop = Math.max(0, Game.comboPop - dt);
    // low altitude score stream + milestones
    if (!P.dead && P.lowLv && Game.mode !== 'title') {
      lowAcc += dt * [0, 12, 26, 55][P.lowLv] * Game.comboMul();
      if (lowAcc >= 1) { var n = Math.floor(lowAcc); lowAcc -= n; Game.score += n; }
      var ms = [3, 6, 10, 15, 20, 30, 45, 60];
      if (lowMilestone < ms.length && P.lowT >= ms[lowMilestone]) {
        var bonus = 150 * (lowMilestone + 1);
        Game.score += bonus; HUD.flash('LOW ALT ' + ms[lowMilestone] + 's', '#5ee8ff', 2, '+' + bonus, 1.1); AU.sfx('ring'); JU.addGauge(0.1);
        lowMilestone++;
      }
    } else if (!P.lowLv) lowMilestone = 0;
    // fx
    FX.update(dt);
    effects(dt, W, P);
    GFX.flash = Math.max(0, GFX.flash - rdt * 2.5);
    GFX.hurt = Math.max(0, GFX.hurt - rdt * 0.8);
    if (P.hp / P.stats.hpMax < 0.25 && !P.dead) GFX.hurt = Math.max(GFX.hurt, 0.25 + Math.sin(Game.time * 6) * 0.1);
  }

  /* ---------- player-attached effects ---------- */
  function effects(dt, W, P) {
    if (P.dead) { shadow.visible = false; return; }
    // afterburner
    if (P.boosting || P.thr > 0.7) {
      for (var s = -1; s <= 1; s += 2) {
        _v1.set(s * 0.42, -0.05, 6.1).applyQuaternion(P.q).add(P.pos);
        FX.spawn(_v1.x, _v1.y, _v1.z, P.vel.x * 0.85, P.vel.y * 0.85, P.vel.z * 0.85, P.boosting ? 1.6 : 0.9, 0.4, 0.07, SPR.MUZZLE, 1, 1, P.boosting ? 0.75 : 0.6, P.boosting ? 0.45 : 0.9, 1.2);
      }
    }
    // wingtip vapour
    if ((P.g > 4.2 || P.alt > 1900 && P.speed > 150) && Game.frame % 2 === 0) {
      for (var w = -1; w <= 1; w += 2) { _v1.set(w * 5.6, 0, 3).applyQuaternion(P.q).add(P.pos); FX.spawn(_v1.x, _v1.y, _v1.z, 0, 0, 0, 0.5, 2.4, 0.7, SPR.SMOKE + rndi(0, 3), 1, 1, 1, 1, 0.55, { apow: 1 }); }
    }
    // low altitude spray / dust
    if (P.agl < 14 && !P.onGround && Game.frame % 2 === 0) {
      var gy = W.surfaceAt(P.pos.x, P.pos.z), water = W.fluidAt(P.pos.x, P.pos.z) >= W.groundAt(P.pos.x, P.pos.z);
      if (W.seaY !== undefined && P.inSea === false && P.pos.y - W.seaY < 14) { gy = W.seaY; water = true; }
      var k = 1 - P.agl / 14;
      for (var i = 0; i < 2; i++) {
        _v1.copy(P.pos).addScaledVector(P.fwd, -rnd(6, 14));
        if (water && !W.lava) FX.spawn(_v1.x + rnd(-3, 3), gy + 0.5, _v1.z + rnd(-3, 3), P.vel.x * 0.15 + rnd(-6, 6), rnd(10, 26) * k, P.vel.z * 0.15 + rnd(-6, 6), 1.5, 4, rnd(0.5, 0.9), SPR.DOT, 1, 0.92, 0.97, 1, 1, { grav: 30, apow: 0.8 });
        else FX.spawn(_v1.x + rnd(-3, 3), gy + 1, _v1.z + rnd(-3, 3), rnd(-4, 4), rnd(2, 8) * k, rnd(-4, 4), 2, 9, rnd(0.6, 1.2), SPR.SMOKE + rndi(0, 3), 1, W.lava ? 1 : 0.72, W.lava ? 0.5 : 0.66, W.lava ? 0.3 : 0.58, 0.7 * k, { drag: 1.2 });
      }
    }
    // ground shadow (projected along the sun)
    var sd = U.uSunDir.value, sy = Math.max(0.35, sd.y);
    var gnd = W.surfaceAt(P.pos.x, P.pos.z); if (W.seaY !== undefined) gnd = Math.max(gnd, W.seaY);
    var b = P.base; if (b && P.pos.y > b.y - 3) gnd = Math.max(gnd, b.y);
    var h = P.pos.y - gnd;
    if (h < 260 && h > -1) {
      var sx = P.pos.x - sd.x / sy * h, sz = P.pos.z - sd.z / sy * h;
      var g2 = W.surfaceAt(sx, sz); if (W.seaY !== undefined) g2 = Math.max(g2, W.seaY); if (b && W.baseAt(sx, sz) === b) g2 = Math.max(g2, b.y);
      shadow.visible = true; shadow.position.set(sx, g2 + 0.25, sz);
      shadow.rotation.set(0, Math.atan2(-P.fwd.x, -P.fwd.z), 0);
      var sc = 1 + h / 220; shadow.scale.set(sc, 1, sc);
      shadowMat.opacity = 0.42 * (1 - h / 260);
    } else shadow.visible = false;
  }

  /* ---------- camera ---------- */
  /* title attract: three cut shots that keep the jet clear of the menu column */
  var tShot = -1, tSide = new V3();
  function titleCam(dt) {
    var P = PL, W = Game.world, t = (Game.ctrl && Game.ctrl.t) || 0, n = Math.floor(t / 6.5), shot = n % 3, side = n % 2 ? 1 : -1;
    tSide.set(-P.fwd.z, 0, P.fwd.x); if (tSide.lengthSq() < 1e-4) tSide.set(1, 0, 0); tSide.normalize();
    if (shot === 0) _v1.copy(P.pos).addScaledVector(tSide, 24 * side).addScaledVector(P.fwd, 15).addScaledVector(UP, 2.5);
    else if (shot === 1) { var oa = (t - n * 6.5) * 0.32 + 0.6; _v1.copy(P.pos).addScaledVector(tSide, Math.cos(oa) * 30 * side).addScaledVector(P.fwd, Math.sin(oa) * 30).addScaledVector(UP, 5); }
    else _v1.copy(P.pos).addScaledVector(P.fwd, -32).addScaledVector(UP, 11).addScaledVector(tSide, -13 * side);
    var g = (W.seaY !== undefined ? Math.max(W.surfaceAt(_v1.x, _v1.z), W.seaY) : W.surfaceAt(_v1.x, _v1.z)) + 3;
    if (_v1.y < g) _v1.y = g;
    if (tShot !== n) chasePos.copy(_v1); else chasePos.lerp(_v1, 1 - Math.exp(-8 * dt));
    tShot = n;
    cam.position.copy(chasePos); cam.up.set(0, 1, 0); cam.lookAt(P.pos);
    cam.rotateY(-0.55);
    cam.rotateZ(Math.sin(t * 0.4) * 0.03);
  }
  function updateCamera(dt) {
    var P = PL;
    _qr.setFromAxisAngle(ZAX, P.rollAng); qv.copy(P.q).multiply(_qr);
    var fovT = GFX.baseFov;
    if (P.dead) {
      var a = deathT * 0.35, r = 70 + deathT * 6;
      cam.position.set(deathPos.x + Math.cos(a) * r, deathPos.y + 25 + deathT * 3, deathPos.z + Math.sin(a) * r);
      cam.up.set(0, 1, 0); cam.lookAt(deathPos);
    } else if (Game.mode === 'title') {
      titleCam(dt);
    } else if (Game.view === 'cockpit') {
      head.y = damp(head.y, -ctl.x * 0.07, 3, dt); head.p = damp(head.p, ctl.y * 0.025 - (P.onGround ? 0.03 : 0), 3, dt);
      _v1.set(0, 1.18, -2.5).applyQuaternion(qv).add(P.pos);
      cam.position.copy(_v1);
      _eu.set(head.p, head.y, 0, 'YXZ'); _q1.setFromEuler(_eu);
      cam.quaternion.copy(qv).multiply(_q1);
      var sh = FX.shake * 0.012 * Game.opts.shake;
      if (sh > 0) { _eu.set(rnd(-sh, sh), rnd(-sh, sh), rnd(-sh, sh) * 0.5, 'YXZ'); _q1.setFromEuler(_eu); cam.quaternion.multiply(_q1); }
      fovT += (P.boosting ? 7 : 0) + clamp((P.speed - 128) / 90, 0, 1) * 3;
      chasePos.copy(P.pos).addScaledVector(P.fwd, -22).addScaledVector(P.up, 6);
    } else {
      _v1.set(0, 4.4, 19 + (P.boosting ? 4 : 0)).applyQuaternion(P.q).add(P.pos);
      var k = 1 - Math.exp(-9 * dt);
      chasePos.lerp(_v1, k);
      // never lag so far that the plane leaves the frame
      if (chasePos.distanceTo(P.pos) > 45) chasePos.sub(P.pos).setLength(45).add(P.pos);
      cam.position.copy(chasePos);
      var g = (Game.world.seaY !== undefined ? Math.max(Game.world.surfaceAt(cam.position.x, cam.position.z), Game.world.seaY) : Game.world.surfaceAt(cam.position.x, cam.position.z)) + 1.5;
      if (cam.position.y < g) cam.position.y = g;
      _v2.copy(UP).lerp(P.up, 0.55).normalize(); cam.up.copy(_v2);
      _v3.copy(P.pos).addScaledVector(P.fwd, 30).addScaledVector(P.up, 2);
      cam.lookAt(_v3);
      var sh2 = FX.shake * 0.4 * Game.opts.shake; if (sh2 > 0) cam.position.add(_v4.set(rnd(-sh2, sh2), rnd(-sh2, sh2), rnd(-sh2, sh2)));
      fovT += (P.boosting ? 10 : 0) + clamp((P.speed - 128) / 90, 0, 1) * 4;
    }
    if (P.lowLv) fovT += P.lowLv * 1.2;
    var nf = damp(cam.fov, fovT, 4, dt);
    if (Math.abs(nf - cam.fov) > 0.01) { cam.fov = nf; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
    // plane mesh
    P.mesh.position.copy(P.pos); P.mesh.quaternion.copy(qv);
    P.mesh.visible = !P.dead && (Game.view !== 'cockpit' || Game.mode === 'title');
  }
  Game.camQ = function () { return qv; };

  /* ---------- audio loops ---------- */
  function audio() {
    var P = PL, act = Game.running && !Game.paused && !P.dead && Game.mode !== 'title';
    AU.setLoops({
      throttle: P.thr, speed: P.speed, boost: P.boosting, active: act, cockpit: Game.view === 'cockpit',
      low: P.lowLv, rain: Game.world && (Game.world.A.weather === 'rain' || Game.world.A.weather === 'storm') ? 1 : 0,
      laser: P.laserOn && act, lockTone: act && P.soft && P.softT >= P.stats.lockTime && P.softAngle < 13 * DEG ? 1 : act && P.mslWarn > 0.05 ? 2 : 0
    });
  }

  /* ---------- render ---------- */
  function render(rdt) {
    var W = Game.world;
    FX.bb.begin(); FX.lines.begin(); FX.bbNoFog.begin();
    if (W && PL) {
      FX.draw();
      CB.draw(cam);
      WX.update(rdt, cam, PL.vel);
      if (Game.ctrl && Game.ctrl.draw) Game.ctrl.draw(cam);
      if (typeof Net !== 'undefined' && Net.active) Net.draw(cam);
      JU.draw();
    }
    FX.bb.end(); FX.lines.end(); FX.bbNoFog.end();
    GFX.render(Game.view === 'cockpit' && Game.running && PL && !PL.dead && Game.mode !== 'title');
    if (Game.mode !== 'title') HUD.draw(PL, W); else GFX.hctx.clearRect(0, 0, GFX.iw, GFX.ih);
  }

  function loop() {
    requestAnimationFrame(loop);
    var t = performance.now() / 1000, rdt = Math.min(0.05, Math.max(0.0001, t - last)); last = t;
    Game.fps = Game.fps ? lerp(Game.fps, 1 / rdt, 0.05) : 60;
    U.uTime.value += rdt;
    if (Game.world && PL) {
      if (Game.running && !Game.paused) step(rdt);
      else if (Game.paused) { buildCtl(0); if (IN.consume('pause')) UI.back(); }
      updateCamera(rdt);
      Cockpit.update(rdt, PL, Game.world, Game.paused ? null : ctl, cam);
      audio();
      render(rdt);
      Game.frame++;
    }
    if (typeof Save !== 'undefined') Save.tick(rdt);
    if (typeof Net !== 'undefined') Net.tick(rdt);
    IN.endFrame();
  }

  /* ---------- title attract mode ---------- */
  Game.TitleMode = function (areaId) {
    this.mode = 'title'; this.area = areaId; this.t = 0; this.turn = rnd(-0.3, 0.3);
  };
  Game.TitleMode.prototype.start = function () {
    var W = Game.setWorld(this.area);
    var sp = W.spawn;
    Game.respawn(new V3(sp.pos.x * 0.3, Math.max(W.surfaceAt(sp.pos.x * 0.3, sp.pos.z * 0.3) + 120, 220), sp.pos.z * 0.3), sp.hd, 0);
    Game.view = 'chase';
    AU.music('title');
  };
  Game.TitleMode.prototype.autopilot = function (c, dt) {
    var P = PL, W = Game.world;
    this.t += dt;
    var g = Math.max(W.surfaceAt(P.pos.x + P.fwd.x * 300, P.pos.z + P.fwd.z * 300), W.surfaceAt(P.pos.x, P.pos.z), W.seaY !== undefined ? W.seaY : -1e4);
    var want = g + 150 - P.pos.y;
    c.y = clamp(want / 120, -0.5, 0.6) - P.fwd.y * 2;
    var hr = Math.hypot(P.pos.x, P.pos.z);
    var turn = Math.sin(this.t * 0.13) * 0.35 + this.turn;
    if (hr > 2400) { var cr = P.fwd.x * (-P.pos.z) - P.fwd.z * (-P.pos.x); turn = cr > 0 ? -0.6 : 0.6; }
    c.x = clamp(turn, -0.7, 0.7);
    c.fire = c.msl = c.sp = false; c.boost = Math.sin(this.t * 0.31) > 0.82; c.brake = false;
  };
  Game.TitleMode.prototype.update = function () { };
})();
