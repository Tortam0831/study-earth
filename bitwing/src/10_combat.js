/* ============================================================
   combat: enemies, AI, projectiles, missiles, bosses
   ============================================================ */
var GEO = {};
function buildGeoCache() {
  GEO.fighter = buildEnemyJet('std'); GEO.ace = buildEnemyJet('ace'); GEO.drone = buildDrone(); GEO.bomber = buildBomber(); GEO.gunship = buildGunship();
  GEO.turretBase = buildTurretBase(); GEO.turretHead = buildTurretHead(); GEO.missile = buildMissile();
  var t = new MB(95); t.uvs = 0.2;
  t.box(16, 8, 12, 0x6a6e5a, { tx: 0.8, tz: 0.8 }); t.push().tr(0, 7, 0).cyl(1, 1, 8, 5, 0x4a4e44).pop(); t.push().tr(0, 12, 0).blob(5, 0xe8e8e8, { det: 1, jit: 0.05 }).pop();
  t.push().tr(6, 2, 0).box(4, 6, 4, 0xff3a30, { em: 0.6 }).pop();
  GEO.target = t.build();
  var tk = new MB(96); tk.uvs = 0.2; tk.cyl(9, 9, 14, 8, 0xd8d0c0); tk.push().tr(0, 7.5, 0).cyl(9, 2, 2, 8, 0xb8b0a0).pop(); tk.push().tr(0, 0, 9.1).box(5, 3, 0.4, 0xff3a30, { em: 0.7 }).pop();
  GEO.tank = tk.build();
  var ap = buildAirshipParts(); GEO.ashipHull = ap.hull; GEO.ashipCore = ap.core; GEO.ashipCage = ap.cage; GEO.ashipEngine = ap.engine;
  var bp = buildBattleshipParts(); GEO.bshipHull = bp.hull; GEO.bshipCore = bp.core; GEO.bshipHatch = bp.hatch; GEO.bshipEngine = bp.engine; GEO.bshipTurret = bp.turret;
  var dr = new MB(97); dr.sc(0.55); dr.append(new MB()); GEO.option = buildDrone();
}

var ETYPES = {
  fighter: { hp: 34, r: 9, speed: 120, turn: 1.0, geo: 'fighter', score: 100, cr: 10, ai: 'dog', gun: { cd: 2.2, burst: 9, gap: 0.085, dmg: 4, spd: 560, range: 760 } },
  ace: { hp: 150, r: 9, speed: 152, turn: 1.55, geo: 'ace', score: 1200, cr: 90, ai: 'dog', gun: { cd: 1.4, burst: 12, gap: 0.07, dmg: 5, spd: 600, range: 820 }, msl: 7, evade: true },
  drone: { hp: 14, r: 6.5, speed: 98, turn: 1.8, geo: 'drone', score: 50, cr: 5, ai: 'swarm', orb: { cd: 2.6, n: 3, spread: 0.14, spd: 165, col: 0 } },
  bomber: { hp: 230, r: 22, speed: 72, turn: 0.25, geo: 'bomber', score: 420, cr: 40, ai: 'route', orb: { cd: 1.7, ring: 12, spd: 120, col: 2 } },
  gunship: { hp: 460, r: 28, speed: 24, turn: 0.3, geo: 'gunship', score: 720, cr: 70, ai: 'hover', orb: { cd: 0.16, spiral: 1, spd: 130, col: 5 } },
  turret: { hp: 60, r: 9, speed: 0, geo: 'turretBase', score: 160, cr: 14, ai: 'turret', ground: true },
  target: { hp: 50, r: 13, speed: 0, geo: 'target', score: 140, cr: 12, ai: 'static', ground: true },
  tank: { hp: 40, r: 11, speed: 0, geo: 'tank', score: 120, cr: 10, ai: 'static', ground: true }
};

var CB = { enemies: [], missiles: [], drones: [], laserBeams: [], kills: 0 };
(function () {
  /* ---------- player bullets (SoA) ---------- */
  var PBM = 1000, pb = { n: 0, x: new Float32Array(PBM), y: new Float32Array(PBM), z: new Float32Array(PBM), vx: new Float32Array(PBM), vy: new Float32Array(PBM), vz: new Float32Array(PBM), life: new Float32Array(PBM), dmg: new Float32Array(PBM), pierce: new Uint8Array(PBM), fl: new Uint8Array(PBM), w: new Float32Array(PBM), hitId: new Int32Array(PBM) };
  var EBM = 1400, eb = { n: 0, x: new Float32Array(EBM), y: new Float32Array(EBM), z: new Float32Array(EBM), vx: new Float32Array(EBM), vy: new Float32Array(EBM), vz: new Float32Array(EBM), life: new Float32Array(EBM), dmg: new Float32Array(EBM), k: new Uint8Array(EBM), col: new Uint8Array(EBM), r: new Float32Array(EBM) };
  CB.pb = pb; CB.eb = eb;
  function pbKill(i) { var j = --pb.n; if (i === j) return; for (var k in pb) if (pb[k] && pb[k].BYTES_PER_ELEMENT) pb[k][i] = pb[k][j]; }
  function ebKill(i) { var j = --eb.n; if (i === j) return; for (var k in eb) if (eb[k] && eb[k].BYTES_PER_ELEMENT) eb[k][i] = eb[k][j]; }
  CB.firePlayerBullet = function (p, dir, spd, inherit, dmg, pierce, explosive, homing, w, flags) {
    if (pb.n >= PBM) return;
    var i = pb.n++;
    pb.x[i] = p.x; pb.y[i] = p.y; pb.z[i] = p.z;
    pb.vx[i] = dir.x * spd + inherit.x * 0.9; pb.vy[i] = dir.y * spd + inherit.y * 0.9; pb.vz[i] = dir.z * spd + inherit.z * 0.9;
    pb.life[i] = 1.35; pb.dmg[i] = dmg; pb.pierce[i] = pierce || 0; pb.fl[i] = (explosive ? 1 : 0) | (homing ? 2 : 0) | (flags || 0); pb.w[i] = w || 1; pb.hitId[i] = -1;
  };
  CB.fireEnemy = function (p, vx, vy, vz, kind, dmg, col, life, r) {
    if (eb.n >= EBM) return;
    var i = eb.n++;
    eb.x[i] = p.x; eb.y[i] = p.y; eb.z[i] = p.z; eb.vx[i] = vx; eb.vy[i] = vy; eb.vz[i] = vz;
    eb.k[i] = kind; eb.dmg[i] = dmg; eb.col[i] = col || 0; eb.life[i] = life || 4; eb.r[i] = r || (kind === 1 ? 4.5 : 2);
  };
  CB.clear = function () {
    CB.enemies.forEach(function (e) { if (e.mesh && e.mesh.parent) e.mesh.parent.remove(e.mesh); if (e.dispose) e.dispose(); });
    CB.enemies = []; CB.missiles = []; pb.n = 0; eb.n = 0;
    CB.drones.forEach(function (d) { GFX.scene.remove(d.mesh); }); CB.drones = [];
    CB.boss = null;
  };

  /* ---------- enemies ---------- */
  var eid = 1;
  function Enemy(type, pos, o) {
    o = o || {};
    var T = ETYPES[type];
    this.id = eid++; this.type = type; this.T = T;
    this.pos = pos.clone(); this.vel = new V3(); this.dir = new V3(o.dir ? o.dir.x : rnd(-1, 1), 0, o.dir ? o.dir.z : rnd(-1, 1)).normalize();
    this.q = new QT(); this.bank = 0;
    this.speed = T.speed * rnd(0.92, 1.08) * (o.spdMul || 1);
    this.hpMax = this.hp = T.hp * (o.hpMul || 1); this.r = T.r; this.alive = true; this.lockable = true; this.flash = 0;
    this.score = T.score; this.cr = T.cr; this.ground = !!T.ground;
    this.t = rnd(0, 5); this.fireCd = rnd(1.2, 3.5); this.burst = 0; this.gapT = 0; this.state = 'chase'; this.stateT = rnd(2, 5); this.mslCd = rnd(4, 9);
    this.home = o.home ? o.home.clone() : this.pos.clone(); this.wp = o.wp || null; this.swarm = o.swarm || null; this.off = o.off || rnd(0, TAU);
    this.tag = o.tag || ''; this.aggro = o.aggro === undefined ? 1 : o.aggro; this.sa = 0;
    this.mat = litMat({ detail: TEX.panel, detAmt: 0.4 });
    this.mesh = new THREE.Group();
    this.body = new THREE.Mesh(GEO[T.geo], this.mat); this.mesh.add(this.body);
    if (type === 'turret') { this.head = new THREE.Mesh(GEO.turretHead, this.mat); this.head.position.y = 2.6; this.mesh.add(this.head); }
    if (o.scale) this.mesh.scale.setScalar(o.scale);
    this.mesh.position.copy(this.pos);
    GFX.scene.add(this.mesh);
  }
  CB.Enemy = Enemy;
  CB.spawn = function (type, pos, o) { var e = new Enemy(type, pos, o); CB.enemies.push(e); if (e.ground) e.orient(); return e; };
  Enemy.prototype.orient = function () {
    if (this.ground) { this.mesh.position.copy(this.pos); return; }
    var d = this.dir;
    _v1.crossVectors(d, UP); if (_v1.lengthSq() < 1e-6) _v1.set(1, 0, 0); _v1.normalize();
    _v2.crossVectors(_v1, d).normalize();
    var cb = Math.cos(-this.bank), sb = Math.sin(-this.bank);
    _v3.copy(_v1).multiplyScalar(cb).addScaledVector(_v2, sb);
    _v4.copy(_v2).multiplyScalar(cb).addScaledVector(_v1, -sb);
    _v5.copy(d).negate();
    _m1.makeBasis(_v3, _v4, _v5);
    this.q.setFromRotationMatrix(_m1);
    this.mesh.quaternion.copy(this.q); this.mesh.position.copy(this.pos);
  };
  Enemy.prototype.steer = function (want, dt, turn) {
    var d = this.dir, cos = clamp(d.dot(want), -1, 1), ang = Math.acos(cos);
    if (ang < 1e-4) { this.bank = damp(this.bank, 0, 3, dt); return; }
    var step = Math.min(ang, turn * dt);
    _v6.crossVectors(d, want); if (_v6.lengthSq() < 1e-8) _v6.set(0, 1, 0); _v6.normalize();
    _q2.setFromAxisAngle(_v6, step); d.applyQuaternion(_q2).normalize();
    var lat = _v6.y; // + = turning left
    this.bank = damp(this.bank, clamp(-lat * (step / dt) * 1.4, -1.25, 1.25), 4, dt);
  };
  Enemy.prototype.avoidGround = function (want, W) {
    var ahead = _v5.copy(this.pos).addScaledVector(this.dir, this.speed * 1.6);
    var g = Math.max(W.surfaceAt(ahead.x, ahead.z), W.surfaceAt(this.pos.x, this.pos.z));
    var minAgl = this.type === 'bomber' ? 140 : 70;
    if (this.pos.y - g < minAgl || ahead.y - g < minAgl) { want.y = Math.max(want.y, 0.7); want.normalize(); }
    if (this.pos.y > 2200) { want.y = Math.min(want.y, -0.2); want.normalize(); }
    var hr = Math.hypot(this.pos.x, this.pos.z);
    if (hr > W.limit + 300) { want.x -= this.pos.x / hr * 0.8; want.z -= this.pos.z / hr * 0.8; want.normalize(); }
    var c = W.collide(ahead.x, ahead.y, ahead.z, this.r + 10);
    if (c) { want.y = 0.9; want.normalize(); }
  };
  var _want = new V3(), _tp = new V3();
  Enemy.prototype.update = function (dt, W, P) {
    this.t += dt; this.flash = Math.max(0, this.flash - dt); this.mat.uniforms.uFlash.value = this.flash > 0 ? 0.85 : 0;
    var T = this.T, alive = P && !P.dead;
    var tgt = alive ? P.pos : null;
    if (this.ai === undefined) this.ai = T.ai;
    switch (this.ai) {
      case 'dog': this.aiDog(dt, W, P); break;
      case 'swarm': this.aiSwarm(dt, W, P); break;
      case 'route': this.aiRoute(dt, W, P); break;
      case 'hover': this.aiHover(dt, W, P); break;
      case 'turret': this.aiTurret(dt, W, P); break;
      default: break;
    }
    if (!this.ground) {
      this.vel.copy(this.dir).multiplyScalar(this.speed);
      this.pos.addScaledVector(this.vel, dt);
      this.orient();
    }
  };
  Enemy.prototype.aiDog = function (dt, W, P) {
    var T = this.T, want = _want;
    if (!P || P.dead) { want.copy(this.dir); want.y *= 0.5; this.avoidGround(want, W); this.steer(want, dt, T.turn); return; }
    _tp.copy(P.pos).sub(this.pos); var dist = _tp.length();
    this.stateT -= dt;
    var behindMe = _v1.copy(this.pos).sub(P.pos).normalize().dot(P.fwd) > 0.85 && dist < 600;
    if (this.state === 'chase' && T.evade && behindMe && this.stateT < 0) { this.state = 'break'; this.stateT = rnd(1.4, 2.4); this.brk = new V3(rnd(-1, 1), rnd(-0.3, 0.6), rnd(-1, 1)).normalize(); }
    if (this.state === 'chase' && !T.evade && dist < 160 && this.stateT < 0) { this.state = 'extend'; this.stateT = rnd(1.5, 2.6); }
    if ((this.state === 'break' || this.state === 'extend') && this.stateT < 0) { this.state = 'chase'; this.stateT = rnd(2, 4); }
    if (this.state === 'break') want.copy(this.brk);
    else if (this.state === 'extend') { want.copy(this.dir); want.y = Math.max(want.y, 0.1); want.normalize(); }
    else {
      var lead = dist / (T.gun ? T.gun.spd : 500);
      want.copy(P.pos).addScaledVector(P.vel, lead * this.aggro).sub(this.pos).normalize();
      if (dist > 1600) { want.y *= 0.6; want.normalize(); }
    }
    // keep a little apart from friends
    for (var i = 0; i < CB.enemies.length; i++) { var o = CB.enemies[i]; if (o === this || !o.alive || o.ground) continue; var dx = this.pos.x - o.pos.x, dy = this.pos.y - o.pos.y, dz = this.pos.z - o.pos.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < 3600) { want.x += dx / 120; want.y += dy / 120; want.z += dz / 120; } }
    want.normalize();
    this.avoidGround(want, W);
    this.steer(want, dt, T.turn * (this.state === 'break' ? 1.3 : 1));
    var tspd = T.speed * (dist > 1200 ? 1.35 : this.state === 'chase' && dist < 260 ? 0.85 : 1);
    this.speed = approach(this.speed, tspd, 20 * dt);
    // guns
    var G = T.gun;
    if (G) {
      this.fireCd -= dt;
      var facing = _tp.dot(this.dir) / dist;
      if (this.burst > 0) {
        this.gapT -= dt;
        if (this.gapT <= 0) {
          this.gapT = G.gap; this.burst--;
          _v2.copy(this.dir).multiplyScalar(this.r * 0.9).add(this.pos);
          var sp = 0.018;
          CB.fireEnemy(_v2, this.dir.x * G.spd + this.vel.x + rnd(-sp, sp) * G.spd, this.dir.y * G.spd + this.vel.y + rnd(-sp, sp) * G.spd, this.dir.z * G.spd + this.vel.z + rnd(-sp, sp) * G.spd, 0, G.dmg, 0, 1.6);
          if (dist < 900) AU.sfx('egun', { vol: clamp(1 - dist / 900, 0.1, 1) });
        }
      } else if (this.fireCd <= 0 && facing > 0.985 && dist < G.range && this.state === 'chase') { this.burst = G.burst; this.fireCd = G.cd * rnd(0.8, 1.3); }
    }
    if (T.msl) {
      this.mslCd -= dt;
      if (this.mslCd <= 0 && dist < 1500 && dist > 300 && _tp.dot(this.dir) / dist > 0.6) { this.mslCd = T.msl * rnd(0.8, 1.3); CB.fireEnemyMissile(this, P); }
    }
  };
  Enemy.prototype.aiSwarm = function (dt, W, P) {
    var T = this.T, want = _want, sw = this.swarm;
    if (!P || P.dead) { want.copy(this.dir); this.avoidGround(want, W); this.steer(want, dt, T.turn); return; }
    _tp.copy(P.pos).sub(this.pos); var dist = _tp.length();
    this.stateT -= dt;
    if (this.state === 'chase' && this.stateT < 0) { this.state = 'orbit'; this.stateT = rnd(3, 6); }
    else if (this.state === 'orbit' && this.stateT < 0) { this.state = 'chase'; this.stateT = rnd(2.5, 4); }
    if (this.state === 'orbit' || dist < 140) {
      var a = this.t * 0.6 + this.off, R = 380;
      want.set(P.pos.x + Math.cos(a) * R, P.pos.y + 60 + Math.sin(this.t * 0.9 + this.off) * 80, P.pos.z + Math.sin(a) * R).sub(this.pos).normalize();
    } else want.copy(P.pos).addScaledVector(P.vel, dist / 600).sub(this.pos).normalize();
    this.avoidGround(want, W);
    this.steer(want, dt, T.turn);
    this.speed = approach(this.speed, dist > 900 ? T.speed * 1.4 : T.speed, 25 * dt);
    var O = T.orb; this.fireCd -= dt;
    if (O && this.fireCd <= 0 && dist < 750 && _tp.dot(this.dir) / dist > 0.7) {
      this.fireCd = O.cd * rnd(0.85, 1.3);
      _v2.copy(_tp).normalize();
      for (var k = 0; k < O.n; k++) {
        var off = (k - (O.n - 1) / 2) * O.spread;
        _v3.crossVectors(_v2, UP).normalize();
        _v4.copy(_v2).addScaledVector(_v3, off).normalize();
        CB.fireEnemy(this.pos, _v4.x * O.spd, _v4.y * O.spd, _v4.z * O.spd, 1, 7, O.col, 5.5, 4.2);
      }
    }
  };
  Enemy.prototype.aiRoute = function (dt, W, P) {
    var T = this.T, want = _want;
    if (this.wp) { want.copy(this.wp).sub(this.pos); want.y *= 0.3; if (want.lengthSq() < 250 * 250 && this.onArrive) this.onArrive(this); want.normalize(); }
    else want.copy(this.dir);
    this.avoidGround(want, W);
    this.steer(want, dt, T.turn);
    var O = T.orb; this.fireCd -= dt;
    if (P && !P.dead && O) {
      var dist = this.pos.distanceTo(P.pos);
      if (this.fireCd <= 0 && dist < 750) {
        this.fireCd = O.cd * rnd(0.85, 1.2);
        var base = rnd(0, TAU), tilt = rnd(-0.3, 0.3);
        for (var k = 0; k < O.ring; k++) {
          var a = base + k / O.ring * TAU;
          _v3.set(Math.cos(a), Math.sin(a) * 0.35 + tilt, Math.sin(a)).normalize();
          CB.fireEnemy(this.pos, _v3.x * O.spd + this.vel.x * 0.5, _v3.y * O.spd, _v3.z * O.spd + this.vel.z * 0.5, 1, 8, O.col, 6, 4.5);
        }
      }
      // tail gunner
      this.mslCd -= dt;
      if (this.mslCd <= 0 && dist < 650) {
        this.mslCd = rnd(1.8, 3);
        _v2.copy(P.pos).sub(this.pos).normalize();
        for (var b = 0; b < 5; b++) CB.fireEnemy(this.pos, _v2.x * 480 + rnd(-12, 12), _v2.y * 480 + rnd(-12, 12), _v2.z * 480 + rnd(-12, 12), 0, 3, 0, 1.6);
      }
    }
  };
  Enemy.prototype.aiHover = function (dt, W, P) {
    var T = this.T, want = _want;
    this.sa += dt * 1.9;
    var a = this.t * 0.08 + this.off;
    want.set(this.home.x + Math.cos(a) * 300, this.home.y + Math.sin(this.t * 0.3) * 30, this.home.z + Math.sin(a) * 300).sub(this.pos).normalize();
    this.steer(want, dt, T.turn);
    if (!P || P.dead) return;
    var dist = this.pos.distanceTo(P.pos);
    this.fireCd -= dt;
    if (dist < 1100 && this.fireCd <= 0) {
      this.fireCd = T.orb.cd;
      for (var arm = 0; arm < 3; arm++) {
        var ang = this.sa + arm * TAU / 3;
        _v3.set(Math.cos(ang), Math.sin(this.sa * 0.37) * 0.3, Math.sin(ang)).normalize();
        CB.fireEnemy(this.pos, _v3.x * T.orb.spd, _v3.y * T.orb.spd, _v3.z * T.orb.spd, 1, 8, T.orb.col, 7, 4.5);
      }
    }
    this.mslCd -= dt;
    if (dist < 900 && this.mslCd <= 0) {
      this.mslCd = 3.2;
      _v2.copy(P.pos).addScaledVector(P.vel, dist / 200).sub(this.pos).normalize();
      for (var r = 0; r < 16; r++) { var aa = r / 16 * TAU; _v3.set(Math.cos(aa) * 0.16, Math.sin(aa) * 0.16, 0); _v4.copy(_v2).add(_v3.applyQuaternion(this.q)).normalize(); CB.fireEnemy(this.pos, _v4.x * 200, _v4.y * 200, _v4.z * 200, 1, 9, 4, 6, 4.5); }
    }
  };
  Enemy.prototype.aiTurret = function (dt, W, P) {
    if (!P || P.dead) return;
    _tp.copy(P.pos).sub(this.pos); var dist = _tp.length();
    if (this.head) { var yaw = Math.atan2(-_tp.x, -_tp.z); this.head.rotation.y = yaw; }
    this.fireCd -= dt;
    if (dist < 1500 && this.fireCd <= 0) {
      this.fireCd = rnd(1.4, 2.4);
      if (dist < 700 && Math.random() < 0.5) {
        _v2.copy(P.pos).addScaledVector(P.vel, dist / 500).sub(this.pos).normalize();
        for (var b = 0; b < 7; b++) CB.fireEnemy(_v1.copy(this.pos).add(_v3.set(0, 4, 0)), _v2.x * 500 + rnd(-15, 15), _v2.y * 500 + rnd(-15, 15), _v2.z * 500 + rnd(-15, 15), 0, 3, 0, 1.8);
      } else {
        // flak: shell bursts near where the player will be
        var tt = dist / 380;
        _v2.copy(P.pos).addScaledVector(P.vel, tt).add(_v3.set(rnd(-30, 30), rnd(-20, 30), rnd(-30, 30))).sub(this.pos);
        var fl = _v2.length() / 380; _v2.normalize();
        CB.fireEnemy(_v1.copy(this.pos).add(_v3.set(0, 4, 0)), _v2.x * 380, _v2.y * 380, _v2.z * 380, 2, 12, 0, fl, 2);
      }
    }
  };

  /* ---------- damage / kill ---------- */
  CB.damage = function (e, dmg, src, at) {
    if (!e.alive || e.invuln) { if (e.invuln && at) FX.spark(at.x, at.y, at.z, 2, [0.6, 0.8, 1]); return; }
    if (e.net) { Net.hit(e, dmg); e.flash = 0.06; if (at) FX.spark(at.x, at.y, at.z, 3, [1, 0.9, 0.5]); Game.hits++; return; }
    e.hp -= dmg; e.flash = 0.06;
    if (e.onHit) e.onHit(dmg);
    if (e.hp <= 0) CB.kill(e, src);
  };
  CB.kill = function (e, src) {
    if (!e.alive) return;
    e.alive = false;
    var size = e.big || (e.type === 'bomber' || e.type === 'gunship' ? 2.2 : e.type === 'drone' ? 0.8 : e.ground ? 1.6 : 1.2);
    FX.explode(e.pos, size, { vx: e.vel.x, vy: e.vel.y, vz: e.vel.z });
    var d = PL ? e.pos.distanceTo(PL.pos) : 500;
    AU.sfx('expl', { size: size, vol: clamp(1.4 - d / 1500, 0.25, 1) });
    if (d < 260) FX.addShake(0.35 * size);
    if (e.part) { if (e.boss && e.boss.onPart) e.boss.onPart(e); e.mesh.visible = false; }
    else if (e.mesh.parent) e.mesh.parent.remove(e.mesh);
    if (e.collider) e.collider.dead = true;
    CB.kills++;
    if (Game.onKill) Game.onKill(e, src);
    var S = PL ? PL.stats : null;
    if (S && src !== 'chain' && S.chainExp > 0) chainBlast(e.pos, S.chainExp);
    else if (S && src === 'chain' && S.chainExp > 1) chainBlast(e.pos, S.chainExp - 1);
    if (S && S.healKill) PL.heal(S.healKill, true);
    if (S && S.bolt) boltFrom(e.pos, S.bolt);
  };
  function chainBlast(p, lv) {
    var R = 60 + lv * 25, dmg = 30 + lv * 20, at = p.clone();
    setTimeout(function () {
      if (!Game.running) return;
      FX.spawn(at.x, at.y, at.z, 0, 0, 0, 10, R * 2.2, 0.35, SPR.RING, 1, 1, 0.55, 0.25, 1, { rot: 0 });
      FX.explode(at, 1.4, { debris: false });
      AU.sfx('chain', { vol: 0.7 });
      CB.enemies.forEach(function (o) { if (o.alive && !o.invuln && o.pos.distanceTo(at) < R + o.r) CB.damage(o, dmg, 'chain', o.pos); });
    }, 120);
  }
  function boltFrom(p, n) {
    var list = CB.enemies.filter(function (o) { return o.alive && !o.invuln && o.pos.distanceTo(p) < 520; }).sort(function (a, b) { return a.pos.distanceTo(p) - b.pos.distanceTo(p); }).slice(0, n * 2);
    list.forEach(function (o) { CB.laserBeams.push({ a: p.clone(), b: o.pos.clone(), t: 0.18, col: [0.7, 0.85, 1], w: 2, zig: true }); CB.damage(o, 35, 'bolt', o.pos); });
    if (list.length) AU.sfx('bolt');
  }

  /* ---------- missiles ---------- */
  CB.firePlayerMissile = function (P, target, micro, idx) {
    var side = (idx % 2 ? 1 : -1);
    var p = new V3(side * (micro ? rnd(1, 4) : 2.6), -0.9, micro ? rnd(-1, 2) : 0.5).applyQuaternion(P.q).add(P.pos);
    var v = P.vel.clone();
    if (micro) { v.addScaledVector(P.right, rnd(-60, 60)).addScaledVector(P.up, rnd(-30, 70)); }
    else v.addScaledVector(P.up, -8).addScaledVector(P.right, side * 6);
    CB.missiles.push({ pos: p, vel: v, target: target, life: micro ? 4.5 : 6, dmg: micro ? P.stats.mslDmg * 0.4 : P.stats.mslDmg, owner: 'p', micro: micro, arm: micro ? 0.12 : 0.25, trail: 0, spd: v.length(), cluster: P.stats.cluster, wob: rnd(0, TAU) });
  };
  CB.fireEnemyMissile = function (e, P) {
    CB.missiles.push({ pos: e.pos.clone().addScaledVector(e.dir, 8), vel: e.dir.clone().multiplyScalar(e.speed), target: P, life: 9, dmg: 22, owner: 'e', micro: false, arm: 0.4, trail: 0, spd: e.speed, lost: false, wob: 0 });
    AU.sfx('alarm');
  };
  CB.breakMissileLocks = function (P, range) {
    CB.missiles.forEach(function (m) { if (m.owner === 'e' && !m.lost && m.pos.distanceTo(P.pos) < range) { m.lost = true; } });
  };
  function updateMissiles(dt, W) {
    var P = PL;
    var warn = 0;
    for (var i = CB.missiles.length - 1; i >= 0; i--) {
      var m = CB.missiles[i];
      m.life -= dt; m.arm -= dt;
      var maxSpd = m.owner === 'p' ? (m.micro ? 330 : 380) : 230;
      m.spd = Math.min(maxSpd, m.spd + dt * (m.micro ? 260 : 200));
      var t = m.target;
      if (t && (t.alive === false || t.dead)) {
        if (m.owner === 'p') { var nb = null, nd = 900; CB.enemies.forEach(function (e) { if (e.alive && e.lockable) { var dd = e.pos.distanceTo(m.pos); if (dd < nd) { nd = dd; nb = e; } } }); m.target = t = nb; }
        else t = m.target = null;
      }
      var dir = _v1.copy(m.vel).normalize();
      if (t && !m.lost) {
        var tv = t.vel || _v6.set(0, 0, 0);
        var dist = t.pos.distanceTo(m.pos);
        _v2.copy(t.pos).addScaledVector(tv, Math.min(2, dist / m.spd)).sub(m.pos).normalize();
        if (m.micro) { m.wob += dt * 9; _v3.crossVectors(_v2, UP).normalize(); _v2.addScaledVector(_v3, Math.sin(m.wob) * 0.25 * clamp(dist / 300, 0, 1)).normalize(); }
        var turn = m.owner === 'p' ? (m.micro ? 4.2 : 3.4) : 1.55;
        if (m.owner === 'e') {
          if (dir.dot(_v2) < 0.25) m.lost = true;
          if (dist < 900) warn = Math.max(warn, 1 - dist / 900);
        }
        var cang = Math.acos(clamp(dir.dot(_v2), -1, 1));
        if (cang > 1e-4) { _v3.crossVectors(dir, _v2).normalize(); _q1.setFromAxisAngle(_v3, Math.min(cang, turn * dt)); dir.applyQuaternion(_q1); }
        if (m.arm <= 0 && dist < (m.owner === 'p' ? Math.max(9, (t.r || 6) * 0.8) : 9)) { explodeMissile(m, t); CB.missiles.splice(i, 1); continue; }
      }
      m.vel.copy(dir).multiplyScalar(m.spd);
      var ox = m.pos.x, oy = m.pos.y, oz = m.pos.z;
      m.pos.addScaledVector(m.vel, dt);
      // proximity / sweep vs enemies for dumb-fire
      if (m.owner === 'p' && m.arm <= 0) {
        var hit = null;
        for (var k = 0; k < CB.enemies.length && !hit; k++) { var e = CB.enemies[k]; if (!e.alive) continue; if (segSphere(ox, oy, oz, m.pos.x, m.pos.y, m.pos.z, e.pos.x, e.pos.y, e.pos.z, e.r + 3) >= 0) hit = e; }
        if (hit) { explodeMissile(m, hit); CB.missiles.splice(i, 1); continue; }
      }
      var g = W.surfaceAt(m.pos.x, m.pos.z);
      if (m.pos.y < g || m.life <= 0 || W.collide(m.pos.x, m.pos.y, m.pos.z, 1)) { explodeMissile(m, null); CB.missiles.splice(i, 1); continue; }
      m.trail -= dt;
      if (m.trail <= 0) { m.trail = m.micro ? 0.03 : 0.022; FX.spawn(m.pos.x, m.pos.y, m.pos.z, rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), m.micro ? 1.6 : 2.4, m.micro ? 6 : 9, m.micro ? 0.9 : 1.6, SPR.SMOKE + rndi(0, 3), 1, m.owner === 'e' ? 0.85 : 0.95, 0.9, m.owner === 'e' ? 0.8 : 0.95, 0.9, { drag: 1.5, apow: 1.4 }); }
    }
    if (P) P.mslWarn = warn;
  }
  function explodeMissile(m, t) {
    var size = m.micro ? 0.7 : 1.1;
    FX.explode(m.pos, size, { debris: false });
    var d = PL ? m.pos.distanceTo(PL.pos) : 999;
    AU.sfx('expl', { size: size * 0.7, vol: clamp(1.2 - d / 1500, 0.2, 0.8) });
    if (m.owner === 'p') {
      if (t && t.alive) CB.damage(t, m.dmg, 'msl', m.pos);
      var R = m.micro ? 14 : 22;
      CB.enemies.forEach(function (e) { if (e !== t && e.alive && e.pos.distanceTo(m.pos) < R + e.r) CB.damage(e, m.dmg * 0.4, 'msl', e.pos); });
      if (m.cluster) {
        for (var c = 0; c < 6; c++) {
          var cp = m.pos.clone().add(new V3(rnd(-40, 40), rnd(-25, 25), rnd(-40, 40)));
          (function (cp) { setTimeout(function () { if (!Game.running) return; FX.explode(cp, 0.7, { debris: false }); CB.enemies.forEach(function (e) { if (e.alive && e.pos.distanceTo(cp) < 30 + e.r) CB.damage(e, 18 * m.cluster, 'msl', e.pos); }); }, 80 + c * 50); })(cp);
        }
      }
    } else if (PL && !PL.dead && d < 22) PL.damage(m.dmg, 'msl');
  }

  /* ---------- laser ---------- */
  CB.fireLaser = function (P, dt) {
    var S = P.stats, len = 950;
    var w = 3 * S.laserW;
    [-1, 1].forEach(function (s) {
      var a = new V3(s * 5.2, -0.1, 1.5).applyQuaternion(P.q).add(P.pos);
      var conv = _v2.copy(P.pos).addScaledVector(P.fwd, 400);
      var dir = new V3().subVectors(conv, a).normalize();
      // stop at terrain
      var L = len;
      for (var k = 40; k < len; k += 40) { var px = a.x + dir.x * k, py = a.y + dir.y * k, pz = a.z + dir.z * k; if (py < Game.world.surfaceAt(px, pz)) { L = k; FX.spark(px, py, pz, 2, [1, 0.6, 0.9]); break; } }
      var b = a.clone().addScaledVector(dir, L);
      CB.laserBeams.push({ a: a, b: b, t: 0.001, col: [1, 0.35, 0.85], w: w, core: true });
      CB.enemies.forEach(function (e) {
        if (!e.alive) return;
        if (segSphere(a.x, a.y, a.z, b.x, b.y, b.z, e.pos.x, e.pos.y, e.pos.z, e.r + w * 0.8) >= 0) {
          CB.damage(e, S.laserDmg * dt * (e.part ? 0.7 : 1), 'laser', e.pos);
          if (Math.random() < 0.3) FX.spark(e.pos.x + rnd(-3, 3), e.pos.y + rnd(-3, 3), e.pos.z + rnd(-3, 3), 2, [1, 0.6, 0.95]);
        }
      });
    });
  };

  /* ---------- update ---------- */
  CB.update = function (dt, W) {
    var P = PL, i, k;
    for (i = 0; i < CB.enemies.length; i++) { var e = CB.enemies[i]; if (e.alive) e.update(dt, W, P); }
    if (CB.boss && CB.boss.alive) CB.boss.update(dt, W, P);
    // compact dead
    for (i = CB.enemies.length - 1; i >= 0; i--) if (!CB.enemies[i].alive && !CB.enemies[i].part && !CB.enemies[i].net) CB.enemies.splice(i, 1);
    // player bullets
    var en = CB.enemies;
    for (i = pb.n - 1; i >= 0; i--) {
      pb.life[i] -= dt;
      if (pb.life[i] <= 0) { pbKill(i); continue; }
      if (pb.fl[i] & 2) {
        // homing rounds bend toward nearest enemy ahead
        var best = null, bd = 260;
        for (k = 0; k < en.length; k++) { var ee = en[k]; if (!ee.alive) continue; var dx = ee.pos.x - pb.x[i], dy = ee.pos.y - pb.y[i], dz = ee.pos.z - pb.z[i], dd = Math.sqrt(dx * dx + dy * dy + dz * dz); if (dd < bd && (dx * pb.vx[i] + dy * pb.vy[i] + dz * pb.vz[i]) > 0) { bd = dd; best = ee; } }
        if (best) { var sp = Math.hypot(pb.vx[i], pb.vy[i], pb.vz[i]); _v1.set(best.pos.x - pb.x[i], best.pos.y - pb.y[i], best.pos.z - pb.z[i]).normalize(); var kk = Math.min(1, dt * 7); pb.vx[i] = lerp(pb.vx[i], _v1.x * sp, kk); pb.vy[i] = lerp(pb.vy[i], _v1.y * sp, kk); pb.vz[i] = lerp(pb.vz[i], _v1.z * sp, kk); }
      }
      var ox = pb.x[i], oy = pb.y[i], oz = pb.z[i];
      var nx = ox + pb.vx[i] * dt, ny = oy + pb.vy[i] * dt, nz = oz + pb.vz[i] * dt;
      var dead = false;
      for (k = 0; k < en.length; k++) {
        var e2 = en[k]; if (!e2.alive || pb.hitId[i] === e2.id) continue;
        var ex = e2.pos.x, ey = e2.pos.y, ez = e2.pos.z, rr = e2.r + 1.5 * pb.w[i];
        // cheap reject
        if (Math.abs(ex - nx) > rr + 40 && Math.abs(ex - ox) > rr + 40) continue;
        if (segSphere(ox, oy, oz, nx, ny, nz, ex, ey, ez, rr) >= 0) {
          CB.damage(e2, pb.dmg[i], 'gun', e2.pos);
          if (Math.random() < 0.6) FX.spark(nx, ny, nz, 3);
          if (Math.random() < 0.35) AU.sfx('hit');
          if (pb.fl[i] & 1) { FX.explode(_v2.set(nx, ny, nz), 0.4, { debris: false }); en.forEach(function (o) { if (o !== e2 && o.alive && o.pos.distanceTo(_v2) < 16 + o.r) CB.damage(o, pb.dmg[i] * 0.6, 'gun', o.pos); }); }
          Game.hits++; HUD.hitT = now();
          if (pb.pierce[i] > 0) { pb.pierce[i]--; pb.hitId[i] = e2.id; }
          else { dead = true; break; }
        }
      }
      if (dead) { pbKill(i); continue; }
      pb.x[i] = nx; pb.y[i] = ny; pb.z[i] = nz;
      if ((i & 3) === (Game.frame & 3)) {
        var g = W.surfaceAt(nx, nz);
        if (ny < g) { FX.spark(nx, g + 0.5, nz, 2, [0.9, 0.8, 0.6]); if (Math.random() < 0.3) FX.puff(nx, g + 1, nz, 6, [0.6, 0.55, 0.5], 0.6); pbKill(i); continue; }
      }
    }
    // enemy bullets
    var pAlive = P && !P.dead;
    var reflect = pAlive && P.rollT > 0 && P.stats.reflect > 0;
    for (i = eb.n - 1; i >= 0; i--) {
      eb.life[i] -= dt;
      var bx = eb.x[i], by = eb.y[i], bz = eb.z[i];
      if (eb.life[i] <= 0) {
        if (eb.k[i] === 2) flakBurst(bx, by, bz);
        ebKill(i); continue;
      }
      var mx = bx + eb.vx[i] * dt, my = by + eb.vy[i] * dt, mz = bz + eb.vz[i] * dt;
      if (pAlive && eb.k[i] !== 3) {
        var hr = eb.r[i] + 4.5;
        if (reflect && eb.k[i] !== 2) {
          var ddx = mx - P.pos.x, ddy = my - P.pos.y, ddz = mz - P.pos.z;
          if (ddx * ddx + ddy * ddy + ddz * ddz < 60 * 60) {
            // flip it back at the nearest enemy as a player round
            var tgt = null, td = 1e9; for (k = 0; k < en.length; k++) { if (!en[k].alive) continue; var d2 = en[k].pos.distanceToSquared(P.pos); if (d2 < td) { td = d2; tgt = en[k]; } }
            _v1.set(-eb.vx[i], -eb.vy[i], -eb.vz[i]).normalize(); if (tgt) _v1.copy(tgt.pos).sub(_v2.set(mx, my, mz)).normalize();
            CB.firePlayerBullet(_v2.set(mx, my, mz), _v1, 700, _v3.set(0, 0, 0), 14 * P.stats.reflect, 1, 0, 1, 2, 4);
            FX.spark(mx, my, mz, 3, [0.6, 0.9, 1]); AU.sfx('reflect');
            Game.reflects = (Game.reflects || 0) + 1;
            ebKill(i); continue;
          }
        }
        if (segSphere(bx, by, bz, mx, my, mz, P.pos.x, P.pos.y, P.pos.z, hr) >= 0) {
          if (P.inv > 0) { /* grazed through the roll */ }
          else { P.damage(eb.dmg[i], 'bullet'); FX.spark(mx, my, mz, 4, [1, 0.5, 0.4]); ebKill(i); continue; }
        }
        if (eb.k[i] === 2) { var fdx = mx - P.pos.x, fdy = my - P.pos.y, fdz = mz - P.pos.z; if (fdx * fdx + fdy * fdy + fdz * fdz < 22 * 22) { flakBurst(mx, my, mz); ebKill(i); continue; } }
      }
      eb.x[i] = mx; eb.y[i] = my; eb.z[i] = mz;
      if ((i & 7) === (Game.frame & 7) && my < W.surfaceAt(mx, mz)) { ebKill(i); continue; }
    }
    updateMissiles(dt, W);
    // drones (option wingmen)
    CB.drones.forEach(function (d, idx) {
      if (!pAlive) return;
      var a = U.uTime.value * 1.6 + idx * TAU / CB.drones.length;
      _v1.set(Math.cos(a) * 9, 3 + Math.sin(a * 2) * 2, 6 + Math.sin(a) * 4).applyQuaternion(P.q).add(P.pos);
      d.mesh.position.lerp(_v1, Math.min(1, dt * 10)); d.mesh.quaternion.copy(P.q);
      d.cd -= dt;
      if (d.cd <= 0 && P.soft && P.soft.alive && P.softDist < 900) {
        d.cd = 0.16;
        _v2.copy(P.soft.pos).addScaledVector(P.soft.vel, P.softDist / 900).sub(d.mesh.position).normalize();
        CB.firePlayerBullet(d.mesh.position, _v2, 900, P.vel, P.stats.gunDmg * 0.7, 0, 0, 0, 1, 8);
      }
    });
    for (i = CB.laserBeams.length - 1; i >= 0; i--) { CB.laserBeams[i].t -= dt; if (CB.laserBeams[i].t <= 0 && !CB.laserBeams[i].core) CB.laserBeams.splice(i, 1); }
  };
  function flakBurst(x, y, z) {
    FX.spawn(x, y, z, 0, 2, 0, 8, 26, 1.4, SPR.SMOKE + rndi(0, 3), 1, 0.22, 0.2, 0.2, 1.1, { drag: 1, apow: 1 });
    FX.spawn(x, y, z, 0, 0, 0, 10, 14, 0.08, SPR.STAR, 1, 1, 0.8, 0.4, 1.2);
    if (PL && !PL.dead) { var d = PL.pos.distanceTo(_v1.set(x, y, z)); if (d < 30) PL.damage(12 * (1 - d / 40), 'flak'); if (d < 300) FX.addShake(0.15); }
  }
  CB.setDrones = function (n) {
    while (CB.drones.length < n) { var m = new THREE.Mesh(GEO.option, litMat({ detAmt: 0.2 })); m.scale.setScalar(0.6); GFX.scene.add(m); if (PL) m.position.copy(PL.pos); CB.drones.push({ mesh: m, cd: 0 }); }
  };

  /* ---------- draw projectiles ---------- */
  var ORB_COL = [[1, 0.3, 0.7], [0.3, 0.9, 1], [1, 0.7, 0.2], [0.5, 1, 0.35], [1, 0.3, 0.25], [0.75, 0.45, 1]];
  CB.draw = function (cam) {
    var L = FX.lines, B = FX.bb, i;
    var cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
    for (i = 0; i < pb.n; i++) {
      var f = pb.fl[i], col = f & 4 ? [0.5, 0.95, 1] : f & 8 ? [0.6, 1, 0.8] : f & 1 ? [1, 0.45, 0.3] : f & 2 ? [0.5, 1, 0.9] : [1, 0.86, 0.35];
      // young rounds streak all the way back to the muzzle so a burst reads as a stream
      var age = 1.35 - pb.life[i], k = age < 0.07 ? Math.max(0.024, age * 0.9) : 0.024;
      L.push(pb.x[i], pb.y[i], pb.z[i], pb.x[i] - pb.vx[i] * k, pb.y[i] - pb.vy[i] * k, pb.z[i] - pb.vz[i] * k, col[0], col[1], col[2], pb.w[i] > 1 ? 2 : 1);
      // glowing head: tracers fired along the view axis would otherwise shrink to nothing
      var hx = pb.x[i] - cx, hy = pb.y[i] - cy, hz = pb.z[i] - cz, hd = Math.sqrt(hx * hx + hy * hy + hz * hz);
      FX.bbNoFog.push(pb.x[i], pb.y[i], pb.z[i], Math.max(1.6, hd * 0.026) * (pb.w[i] > 1 ? 1.5 : 1), SPR.ORB, col[0], col[1], col[2], 1, 0);
    }
    for (i = 0; i < eb.n; i++) {
      var x = eb.x[i], y = eb.y[i], z = eb.z[i];
      if (eb.k[i] === 0) { var kk = 0.02; L.push(x, y, z, x - eb.vx[i] * kk, y - eb.vy[i] * kk, z - eb.vz[i] * kk, 1, 0.45, 0.25, 1); }
      else if (eb.k[i] === 3) { var k3 = 0.016; L.push(x, y, z, x - eb.vx[i] * k3, y - eb.vy[i] * k3, z - eb.vz[i] * k3, 0.5, 0.95, 1, 1); }
      else if (eb.k[i] === 1) {
        var d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy) + (z - cz) * (z - cz));
        var s = Math.max(eb.r[i] * 2.4, d * 0.011);
        FX.bbNoFog.push(x, y, z, s, SPR.ORBC + (eb.col[i] % 8), 1, 1, 1, 1, 0);
      } else { B.push(x, y, z, 3, SPR.DOT, 0.25, 0.22, 0.2, 1, 0); }
    }
    // missiles: body sprite + flame
    for (i = 0; i < CB.missiles.length; i++) {
      var m = CB.missiles[i];
      _v1.copy(m.vel).normalize();
      L.push(m.pos.x, m.pos.y, m.pos.z, m.pos.x - _v1.x * (m.micro ? 1.6 : 2.6), m.pos.y - _v1.y * (m.micro ? 1.6 : 2.6), m.pos.z - _v1.z * (m.micro ? 1.6 : 2.6), 0.95, 0.95, 0.92, m.micro ? 1 : 2);
      B.push(m.pos.x - _v1.x * 3, m.pos.y - _v1.y * 3, m.pos.z - _v1.z * 3, m.micro ? 2.4 : 3.6, SPR.MUZZLE, m.owner === 'e' ? 1 : 1, m.owner === 'e' ? 0.5 : 0.85, m.owner === 'e' ? 0.4 : 0.5, 1, rnd(0, TAU));
    }
    // beams
    for (i = 0; i < CB.laserBeams.length; i++) {
      var bm = CB.laserBeams[i];
      if (bm.zig) {
        var prev = bm.a.clone(), seg = 6;
        for (var s2 = 1; s2 <= seg; s2++) { var t = s2 / seg; var p = bm.a.clone().lerp(bm.b, t); if (s2 < seg) p.add(new V3(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8))); L.push(prev.x, prev.y, prev.z, p.x, p.y, p.z, bm.col[0], bm.col[1], bm.col[2], bm.w); prev = p; }
      } else {
        var fl = 0.8 + Math.random() * 0.4;
        L.push(bm.a.x, bm.a.y, bm.a.z, bm.b.x, bm.b.y, bm.b.z, bm.col[0], bm.col[1], bm.col[2], bm.w * 2.4 * fl);
        L.push(bm.a.x, bm.a.y, bm.a.z, bm.b.x, bm.b.y, bm.b.z, 1, 0.92, 0.98, Math.max(1, bm.w * 0.9 * fl));
        B.push(bm.b.x, bm.b.y, bm.b.z, 6 * bm.w / 3, SPR.STAR, 1, 0.6, 0.95, 1, rnd(0, TAU));
      }
    }
    for (i = CB.laserBeams.length - 1; i >= 0; i--) if (CB.laserBeams[i].core) CB.laserBeams.splice(i, 1);
  };
})();
