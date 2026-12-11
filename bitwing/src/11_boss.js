/* ============================================================
   bosses: sky leviathan (airship) and ironclad (battleship)
   a boss is a moving group; its parts are lockable enemies
   ============================================================ */
function Boss(kind, center, o) {
  o = o || {};
  this.kind = kind; this.alive = true; this.t = 0; this.phase = 1;
  this.center = center.clone(); this.R = o.R || 900; this.alt = center.y; this.ang = o.ang || 0; this.dir = o.dir || 1;
  this.hpMul = o.hpMul || 1;
  this.group = new THREE.Group();
  this.mat = litMat({ detail: TEX.panel, detAmt: 0.35 });
  this.parts = [];
  this.pos = new V3(); this.vel = new V3(); this.fwd = new V3(0, 0, -1);
  this.dying = 0; this.invM = new M4();
  if (kind === 'airship') this.buildAirship(); else this.buildBattleship();
  this.group.scale.setScalar(this.S);
  GFX.scene.add(this.group);
  this.place(0);
  this.group.updateMatrixWorld(true);
  this.syncParts(0);
}
Boss.prototype.addPart = function (geo, local, o) {
  var mat = litMat({ detail: TEX.panel, detAmt: 0.35 });
  var mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(local); if (o.rot) mesh.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
  if (o.scale) mesh.scale.setScalar(o.scale);
  this.group.add(mesh);
  var p = {
    id: 9000 + this.parts.length + Math.floor(Math.random() * 1e6), part: true, boss: this, kind: o.kind, type: 'part', mesh: mesh, mat: mat, local: local.clone(),
    pos: new V3(), vel: this.vel, r: o.r * this.S, hp: o.hp * this.hpMul, hpMax: o.hp * this.hpMul, alive: true, lockable: !o.invuln, invuln: !!o.invuln,
    score: o.score || 300, cr: o.cr || 25, big: o.big || 1.3, flash: 0, fireCd: rnd(1, 3), t: rnd(0, 5), ground: false
  };
  p.update = function () { };
  this.parts.push(p); CB.enemies.push(p);
  return p;
};
Boss.prototype.buildAirship = function () {
  this.name = 'LEVIATHAN'; this.sub = '超大型飛行船'; this.S = 1.7; this.speed = 26;
  this.hull = new THREE.Mesh(GEO.ashipHull, this.mat); this.group.add(this.hull);
  this.hullR = 24; this.hullL = 100;
  var self = this;
  [[-26, 0, 30], [26, 0, 30], [-26, 0, -30], [26, 0, -30]].forEach(function (p) {
    var e = self.addPart(GEO.ashipEngine, new V3(p[0], p[1], p[2]), { kind: 'engine', r: 9, hp: 260, score: 600, cr: 40, big: 1.6 });
    var pyl = new MB(); pyl.box(Math.abs(p[0]) - 20, 2, 6, 0x3a3e46); var pm = new THREE.Mesh(pyl.build(), self.mat); pm.position.set(p[0] / 2 + Math.sign(p[0]) * 10, 0, p[2]); self.group.add(pm);
  });
  [[0, 24, -50], [0, 24, 10], [0, 24, 55], [14, -18, -60], [-14, -18, -60], [14, -18, 40], [-14, -18, 40]].forEach(function (p, i) {
    var t = self.addPart(GEO.bshipTurret, new V3(p[0], p[1], p[2]), { kind: 'turret', r: 6, hp: 120, score: 300, cr: 20, rot: p[1] < 0 ? [PI, 0, 0] : null, scale: 0.9 });
    t.down = p[1] < 0;
  });
  this.core = this.addPart(GEO.ashipCore, new V3(0, -32, 0), { kind: 'core', r: 8, hp: 900, invuln: true, score: 3000, cr: 200, big: 3 });
  this.cage = new THREE.Mesh(GEO.ashipCage, this.mat); this.cage.position.set(0, -32, 0); this.group.add(this.cage);
};
Boss.prototype.buildBattleship = function () {
  this.name = 'IRONCLAD'; this.sub = '空中戦艦'; this.S = 1.5; this.speed = 34;
  this.hull = new THREE.Mesh(GEO.bshipHull, this.mat); this.group.add(this.hull);
  this.box = { x: 24, y: 16, z: 150 };
  var self = this;
  [[0, 15, -90], [0, 15, -60], [14, 14, -20], [-14, 14, -20], [14, 14, 70], [-14, 14, 70], [0, 15, 95], [24, -6, 0], [-24, -6, 0]].forEach(function (p) {
    var side = Math.abs(p[0]) > 20;
    self.addPart(GEO.bshipTurret, new V3(p[0], p[1], p[2]), { kind: 'turret', r: 7, hp: 140, score: 300, cr: 20, rot: side ? [0, 0, -Math.sign(p[0]) * PI / 2] : null });
  });
  [[-16, 4, 130], [16, 4, 130]].forEach(function (p) { self.addPart(GEO.bshipEngine, new V3(p[0], p[1], p[2]), { kind: 'engine', r: 9, hp: 300, score: 600, cr: 40, big: 1.6 }); });
  this.hatches = [];
  [[0, 14, -120], [0, 14, 10], [0, 20, 105]].forEach(function (p) {
    var h = new THREE.Mesh(GEO.bshipHatch, self.mat); h.position.set(p[0], p[1] + 1, p[2]); self.group.add(h); self.hatches.push(h);
  });
  this.cores = [];
  [[0, 12, -120], [0, 12, 10], [0, 18, 105]].forEach(function (p) { self.cores.push(self.addPart(GEO.bshipCore, new V3(p[0], p[1], p[2]), { kind: 'core', r: 9, hp: 520, invuln: true, score: 2000, cr: 120, big: 2.4, scale: 0.8 })); });
};
Boss.prototype.place = function (dt) {
  this.ang += this.dir * this.speed / this.R * dt;
  var x = this.center.x + Math.cos(this.ang) * this.R, z = this.center.z + Math.sin(this.ang) * this.R;
  var y = this.alt + Math.sin(this.t * 0.4) * 8;
  var np = _v1.set(x, y, z);
  if (dt > 0) this.vel.copy(np).sub(this.pos).divideScalar(dt);
  this.pos.copy(np);
  // tangent heading (model nose is -Z)
  var tx = -Math.sin(this.ang) * this.dir, tz = Math.cos(this.ang) * this.dir;
  this.fwd.set(tx, 0, tz);
  this.group.position.copy(this.pos);
  this.group.rotation.set(0, Math.atan2(-tx, -tz), this.dir * 0.06 + Math.sin(this.t * 0.3) * 0.02);
};
Boss.prototype.syncParts = function () {
  this.group.updateMatrixWorld(true);
  for (var i = 0; i < this.parts.length; i++) {
    var p = this.parts[i];
    p.pos.copy(p.local).applyMatrix4(this.group.matrixWorld);
  }
  this.invM.copy(this.group.matrixWorld).invert();
};
Boss.prototype.hpFrac = function () {
  var h = 0, m = 0; this.parts.forEach(function (p) { h += Math.max(0, p.hp); m += p.hpMax; }); return m ? h / m : 0;
};
Boss.prototype.liveCount = function (kind) { var n = 0; this.parts.forEach(function (p) { if (p.alive && (!kind || p.kind === kind)) n++; }); return n; };
Boss.prototype.onPart = function (p) {
  FX.addShake(0.5); FX.slowmo(0.25, 0.4);
  if (p.kind === 'engine') { this.speed *= 0.86; Game.radio('ENGINE DOWN', 'エンジン破壊。速度が落ちたぞ'); }
  if (this.kind === 'airship') {
    if (this.phase === 1 && this.liveCount('engine') === 0) {
      this.phase = 2; this.core.invuln = false; this.core.lockable = true;
      this.cage.visible = false;
      FX.explode(this.core.pos, 2.4, {}); AU.sfx('alarm');
      Game.banner('CORE EXPOSED', 'コアが露出した。叩け', 'BOSS');
      for (var k = 0; k < 6; k++) CB.spawn('drone', this.pos.clone().add(new V3(rnd(-80, 80), rnd(-40, 40), rnd(-80, 80))), { hpMul: 1 });
    }
    if (p === this.core) this.defeat();
  } else {
    var turrets = this.liveCount('turret'), engines = this.liveCount('engine');
    if (this.phase === 1 && turrets <= 4) { this.phase = 2; this.openHatch(0); Game.banner('HATCH OPEN', '前部ハッチ開放 - コアを狙え', 'BOSS'); }
    if (p.kind === 'core') {
      var left = this.cores.filter(function (c) { return c.alive; }).length;
      if (left === 2) { this.openHatch(1); Game.radio('GOOD HIT', '中央ハッチが開くぞ'); for (var j = 0; j < 4; j++) CB.spawn('fighter', this.pos.clone().add(new V3(rnd(-300, 300), 120, rnd(-300, 300)))); }
      if (left === 1) { this.openHatch(2); Game.radio('LAST ONE', '艦橋後方のコアが最後だ'); this.speed *= 1.2; }
      if (left === 0) this.defeat();
    }
  }
};
Boss.prototype.openHatch = function (i) {
  var h = this.hatches[i], c = this.cores[i];
  if (!h || !c) return;
  h.userData.open = true; c.invuln = false; c.lockable = true;
  AU.sfx('alarm');
};
Boss.prototype.defeat = function () {
  if (this.dying) return;
  this.dying = 3.2;
  CB.enemies.forEach(function (e) { if (e.part && e.boss === this && e.alive) { e.alive = false; e.lockable = false; } }, this);
  FX.slowmo(1.6, 0.25); AU.sfx('expl', { size: 3 });
  if (Game.onBossDown) Game.onBossDown(this);
};
Boss.prototype.update = function (dt, W, P) {
  this.t += dt;
  if (this.dying > 0) {
    this.dying -= dt;
    this.alt -= dt * 14 * (3.2 - this.dying);
    this.group.rotation.z += dt * 0.12 * this.dir;
    this.place(dt * 0.6); this.syncParts();
    if (Math.random() < dt * 9) { _v2.set(rnd(-30, 30), rnd(-20, 20), rnd(-110, 110)).applyMatrix4(this.group.matrixWorld); FX.explode(_v2, rnd(1.2, 2.6), {}); AU.sfx('expl', { size: 1.5, vol: 0.7 }); FX.addShake(0.25); }
    if (this.dying <= 0) {
      for (var i = 0; i < 6; i++) FX.explode(_v2.set(rnd(-40, 40), rnd(-30, 30), rnd(-150, 150)).applyMatrix4(this.group.matrixWorld), 3.4, {});
      FX.addShake(1.6); AU.sfx('expl', { size: 4 });
      GFX.flash = 1; GFX.flashCol.setRGB(1, 0.9, 0.7);
      this.remove();
    }
    return;
  }
  this.place(dt); this.syncParts();
  // hatch animation
  if (this.hatches) this.hatches.forEach(function (h) { if (h.userData.open) h.position.x = damp(h.position.x, 18, 2, dt); });
  // core pulse
  var pulse = 1 + Math.sin(this.t * 6) * 0.08;
  this.parts.forEach(function (p) { if (p.kind === 'core' && p.alive) p.mesh.scale.setScalar((p.mesh.userData.s || (p.mesh.userData.s = p.mesh.scale.x)) * pulse); p.flash = Math.max(0, p.flash - dt); p.mat.uniforms.uFlash.value = p.flash > 0 ? 0.85 : (p.invuln ? 0 : 0); });
  if (!P || P.dead) return;
  var dist = this.pos.distanceTo(P.pos);
  var aggr = this.phase === 2 ? 1.35 : 1;
  for (var k = 0; k < this.parts.length; k++) {
    var p = this.parts[k]; if (!p.alive) continue;
    p.fireCd -= dt * aggr;
    if (p.fireCd > 0) continue;
    var pd = p.pos.distanceTo(P.pos);
    if (p.kind === 'turret' && pd < 1300) {
      _v2.copy(P.pos).sub(p.pos);
      // only shoot into its own hemisphere
      var up = _v3.set(0, p.down ? -1 : 1, 0).applyQuaternion(this.group.quaternion);
      if (_v2.dot(up) < -0.2 * pd) { p.fireCd = 0.5; continue; }
      if (pd < 600 && Math.random() < 0.55) {
        p.fireCd = rnd(1.3, 2.2);
        _v2.addScaledVector(P.vel, pd / 520).normalize();
        for (var b = 0; b < 8; b++) CB.fireEnemy(p.pos, _v2.x * 520 + rnd(-14, 14), _v2.y * 520 + rnd(-14, 14), _v2.z * 520 + rnd(-14, 14), 0, 3, 0, 1.8);
      } else {
        p.fireCd = rnd(1.6, 2.6);
        var tt = pd / 360;
        _v2.copy(P.pos).addScaledVector(P.vel, tt).add(_v4.set(rnd(-26, 26), rnd(-18, 24), rnd(-26, 26))).sub(p.pos);
        var fl = _v2.length() / 360; _v2.normalize();
        CB.fireEnemy(p.pos, _v2.x * 360, _v2.y * 360, _v2.z * 360, 2, 12, 0, fl, 2);
      }
    } else if (p.kind === 'core' && !p.invuln && pd < 1400) {
      // core bullet curtain: rotating flower
      p.fireCd = this.kind === 'airship' ? 0.12 : 0.2;
      p.sa = (p.sa || 0) + 0.37;
      var arms = this.kind === 'airship' ? 5 : 4;
      for (var a = 0; a < arms; a++) {
        var ang = p.sa + a * TAU / arms;
        _v3.set(Math.cos(ang), Math.sin(p.sa * 0.21) * 0.45, Math.sin(ang)).normalize();
        CB.fireEnemy(p.pos, _v3.x * 125 + this.vel.x, _v3.y * 125, _v3.z * 125 + this.vel.z, 1, 8, this.kind === 'airship' ? 0 : 4, 7, 4.5);
      }
    } else if (p.kind === 'engine' && pd < 900) {
      p.fireCd = rnd(2.4, 3.6);
      _v2.copy(P.pos).sub(p.pos).normalize();
      for (var r = 0; r < 10; r++) { var aa = r / 10 * TAU; _v3.set(Math.cos(aa) * 0.2, Math.sin(aa) * 0.2, 0).applyQuaternion(this.group.quaternion); _v4.copy(_v2).add(_v3).normalize(); CB.fireEnemy(p.pos, _v4.x * 170, _v4.y * 170, _v4.z * 170, 1, 8, 2, 6, 4.5); }
    }
  }
  // airship drops drone escorts now and then
  if (this.kind === 'airship' && dist < 1400) {
    this.dropT = (this.dropT || 6) - dt;
    if (this.dropT <= 0 && CB.enemies.filter(function (e) { return e.alive && e.type === 'drone'; }).length < 8) { this.dropT = this.phase === 2 ? 7 : 11; for (var d = 0; d < 3; d++) CB.spawn('drone', this.pos.clone().add(new V3(rnd(-40, 40), -50, rnd(-40, 40)))); }
  }
};
var _bh = new V3(), _bn = new V3();
Boss.prototype.hullHit = function (p, r) {
  if (!this.alive || this.dying > 0 && this.dying < 0.2) return null;
  var l = _bh.copy(p).applyMatrix4(this.invM);
  var rr = r / this.S;
  if (this.kind === 'airship') {
    var z = clamp(l.z, -this.hullL, this.hullL);
    var k = 1 - Math.pow(Math.abs(z) / this.hullL, 2) * 0.8;
    var R = this.hullR * Math.max(0.2, k);
    var dx = l.x, dy = l.y, d = Math.hypot(dx, dy);
    if (d < R + rr && Math.abs(l.z) < this.hullL + rr) {
      _bn.set(dx / (d || 1), dy / (d || 1), 0).transformDirection(this.group.matrixWorld);
      return _bn;
    }
  } else {
    var B = this.box;
    if (Math.abs(l.x) < B.x + rr && Math.abs(l.y) < B.y + rr && Math.abs(l.z) < B.z + rr) {
      var ox = B.x + rr - Math.abs(l.x), oy = B.y + rr - Math.abs(l.y), oz = B.z + rr - Math.abs(l.z);
      if (oy <= ox && oy <= oz) _bn.set(0, Math.sign(l.y) || 1, 0); else if (ox <= oz) _bn.set(Math.sign(l.x) || 1, 0, 0); else _bn.set(0, 0, Math.sign(l.z) || 1);
      _bn.transformDirection(this.group.matrixWorld);
      return _bn;
    }
  }
  return null;
};
Boss.prototype.remove = function () {
  this.alive = false;
  GFX.scene.remove(this.group);
  var self = this;
  CB.enemies = CB.enemies.filter(function (e) { return e.boss !== self; });
  if (CB.boss === this) CB.boss = null;
};
CB.spawnBoss = function (kind, center, o) {
  var b = new Boss(kind, center, o);
  CB.boss = b;
  return b;
};
