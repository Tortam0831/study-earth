/* ============================================================
   head-up display (drawn on the low-res HUD canvas)
   ============================================================ */
var HUD = { col: '#8dff9a', dim: '#3f8a4a', alert: [], hitDirs: [], msg: null };
var HUD_COLORS = [['#8dff9a', '#3f8a4a'], ['#ffc85a', '#8a6420'], ['#7fe8ff', '#2f7088'], ['#ffffff', '#7a7a7a']];
(function () {
  var o = {}, o2 = {};
  var C = Cockpit.C;
  HUD.setColor = function (i) { var c = HUD_COLORS[i] || HUD_COLORS[0]; HUD.col = c[0]; HUD.dim = c[1]; };
  HUD.hit = function (fromPos) {
    if (!PL) return;
    _v1.copy(fromPos).sub(PL.pos);
    var x = _v1.dot(PL.right), y = _v1.dot(PL.up);
    HUD.hitDirs.push({ a: Math.atan2(-y, x), t: 1 });
    if (HUD.hitDirs.length > 6) HUD.hitDirs.shift();
  };
  function T(t, x, y, col, s, al) { return Font.draw(HUD.c, t, x, y, col || HUD.col, s || 1, al, 'rgba(0,0,0,0.55)'); }
  var _hm = new V3(), oHm = {};
  HUD.draw = function (P, W) {
    var ctx = GFX.hctx, iw = GFX.iw, ih = GFX.ih;
    HUD.c = ctx; PX.use(ctx);
    ctx.clearRect(0, 0, iw, ih);
    if (!P || !Game.running) return;
    var cock = Game.view === 'cockpit' && !P.dead;
    Cockpit.drawCanopy(ctx, P);
    var top = cock ? Math.round(Cockpit.panelTopY) - 1 : ih;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, iw, top); ctx.clip();
    if (!P.dead) {
      drawTargets(P, W, top);
      // hit marker at the gun aim point
      if (now() - (HUD.hitT || 0) < 0.13 && projectToHud(_hm.copy(P.pos).addScaledVector(P.fwd, 520), oHm)) {
        var hx = Math.round(oHm.x), hy = Math.round(oHm.y);
        PX.col('#ffffff');
        for (var q = 0; q < 4; q++) { var sx = q & 1 ? 1 : -1, sy = q & 2 ? 1 : -1; for (var d = 4; d <= 7; d++) PX.fill(hx + sx * d, hy + sy * d, 1, 1); }
      }
      drawMarkers(P, W, top);
      JU.drawHud(ctx, P, top);
      drawAim(P, cock);
      drawPopups(top);
      if (cock) drawFlightSymbology(P, W, top); else drawChaseReticle(P);
      drawLanding(P, W, top);
      drawHitDirs(P);
    }
    ctx.restore();
    if (!P.dead) {
      drawTopBar(P, W);
      drawAlerts(P, W, top);
      if (!cock) drawChaseInstruments(P, W);
      else drawCockpitExtras(P, top);
    }
    drawCombo(P);
    if (CB.boss && CB.boss.alive) drawBossBar(CB.boss);
    if (Game.hudExtra) Game.hudExtra(ctx, P, W, top);
  };

  /* ---------- flight symbology (cockpit view) ---------- */
  function drawFlightSymbology(P, W, top) {
    var iw = GFX.iw, ih = GFX.ih, cx = Math.round(iw / 2), cy = Math.round(ih / 2), col = HUD.col;
    var cam = GFX.camera;
    // pitch ladder in a combiner window
    var hw = Math.round(Math.min(iw * 0.22, ih * 0.42)), ht = Math.round(ih * 0.34);
    HUD.c.save(); HUD.c.beginPath(); HUD.c.rect(cx - hw, cy - ht, hw * 2, ht * 2); HUD.c.clip();
    var yaw = Math.atan2(-P.fwd.x, -P.fwd.z);
    var fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    for (var pd = -80; pd <= 80; pd += 10) {
      var a = pd * DEG, cp = Math.cos(a), sp = Math.sin(a);
      _v1.set(fx * cp, sp, fz * cp).multiplyScalar(1000).add(cam.position);
      if (!projectToHud(_v1, o)) continue;
      _v2.set(fx * cp + rx * 0.06, sp, fz * cp + rz * 0.06).multiplyScalar(1000).add(cam.position);
      projectToHud(_v2, o2);
      var dx = o2.x - o.x, dy = o2.y - o.y, L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
      var w = pd === 0 ? hw * 1.6 : 24, gap = pd === 0 ? 14 : 8;
      PX.col(pd === 0 ? col : HUD.dim);
      var dash = pd < 0 ? 1 : 0;
      PX.line(o.x - dx * (gap + w), o.y - dy * (gap + w), o.x - dx * gap, o.y - dy * gap, dash);
      PX.line(o.x + dx * gap, o.y + dy * gap, o.x + dx * (gap + w), o.y + dy * (gap + w), dash);
      if (pd !== 0) {
        var tk = pd > 0 ? 3 : -3;
        PX.line(o.x - dx * (gap + w), o.y - dy * (gap + w), o.x - dx * (gap + w) - dy * tk, o.y - dy * (gap + w) + dx * tk);
        PX.line(o.x + dx * (gap + w), o.y + dy * (gap + w), o.x + dx * (gap + w) - dy * tk, o.y + dy * (gap + w) + dx * tk);
        T(String(Math.abs(pd)), o.x + dx * (gap + w + 9), o.y + dy * (gap + w + 9) - 2, HUD.dim, 1, 'center');
      }
    }
    HUD.c.restore();
    // boresight (gun cross)
    PX.col(col);
    PX.fill(cx - 7, cy, 5, 1); PX.fill(cx + 3, cy, 5, 1); PX.fill(cx, cy - 6, 1, 4); PX.fill(cx, cy, 1, 1);
    // flight path marker
    _v1.copy(P.vel).normalize().multiplyScalar(800).add(cam.position);
    if (P.speed > 5 && projectToHud(_v1, o)) {
      PX.circle(o.x, o.y, 3); PX.fill(o.x - 8, o.y, 5, 1); PX.fill(o.x + 4, o.y, 5, 1); PX.fill(o.x, o.y - 6, 1, 3);
    }
    // speed / altitude boxes
    var bx = cx - hw - 4, ax = cx + hw + 4;
    var kmh = Math.round(P.speed * 3.6);
    box(bx - 26, cy - 5, 26, 11); T(pad(kmh, 3), bx - 3, cy - 2, P.stall ? C.red : col, 1, 'right');
    T('SPD', bx - 13, cy - 13, HUD.dim, 1, 'center');
    box(ax, cy - 5, 30, 11); T(pad(Math.max(0, Math.round(P.alt)), 4), ax + 27, cy - 2, col, 1, 'right');
    T('ALT', ax + 15, cy - 13, HUD.dim, 1, 'center');
    if (P.agl < 300) T('R ' + Math.max(0, Math.round(P.agl)), ax + 27, cy + 9, P.lowLv ? C.cyan : HUD.dim, 1, 'right');
    T(P.g.toFixed(1) + 'G', bx - 3, cy + 9, P.g > 6 ? C.red : HUD.dim, 1, 'right');
    // throttle / boost caret
    var tb = cy + 20; PX.col(HUD.dim); PX.fill(bx - 3, tb, 1, 30); PX.col(P.boosting ? C.yel : col); PX.fill(bx - 6, tb + 30 - Math.round(P.thr * 30), 4, 1);
    // weapon line
    var S = P.stats, wl = 'GUN';
    var mstr = 'MSL ' + P.mslAmmo;
    T(wl, cx - hw + 2, cy + ht - 8, HUD.dim);
    T(mstr, cx, cy + ht - 8, P.mslAmmo ? col : C.red, 1, 'center');
    if (S.laser) T(P.overheat ? 'LSR HOT' : 'LSR ' + Math.round((1 - P.heat) * 100), cx + hw - 2, cy + ht - 8, P.overheat ? C.red : '#ff7ae0', 1, 'right');
  }
  function box(x, y, w, h) { PX.col('rgba(0,0,0,0.35)'); PX.fill(x, y, w, h); PX.col(HUD.col); PX.rect(x, y, w, h); }

  /* ---------- easy mode: where the nose is heading ---------- */
  var oA = {}, oB = {};
  function drawAim(P, cock) {
    if (Game.opts.ctrl !== 2 || P.onGround) return;
    var off = Math.acos(clamp(P.aim.dot(P.fwd), -1, 1));
    if (off < 1.2 * DEG) return;
    if (!projectToHud(_v1.copy(P.pos).addScaledVector(P.aim, 600), oA)) return;
    var hasB = projectToHud(_v2.copy(P.pos).addScaledVector(P.fwd, 600), oB);
    var col = '#ffffff';
    if (hasB) {
      // dotted lead line from the nose to the aim point
      var dx = oA.x - oB.x, dy = oA.y - oB.y, L = Math.hypot(dx, dy), n = Math.floor(L / 5);
      PX.col(HUD.dim);
      for (var i = 2; i < n - 1; i++) PX.fill(Math.round(oB.x + dx * i / n), Math.round(oB.y + dy * i / n), 1, 1);
    }
    PX.col(col); PX.circle(oA.x, oA.y, 5);
    PX.col(HUD.col); PX.fill(Math.round(oA.x), Math.round(oA.y), 1, 1);
  }

  /* ---------- chase view reticle ---------- */
  function drawChaseReticle(P) {
    _v1.copy(P.pos).addScaledVector(P.fwd, 600);
    if (!projectToHud(_v1, o)) return;
    PX.col(HUD.col);
    var x = o.x, y = o.y;
    PX.fill(x - 8, y, 5, 1); PX.fill(x + 4, y, 5, 1); PX.fill(x, y - 8, 1, 5); PX.fill(x, y + 4, 1, 5);
    PX.col(HUD.dim); PX.circle(x, y, 12, 2);
    _v1.copy(P.pos).addScaledVector(P.fwd, 250);
    if (projectToHud(_v1, o)) { PX.col(HUD.col); PX.rect(o.x - 2, o.y - 2, 5, 5); }
  }

  /* ---------- targets, locks, arrows ---------- */
  var arrows = [];
  function drawTargets(P, W, top) {
    var iw = GFX.iw, ih = GFX.ih, cx = iw / 2, cy = ih / 2, R = Math.min(iw, ih) * 0.4;
    arrows.length = 0;
    var ens = CB.enemies, soft = P.soft;
    for (var i = 0; i < ens.length; i++) {
      var e = ens[i]; if (!e.alive) continue;
      var d = e.pos.distanceTo(P.pos);
      if (d > 3200 && !e.part) continue;
      var on = projectToHud(e.pos, o);
      if (!on || o.y > top - 2) { if (d < 2600 || e.part || e.mark) arrows.push({ x: o.x, y: o.y, behind: o.behind, d: d, col: e.part ? C.amb : C.red, big: e.part || e.type === 'bomber' || e.type === 'gunship' }); continue; }
      var sz = clamp(Math.round(e.r * 520 / Math.max(d, 1)), 3, 40);
      var col = e.invuln ? '#7a8090' : e.ground ? '#ff9a5a' : C.red;
      PX.col(col);
      // corner brackets
      var x0 = Math.round(o.x - sz - 2), y0 = Math.round(o.y - sz - 2), s2 = sz * 2 + 4, k = Math.max(2, Math.round(s2 / 4));
      PX.fill(x0, y0, k, 1); PX.fill(x0, y0, 1, k); PX.fill(x0 + s2 - k, y0, k, 1); PX.fill(x0 + s2 - 1, y0, 1, k);
      PX.fill(x0, y0 + s2 - 1, k, 1); PX.fill(x0, y0 + s2 - k, 1, k); PX.fill(x0 + s2 - k, y0 + s2 - 1, k, 1); PX.fill(x0 + s2 - 1, y0 + s2 - k, 1, k);
      if (e === soft) {
        var lt = P.stats.lockTime, f = clamp(P.softT / lt, 0, 1);
        if (P.softAngle < 13 * DEG) {
          if (f >= 1) {
            var bl = (Cockpit.t * 6) % 1 < 0.6;
            PX.col(bl ? C.yel : C.amb); diamond(o.x, o.y, sz + 7); diamond(o.x, o.y, sz + 8);
            T('LOCK', o.x, o.y + sz + 11, C.yel, 1, 'center');
          } else { PX.col(C.amb); diamond(o.x, o.y, Math.round(sz + 7 + (1 - f) * 30)); }
        }
        T(fmtDist(d), o.x + sz + 5, o.y - sz - 3, col);
        if (e.hpMax > 100 || e.part) { var hw = Math.max(14, sz * 2); PX.col('#300'); PX.fill(o.x - hw / 2, o.y + sz + 4, hw, 2); PX.col(col); PX.fill(o.x - hw / 2, o.y + sz + 4, Math.round(hw * clamp(e.hp / e.hpMax, 0, 1)), 2); }
        // gun lead pipper
        if (d < 1200) {
          var t = d / 1050;
          _v1.copy(e.pos).addScaledVector(e.vel, t).addScaledVector(P.vel, -0.9 * t).sub(P.pos).add(P.pos);
          if (projectToHud(_v1, o2)) { PX.col(HUD.col); PX.circle(o2.x, o2.y, 4); PX.fill(o2.x, o2.y, 1, 1); PX.col(HUD.dim); PX.line(o.x, o.y, o2.x, o2.y, 1); }
        }
      }
      // painted multi-locks
      var n = P.locksOn(e);
      if (n) { PX.col(C.yel); diamond(o.x, o.y, sz + 5); PX.fill(o.x - 1, o.y - 1, 3, 3); if (n > 1) T('x' + n, o.x + sz + 6, o.y + 2, C.yel); }
    }
    // painting cone hint
    if (P.painting) {
      var rr = Math.tan(26 * DEG) / Math.tan(GFX.camera.fov * DEG / 2) * ih / 2;
      PX.col(C.amb); PX.circle(cx, cy, Math.round(rr), 3);
      T('LOCK ' + P.lockCount(), cx, cy + rr + 4, C.yel, 1, 'center');
    }
    // enemy missiles: on-screen diamonds, off-screen arrows
    CB.missiles.forEach(function (m) {
      if (m.owner !== 'e' || m.lost) return;
      if (projectToHud(m.pos, o) && o.y < top) { PX.col((Cockpit.t * 8) % 1 < 0.5 ? '#ffffff' : C.red); PX.rect(o.x - 3, o.y - 3, 7, 7); }
      else arrows.push({ x: o.x, y: o.y, behind: o.behind, d: m.pos.distanceTo(P.pos), col: '#ffffff', msl: true });
    });
    // arrows (nearest few)
    arrows.sort(function (a, b) { return a.d - b.d; });
    var acy = Math.min(cy, top * 0.5);
    for (i = 0; i < Math.min(arrows.length, 8); i++) {
      var a = arrows[i], dx = a.x - cx, dy = a.y - acy, L = Math.hypot(dx, dy) || 1;
      var ang = Math.atan2(dy, dx), px = cx + Math.cos(ang) * R, py = acy + Math.sin(ang) * R * 0.8;
      PX.col(a.col); tri(px, py, ang, a.big ? 6 : 4);
      if (i < 3 && !a.msl) T(fmtDist(a.d), px - Math.cos(ang) * 12, py - Math.sin(ang) * 10 - 2, a.col, 1, 'center');
    }
  }
  function fmtDist(d) { return d >= 1000 ? (d / 1000).toFixed(1) + 'K' : Math.round(d) + ''; }
  function diamond(x, y, r) { x = Math.round(x); y = Math.round(y); PX.line(x, y - r, x + r, y); PX.line(x + r, y, x, y + r); PX.line(x, y + r, x - r, y); PX.line(x - r, y, x, y - r); }
  function tri(x, y, a, s) {
    var c = Math.cos(a), sn = Math.sin(a);
    var p0x = x + c * s, p0y = y + sn * s, p1x = x - c * s * 0.6 - sn * s * 0.7, p1y = y - sn * s * 0.6 + c * s * 0.7, p2x = x - c * s * 0.6 + sn * s * 0.7, p2y = y - sn * s * 0.6 - c * s * 0.7;
    PX.line(p0x, p0y, p1x, p1y); PX.line(p1x, p1y, p2x, p2y); PX.line(p2x, p2y, p0x, p0y);
    PX.line(x, y, p0x, p0y);
  }
  /* ---------- mission markers ---------- */
  function drawMarkers(P, W, top) {
    var M = Game.markers || [], iw = GFX.iw, ih = GFX.ih, cx = iw / 2, cy = Math.min(ih / 2, top / 2);
    for (var i = 0; i < M.length; i++) {
      var m = M[i]; if (!m.pos || m.hidden) continue;
      var d = m.pos.distanceTo(P.pos), col = m.col || C.yel;
      if (projectToHud(m.pos, o) && o.y < top - 2) {
        PX.col(col);
        if (m.kind === 'ring') { if (m.next) { diamond(o.x, o.y, 6); T(fmtDist(d), o.x, o.y + 9, col, 1, 'center'); } }
        else if (m.kind === 'gate') { diamond(o.x, o.y, 7); diamond(o.x, o.y, 4); T(m.label || '', o.x, o.y - 16, col, 1, 'center'); T(fmtDist(d), o.x, o.y + 10, col, 1, 'center'); }
        else { PX.rect(o.x - 4, o.y - 4, 9, 9); PX.fill(o.x, o.y, 1, 1); if (m.label) T(m.label, o.x, o.y - 12, col, 1, 'center'); T(fmtDist(d), o.x, o.y + 8, col, 1, 'center'); }
      } else if (m.next || m.kind === 'land' || m.kind === 'gate' && d < 2400 || m.arrow) {
        var dx = o.x - cx, dy = o.y - cy, ang = Math.atan2(dy, dx), R = Math.min(iw, ih) * 0.33;
        PX.col(col); tri(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R * 0.8, ang, 6);
        if (m.next || m.kind === 'land') T(fmtDist(d), cx + Math.cos(ang) * (R - 14), cy + Math.sin(ang) * (R - 14) * 0.8 - 2, col, 1, 'center');
      }
    }
  }
  /* ---------- popups ---------- */
  function drawPopups(top) {
    var Pp = FX.popups;
    for (var i = 0; i < Pp.length; i++) {
      var p = Pp[i];
      if (!projectToHud(_v1.set(p.x, p.y, p.z), o) || o.y > top) continue;
      var k = p.t / p.life, s = p.big ? (k < 0.1 ? 3 : 2) : 1;
      if (k > 0.75 && (Math.floor(p.t * 20) & 1)) continue;
      T(p.text, o.x, o.y - 10 - k * 22, p.col, s, 'center');
    }
  }
  /* ---------- landing guidance ---------- */
  function drawLanding(P, W, top) {
    var b = Game.landBase || (P.gear ? nearestBase(P, W) : null);
    if (!b) return;
    var ih = GFX.ih, iw = GFX.iw;
    var c = Math.cos(b.hd), s = Math.sin(b.hd);
    // centerline + touchdown point drawn in world space
    var dx = P.pos.x - b.x, dz = P.pos.z - b.z, u = dx * c - dz * s, v = dx * s + dz * c;
    var dist = Math.hypot(dx, dz);
    if (dist > 4000) return;
    var tdV = b.len / 2 - (b.t === 'carrier' ? 60 : 90);
    for (var k = -6; k <= 30; k++) {
      var vv = tdV + k * 60; if (vv < -b.len / 2) continue;
      _v1.set(b.x + vv * s, b.y + 1, b.z + vv * c);
      if (projectToHud(_v1, o) && o.y < top) { PX.col(k <= 0 ? C.cyan : HUD.dim); PX.fill(o.x - 1, o.y, 3, 1); }
    }
    _v1.set(b.x + tdV * s, b.y + 1, b.z + tdV * c);
    if (projectToHud(_v1, o) && o.y < top) { PX.col(C.cyan); PX.rect(o.x - 6, o.y - 3, 13, 7); }
    if (!P.gear && !P.onGround) return;
    // glide slope: 4 deg to touchdown point
    var along = v - tdV, gs = Math.tan(4.5 * DEG) * Math.max(0, along), hErr = (P.pos.y - b.y) - gs;
    var lat = u;
    var x0 = Math.round(iw / 2), y0 = Math.round(Math.min(ih * 0.5, top * 0.55));
    if (!P.onGround && along > 0) {
      PX.col(HUD.dim); PX.fill(x0 + 54, y0 - 24, 1, 49); PX.fill(x0 - 24, y0 + 34, 49, 1);
      var gy = clamp(-hErr / 40, -1, 1) * 24, gx = clamp(lat / 40, -1, 1) * 24;
      PX.col(Math.abs(hErr) < 12 ? C.grn : C.amb); diamond(x0 + 54, y0 + gy, 3);
      PX.col(Math.abs(lat) < b.wid / 2 ? C.grn : C.amb); diamond(x0 - gx, y0 + 34, 3);
      T(hErr > 12 ? 'HIGH' : hErr < -12 ? 'LOW' : 'ON SLOPE', x0 + 60, y0 - 2, Math.abs(hErr) < 12 ? C.grn : C.amb);
    }
    // checklist
    var bank = Math.abs(P.bank()), pit = P.pitch();
    var items = P.onGround ? [['BRAKE', P.braking || P.speed < 2], ['SPD ' + Math.round(P.speed * 3.6), P.speed < 2]] : [
      ['GEAR', P.gearT > 0.9], ['SPD ' + Math.round(P.speed * 3.6), P.speed < 82], ['SINK ' + Math.round(-P.vel.y), P.vel.y > -9.5], ['WINGS', bank < 0.35], ['NOSE', pit > -0.12 && pit < 0.33]];
    var yy = top - 12, tw = 0;
    items.forEach(function (it) { tw += Font.width(it[0]) + 12; });
    var xx = Math.round(iw / 2 - tw / 2);
    items.forEach(function (it) {
      var w = Font.width(it[0]) + 6;
      PX.col('rgba(0,0,0,0.5)'); PX.fill(xx - 1, yy - 2, w + 2, 9);
      PX.col(it[1] ? C.grn : C.amb); PX.rect(xx - 1, yy - 2, w + 2, 9);
      T(it[0], xx + 2, yy, it[1] ? C.grn : C.amb);
      xx += w + 6;
    });
    if (P.onGround && !P.stopped && Cockpit.blink) T(P.trapped ? 'WIRE CAUGHT' : 'HOLD BRAKE', iw / 2, yy - 14, C.yel, 2, 'center');
  }
  function nearestBase(P, W) {
    var best = null, bd = 3500;
    W.bases.forEach(function (b) { var d = Math.hypot(P.pos.x - b.x, P.pos.z - b.z); if (d < bd) { bd = d; best = b; } });
    return best;
  }
  /* ---------- damage direction ---------- */
  function drawHitDirs(P) {
    var cx = GFX.iw / 2, cy = GFX.ih / 2, R = GFX.ih * 0.28;
    for (var i = HUD.hitDirs.length - 1; i >= 0; i--) {
      var h = HUD.hitDirs[i]; h.t -= 1 / 60;
      if (h.t <= 0) { HUD.hitDirs.splice(i, 1); continue; }
      HUD.c.globalAlpha = clamp(h.t * 1.5, 0, 1);
      PX.col(C.red); PX.arc(cx, cy, R, h.a - 0.3, h.a + 0.3); PX.arc(cx, cy, R + 1, h.a - 0.25, h.a + 0.25); PX.arc(cx, cy, R + 2, h.a - 0.15, h.a + 0.15);
    }
    HUD.c.globalAlpha = 1;
  }
  /* ---------- top bar: heading, score, timer ---------- */
  function drawTopBar(P, W) {
    var iw = GFX.iw, ih = GFX.ih, cx = Math.round(iw / 2), y = Math.round(ih * 0.085) + 6;
    var hd = P.heading(), w = Math.round(Math.min(iw * 0.36, 150));
    HUD.c.save(); HUD.c.beginPath(); HUD.c.rect(cx - w / 2, y - 2, w, 16); HUD.c.clip();
    for (var d = Math.floor(hd / 5) * 5 - 60; d <= hd + 60; d += 5) {
      var x = cx + (d - hd) * 2.2, dd = (d % 360 + 360) % 360;
      PX.col(HUD.dim); PX.fill(x, y + 7, 1, dd % 10 ? 2 : 4);
      if (dd % 30 === 0) { var lab = dd === 0 ? 'N' : dd === 90 ? 'E' : dd === 180 ? 'S' : dd === 270 ? 'W' : String(dd / 10); T(lab, x, y, HUD.col, 1, 'center'); }
    }
    HUD.c.restore();
    PX.col(HUD.col); PX.fill(cx, y + 11, 1, 3); PX.fill(cx - 1, y + 13, 3, 1);
    box(cx - 9, y + 15, 19, 9); T(pad(Math.round(hd) % 360, 3), cx, y + 17, HUD.col, 1, 'center');
    // score
    var sx = iw - 6, sy = 6;
    if (Game.mode !== 'title') {
      var pop = JU.scorePop > 0.02 ? 1 : 0;
      T(fmtNum(Math.round(JU.shown)), sx, sy - pop, JU.fever ? '#ffd84a' : '#ffffff', 2 + pop, 'right');
      T(JU.fever ? 'SCORE x2' : 'SCORE', sx, sy + 13 + pop * 5, JU.fever ? '#ff6af0' : HUD.dim, 1, 'right');
      JU.drawGauge(T, 6, sy + (Game.timerShow ? 46 : 22));
      if (Game.timerShow) { var tt = Game.timerShow(); T(tt.text, 6, sy + 22, tt.col || '#ffffff', 2); T(tt.label || 'TIME', 6, sy + 35, HUD.dim); }
    }
    if (P.overCeil && !P.outside) { if (Cockpit.blink) T('ALTITUDE LIMIT', cx, Math.round(ih * 0.3), C.amb, 2, 'center'); T('高度を下げろ', cx, Math.round(ih * 0.3) + 14, C.amb, 1, 'center'); }
    if (P.outside) { if (Cockpit.blink) T('RETURN TO AREA', cx, Math.round(ih * 0.3), C.red, 2, 'center'); T(fmtDist(Math.hypot(P.pos.x, P.pos.z) - W.limit) + ' OUT', cx, Math.round(ih * 0.3) + 14, C.red, 1, 'center'); }
  }
  /* ---------- alerts ---------- */
  function drawAlerts(P, W, top) {
    var iw = GFX.iw, ih = GFX.ih, cx = Math.round(iw / 2), w = Cockpit.warnings(P, W), b = Cockpit.blink, fast = (Cockpit.t * 8) % 1 < 0.5;
    var ay = Math.round(Math.min(ih * 0.62, top - 40));
    if (w.missile && fast) T('MISSILE', cx, ay - 34, C.red, 2, 'center');
    if (w.pullup && fast) T('PULL UP', cx, ay - 20, C.red, 3, 'center');
    else if (w.stall && b) T('STALL', cx, ay - 20, C.amb, 2, 'center');
    if (P.lowLv > 0) {
      var mul = Game.lowMul(P.lowLv), lbl = P.lowLv >= 3 ? 'ULTRA LOW' : 'LOW ALTITUDE';
      var col = P.lowLv >= 3 ? (fast ? '#ff6af0' : C.cyan) : C.cyan;
      var s = P.lowLv >= 2 ? 2 : 1, yy = ay + 4;
      var tw = Font.width(lbl, s), x0 = cx - tw / 2;
      PX.col('rgba(0,20,30,0.45)'); PX.fill(x0 - 18, yy - 3, tw + 36, 5 * s + 14);
      T(lbl, cx, yy, col, s, 'center');
      T('x' + mul.toFixed(1) + '  ' + P.lowT.toFixed(1) + 's', cx, yy + 5 * s + 3, '#ffffff', 1, 'center');
      // chevrons sweeping
      var ph = (Cockpit.t * 3) % 1;
      PX.col(col);
      for (var k = 0; k < 3; k++) { var off = Math.round(((k / 3 + ph) % 1) * 10); chevron(x0 - 14 + off * 0.3 - 6, yy + 4, -1); chevron(x0 + tw + 14 - off * 0.3 + 6, yy + 4, 1); }
    }
    if (HUD.msg && HUD.msg.t > 0) {
      HUD.msg.t -= 1 / 60;
      var m = HUD.msg, k2 = m.t / m.life;
      if (k2 < 0.85 || (Math.floor(m.t * 20) & 1)) T(m.text, cx, Math.round(ih * 0.36), m.col || C.yel, m.s || 3, 'center');
      if (m.sub) T(m.sub, cx, Math.round(ih * 0.36) + (m.s || 3) * 5 + 4, '#ffffff', 1, 'center');
    }
  }
  function chevron(x, y, dir) { PX.line(x, y - 3, x + 3 * dir, y); PX.line(x + 3 * dir, y, x, y + 3); }
  HUD.flash = function (text, col, s, sub, life) { HUD.msg = { text: text, col: col, s: s || 3, sub: sub, t: life || 1.4, life: life || 1.4 }; };

  /* ---------- combo ---------- */
  function drawCombo(P) {
    if (Game.combo < 2) return;
    var iw = GFX.iw, ih = GFX.ih, x = iw - 6, y = Math.round(ih * 0.2);
    var n = Game.combo, s = n >= 20 ? 4 : n >= 10 ? 3 : 2;
    var pop = Game.comboPop > 0 ? 1 : 0;
    var col = n >= 30 ? '#ff6af0' : n >= 15 ? C.yel : C.amb;
    T(String(n), x, y - pop * 2, col, s + pop, 'right');
    T('CHAIN', x, y + (s + pop) * 5 + 3, '#ffffff', 1, 'right');
    var w = 40, f = clamp(Game.comboT / P.stats.comboTime, 0, 1);
    PX.col('rgba(0,0,0,0.5)'); PX.fill(x - w, y + (s + pop) * 5 + 11, w, 3);
    PX.col(f < 0.3 && Cockpit.blink ? C.red : col); PX.fill(x - w, y + (s + pop) * 5 + 11, Math.round(w * f), 3);
    T('x' + Game.comboMul().toFixed(1), x, y + (s + pop) * 5 + 17, col, 1, 'right');
  }
  /* ---------- boss ---------- */
  function drawBossBar(b) {
    var iw = GFX.iw, w = Math.round(Math.min(iw * 0.5, 240)), x = Math.round(iw / 2 - w / 2), y = Math.round(GFX.ih * 0.085) + 32;
    T(b.name, x, y, C.red);
    T('PHASE ' + b.phase, x + w, y, C.amb, 1, 'right');
    PX.col('rgba(0,0,0,0.6)'); PX.fill(x - 1, y + 7, w + 2, 5);
    PX.col('#3a0a10'); PX.fill(x, y + 8, w, 3);
    PX.col(C.red); PX.fill(x, y + 8, Math.round(w * b.hpFrac()), 3);
  }
  /* ---------- chase view instruments ---------- */
  function drawChaseInstruments(P, W) {
    var iw = GFX.iw, ih = GFX.ih, S = P.stats;
    var x = 8, y = ih - 40;
    var touch = IN.touch && Game.opts.touchUi !== 2;
    if (touch) { y = Math.round(ih * 0.3); }
    PX.col('rgba(0,0,0,0.4)'); PX.fill(x - 3, y - 3, 74, 38);
    T(pad(Math.round(P.speed * 3.6), 3), x, y, P.stall ? C.red : HUD.col, 2); T('KM/H', x + 34, y + 5, HUD.dim);
    T(pad(Math.max(0, Math.round(P.alt)), 4), x, y + 13, HUD.col, 2); T('M', x + 44, y + 18, HUD.dim);
    var hf = clamp(P.hp / S.hpMax, 0, 1);
    PX.col('#300'); PX.fill(x, y + 27, 66, 3); PX.col(hf > 0.3 ? C.grn : C.red); PX.fill(x, y + 27, Math.round(66 * hf), 3);
    PX.col('#221'); PX.fill(x, y + 31, 66, 2); PX.col(P.boosting ? C.yel : C.amb); PX.fill(x, y + 31, Math.round(66 * P.boostE), 2);
    // radar
    var rs = Math.round(Math.min(ih * 0.26, 72));
    var rr = touch ? { x: Math.round(iw / 2 - rs / 2), y: ih - rs - 4, w: rs, h: rs } : { x: iw - rs - 6, y: ih - rs - 6, w: rs, h: rs };
    if (touch) rr = { x: iw - rs - 6, y: Math.round(ih * 0.3), w: rs, h: rs };
    HUD.c.globalAlpha = 0.9; Cockpit.drawRadar(HUD.c, rr, P, W, true); HUD.c.globalAlpha = 1;
    PX.use(HUD.c);
    T('MSL ' + P.mslAmmo, rr.x, rr.y - 8, P.mslAmmo ? HUD.col : C.red);
    if (S.laser) { PX.col('#2a1a30'); PX.fill(rr.x + 36, rr.y - 7, rr.w - 36, 3); PX.col(P.overheat ? C.red : '#ff5ad8'); PX.fill(rr.x + 36, rr.y - 7, Math.round((rr.w - 36) * (1 - P.heat)), 3); }
  }
  function drawCockpitExtras(P, top) {
    // compact HP + boost strip above the glare shield so it reads even when the panel is busy
    var iw = GFX.iw, S = P.stats, w = 60, x = Math.round(iw / 2 - w / 2), y = top - 6;
    var hf = clamp(P.hp / S.hpMax, 0, 1);
    PX.col('rgba(0,0,0,0.45)'); PX.fill(x - 1, y - 1, w + 2, 5);
    PX.col(hf > 0.3 ? HUD.dim : (Cockpit.blink ? C.red : '#5a1a1e')); PX.fill(x, y, Math.round(w * hf), 1);
    PX.col(P.boosting ? C.yel : '#a07a30'); PX.fill(x, y + 2, Math.round(w * P.boostE), 1);
  }
})();
