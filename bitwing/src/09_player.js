/* ============================================================
   player aircraft: flight model, weapons, locking, landing
   ============================================================ */
var BASE_STATS = {
  hpMax: 100, speedMul: 1, turnMul: 1, boostMax: 1, boostRegen: 0.16,
  gunDmg: 6, gunRate: 11, gunCount: 1, pierce: 0, explosive: 0, homing: 0, bulletW: 1,
  mslMax: 4, mslAmmo: 8, mslRegen: 0.45, mslDmg: 42, lockTime: 0.42, micro: 0, cluster: 0, salvo20: 0,
  laser: 0, laserDmg: 70, laserW: 1, laserDur: 2.6, laserCool: 0.55,
  regen: 0, shield: 0, rollCd: 1.5, reflect: 0, rollInv: 0.6,
  chainExp: 0, healKill: 0, comboTime: 3.2, scoreMul: 1, creditMul: 1, drones: 0, bolt: 0, slowmo: 0, phoenix: 0, overdrive: 0
};
function cloneStats(s) { var o = {}; for (var k in s) o[k] = s[k]; return o; }

var _pa = new V3(), _pb = new V3(), _pc = new V3(), _pq = new QT(), _pe = new THREE.Euler(0, 0, 0, 'YXZ');
var ZAX = new V3(0, 0, 1);

function Player(paint) {
  this.mesh = new THREE.Group();
  this.body = new THREE.Mesh(buildPlayerJet(PAINTS[paint || 0]), litMat({ detail: TEX.panel, detAmt: 0.55 }));
  this.mesh.add(this.body);
  this.gearMesh = this.makeGear(); this.mesh.add(this.gearMesh);
  GFX.scene.add(this.mesh);
  this.pos = new V3(); this.q = new QT(); this.qv = new QT(); this.vel = new V3(); this.side = new V3(); this.aim = new V3(0, 0, -1);
  this.fwd = new V3(0, 0, -1); this.up = new V3(0, 1, 0); this.right = new V3(1, 0, 0);
  this.stats = cloneStats(BASE_STATS);
  this.reset();
}
Player.prototype.makeGear = function () {
  var m = new MB(90);
  [[0, -1.7, -4.6], [1.6, -1.7, 1.2], [-1.6, -1.7, 1.2]].forEach(function (p) {
    m.push().tr(p[0], p[1] + 0.8, p[2]).box(0.18, 1.6, 0.18, 0x8a8e96).pop();
    m.push().tr(p[0], p[1], p[2]).rot(0, 0, PI / 2).cyl(0.45, 0.45, 0.35, 6, 0x1a1a1e).pop();
  });
  var g = new THREE.Mesh(m.build(), litMat({ detAmt: 0 })); g.visible = false; return g;
};
Player.prototype.setPaint = function (pi) {
  this.body.geometry.dispose(); this.body.geometry = buildPlayerJet(PAINTS[pi] || PAINTS[0]);
};
Player.prototype.reset = function () {
  var S = this.stats;
  this.hp = S.hpMax; this.shieldV = S.shield; this.boostE = 1; this.boostDelay = 0;
  this.speed = 125; this.thr = 0.6; this.side.set(0, 0, 0);
  this.gear = false; this.gearT = 0; this.onGround = false; this.base = null; this.stopped = false; this.touchVs = 0; this.trapped = false;
  this.rollT = 0; this.rollDir = 1; this.rollCd = 0; this.rollAng = 0;
  this.inv = 0; this.dead = false; this.agl = 999; this.alt = 0; this.lowLv = 0; this.lowT = 0;
  this.gunCd = 0; this.gunAlt = 0; this.mslAmmo = S.mslAmmo; this.mslT = 0; this.heat = 0; this.overheat = false; this.laserOn = false;
  this.locks = []; this.painting = false; this.paintT = 0; this.lockScan = 0; this.soft = null; this.softT = 0;
  this.boosting = false; this.braking = false; this.stall = false; this.g = 1; this.turnRate = 0;
  this.mslWarn = 0; this.lockedBy = 0; this.lastHitT = 99; this.boundaryT = 0; this.outside = false;
  this.revived = false; this.cracks = 0; this.wet = 0;
  this.prevFwd = this.fwd.clone(); this.aim.copy(this.fwd); this.aimIdle = 9; this.assistPull = 0; this.overCeil = false; this.nearT = 0;
};
Player.prototype.place = function (pos, yaw, pitch) {
  this.pos.copy(pos);
  _pe.set(pitch || 0, yaw, 0, 'YXZ'); this.q.setFromEuler(_pe);
  this.axes(); this.vel.copy(this.fwd).multiplyScalar(this.speed);
  this.prevFwd.copy(this.fwd); this.aim.copy(this.fwd);
};
Player.prototype.axes = function () {
  this.fwd.set(0, 0, -1).applyQuaternion(this.q); this.up.set(0, 1, 0).applyQuaternion(this.q); this.right.set(1, 0, 0).applyQuaternion(this.q);
};
Player.prototype.bank = function () { return Math.atan2(-this.right.y, this.up.y); };
Player.prototype.pitch = function () { return Math.asin(clamp(this.fwd.y, -1, 1)); };
Player.prototype.heading = function () { var h = Math.atan2(this.fwd.x, -this.fwd.z) / DEG; return (h + 360) % 360; };

Player.prototype.update = function (dt, W, ctl) {
  if (this.dead) return;
  var S = this.stats;
  this.axes();
  this.inv = Math.max(0, this.inv - dt); this.rollCd = Math.max(0, this.rollCd - dt); this.lastHitT += dt;
  // ---- boost / brake ----
  var od = S.overdrive && Game.combo >= 10;
  var wantBoost = ctl.boost && !this.onGround ? true : (ctl.boost && this.onGround);
  this.boosting = wantBoost && (this.boostE > 0.02 || od);
  this.braking = ctl.brake && !this.boosting;
  if (this.boosting) { if (!od) this.boostE = Math.max(0, this.boostE - dt * 0.24 / S.boostMax); this.boostDelay = 0.6; }
  else { this.boostDelay -= dt; if (this.boostDelay <= 0) this.boostE = Math.min(1, this.boostE + dt * S.boostRegen); }
  this.thr = damp(this.thr, this.boosting ? 1 : this.braking ? 0.1 : 0.6, 4, dt);

  // ---- gear ----
  this.gearT = approach(this.gearT, this.gear ? 1 : 0, dt * 1.4);
  this.gearMesh.visible = this.gearT > 0.05;
  this.gearMesh.position.y = (1 - this.gearT) * 1.4;

  if (this.onGround) { this.groundRoll(dt, W, ctl); this.post(dt, W); return; }

  // ---- rotation ----
  var x = ctl.x, y = ctl.y;
  var turnSpd = clamp(this.speed / 95, 0.45, 1.12);
  var tm = S.turnMul * turnSpd * (this.braking ? 1.38 : 1) * (this.boosting ? 0.9 : 1);
  var lowSpd = this.speed < 55;
  if (Game.opts.ctrl === 2) {
    this.steerAim(dt, W, x, y, tm);
  } else if (Game.opts.ctrl === 1) {
    // manual: stick x rolls, y pitches
    _pq.setFromAxisAngle(RIGHT, y * 1.3 * tm * dt); this.q.multiply(_pq);
    _pq.setFromAxisAngle(ZAX, -x * 2.8 * dt); this.q.multiply(_pq);
    var yawAssist = -x * 0.18 * tm * dt;
    _pq.setFromAxisAngle(UP, yawAssist); this.q.premultiply(_pq);
    this.aim.copy(this.fwd);
  } else {
    var inverted = this.up.y < 0;
    var yawRate = -x * 1.02 * tm * (inverted ? -1 : 1);
    var pitchRate = y * 1.28 * tm;
    var bank = this.bank();
    var lv = 1 - smooth(invLerp(0.72, 0.93, Math.abs(this.fwd.y)));
    if (inverted && Math.abs(y) > 0.25) lv = 0;
    var targetBank = x * 1.2;
    var err = wrapAng(targetBank - bank);
    var rollRate = clamp(err * 5.5, -4.2, 4.2) * lv;
    _pq.setFromAxisAngle(UP, yawRate * dt); this.q.premultiply(_pq);
    _pq.setFromAxisAngle(RIGHT, pitchRate * dt); this.q.multiply(_pq);
    _pq.setFromAxisAngle(ZAX, -rollRate * dt); this.q.multiply(_pq);
    // aim assist toward a soft-locked target near the boresight
    if (Game.opts.assist && this.soft && this.soft.alive && Math.abs(x) + Math.abs(y) < 0.85) {
      _pa.copy(this.soft.pos).sub(this.pos); var dist = _pa.length();
      if (dist < 1200) {
        _pa.addScaledVector(this.soft.vel, dist / 1000).normalize();
        var ang = Math.acos(clamp(_pa.dot(this.fwd), -1, 1));
        if (ang < 10 * DEG && ang > 0.002) { _pb.crossVectors(this.fwd, _pa).normalize(); _pq.setFromAxisAngle(_pb, Math.min(ang, 0.5 * dt)); this.q.premultiply(_pq); }
      }
    }
    this.axes(); this.aim.copy(this.fwd);
  }
  this.axes();
  if (Game.opts.assist) this.groundAssist(dt, W);
  // stall: nose falls
  this.stall = lowSpd;
  if (lowSpd) { _pa.crossVectors(this.fwd, _pb.set(0, -1, 0)); if (_pa.lengthSq() > 1e-6) { _pa.normalize(); _pq.setFromAxisAngle(_pa, 0.7 * dt * (55 - this.speed) / 25); this.q.premultiply(_pq); } }
  // storm turbulence
  if (W.A.weather === 'storm') {
    var tt = U.uTime.value;
    _pq.setFromAxisAngle(ZAX, (Math.sin(tt * 2.3) * Math.sin(tt * 0.7 + 1) * 0.35) * dt); this.q.multiply(_pq);
    _pq.setFromAxisAngle(RIGHT, (Math.sin(tt * 1.7 + 2) * 0.18) * dt); this.q.multiply(_pq);
  }
  // boundary: steer home
  var hr = Math.hypot(this.pos.x, this.pos.z);
  this.outside = hr > W.limit;
  if (hr > W.limit + 250) {
    this.boundaryT += dt;
    _pa.set(-this.pos.x, 0, -this.pos.z).normalize();
    var cr = this.fwd.x * _pa.z - this.fwd.z * _pa.x;
    _pq.setFromAxisAngle(UP, (cr > 0 ? -1 : 1) * 0.9 * dt * clamp((hr - W.limit - 250) / 300, 0.2, 1)); this.q.premultiply(_pq);
  } else this.boundaryT = 0;
  // soft ceiling: nothing worth seeing up there, ease the nose back down
  var ceil = W.ceil || 1e9;
  this.overCeil = this.pos.y > ceil - 140;
  if (this.overCeil && this.fwd.y > -0.2) {
    var ck = clamp((this.pos.y - ceil + 140) / 220, 0.15, 1);
    _pa.crossVectors(this.fwd, UP); if (_pa.lengthSq() > 1e-6) { _pa.normalize(); _pq.setFromAxisAngle(_pa, -ck * 1.3 * dt); this.q.premultiply(_pq); this.aim.applyQuaternion(_pq); }
  }
  if (this.pos.y > ceil + 90) this.pos.y = ceil + 90;
  this.q.normalize(); this.axes();

  // turn rate & g estimate
  var turn = Math.acos(clamp(this.prevFwd.dot(this.fwd), -1, 1)) / Math.max(dt, 1e-4);
  this.turnRate = damp(this.turnRate, turn, 8, dt);
  this.g = 1 + this.turnRate * this.speed / 9.8 * 0.5;
  this.prevFwd.copy(this.fwd);

  // ---- speed ----
  var target = 128 * S.speedMul;
  if (this.boosting) target = 206 * S.speedMul;
  if (this.braking) target = 66;
  if (this.gearT > 0.5) target = Math.min(target, this.boosting ? 110 : 78);
  if (this.lowLv) target *= 1 + 0.055 * this.lowLv;
  if (this.pos.y > 2600) target *= 0.85;
  var acc = this.boosting ? 58 : this.braking ? 62 : (this.speed > target ? 20 : 17);
  this.speed = approach(this.speed, target, acc * dt);
  this.speed -= this.fwd.y * 9.8 * 0.8 * dt;
  this.speed = clamp(this.speed, 30, 340);

  // ---- barrel roll ----
  if (this.rollT > 0) {
    this.rollT -= dt;
    var pr = 1 - this.rollT / 0.55;
    this.rollAng = this.rollDir * TAU * smooth(pr);
    if (this.rollT <= 0) { this.rollT = 0; this.rollAng = 0; }
  }
  this.side.multiplyScalar(Math.exp(-3.2 * dt));

  // ---- integrate ----
  this.vel.copy(this.fwd).multiplyScalar(this.speed).add(this.side);
  this.pos.addScaledVector(this.vel, dt);
  this.post(dt, W);
};

/* ---- easy mode: the nose chases an aim point you place with swipes, the mouse or the stick ---- */
var _ax = new V3(), _ay = new V3();
Player.prototype.steerAim = function (dt, W, x, y, tm) {
  var A = this.aim, S = this.stats;
  // 1) swipe / mouse deltas move the aim point in world space and leave it there
  var dx = IN.aimDX, dy = IN.aimDY; IN.aimDX = 0; IN.aimDY = 0;
  if (IN.invertY) dy = -dy;
  if (dx || dy) {
    _pq.setFromAxisAngle(UP, -dx); A.applyQuaternion(_pq);
    _ax.crossVectors(A, UP); if (_ax.lengthSq() > 1e-6) { _ax.normalize(); _pq.setFromAxisAngle(_ax, -dy); A.applyQuaternion(_pq); }
    this.aimIdle = 0;
  } else this.aimIdle += dt;
  // 2) a held stick or keys points the aim off the nose; let go and the plane settles straight
  var st = Math.abs(x) + Math.abs(y) > 0.03;
  if (st) {
    _ax.copy(this.fwd); _ax.y = 0; if (_ax.lengthSq() < 1e-4) _ax.copy(this.up).multiplyScalar(-Math.sign(this.fwd.y)), _ax.y = 0; _ax.normalize();
    var el = Math.asin(clamp(this.fwd.y, -1, 1)) + y * 0.62;
    el = clamp(el, -1.3, 1.3);
    _pq.setFromAxisAngle(UP, -x * 0.8); _ax.applyQuaternion(_pq);
    A.set(_ax.x * Math.cos(el), Math.sin(el), _ax.z * Math.cos(el));
    this.aimIdle = 0;
  }
  A.normalize();
  // keep the aim point ahead of the nose and away from straight up / down
  if (A.y > 0.96 || A.y < -0.96) { A.y = clamp(A.y, -0.96, 0.96); var h = Math.sqrt(1 - A.y * A.y), L = Math.hypot(A.x, A.z) || 1; A.x *= h / L; A.z *= h / L; }
  var off = Math.acos(clamp(A.dot(this.fwd), -1, 1)), maxOff = 80 * DEG;
  if (off > maxOff) { _ay.crossVectors(this.fwd, A).normalize(); A.copy(this.fwd).applyAxisAngle(_ay, maxOff); off = maxOff; }
  // 3) sticky aim: an enemy near the aim point pulls it onto its lead point
  var best = null;
  if (Game.opts.assist) {
    var bA = 9 * DEG;
    for (var i = 0; i < CB.enemies.length; i++) {
      var e = CB.enemies[i]; if (!e.alive || !e.lockable) continue;
      _ax.copy(e.pos).sub(this.pos); var d = _ax.length(); if (d > 1400 || d < 20) continue;
      _ax.addScaledVector(e.vel, d / 1050).divideScalar(d);
      var a = Math.acos(clamp(_ax.normalize().dot(A), -1, 1));
      if (a < bA) { bA = a; best = e; _ay.copy(_ax); }
    }
    if (best) {
      var pull = (this.aimIdle > 0.2 ? 1.6 : 0.7) * dt;
      var ang = Math.acos(clamp(A.dot(_ay), -1, 1));
      if (ang > 1e-4) { _ax.crossVectors(A, _ay).normalize(); A.applyAxisAngle(_ax, Math.min(ang, pull)); }
    }
  }
  // 3b) hands off for a moment: the aim drifts back to level flight on its own
  if (!best && this.aimIdle > 1.4 && Math.abs(A.y) > 0.01) {
    var el0 = Math.asin(clamp(A.y, -1, 1)), el1 = el0 - Math.sign(el0) * Math.min(Math.abs(el0), 0.38 * dt);
    var hl = Math.hypot(A.x, A.z);
    if (hl > 1e-4) { A.x *= Math.cos(el1) / hl; A.z *= Math.cos(el1) / hl; A.y = Math.sin(el1); }
  }
  // 4) turn the nose toward the aim point: fast when far off, gentle as it arrives (no overshoot)
  var err = Math.acos(clamp(A.dot(this.fwd), -1, 1));
  if (err > 1e-4) {
    var rate = Math.min(1.42 * tm, err * 3.4 + 0.04);
    _ax.crossVectors(this.fwd, A).normalize();
    _pq.setFromAxisAngle(_ax, Math.min(err, rate * dt)); this.q.premultiply(_pq);
  }
  this.axes();
  // 5) bank into the turn, wings level once the nose is on the point
  var lat = A.dot(this.right);
  var lv = 1 - smooth(invLerp(0.8, 0.96, Math.abs(this.fwd.y)));
  var tb = clamp(lat * 2.8, -1.25, 1.25);
  var be = wrapAng(tb - this.bank());
  _pq.setFromAxisAngle(ZAX, -clamp(be * 5, -4.5, 4.5) * lv * dt); this.q.multiply(_pq);
};
/* ground assist: look ahead along the flight path and lift the nose before the terrain does it for you */
Player.prototype.groundAssist = function (dt, W) {
  this.assistPull = 0;
  if (this.gear || this.onGround || this.speed < 40) return;
  var worst = 0, wx = 0, wz = 0, wt = 0;
  for (var k = 1; k <= 12; k++) {
    var t = k * 0.14, px = this.pos.x + this.vel.x * t, py = this.pos.y + this.vel.y * t, pz = this.pos.z + this.vel.z * t;
    var g = W.surfaceAt(px, pz);
    var b = W.baseAt ? W.baseAt(px, pz) : null; if (b && py > b.y - 6) g = Math.max(g, b.y);
    var clr = py - g, want = 5 + t * 5;
    if (clr < want) { var wv = (want - clr) / (want + 4) / (0.3 + t); if (wv > worst) { worst = wv; wx = px; wz = pz; wt = t; } }
  }
  if (worst <= 0) return;
  var pull = clamp(worst, 0, 2.6);
  this.assistPull = pull;
  _ax.crossVectors(this.fwd, UP);
  if (_ax.lengthSq() > 1e-6) { _ax.normalize(); _pq.setFromAxisAngle(_ax, pull * 1.7 * dt); this.q.premultiply(_pq); if (this.aim.y < this.fwd.y + 0.02) this.aim.applyQuaternion(_pq); }
  // a wall too steep to climb over: also turn toward the lower side of it
  if (pull > 0.5) {
    var e = 14, gxp = W.surfaceAt(wx + e, wz), gxm = W.surfaceAt(wx - e, wz), gzp = W.surfaceAt(wx, wz + e), gzm = W.surfaceAt(wx, wz - e);
    var gx = (gxp - gxm) / (2 * e), gz = (gzp - gzm) / (2 * e), gl = Math.hypot(gx, gz);
    if (gl > 0.6) {
      // which way is downhill relative to the wing? turn that way
      var side = -(gx * this.right.x + gz * this.right.z) / gl;
      var yr = clamp(side * 2.2, -1, 1) * Math.min(1, pull) * 1.6 * dt;
      _pq.setFromAxisAngle(UP, -yr); this.q.premultiply(_pq); this.aim.applyQuaternion(_pq);
    }
  }
  this.axes();
  // last resort: skim instead of crashing when the ground is right there
  var g0 = W.surfaceAt(this.pos.x, this.pos.z), b0 = W.baseAt ? W.baseAt(this.pos.x, this.pos.z) : null;
  if (!b0 && this.pos.y - g0 < 3.2 && this.fwd.y < 0.05) this.pos.y = g0 + 3.2;
};

Player.prototype.doRoll = function (dir) {
  if (this.rollT > 0 || this.rollCd > 0 || this.onGround || this.dead) return false;
  this.rollT = 0.55; this.rollDir = dir; this.rollCd = this.stats.rollCd; this.inv = Math.max(this.inv, this.stats.rollInv);
  this.side.copy(this.right).multiplyScalar(dir * 62);
  AU.sfx('roll');
  // dodging breaks enemy missile locks
  CB.breakMissileLocks(this, 320);
  return true;
};

/* collisions, altitude, landing contact */
Player.prototype.post = function (dt, W) {
  var S = this.stats;
  var base = W.baseAt ? W.baseAt(this.pos.x, this.pos.z) : null;
  var g = W.surfaceAt(this.pos.x, this.pos.z);
  if (base && this.pos.y > base.y - 6) g = Math.max(g, base.y);
  var realAgl = this.pos.y - g;
  this.alt = this.pos.y; this.agl = W.seaY !== undefined ? this.pos.y - Math.max(g, W.seaY) : realAgl;
  this.inSea = W.seaY !== undefined && this.pos.y < W.seaY;
  this.base = base;
  // low altitude bonus
  var lv = 0;
  if (!this.onGround && this.speed > 70 && this.agl < 32 && this.agl > -2) lv = this.agl < 7 ? 3 : this.agl < 15 ? 2 : 1;
  this.lowLv = lv; if (lv) this.lowT += dt; else this.lowT = 0;
  if (this.onGround) return;
  var gearH = 2.3;
  if (realAgl < gearH) {
    var vs = this.vel.y, bankA = Math.abs(this.bank()), pit = this.pitch();
    var ok = base && this.gearT > 0.9 && this.speed < 82 && vs > -9.5 && bankA < 0.35 && pit > -0.12 && pit < 0.33;
    if (ok) { this.touchdown(base, vs); return; }
    this.crash(g, base ? 'deck' : (g <= W.fluidAt(this.pos.x, this.pos.z) + 0.5 ? 'water' : 'ground'), W);
    return;
  }
  var c = W.collide(this.pos.x, this.pos.y, this.pos.z, 4.5);
  if (c) this.bump(c, W);
  if (W.noGround && this.pos.y < W.floor) { this.crash(W.floor, 'void', W); }
  if (Game.bossHull) { var hc = Game.bossHull(this.pos, 6); if (hc) this.bumpPoint(hc, W); }
  // regen / shield
  if (S.regen) this.heal(S.regen * dt, true);
  if (S.shield && this.lastHitT > 3) this.shieldV = Math.min(S.shield, this.shieldV + dt * S.shield * 0.25);
};
Player.prototype.touchdown = function (base, vs) {
  this.onGround = true; this.stopped = false; this.groundBase = base; this.touchVs = vs; this.trapped = false;
  this.pos.y = base.y + 2.3;
  AU.sfx('touch'); FX.addShake(clamp(-vs / 12, 0.15, 0.8));
  // arresting wire on carriers: catch if touching down in the first part of the deck
  if (base.t === 'carrier') {
    var v = (this.pos.x - base.x) * Math.sin(base.hd) + (this.pos.z - base.z) * Math.cos(base.hd);
    var dirV = this.fwd.x * Math.sin(base.hd) + this.fwd.z * Math.cos(base.hd);
    // wires sit near the stern (+v end); must be moving toward the bow
    if (dirV < -0.5 && v > base.len / 2 - 110) { this.trapped = true; AU.sfx('wire'); }
  }
  for (var i = 0; i < 6; i++) FX.puff(this.pos.x + rnd(-3, 3), this.pos.y - 2, this.pos.z + rnd(-3, 3), 8, [0.75, 0.75, 0.75], 0.8);
  if (Game.onTouchdown) Game.onTouchdown(base, vs);
};
Player.prototype.groundRoll = function (dt, W, ctl) {
  var b = this.groundBase;
  // steer on ground
  _pa.copy(this.fwd); _pa.y = 0; if (_pa.lengthSq() < 1e-6) _pa.set(0, 0, -1); _pa.normalize();
  var yaw = Math.atan2(-_pa.x, -_pa.z) - ctl.x * 0.45 * dt * clamp(this.speed / 20, 0, 1);
  var wantPitch = 0.035;
  var takeoff = this.speed > 62 && ctl.y > 0.25;
  if (takeoff) wantPitch = 0.2;
  var cur = this.pitch();
  _pe.set(damp(cur, wantPitch, 4, dt), yaw, 0, 'YXZ'); this.q.setFromEuler(_pe); this.axes();
  var dec = this.trapped ? 34 : this.braking ? 30 : 4.5;
  if (this.boosting || ctl.boost) this.speed += 26 * dt; else this.speed = Math.max(0, this.speed - dec * dt);
  if (this.trapped && this.speed < 1) this.trapped = false;
  this.vel.copy(this.fwd).multiplyScalar(this.speed); this.vel.y = 0;
  this.pos.addScaledVector(this.vel, dt);
  var base = W.baseAt(this.pos.x, this.pos.z);
  if (base) this.pos.y = base.y + 2.3;
  if (takeoff && this.speed > 66) { this.onGround = false; this.stopped = false; this.pos.y += 0.6; AU.sfx('boost'); if (Game.onTakeoff) Game.onTakeoff(); return; }
  if (!base) {
    // rolled off the end
    this.onGround = false; this.stopped = false;
    return;
  }
  if (this.speed < 1.5 && !this.stopped) { this.stopped = true; this.speed = 0; if (Game.onStopped) Game.onStopped(b); }
  if (this.stopped && this.speed > 2) this.stopped = false;
  this.agl = 0; this.alt = this.pos.y; this.lowLv = 0;
};
Player.prototype.reorient = function (yaw, pitch) { _pe.set(pitch, yaw, 0, 'YXZ'); this.q.setFromEuler(_pe); this.axes(); this.prevFwd.copy(this.fwd); };
Player.prototype.crash = function (gy, kind, W) {
  if (kind === 'water') FX.splash(this.pos.x, gy, this.pos.z, 1.6); else FX.explode(this.pos, 1.2, { debris: true });
  AU.sfx('expl', { size: 1.3 }); FX.addShake(1);
  var yaw = Math.atan2(-this.fwd.x, -this.fwd.z);
  this.pos.y = gy + 7;
  this.reorient(yaw, 0.32); this.aim.copy(this.fwd);
  this.speed = Math.max(this.speed, 90);
  var soft = Game.opts.assist ? 0.55 : 1;
  this.damage((kind === 'water' ? 26 : 34) * soft, 'crash', true);
  this.inv = Math.max(this.inv, 1.2);
};
Player.prototype.bump = function (c, W) {
  var nx = 0, nz = 0;
  if (c.t === 0) {
    var dx0 = this.pos.x - c.x0, dx1 = c.x1 - this.pos.x, dz0 = this.pos.z - c.z0, dz1 = c.z1 - this.pos.z, dy1 = c.y1 - this.pos.y;
    var m = Math.min(dx0, dx1, dz0, dz1, dy1 + 2);
    if (m === dy1 + 2) { this.crash(c.y1, 'ground', W); return; }
    if (m === dx0) nx = -1; else if (m === dx1) nx = 1; else if (m === dz0) nz = -1; else nz = 1;
    if (nx) this.pos.x = nx < 0 ? c.x0 - 6 : c.x1 + 6; else this.pos.z = nz < 0 ? c.z0 - 6 : c.z1 + 6;
  } else if (c.t === 1) {
    nx = this.pos.x - c.x; nz = this.pos.z - c.z; var L = Math.hypot(nx, nz) || 1; nx /= L; nz /= L;
    if (this.pos.y > c.y1 - 3) { this.crash(c.y1, 'ground', W); return; }
    this.pos.x = c.x + nx * (c.r + 6); this.pos.z = c.z + nz * (c.r + 6);
  } else {
    _pa.set(this.pos.x - c.x, this.pos.y - c.y, this.pos.z - c.z).normalize();
    this.pos.set(c.x, c.y, c.z).addScaledVector(_pa, c.r + 6);
    nx = _pa.x; nz = _pa.z;
  }
  this.bounceOff(nx, nz);
};
Player.prototype.bumpPoint = function (n, W) { this.pos.addScaledVector(n, 4); this.bounceOff(n.x, n.z); };
Player.prototype.bounceOff = function (nx, nz) {
  var fx = this.fwd.x, fz = this.fwd.z, d = fx * nx + fz * nz;
  if (d < 0) { fx -= 2 * d * nx; fz -= 2 * d * nz; }
  var yaw = Math.atan2(-fx, -fz);
  this.reorient(yaw, Math.max(0.1, this.pitch())); this.aim.copy(this.fwd);
  FX.explode(this.pos, 0.8, {}); AU.sfx('expl', { size: 0.8 }); FX.addShake(0.8);
  this.damage(28 * (Game.opts.assist ? 0.6 : 1), 'crash', true);
  this.inv = Math.max(this.inv, 1.0);
};
Player.prototype.damage = function (amt, src, force) {
  if (this.dead) return;
  if (!force && this.inv > 0) return;
  if (Game.mode === 'free' && !Game.mission && src !== 'crash') amt *= 0.6;
  if (this.shieldV > 0) { var a = Math.min(this.shieldV, amt); this.shieldV -= a; amt -= a; AU.sfx('shield'); }
  this.lastHitT = 0;
  if (amt <= 0) return;
  this.hp -= amt;
  GFX.hurt = Math.min(1, GFX.hurt + amt / 30);
  FX.addShake(Math.min(0.7, amt / 25));
  AU.sfx('hitBig');
  if (amt >= 6 || src === 'crash') this.cracks++;
  if (typeof Cockpit !== 'undefined') Cockpit.crack(amt);
  if (this.hp <= 0) {
    if (this.stats.phoenix && !this.revived) { this.revived = true; this.hp = this.stats.hpMax; this.inv = 3; FX.explode(this.pos, 2, {}); Game.banner('PHOENIX', '不死鳥の加護で復活', 'REVIVE'); AU.sfx('levelup'); return; }
    this.hp = 0; this.die();
  }
};
Player.prototype.heal = function (v, quiet) { var o = this.hp; this.hp = Math.min(this.stats.hpMax, this.hp + v); if (!quiet && this.hp > o) AU.sfx('heal'); };
Player.prototype.die = function () {
  this.dead = true; this.mesh.visible = false; this.laserOn = false;
  FX.explode(this.pos, 3, { vx: this.vel.x, vy: this.vel.y, vz: this.vel.z });
  AU.sfx('expl', { size: 3 }); FX.addShake(1.6); FX.slowmo(1.2, 0.3);
  if (Game.onPlayerDeath) Game.onPlayerDeath();
};

/* ---------------- weapons ---------------- */
var GUN_MOUNTS = [[0, -0.3, -7.2], [1.3, -0.2, -2.2], [-1.3, -0.2, -2.2], [4.6, -0.1, 1.4], [-4.6, -0.1, 1.4], [2.6, -0.15, -0.6], [-2.6, -0.15, -0.6], [0, 0.6, -5.5]];
function gunPattern(n) {
  if (n <= 1) return [0];
  if (n === 2) return [1, 2];
  if (n === 3) return [0, 1, 2];
  if (n === 4) return [1, 2, 3, 4];
  if (n === 5) return [0, 1, 2, 3, 4];
  if (n === 6) return [1, 2, 3, 4, 5, 6];
  return [0, 1, 2, 3, 4, 5, 6, 7];
}
Player.prototype.weapons = function (dt, ctl) {
  if (this.dead || this.onGround) { this.laserOn = false; return; }
  var S = this.stats;
  var od = (S.overdrive ? 1.5 : 1) * (JU.fever ? 1.7 : 1);
  // guns
  this.gunCd -= dt; this.gunFlash = Math.max(0, (this.gunFlash || 0) - dt);
  var autoFire = ctl.autoFire && this.soft && this.soft.alive && this.softAngle < 5 * DEG && this.softDist < 900;
  if ((ctl.fire || autoFire) && this.gunCd <= 0) {
    this.gunCd = 1 / (S.gunRate * od);
    var mounts = gunPattern(S.gunCount), conv = 520;
    var aimP = _pc.copy(this.pos).addScaledVector(this.fwd, conv);
    if (this.soft && this.soft.alive && this.softAngle < 6 * DEG && this.softDist < 1100) {
      var tt = this.softDist / 1050;
      aimP.copy(this.soft.pos).addScaledVector(this.soft.vel, tt);
    }
    for (var i = 0; i < mounts.length; i++) {
      var m = GUN_MOUNTS[mounts[i]];
      _pa.set(m[0], m[1], m[2]).applyQuaternion(this.q).add(this.pos);
      _pb.copy(aimP).sub(_pa).normalize();
      if (mounts.length > 5) { _pb.x += rnd(-0.012, 0.012); _pb.y += rnd(-0.012, 0.012); _pb.normalize(); }
      if (JU.fever) CB.firePlayerBullet(_pa, _pb, 1150, this.vel, S.gunDmg * 1.4, S.pierce, S.explosive, Math.max(S.homing, 1), S.bulletW + 0.7);
      else CB.firePlayerBullet(_pa, _pb, 1050, this.vel, S.gunDmg, S.pierce, S.explosive, S.homing, S.bulletW);
    }
    if (Math.random() < 0.5) { _pa.set(0, -0.3, -8).applyQuaternion(this.q).add(this.pos); FX.spawn(_pa.x, _pa.y, _pa.z, this.vel.x, this.vel.y, this.vel.z, 3, 4, 0.04, SPR.MUZZLE, 1, 1, 0.95, 0.7, 1.2); }
    AU.sfx('gun', { vol: 0.8 });
    Game.shots++; this.gunFlash = 0.12;
    if (FX.shake < 0.12) FX.addShake(0.025);
  }
  // missiles: regen ammo
  if (this.mslAmmo < S.mslAmmo) { this.mslT += dt * S.mslRegen; if (this.mslT >= 1) { this.mslT = 0; this.mslAmmo++; } }
  this.updateLocks(dt, ctl);
  // laser
  var wantLaser = ctl.sp && S.laser > 0 && !this.overheat;
  this.laserOn = wantLaser;
  if (wantLaser) {
    this.heat += dt / S.laserDur;
    if (this.heat >= 1) { this.heat = 1; this.overheat = true; this.laserOn = false; AU.sfx('warn'); }
    else CB.fireLaser(this, dt);
  } else {
    this.heat = Math.max(0, this.heat - dt * S.laserCool * (this.overheat ? 0.8 : 1));
    if (this.overheat && this.heat <= 0.05) this.overheat = false;
  }
};
Player.prototype.updateLocks = function (dt, ctl) {
  var S = this.stats;
  // soft lock: best target near the boresight
  var best = null, bestA = 1e9, list = CB.enemies;
  this.softAngle = 99; this.softDist = 1e9;
  for (var i = 0; i < list.length; i++) {
    var e = list[i]; if (!e.alive || !e.lockable) continue;
    _pa.copy(e.pos).sub(this.pos); var d = _pa.length(); if (d > 2000 || d < 5) continue;
    var a = Math.acos(clamp(_pa.dot(this.fwd) / d, -1, 1));
    var score = a + d / 9000;
    if (a < 22 * DEG && score < bestA) { bestA = score; best = e; }
  }
  if (best !== this.soft) { this.soft = best; this.softT = 0; }
  if (best) {
    _pa.copy(best.pos).sub(this.pos); this.softDist = _pa.length(); this.softAngle = Math.acos(clamp(_pa.dot(this.fwd) / this.softDist, -1, 1));
    if (this.softAngle < 16 * DEG) { var o = this.softT; this.softT += dt; if (o < S.lockTime && this.softT >= S.lockTime) AU.sfx('locked'); }
    else this.softT = 0;
  }
  // painting (hold missile button)
  if (IN.consume('mslDown')) { this.painting = true; this.paintT = 0; this.locks = []; this.lockScan = 0; if (this.soft && this.softT >= S.lockTime) this.addLock(this.soft); }
  if (this.painting) {
    this.paintT += dt; this.lockScan -= dt;
    var cap = Math.min(S.mslMax, Math.max(1, this.mslAmmo + S.micro * 2 + (S.salvo20 ? 20 : 0)));
    if (this.lockScan <= 0 && this.lockCount() < cap) {
      var cand = null, cs = 1e9;
      for (i = 0; i < list.length; i++) {
        var en = list[i]; if (!en.alive || !en.lockable) continue;
        _pa.copy(en.pos).sub(this.pos); var dd = _pa.length(); if (dd > 2100) continue;
        var aa = Math.acos(clamp(_pa.dot(this.fwd) / dd, -1, 1)); if (aa > 32 * DEG) continue;
        var n = this.locksOn(en), sc = n * 3 + aa * 2 + dd / 2500;
        if (sc < cs) { cs = sc; cand = en; }
      }
      if (cand) { this.addLock(cand); this.lockScan = S.lockTime * 0.32; }
    }
    if (!ctl.msl) { this.painting = false; this.launch(); }
  }
};
Player.prototype.lockCount = function () { var n = 0; for (var i = 0; i < this.locks.length; i++) n += this.locks[i].n; return n; };
Player.prototype.locksOn = function (e) { for (var i = 0; i < this.locks.length; i++) if (this.locks[i].e === e) return this.locks[i].n; return 0; };
Player.prototype.addLock = function (e) {
  for (var i = 0; i < this.locks.length; i++) if (this.locks[i].e === e) { this.locks[i].n++; AU.sfx('lockPip', { n: this.lockCount() }); return; }
  this.locks.push({ e: e, n: 1, t: 0 }); AU.sfx('lockPip', { n: this.lockCount() });
};
Player.prototype.launch = function () {
  var S = this.stats, targets = [];
  this.locks.forEach(function (l) { if (l.e.alive) for (var k = 0; k < l.n; k++) targets.push(l.e); });
  this.locks = [];
  if (!targets.length && this.soft && this.softT >= S.lockTime) targets.push(this.soft);
  var fired = 0, self = this;
  var big = Math.min(targets.length, this.mslAmmo);
  if (!targets.length) { if (this.mslAmmo > 0) { this.mslAmmo--; CB.firePlayerMissile(this, null, false, 0); fired = 1; } }
  for (var i = 0; i < big; i++) { CB.firePlayerMissile(this, targets[i], false, i); this.mslAmmo--; fired++; }
  // micro missiles ride along with every launch
  var micro = (fired ? S.micro * Math.max(1, big) : 0) + (fired && S.salvo20 ? 20 : 0);
  var pool = targets.length ? targets : CB.enemies.filter(function (e) { return e.alive && e.lockable && e.pos.distanceTo(self.pos) < 1600; });
  for (var k = 0; k < micro; k++) CB.firePlayerMissile(this, pool.length ? pool[k % pool.length] : null, true, k);
  if (fired || micro) { AU.sfx('mslLaunch'); if (micro > 6) FX.addShake(0.25); }
  else AU.sfx('deny');
};
