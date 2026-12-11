/* ============================================================
   open-sky mode: ring gates, missions, data chips, patrols
   ============================================================ */
var AREA_SONG = { sky: 'flight', city: 'flight', drive: 'flight', spring: 'flight', jungle: 'flight', desert: 'flight', cold: 'calm', mist: 'calm', night: 'calm', space: 'calm', neon: 'combat', fire: 'combat', storm: 'combat' };
var MDEF = [
  [['race', '環礁スラローム', 'ATOLL SLALOM', '島々の間を縫うリングコース。水面ぎりぎりでタイムを削れ。'], ['land', '空母着艦', 'CARRIER TRAP', '揺れる甲板へ着艦せよ。ワイヤーに掛けて停止。'], ['strike', '砲台制圧', 'ISLAND STRIKE', '島に築かれた対空砲台をすべて破壊せよ。']],
  [['race', 'ビル群すり抜け', 'SKYLINE RUSH', 'ビル群の大通りを超低空ですり抜けるレース。'], ['intercept', '爆撃機迎撃', 'CITY DEFENSE', '都市へ迫る爆撃機編隊を全機撃墜せよ。'], ['ace', '夕陽の決闘', 'SUNSET DUEL', '赤い機体のエースが待つ。'], ],
  [['race', '渓谷チェイス', 'CANYON CHASE', '凍った川筋に沿って狭い谷を抜けろ。'], ['land', '雪原の短距離着陸', 'SHORT FIELD', '台地の短い滑走路に降りて止まれ。'], ['strike', '雪中の砲台', 'FROST BATTERY', '谷に潜む砲台を叩け。']],
  [['race', 'ネオン周回', 'GRID CIRCUIT', '光の塔を縫う周回コース。'], ['swarm', 'データの群れ', 'SWARM PROTOCOL', '無限に湧くドローンから生き残れ。'], ['tunnel', '電脳要塞突破', 'FIREWALL RUN', '浮遊要塞のトンネルを抜け、最奥のコアを破壊せよ。']],
  [['airship', '巨大飛行船', 'LEVIATHAN', '雲上を進む巨大飛行船。エンジンを落としてコアを破壊せよ。'], ['collect', '浮島の宝', 'SKY TREASURE', '空に散らばった光を集めろ。'], ['land', '天空着陸', 'CITADEL PAD', '雲海に浮かぶ発着台へ着陸せよ。']],
  [['strike', '火口砲台', 'CRATER GUNS', '火口の縁に並ぶ砲台を破壊せよ。'], ['race', '溶岩ダイブ', 'MAGMA DIVE', '火口の中へ飛び込むリングコース。'], ['battleship', '鉄の戦艦', 'IRONCLAD', '噴煙の中から空中戦艦が現れた。']],
  [['lowalt', '砂丘の侵入', 'DUNE RUNNER', 'レーダー網の下を超低空で潜り抜けろ。'], ['strike', '遺跡の陣地', 'RUIN STRIKE', 'ピラミッド周辺の陣地を叩け。'], ['collect', '砂上の光', 'MIRAGE HUNT', '陽炎の中に浮かぶ光を集めろ。']],
  [['race', '翡翠の川下り', 'RIVER RUN', '滝の流れる川筋を全速で下れ。'], ['collect', '滝つぼの光', 'FALLS HUNT', '谷底に散らばる光を集めろ。'], ['ace', '翡翠のエース', 'JADE ACE', '谷を知り尽くしたエースとの一騎打ち。']],
  [['intercept', '極夜の迎撃', 'POLAR INTERCEPT', 'オーロラの下を進む爆撃機を阻止せよ。'], ['land', '氷原着陸', 'ICE FIELD', '凍った滑走路に降りて止まれ。'], ['swarm', '氷の群れ', 'ICE SWARM', '襲い来るドローン群を退けろ。']],
  [['land', '暴風雨の緊急着陸', 'STORM LANDING', '被弾した機体で、嵐に揺れる空母へ降りろ。'], ['battleship', '嵐の戦艦', 'STORM IRONCLAD', '雷雲の中を進む空中戦艦を沈めろ。'], ['intercept', '嵐の迎撃', 'STORM WALL', '嵐に紛れて迫る爆撃機を撃墜せよ。']],
  [['race', '桜並木', 'BLOSSOM RUN', '桜の谷を抜ける花道コース。'], ['collect', '花びらの光', 'PETAL HUNT', '花吹雪の中の光を集めろ。'], ['ace', '桜の剣士', 'SAKURA ACE', '桜色の機体のエースが舞う。']],
  [['race', '石柱スラローム', 'PILLAR SLALOM', '霧の石柱の間を縫って飛べ。'], ['tunnel', '霧の要塞', 'MIST FORTRESS', '霧に浮かぶ要塞のトンネルを突破せよ。'], ['strike', '柱上の砲台', 'PILLAR GUNS', '石柱の頂に据えられた砲台を叩け。']],
  [['race', '港町周回', 'HARBOR LOOP', '夜の港町の大通りを周回せよ。'], ['land', '夜間着艦', 'NIGHT TRAP', '月明かりだけを頼りに空母へ降りろ。'], ['airship', '月夜の飛行船', 'MOON LEVIATHAN', '月を背に飛行船が港へ迫る。']],
  [['lowalt', '峡谷侵入', 'MESA RUNNER', '赤い谷底をレーダーに捕まらず抜けろ。'], ['strike', 'メサの砲台', 'MESA BATTERY', '台地の上の砲台を破壊せよ。'], ['race', '赤岩レース', 'RED ROCK RACE', 'メサの間を抜けるリングコース。']],
  [['collect', '浮島巡り', 'ISLE HOP', '浮島の間に浮かぶ光を集めろ。'], ['swarm', '夕焼けの群れ', 'DUSK SWARM', '空を埋めるドローンを退けろ。'], ['airship', '浮島の飛行船', 'DRIFT LEVIATHAN', '浮島を巡る巨大飛行船を落とせ。']],
  [['lowalt', '霧中侵入', 'FOG RUNNER', '霧の湿原をレーダーの下で抜けろ。'], ['intercept', '霧の迎撃', 'FOG INTERCEPT', '霧の向こうから爆撃機が来る。'], ['land', '計器着陸', 'BLIND LANDING', '霧の中、計器を頼りに滑走路へ降りろ。']],
  [['tunnel', '要塞トンネル', 'BASTION TUNNEL', '空中要塞のトンネルを突破し、コアを破壊せよ。'], ['strike', '要塞砲撃', 'BASTION STRIKE', '要塞の砲台を一掃せよ。'], ['battleship', '要塞の旗艦', 'FLAGSHIP', '要塞を守る旗艦を撃沈せよ。']],
  [['race', '珊瑚の水面', 'CORAL SKIM', '浅瀬の水面をかすめて飛ぶリングコース。'], ['land', '珊瑚の空母', 'CORAL TRAP', '浅瀬の空母へ着艦せよ。'], ['swarm', '珊瑚の群れ', 'CORAL SWARM', '海上のドローン群を退けろ。']],
  [['lowalt', '麦畑の侵入', 'FIELD RUNNER', '麦の穂をかすめて飛べ。上がれば見つかる。'], ['race', '風車レース', 'WINDMILL RACE', '風車の間を抜けるコース。'], ['intercept', '収穫祭の迎撃', 'HARVEST DEFENSE', '畑を狙う爆撃機を全機撃墜せよ。']],
  [['tunnel', '星門突破', 'GATE BREACH', '星界の要塞トンネルを抜けろ。'], ['ace', '最後のエース', 'FINAL ACE', '星の海で待つ最強のエース。'], ['battleship', '星界戦艦', 'STAR IRONCLAD', '門を守る空中戦艦を沈めろ。']]
];
var TYPE_TAG = { race: 'RACE', land: 'LANDING', strike: 'STRIKE', intercept: 'INTERCEPT', ace: 'ACE', swarm: 'SURVIVAL', tunnel: 'TUNNEL', airship: 'BOSS', battleship: 'BOSS', collect: 'COLLECT', lowalt: 'LOW ALT' };

/* ---------- shared meshes ---------- */
var RINGGEO = {};
function ringGeo(r, col, seg) {
  var key = r + '_' + col + '_' + (seg || 16);
  if (RINGGEO[key]) return RINGGEO[key];
  var m = new MB(400), n = seg || 16, t = Math.max(1.2, r * 0.09);
  for (var i = 0; i < n; i++) { var a = i / n * TAU; m.push().rot(0, 0, a).tr(0, r, 0).box(r * TAU / n * 1.02, t, t * 1.3, i % 2 ? col : shadeHex(col, 0.75), { em: 1 }).pop(); }
  return (RINGGEO[key] = m.build());
}
var CHIPGEO = null;
function chipGeo() {
  if (CHIPGEO) return CHIPGEO;
  var m = new MB(401); m.uvs = 0.5;
  m.push().tr(0, 2.2, 0).cyl(3, 0, 4.4, 4, 0x5ef0ff, { em: 1, caps: false }).pop();
  m.push().tr(0, -2.2, 0).cyl(0, 3, 4.4, 4, 0x2aa8d8, { em: 1, caps: false }).pop();
  return (CHIPGEO = m.build());
}
var EMIS_MAT = null;
function emisMat() { return EMIS_MAT || (EMIS_MAT = litMat({ detAmt: 0 })); }

/* clearance helper: lift a point until it is free of terrain and colliders */
function liftClear(W, x, y, z, r, agl) {
  var g = W.surfaceAt(x, z); if (W.seaY !== undefined) g = Math.max(g, W.seaY);
  y = Math.max(y, g + agl);
  for (var i = 0; i < 40 && W.collide(x, y, z, r); i++) y += 12;
  return y;
}
function inLimit(W, x, z, k) { return Math.hypot(x, z) < W.limit * (k || 0.85); }

/* ---------- course builders ---------- */
/* no gap between rings longer than maxGap: long legs get extra rings that hug the terrain */
function densify(W, pts, maxGap, agl) {
  if (pts.length < 2) return pts;
  var out = [pts[0]];
  for (var i = 1; i < pts.length; i++) {
    var a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.ceil(d / maxGap);
    for (var k = 1; k < n; k++) {
      var t = k / n, x = lerp(a[0], b[0], t), z = lerp(a[2], b[2], t);
      out.push([x, liftClear(W, x, Math.min(lerp(a[1], b[1], t), W.surfaceAt(x, z) + agl * 3), z, 14, agl), z]);
    }
    out.push(b);
  }
  return out;
}
function courseFor(W, kind, rng) {
  var c = courseRaw(W, kind, rng);
  c.pts = densify(W, c.pts, 520, c.low ? 18 : 40).slice(0, 26);
  return c;
}
function courseRaw(W, kind, rng) {
  var A = W.A, pts = [], i;
  var low = 26;
  if ((A.type === 'city' || A.type === 'harbor' || A.type === 'grid') && W.paths.cityLoop) {
    var R = W.paths.cityLoop.r, step = A.type === 'harbor' ? 160 : 240;
    var corners = [[R, R], [R, -R], [-R, -R], [-R, R]], start = rng.int(0, 3), dir = rng() < 0.5 ? 1 : -1;
    for (var c = 0; c < 4; c++) {
      var a = corners[(start + c * dir + 8) % 4], b = corners[(start + (c + 1) * dir + 8) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (var s = 0; s < L - 1; s += step) { var t = s / L; pts.push([lerp(a[0], b[0], t), 0, lerp(a[1], b[1], t)]); }
    }
    pts.push(pts[0].slice());
    pts.forEach(function (p) { p[1] = W.groundAt(p[0], p[2]) + (A.type === 'grid' ? 34 : 28); });
    return { pts: pts, r: 15, low: true };
  }
  if (W.paths.river && (A.type === 'canyon' || A.type === 'valley')) {
    var rv = W.paths.river.filter(function (p) { return inLimit(W, p[0], p[1], 0.88); });
    var st = rng() < 0.5 ? 0 : 1; if (st) rv = rv.slice().reverse();
    for (i = 0; i < rv.length; i += 2) { var x = rv[i][0], z = rv[i][1]; pts.push([x, liftClear(W, x, 0, z, 14, low), z]); }
    pts = pts.slice(0, 18);
    return { pts: pts, r: 18, low: true };
  }
  if (A.type === 'pillars' && W.pillars) {
    var pl = W.pillars.filter(function (p) { return inLimit(W, p.x, p.z, 0.8); });
    var cur = pl[rng.int(0, pl.length - 1)], used = [cur];
    for (i = 0; i < 13; i++) {
      var best = null, bd = 1e9;
      pl.forEach(function (p) { if (used.indexOf(p) >= 0) return; var d = Math.hypot(p.x - cur.x, p.z - cur.z); if (d > 180 && d < bd) { bd = d; best = p; } });
      if (!best) break;
      var mx = (cur.x + best.x) / 2, mz = (cur.z + best.z) / 2;
      pts.push([mx, liftClear(W, mx, 0, mz, 16, 50), mz]);
      used.push(best); cur = best;
    }
    return { pts: pts, r: 18, low: false };
  }
  if (A.type === 'volcano') {
    var a0 = rng() * TAU;
    for (i = 0; i < 9; i++) { var aa = a0 + i / 9 * TAU * 0.75, rr = 1500 - i * 40; var px = Math.cos(aa) * rr, pz = Math.sin(aa) * rr; pts.push([px, liftClear(W, px, 0, pz, 16, 40), pz]); }
    for (i = 0; i < 5; i++) { var ab = a0 + TAU * 0.78 + i * 0.5, r2 = 300 - i * 40; var qx = Math.cos(ab) * r2, qz = Math.sin(ab) * r2; pts.push([qx, 640 + i * 6, qz]); }
    var ex = Math.cos(a0 + TAU * 0.78 + 2.6) * 900, ez = Math.sin(a0 + TAU * 0.78 + 2.6) * 900; pts.push([ex, liftClear(W, ex, 0, ez, 16, 60), ez]);
    return { pts: pts, r: 18, low: false };
  }
  if (W.isl && !W.noGround) {
    var isl = W.isl.filter(function (o) { return inLimit(W, o.x, o.z, 0.82); });
    isl.sort(function (a, b) { return Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x); });
    isl.forEach(function (o, k) {
      var side = k % 2 ? 1 : -1, ang = Math.atan2(o.z, o.x) + PI / 2;
      var px = o.x + Math.cos(ang) * (o.r + 60) * side, pz = o.z + Math.sin(ang) * (o.r + 60) * side;
      pts.push([px, liftClear(W, px, 0, pz, 16, A.shallow ? 12 : 18), pz]);
    });
    if (pts.length > 2) pts.push(pts[0].slice());
    return { pts: pts.slice(0, 16), r: 18, low: true };
  }
  // generic: a wobbly loop hugging the terrain
  var n = 14, rad = rng.range(1500, 2100), b0 = rng() * TAU, dr = rng() < 0.5 ? 1 : -1;
  for (i = 0; i <= n; i++) {
    var an = b0 + dr * i / n * TAU, rd = rad * (1 + Math.sin(i * 1.7) * 0.25);
    var gx = Math.cos(an) * rd, gz = Math.sin(an) * rd;
    pts.push([gx, liftClear(W, gx, 0, gz, 16, W.noGround ? 160 : 34), gz]);
  }
  return { pts: pts, r: 18, low: !W.noGround };
}
function pathLen(pts) { var L = 0; for (var i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]); return L; }

/* ---------- ring course runtime ---------- */
function RingCourse(pts, r, col) {
  this.rings = []; this.idx = 0; this.group = new THREE.Group(); GFX.scene.add(this.group);
  for (var i = 0; i < pts.length; i++) {
    var p = new V3(pts[i][0], pts[i][1], pts[i][2]);
    var nx = pts[Math.min(i + 1, pts.length - 1)], pv = pts[Math.max(i - 1, 0)];
    var dir = new V3(nx[0] - pv[0], nx[1] - pv[1], nx[2] - pv[2]); if (dir.lengthSq() < 1) dir.set(0, 0, -1); dir.normalize();
    var mesh = new THREE.Mesh(ringGeo(r, i === pts.length - 1 ? 0xff5ad8 : col || 0x5ef0ff), emisMat());
    mesh.position.copy(p); mesh.lookAt(_v1.copy(p).add(dir));
    this.group.add(mesh);
    this.rings.push({ pos: p, dir: dir, r: r, mesh: mesh, done: false });
  }
  this.update(0);
}
RingCourse.prototype.update = function (t) {
  for (var i = 0; i < this.rings.length; i++) {
    var g = this.rings[i], m = g.mesh;
    m.visible = !g.done && i < this.idx + 4;
    var nx = i === this.idx;
    var s = nx ? 1 + Math.sin(t * 8) * 0.05 : 0.85;
    m.scale.setScalar(s);
  }
};
/* returns true when the current ring was crossed this step */
RingCourse.prototype.check = function (a, b) {
  var g = this.rings[this.idx]; if (!g) return false;
  var da = _v1.copy(a).sub(g.pos).dot(g.dir), db = _v2.copy(b).sub(g.pos).dot(g.dir);
  if ((da <= 0 && db > 0) || (da >= 0 && db < 0)) {
    var t = da / (da - db);
    _v3.copy(a).lerp(b, t).sub(g.pos);
    this.lastOff = _v3.length() / g.r;
    if (this.lastOff < 1.25) { g.done = true; this.idx++; return true; }
  }
  return false;
};
RingCourse.prototype.markers = function () {
  var out = [];
  for (var i = this.idx; i < Math.min(this.rings.length, this.idx + 3); i++) out.push({ pos: this.rings[i].pos, kind: 'ring', next: i === this.idx, col: i === this.idx ? '#5ef0ff' : '#2f7088' });
  return out;
};
RingCourse.prototype.dispose = function () { GFX.scene.remove(this.group); };

/* ============================================================
   missions
   ============================================================ */
function Mission(fm, idx) {
  var d = MDEF[fm.area][idx];
  this.fm = fm; this.idx = idx; this.type = d[0]; this.name = d[1]; this.en = d[2]; this.desc = d[3];
  this.t = 0; this.state = 'run'; this.score0 = 0; this.objs = []; this.extra = [];
  this.rng = RNG(fm.W.A.seed * 31 + idx * 7);
}
Mission.prototype.begin = function (pose) {
  var W = this.fm.W, M = this, P = PL;
  this.pose = pose; this.t = 0; this.state = 'run'; this.hits = 0; this.hp0 = P.hp; this.kills0 = Game.kills;
  GFX.flash = 0.7; GFX.flashCol.setRGB(1, 1, 1);
  Game.mission = this; Game.markers = []; this.score0 = Game.score;
  CB.clear(); this.fm.clearPatrols();
  Game.combo = 0;
  var tag = TYPE_TAG[this.type];
  Game.banner(this.name, this.desc, tag);
  AU.sfx('go');
  var song = 'combat';
  switch (this.type) {
    case 'race': {
      var c = courseFor(W, 'race', this.rng);
      this.course = new RingCourse(c.pts, c.r);
      this.par = pathLen(c.pts) / 150; this.limit = this.par * 1.6 + 10;
      Game.objective('リングを順番に通過せよ  ' + c.pts.length + ' RINGS');
      this.placeBefore(c.pts);
      song = 'flight';
      break;
    }
    case 'collect': {
      var n = 12, pts = [];
      for (var i = 0; i < 400 && pts.length < n; i++) {
        var a = this.rng() * TAU, d = this.rng.range(500, W.limit * 0.75), x = Math.cos(a) * d, z = Math.sin(a) * d;
        var low = this.rng() < 0.6, y = liftClear(W, x, 0, z, 10, low ? 22 : this.rng.range(120, 420));
        if (pts.some(function (p) { return Math.hypot(p[0] - x, p[2] - z) < 400; })) continue;
        pts.push([x, y, z]);
      }
      this.items = pts.map(function (p) { var m = new THREE.Mesh(chipGeo(), emisMat()); m.position.set(p[0], p[1], p[2]); m.scale.setScalar(2.2); GFX.scene.add(m); M.extra.push(m); return { pos: m.position, mesh: m, got: false }; });
      this.par = 75; this.limit = 120;
      Game.objective('光を集めろ  0 / ' + n);
      song = 'flight';
      break;
    }
    case 'lowalt': {
      var cr = courseFor(W, 'low', this.rng), cp = [];
      for (var k = 0; k < cr.pts.length; k += 2) cp.push(cr.pts[k]);
      cp.forEach(function (p) { p[1] = liftClear(W, p[0], 0, p[2], 24, 18); });
      this.course = new RingCourse(cp, 30, 0x7dff8a);
      this.radar = 0; this.par = pathLen(cp) / 150; this.limit = this.par * 1.8 + 15;
      this.ceiling = 45;
      Game.objective('高度45m以下を維持してチェックポイントを通過');
      this.placeBefore(cp);
      song = 'flight';
      break;
    }
    case 'strike': {
      var ctr = this.zone(1300), cnt = 9;
      for (var j = 0; j < 40 && this.objs.length < cnt; j++) {
        var tx = ctr.x + this.rng.range(-420, 420), tz = ctr.z + this.rng.range(-420, 420);
        if (!inLimit(W, tx, tz)) continue;
        var gy = Math.max(W.surfaceAt(tx, tz), W.topAt(tx, tz));
        if (W.fluidAt(tx, tz) > W.groundAt(tx, tz) && W.topAt(tx, tz) < W.fluidAt(tx, tz)) continue;
        if (W.noGround) { var il = W.isl && W.isl[j % W.isl.length]; if (!il) continue; tx = il.x + this.rng.range(-il.r * 0.5, il.r * 0.5); tz = il.z + this.rng.range(-il.r * 0.5, il.r * 0.5); gy = Math.max(W.surfaceAt(tx, tz), W.topAt(tx, tz)); if (gy < -500) continue; }
        var type = this.objs.length % 3 === 0 ? 'turret' : this.objs.length % 3 === 1 ? 'target' : 'tank';
        var e = CB.spawn(type, new V3(tx, gy + (type === 'turret' ? 1 : 5), tz), { tag: 'm' });
        e.mark = true; this.objs.push(e);
      }
      this.limit = 180; this.par = 80;
      Game.objective('地上目標を全て破壊せよ  0 / ' + this.objs.length);
      break;
    }
    case 'intercept': {
      this.wave = 0; this.waves = 3; this.base = W.bases[0] || { x: 0, z: 0, y: 0 };
      this.spawnBombers();
      this.limit = 300; this.par = 150;
      Game.objective('爆撃機を基地に近づけるな');
      break;
    }
    case 'ace': {
      var cnt2 = this.fm.area >= 10 ? 2 : 1;
      for (var q = 0; q < cnt2; q++) { var e2 = CB.spawn('ace', this.around(1400, 200), { tag: 'm', hpMul: 1 + this.fm.area * 0.05 }); e2.mark = true; this.objs.push(e2); }
      for (q = 0; q < 4; q++) CB.spawn('fighter', this.around(1600, 150), { tag: 'm' });
      this.limit = 0; this.par = 90;
      Game.objective('エースを撃墜せよ');
      Game.radio('ACE', ['いい腕だな。だが空は俺のものだ', '見せてもらおうか、その機体の性能を', 'この空域から生きて帰れると思うな'][this.fm.area % 3]);
      break;
    }
    case 'swarm': {
      this.limit = 75; this.par = 75; this.spawnT = 0;
      Game.objective('75秒間生き残れ');
      break;
    }
    case 'airship':
    case 'battleship': {
      var cc = this.zone(900);
      var b = CB.spawnBoss(this.type, new V3(cc.x, 0, cc.z).setY(Math.max(420, liftClear(W, cc.x, 0, cc.z, 60, 260))), { R: 700, hpMul: 1 + this.fm.area * 0.04, dir: this.rng() < 0.5 ? 1 : -1 });
      Game.bossHull = function (p, r) { return CB.boss ? CB.boss.hullHit(p, r) : null; };
      this.boss = b;
      for (var f = 0; f < 3; f++) CB.spawn(this.type === 'airship' ? 'drone' : 'fighter', this.around(1200, 200), { tag: 'm' });
      this.limit = 0; this.par = 150;
      Game.objective(this.type === 'airship' ? 'エンジンを全て破壊し、露出したコアを叩け' : '砲台を減らしてハッチを開け、3つのコアを破壊せよ');
      song = 'boss';
      break;
    }
    case 'tunnel': {
      this.buildFortress(pose);
      this.limit = 120; this.par = 45;
      Game.objective('トンネルを抜けて最奥のコアを破壊せよ');
      break;
    }
    case 'land': {
      var bs = W.bases[0];
      this.base = bs; Game.landBase = bs;
      var back = bs.len / 2 + 2600, s2 = Math.sin(bs.hd), c2 = Math.cos(bs.hd);
      var lx = bs.x + s2 * back, lz = bs.z + c2 * back;
      var ly = Math.max(bs.y + back * Math.tan(4.5 * DEG), W.surfaceAt(lx, lz) + 140);
      Game.respawn(new V3(lx, ly, lz), bs.hd, -0.04, PL.stats);
      PL.speed = 105; PL.hp = PL.stats.hpMax * (W.A.weather === 'storm' ? 0.35 : 0.6);
      if (W.A.weather === 'storm') { Cockpit.crack(20); Cockpit.crack(12); }
      this.limit = 160; this.par = 60;
      Game.objective('ギアを下ろし(G)、速度を落として着陸、停止せよ');
      Game.radio('TOWER', W.A.weather === 'storm' ? '横風が強い。機首を風上へ、慌てずに降りてこい' : bs.t === 'carrier' ? 'フックを下ろせ。甲板後部のワイヤーを狙え' : '滑走路は短い。接地したらすぐにブレーキだ', 5);
      song = 'calm';
      break;
    }
  }
  AU.music(song);
  Game.timerShow = function () {
    if (M.limit) { var left = M.limit - M.t; return { text: fmtTime(left), col: left < 10 && Cockpit.blink ? '#ff4d5a' : '#ffffff', label: 'TIME LEFT' }; }
    return { text: fmtTime(M.t), label: 'TIME' };
  };
};
Mission.prototype.zone = function (dist) {
  var W = this.fm.W, a = this.rng() * TAU;
  for (var i = 0; i < 30; i++) {
    var x = PL.pos.x + Math.cos(a) * dist, z = PL.pos.z + Math.sin(a) * dist;
    if (inLimit(W, x, z, 0.75)) return { x: x, z: z };
    a += 0.6;
  }
  return { x: 0, z: 0 };
};
Mission.prototype.around = function (dist, dy) {
  var W = this.fm.W, a = this.rng() * TAU, x = PL.pos.x + Math.cos(a) * dist, z = PL.pos.z + Math.sin(a) * dist;
  if (!inLimit(W, x, z, 0.9)) { x *= 0.5; z *= 0.5; }
  return new V3(x, liftClear(W, x, PL.pos.y + rnd(-dy, dy), z, 30, 120), z);
};
Mission.prototype.placeBefore = function (pts) {
  var p0 = pts[0], p1 = pts[1] || pts[0];
  var d = new V3(p1[0] - p0[0], 0, p1[2] - p0[2]); if (d.lengthSq() < 1) d.set(0, 0, -1); d.normalize();
  var st = new V3(p0[0] - d.x * 260, 0, p0[2] - d.z * 260); st.y = liftClear(this.fm.W, st.x, p0[1], st.z, 10, 20);
  Game.respawn(st, Math.atan2(-d.x, -d.z), 0, PL.stats);
};
Mission.prototype.spawnBombers = function () {
  var W = this.fm.W, b = this.base, a = this.rng() * TAU, n = 3 + this.wave;
  for (var i = 0; i < n; i++) {
    var ang = a + (i - n / 2) * 0.08, d = 3400 + i * 60;
    var x = b.x + Math.cos(ang) * d, z = b.z + Math.sin(ang) * d;
    if (!inLimit(W, x, z, 1.05)) { x = Math.cos(ang) * W.limit * 0.95; z = Math.sin(ang) * W.limit * 0.95; }
    var e = CB.spawn('bomber', new V3(x, liftClear(W, x, 420, z, 40, 260), z), { tag: 'm', wp: new V3(b.x, 300, b.z), dir: new V3(b.x - x, 0, b.z - z).normalize() });
    e.mark = true; this.objs.push(e);
  }
  for (i = 0; i < 2 + this.wave; i++) CB.spawn('fighter', new V3(b.x + Math.cos(a) * 3000 + rnd(-200, 200), 500, b.z + Math.sin(a) * 3000 + rnd(-200, 200)), { tag: 'm' });
  Game.radio('AWACS', '爆撃機編隊、方位' + pad(Math.round(((Math.atan2(Math.cos(a), -Math.sin(a)) / DEG) + 360) % 360), 3) + 'から接近中！ WAVE ' + (this.wave + 1) + '/' + this.waves);
};
Mission.prototype.buildFortress = function (pose) {
  var W = this.fm.W, M = this;
  // place ahead of the player, tunnel axis along world Z (or -Z)
  var dz = PL.fwd.z < 0 ? -1 : 1;
  var L = 760, HW = 30, HH = 22, wall = 10;
  var z0 = PL.pos.z + dz * 700, x0 = clamp(PL.pos.x, -W.limit * 0.7, W.limit * 0.7);
  var ymin = -1e4;
  for (var s = 0; s <= L; s += 60) ymin = Math.max(ymin, W.surfaceAt(x0, z0 + dz * s), W.surfaceAt(x0 - 80, z0 + dz * s), W.surfaceAt(x0 + 80, z0 + dz * s));
  var y0 = Math.max(ymin + 260, PL.pos.y, W.noGround ? 300 : 0);
  this.fort = { x: x0, y: y0, z0: z0, dz: dz, L: L };
  var m = new MB(410); m.uvs = 0.05;
  var hull = 0x5a606a, dark = 0x3a3e46, lite = 0x5ef0ff;
  var zc = z0 + dz * L / 2;
  var cl = [];
  function box2(cx, cy, cz, w, h, d, col, o) { m.push().tr(cx, cy, cz).box(w, h, d, col, o).pop(); cl.push(W.addBox(cx - w / 2, cy - h / 2, cz - d / 2, cx + w / 2, cy + h / 2, cz + d / 2, 'fort')); }
  // shell
  box2(x0, y0 - HH - wall / 2, zc, HW * 2 + wall * 2, wall, L, hull, { bottom: dark });
  box2(x0, y0 + HH + wall / 2, zc, HW * 2 + wall * 2, wall, L, hull);
  box2(x0 - HW - wall / 2, y0, zc, wall, HH * 2, L, hull);
  box2(x0 + HW + wall / 2, y0, zc, wall, HH * 2, L, hull);
  // outer armour and towers
  m.push().tr(x0, y0 + HH + wall + 14, zc).box(HW * 1.6, 28, L * 0.8, dark, { tx: 0.7 }).pop();
  m.push().tr(x0, y0 - HH - wall - 30, zc).box(HW * 1.4, 60, L * 0.7, dark, { tx: 1.3, tz: 1.1 }).pop();
  cl.push(W.addBox(x0 - HW * 0.8, y0 + HH + wall, zc - L * 0.4, x0 + HW * 0.8, y0 + HH + wall + 28, zc + L * 0.4, 'fort'));
  cl.push(W.addBox(x0 - HW * 0.7, y0 - HH - wall - 60, zc - L * 0.35, x0 + HW * 0.7, y0 - HH - wall, zc + L * 0.35, 'fort'));
  // light strips inside
  for (var k = 0; k < L; k += 40) { [-1, 1].forEach(function (sd) { m.push().tr(x0 + sd * (HW - 0.3), y0 - HH + 3, z0 + dz * k).box(0.6, 1.2, 14, lite, { em: 1 }).pop(); }); m.push().tr(x0, y0 + HH - 0.4, z0 + dz * k).box(10, 0.6, 3, 0xffb13b, { em: 1 }).pop(); }
  // obstacles: alternating beams
  var obs = [];
  for (var q = 1; q < 7; q++) {
    var oz = z0 + dz * q * L / 7, kind = q % 3;
    if (kind === 0) box2(x0 + (q % 2 ? -HW * 0.45 : HW * 0.45), y0, oz, HW, HH * 2, 6, 0x8a2f2a);
    else if (kind === 1) box2(x0, y0 + (q % 2 ? HH * 0.45 : -HH * 0.45), oz, HW * 2, HH, 6, 0x8a2f2a);
    else { box2(x0 - HW * 0.6, y0, oz, HW * 0.8, HH * 2, 6, 0x8a2f2a); box2(x0 + HW * 0.6, y0, oz, HW * 0.8, HH * 2, 6, 0x8a2f2a); }
    obs.push(oz);
  }
  this.fortMesh = new THREE.Mesh(m.build(), litMat({ detAmt: 0.4 }));
  GFX.scene.add(this.fortMesh); this.extra.push(this.fortMesh);
  this.fortCl = cl;
  // rings through the gaps
  var rp = [[x0, y0, z0 - dz * 40]];
  for (q = 1; q < 7; q++) {
    var kd = q % 3, rz = z0 + dz * (q * L / 7 - 40);
    var rx = kd === 0 ? x0 + (q % 2 ? HW * 0.5 : -HW * 0.5) : x0, ry = kd === 1 ? y0 + (q % 2 ? -HH * 0.5 : HH * 0.5) : y0;
    rp.push([rx, ry, rz]);
  }
  rp.push([x0, y0, z0 + dz * (L - 30)]);
  this.course = new RingCourse(rp, 9, 0xffb13b);
  // core at the far end, exit beyond
  var core = CB.spawn('target', new V3(x0, y0, z0 + dz * (L + 60)), { tag: 'm' });
  core.r = 14; core.hp = core.hpMax = 260; core.score = 3000; core.cr = 200; core.mark = true; core.big = 2.6;
  core.body.geometry = GEO.bshipCore; core.mesh.scale.setScalar(1.6);
  this.objs.push(core);
  // guns on top
  for (q = 0; q < 4; q++) { var t = CB.spawn('turret', new V3(x0 + (q % 2 ? 18 : -18), y0 + HH + wall + 28, z0 + dz * (120 + q * 160)), { tag: 'm' }); }
  Game.respawn(new V3(x0, y0, z0 - dz * 360), dz < 0 ? 0 : PI, 0, PL.stats);
  PL.speed = 120;
};
Mission.prototype.update = function (dt) {
  if (this.state !== 'run') return;
  var P = PL, W = this.fm.W, M = this;
  this.t += dt;
  if (this.limit && this.t > this.limit) { this.fail('TIME UP'); return; }
  if (this.course) {
    this.course.update(this.t);
    if (this.course.check(P.prevPos, P.pos)) {
      AU.sfx('ring'); var perf = JU.ringPass(this.course.lastOff);
      Game.addScore(perf ? 500 : 200, P.pos, perf ? '#ffffff' : '#5ef0ff');
      if (this.type === 'race') Game.addCredits(6);
      if (this.course.idx >= this.course.rings.length && (this.type === 'race' || this.type === 'lowalt')) { this.win(); return; }
    }
    Game.markers = this.course.markers();
  } else Game.markers = [];
  switch (this.type) {
    case 'race':
      if (this.t > 1.2 && this.course.idx < this.course.rings.length) {
        var g = this.course.rings[this.course.idx], gp = this.course.rings[Math.max(0, this.course.idx - 1)];
        var lim = Math.max(1200, g.pos.distanceTo(gp.pos) + 700);
        if (g.pos.distanceTo(P.pos) > lim) {
          if (!this.outT) HUD.flash('RETURN TO COURSE', '#ff4d5a', 2, 'コースに戻れ', 1.6);
          this.outT = (this.outT || 0) + dt;
          if (this.outT > 5) { this.fail('COURSE OUT'); return; }
        } else this.outT = 0;
      }
      break;
    case 'lowalt':
      if (P.agl > this.ceiling) this.radar = Math.min(1, this.radar + dt * 0.45); else this.radar = Math.max(0, this.radar - dt * 0.25);
      if (this.radar >= 1) { this.fail('DETECTED'); return; }
      break;
    case 'collect':
      var got = 0;
      this.items.forEach(function (it) {
        if (it.got) { got++; return; }
        it.mesh.rotation.y += dt * 2; it.mesh.position.y += Math.sin(M.t * 3 + it.pos.x) * 0.05;
        if (it.pos.distanceTo(P.pos) < 18) { it.got = true; it.mesh.visible = false; got++; AU.sfx('chip'); Game.addScore(300, it.pos, '#5ef0ff'); FX.spawn(it.pos.x, it.pos.y, it.pos.z, 0, 0, 0, 8, 40, 0.4, SPR.RING, 1, 0.4, 1, 1, 1, { rot: 0 }); }
      });
      Game.markers = this.items.filter(function (it) { return !it.got; }).map(function (it) { return { pos: it.pos, kind: 'chip', col: '#5ef0ff', arrow: true }; });
      Game.objective('光を集めろ  ' + got + ' / ' + this.items.length);
      if (got >= this.items.length) this.win();
      break;
    case 'strike':
    case 'ace':
      var left = this.objs.filter(function (e) { return e.alive; }).length;
      Game.markers = this.objs.filter(function (e) { return e.alive; }).map(function (e) { return { pos: e.pos, kind: 'target', col: '#ff4d5a', arrow: true }; });
      if (this.type === 'strike') Game.objective('地上目標を全て破壊せよ  ' + (this.objs.length - left) + ' / ' + this.objs.length);
      if (!left) this.win();
      break;
    case 'intercept':
      var alive = this.objs.filter(function (e) { return e.alive; });
      for (var i = 0; i < alive.length; i++) if (Math.hypot(alive[i].pos.x - this.base.x, alive[i].pos.z - this.base.z) < 450) { this.fail('BASE HIT'); return; }
      Game.markers = alive.map(function (e) { return { pos: e.pos, kind: 'target', col: '#ff4d5a', arrow: true }; });
      if (!alive.length) {
        this.wave++;
        if (this.wave >= this.waves) { this.win(); return; }
        this.objs = []; this.spawnBombers();
      }
      Game.objective('爆撃機を基地に近づけるな  WAVE ' + Math.min(this.waves, this.wave + 1) + '/' + this.waves);
      break;
    case 'swarm':
      this.spawnT -= dt;
      var cnt = CB.enemies.filter(function (e) { return e.alive && e.type === 'drone'; }).length;
      if (this.spawnT <= 0 && cnt < 16 + Math.floor(this.t / 10)) {
        this.spawnT = Math.max(0.5, 2.2 - this.t * 0.02);
        for (var k = 0; k < 3; k++) CB.spawn('drone', this.around(900, 200), { tag: 'm', spdMul: 1 + this.t * 0.004 });
      }
      if ((this.t > 30 && !this.g1) || (this.t > 55 && !this.g2)) { if (this.t > 55) this.g2 = 1; else this.g1 = 1; CB.spawn('gunship', this.around(700, 100), { tag: 'm', home: P.pos.clone().setY(P.pos.y + 100) }); Game.radio('AWACS', '大型ガンシップ出現！'); }
      Game.objective('生き残れ  撃墜 ' + (Game.kills - this.kills0));
      if (this.t >= this.limit - 0.05) { this.win(); return; }
      break;
    case 'tunnel':
      var cr = this.objs[0];
      if (!cr.alive) { this.win(); return; }
      Game.markers = (this.course ? this.course.markers() : []).concat([{ pos: cr.pos, kind: 'target', label: 'CORE', col: '#ff4d5a', arrow: true }]);
      break;
    case 'airship':
    case 'battleship':
      if (!CB.boss || !CB.boss.alive) { if (!this.wonT) this.wonT = this.t; if (this.t - this.wonT > 3.4) this.win(); }
      else Game.markers = [];
      break;
    case 'land':
      Game.markers = [{ pos: _v1.set(this.base.x, this.base.y, this.base.z).clone(), kind: 'land', label: 'BASE', col: '#5ee8ff' }];
      break;
  }
};
Mission.prototype.onDeath = function () { this.fail('SHOT DOWN'); };
Mission.prototype.onTouchdown = function (b, vs) {
  if (this.type !== 'land' || this.state !== 'run') return;
  this.td = { vs: vs, t: this.t, lat: Math.abs(this.fm.W.baseLocal(b, PL.pos.x, PL.pos.z, {}).u) };
  Game.toast(Math.abs(vs) < 3 ? 'BUTTER!' : Math.abs(vs) < 6 ? 'GOOD TOUCHDOWN' : 'FIRM TOUCHDOWN');
};
Mission.prototype.onStopped = function (b) {
  if (this.type === 'land' && this.state === 'run' && this.td) this.win();
};
Mission.prototype.rank = function () {
  var t = this.t, par = this.par || 60, hpF = PL.hp / PL.stats.hpMax, r = 0;
  switch (this.type) {
    case 'race': case 'lowalt': case 'collect': case 'tunnel':
      r = t <= par * 0.9 ? 3 : t <= par * 1.1 ? 2 : t <= par * 1.4 ? 1 : 0; break;
    case 'land':
      var td = this.td || { vs: -9, lat: 20 };
      var sc = (Math.abs(td.vs) < 3 ? 2 : Math.abs(td.vs) < 6 ? 1 : 0) + (td.lat < 6 ? 1 : 0) + (PL.trapped || t < par ? 1 : 0);
      r = sc >= 4 ? 3 : sc >= 3 ? 2 : sc >= 1 ? 1 : 0; break;
    case 'swarm':
      var k = Game.kills - this.kills0; r = k >= 60 ? 3 : k >= 40 ? 2 : k >= 20 ? 1 : 0; break;
    default:
      r = (t <= par ? 2 : t <= par * 1.5 ? 1 : 0) + (hpF > 0.6 ? 1 : 0);
  }
  return ['C', 'B', 'A', 'S'][clamp(r, 0, 3)];
};
Mission.prototype.win = function () {
  if (this.state !== 'run') return;
  this.state = 'won';
  var rank = this.rank(), stars = { S: 3, A: 2, B: 1, C: 1 }[rank];
  var bonus = { S: 1500, A: 1000, B: 600, C: 300 }[rank];
  Game.score += bonus;
  var cr = Game.addCredits(200 + bonus / 3 + this.fm.area * 20);
  var res = { ok: true, title: 'MISSION COMPLETE', name: this.name, rank: rank, rows: [['TIME', fmtTime(this.t)], ['SCORE', fmtNum(Game.score - this.score0)], ['MAX CHAIN', String(Game.comboMax)], ['CREDITS', '+' + fmtNum(cr)]] };
  var prev = Save.missionStars(this.fm.area, this.idx);
  Save.recordMission(this.fm.area, this.idx, stars, Game.score - this.score0, this.t);
  if (stars > prev) res.note = 'STAR ' + '*'.repeat(stars) + (Save.newUnlock ? '   新しい空域が解放された：' + AREAS[Save.newUnlock - 1].name : '');
  Save.addCredits(Game.runCredits); Game.runCredits = 0;
  AU.sfx('clearJingle'); AU.music(null);
  FX.slowmo(1.0, 0.35);
  var M = this;
  setTimeout(function () { if (Game.mission === M) UI.result(res, M); }, 1100);
  Save.saveSoon();
};
Mission.prototype.fail = function (why) {
  if (this.state !== 'run') return;
  this.state = 'lost';
  AU.sfx('failJingle'); AU.music(null);
  Save.addCredits(Math.floor(Game.runCredits * 0.5)); Game.runCredits = 0;
  var M = this, reasons = { 'TIME UP': '時間切れ', 'COURSE OUT': 'コースを外れた', 'DETECTED': 'レーダーに捕捉された', 'BASE HIT': '基地が爆撃された', 'SHOT DOWN': '撃墜された' };
  var res = { ok: false, title: 'MISSION FAILED', name: this.name, rank: '-', rows: [['REASON', why], ['TIME', fmtTime(this.t)]], note: reasons[why] || '' };
  setTimeout(function () { if (Game.mission === M) UI.result(res, M); }, PL.dead ? 2200 : 900);
};
Mission.prototype.cleanup = function () {
  if (this.course) { this.course.dispose(); this.course = null; }
  this.extra.forEach(function (m) { GFX.scene.remove(m); });
  this.extra = [];
  if (this.fortCl) this.fortCl.forEach(function (c) { c.dead = true; });
  CB.clear();
  Game.bossHull = null; Game.landBase = null; Game.markers = []; Game.timerShow = null;
  Game.objective('');
  if (Game.mission === this) Game.mission = null;
};
Mission.prototype.draw = function () {
  if (this.type === 'lowalt' && this.state === 'run') {
    var r = this.radar;
    Game.hudExtra = function (ctx, P) {
      var w = 80, x = Math.round(GFX.iw / 2 - w / 2), y = Math.round(GFX.ih * 0.085) + 32;
      Font.draw(ctx, 'RADAR', x, y, r > 0.6 ? '#ff4d5a' : '#7dff8a', 1, 'left', '#000');
      Font.draw(ctx, 'CEILING 45M', x + w, y, '#8a92a2', 1, 'right', '#000');
      ctx.fillStyle = '#102'; ctx.fillRect(x, y + 7, w, 3); ctx.fillStyle = r > 0.6 ? '#ff4d5a' : '#ffb13b'; ctx.fillRect(x, y + 7, Math.round(w * r), 3);
    };
  } else if (Game.hudExtra && this.type === 'lowalt') Game.hudExtra = null;
};

/* ============================================================
   free flight controller
   ============================================================ */
function FreeMode(area) { this.mode = 'free'; this.area = area; this.gates = []; this.chips = []; this.patrolT = 12; this.respawnT = 0; this.serviced = false; }
FreeMode.prototype.start = function () {
  var W = this.W = Game.setWorld(this.area), A = W.A, fm = this;
  PL.stats = Game.baseStats();
  Game.spawnAtBase(W);
  Game.view = Save.data.settings.view === 1 ? 'chase' : 'cockpit';
  this.buildGates(); this.buildChips();
  AU.music(AREA_SONG[A.music] || 'flight');
  Game.banner(A.name, A.desc, 'AREA ' + pad(this.area + 1, 2));
  Game.objective('');
  this.t = 0;
};
FreeMode.prototype.buildGates = function () {
  var W = this.W, rng = RNG(W.A.seed + 5), fm = this;
  var sp = W.spawn.pos, base = W.bases[0] || { x: 0, z: 0 };
  this.gates.forEach(function (g) { GFX.scene.remove(g.mesh); });
  this.gates = [];
  for (var i = 0; i < 3; i++) {
    var best = null;
    for (var k = 0; k < 40; k++) {
      var a = rng() * TAU, d = rng.range(900, 2300);
      var x = base.x * 0.4 + Math.cos(a) * d, z = base.z * 0.4 + Math.sin(a) * d;
      if (!inLimit(W, x, z, 0.8)) continue;
      if (this.gates.some(function (g) { return Math.hypot(g.pos.x - x, g.pos.z - z) < 900; })) continue;
      best = [x, z]; break;
    }
    if (!best) best = [Math.cos(i * 2.1) * 1200, Math.sin(i * 2.1) * 1200];
    var y = liftClear(W, best[0], 0, best[1], 40, 140);
    var pos = new V3(best[0], y, best[1]);
    var dir = new V3(-pos.x, 0, -pos.z).normalize(); if (dir.lengthSq() < 0.5) dir.set(0, 0, -1);
    var g = new THREE.Group();
    var r1 = new THREE.Mesh(ringGeo(30, 0xffb13b, 20), emisMat()), r2 = new THREE.Mesh(ringGeo(22, 0xff5a3a, 12), emisMat());
    g.add(r1); g.add(r2); g.position.copy(pos); g.lookAt(_v1.copy(pos).add(dir));
    GFX.scene.add(g);
    var d = MDEF[this.area][i];
    this.gates.push({ pos: pos, dir: dir, mesh: g, inner: r2, idx: i, cool: 0, label: d[2] });
  }
};
FreeMode.prototype.buildChips = function () {
  var W = this.W, rng = RNG(W.A.seed + 9), fm = this, got = Save.chipMask(this.area);
  this.chips.forEach(function (c) { GFX.scene.remove(c.mesh); });
  this.chips = [];
  var spots = [];
  W.landmarks.forEach(function (l) { spots.push([l.x + rng.range(-30, 30), l.y + rng.range(10, 40), l.z + rng.range(-30, 30)]); });
  for (var k = 0; k < 200 && spots.length < 12; k++) {
    var a = rng() * TAU, d = rng.range(600, W.limit * 0.85), x = Math.cos(a) * d, z = Math.sin(a) * d;
    var high = rng() < 0.35, y = liftClear(W, x, 0, z, 10, high ? rng.range(300, 700) : 16);
    spots.push([x, y, z]);
  }
  for (var i = 0; i < 5; i++) {
    var s = spots[(i * 3 + 1) % spots.length];
    if (!inLimit(W, s[0], s[2], 0.95)) { s[0] *= 0.6; s[2] *= 0.6; }
    s[1] = liftClear(W, s[0], s[1], s[2], 8, 12);
    var m = new THREE.Mesh(chipGeo(), emisMat()); m.position.set(s[0], s[1], s[2]); m.scale.setScalar(1.4);
    var have = !!(got & (1 << i));
    m.visible = !have; GFX.scene.add(m);
    this.chips.push({ pos: m.position, mesh: m, got: have, idx: i });
  }
};
FreeMode.prototype.clearPatrols = function () { CB.enemies.forEach(function (e) { if (e.tag === 'patrol') { e.alive = false; if (e.mesh.parent) e.mesh.parent.remove(e.mesh); } }); };
FreeMode.prototype.update = function (dt) {
  var P = PL, W = this.W, fm = this;
  this.t += dt;
  P.prevPos = P.prevPos || P.pos.clone();
  if (P.dead) {
    this.respawnT += dt;
    if (!this.mission && this.respawnT > 3.2) { this.respawnT = 0; PL.stats = Game.baseStats(); Game.spawnAtBase(W); Game.toast('RE-LAUNCH'); }
    P.prevPos.copy(P.pos);
    return;
  }
  var M = this.mission;
  if (M) { M.update(dt); M.draw(); }
  // gates
  this.gates.forEach(function (g, i) {
    g.mesh.visible = !M;
    g.inner.rotation.z += dt * 0.8;
    g.cool = Math.max(0, g.cool - dt);
    if (M || g.cool > 0) return;
    var da = _v1.copy(P.prevPos).sub(g.pos).dot(g.dir), db = _v2.copy(P.pos).sub(g.pos).dot(g.dir);
    if ((da < 0) !== (db < 0)) {
      var t = da / (da - db); _v3.copy(P.prevPos).lerp(P.pos, t).sub(g.pos);
      if (_v3.length() < 34) { g.cool = 6; fm.startMission(i, true); }
    }
  });
  if (!M) {
    Game.markers = this.gates.map(function (g) { return { pos: g.pos, kind: 'gate', label: g.label, col: '#ffb13b' }; });
    var stars = Save.missionStars(this.area, 0) + Save.missionStars(this.area, 1) + Save.missionStars(this.area, 2);
    var cm = Save.chipMask(this.area), cn = 0; while (cm) { cn += cm & 1; cm >>= 1; }
    Game.objective(W.A.name + '   ' + '★'.repeat(stars) + '☆'.repeat(9 - stars) + '   CHIP ' + cn + '/5');
  }
  // data chips
  this.chips.forEach(function (c) {
    if (c.got) return;
    c.mesh.rotation.y += dt * 1.6;
    if (c.pos.distanceTo(P.pos) < 16) {
      c.got = true; c.mesh.visible = false;
      Save.gotChip(fm.area, c.idx);
      AU.sfx('chip'); Game.addScore(500, c.pos, '#5ef0ff', true); Save.addCredits(150);
      HUD.flash('DATA CHIP', '#5ef0ff', 2, Save.totalChips() + ' / 100   +150 CR', 1.6);
      Save.saveSoon();
    }
  });
  // patrols (only in free flight)
  if (!M) {
    this.patrolT -= dt;
    var n = CB.enemies.filter(function (e) { return e.alive && e.tag === 'patrol'; }).length;
    if (this.patrolT <= 0 && n < 4) {
      this.patrolT = rnd(14, 26);
      var a = rnd(0, TAU), d = rnd(1600, 2400), x = P.pos.x + Math.cos(a) * d, z = P.pos.z + Math.sin(a) * d;
      if (!inLimit(W, x, z, 0.95)) { x = Math.cos(a) * W.limit * 0.6; z = Math.sin(a) * W.limit * 0.6; }
      var y = liftClear(W, x, P.pos.y + rnd(-100, 200), z, 30, 150), lvl = Save.totalStars();
      var type = Math.random() < 0.55 ? 'drone' : 'fighter', cnt = type === 'drone' ? rndi(2, 4) : rndi(1, 2);
      for (var k = 0; k < cnt; k++) CB.spawn(type, new V3(x + rnd(-60, 60), y + rnd(-20, 20), z + rnd(-60, 60)), { tag: 'patrol', aggro: 0.7, hpMul: 1 + lvl * 0.01 });
    }
    // landing service
    if (P.onGround && P.stopped && !this.serviced) {
      this.serviced = true;
      P.hp = P.stats.hpMax; P.mslAmmo = P.stats.mslAmmo; P.boostE = 1; Cockpit.reset();
      AU.sfx('heal'); HUD.flash('REPAIR / REARM', '#7dff8a', 2, '整備完了  ブーストで再離陸', 2.2);
      if (!this.landBonus) { this.landBonus = true; Save.addCredits(100); FX.popup(P.pos.clone().add(new V3(0, 6, 0)), '+100 CR', '#7dff8a', true); }
    }
    if (!P.onGround) this.serviced = false;
    if (Game.runCredits >= 1) { Save.addCredits(Game.runCredits); Game.runCredits = 0; }
  }
  P.prevPos.copy(P.pos);
};
FreeMode.prototype.startMission = function (i, fromGate) {
  if (this.mission) this.mission.cleanup();
  Game.clearOverlays();
  var M = new Mission(this, i);
  this.mission = M;
  M.begin({ fromGate: fromGate });
  PL.prevPos = PL.pos.clone();
};
FreeMode.prototype.endMission = function (retry) {
  var M = this.mission; if (!M) return;
  var idx = M.idx;
  M.cleanup(); this.mission = null;
  Game.combo = 0;
  if (retry) { this.startMission(idx, false); return; }
  AU.music(AREA_SONG[this.W.A.music] || 'flight');
  if (PL.dead) { PL.stats = Game.baseStats(); Game.spawnAtBase(this.W); }
  this.gates.forEach(function (g) { g.cool = 4; });
};
FreeMode.prototype.onKill = function (e, src, pts) { };
FreeMode.prototype.onDeath = function () { this.respawnT = 0; if (this.mission) this.mission.onDeath(); };
FreeMode.prototype.onTouchdown = function (b, vs) { if (this.mission) this.mission.onTouchdown(b, vs); else Game.toast(Math.abs(vs) < 3 ? 'BUTTER LANDING' : 'TOUCHDOWN'); };
FreeMode.prototype.onStopped = function (b) { if (this.mission) this.mission.onStopped(b); };
FreeMode.prototype.onBossDown = function () { };
FreeMode.prototype.draw = function () {
  var t = U.uTime.value;
  // beacon sparkles above gates
  if (!this.mission) this.gates.forEach(function (g) { for (var k = 0; k < 3; k++) FX.bbNoFog.push(g.pos.x, g.pos.y + 40 + k * 26 + (t * 30) % 26, g.pos.z, 7 - k * 1.5, SPR.STAR, 1, 0.7, 0.25, 1, t + k); });
  this.chips.forEach(function (c) { if (!c.got) FX.bb.push(c.pos.x, c.pos.y, c.pos.z, 9 + Math.sin(t * 5) * 2, SPR.STAR, 0.4, 0.95, 1, 0.9, t); });
};
FreeMode.prototype.exit = function () {
  if (this.mission) this.mission.cleanup();
  this.mission = null;
  this.gates.forEach(function (g) { GFX.scene.remove(g.mesh); });
  this.chips.forEach(function (c) { GFX.scene.remove(c.mesh); });
  this.gates = []; this.chips = [];
  Game.markers = []; Game.objective('');
  if (Game.runCredits) { Save.addCredits(Game.runCredits); Game.runCredits = 0; }
};
FreeMode.prototype.retry = function () { if (this.mission) this.endMission(true); else { PL.stats = Game.baseStats(); Game.spawnAtBase(this.W); } };
