/* ============================================================
   rogue sortie: waves, sectors, upgrade cards
   ============================================================ */
var RARITY = [{ n: 'COMMON', c: '#c8ccd4', w: 60 }, { n: 'RARE', c: '#5ec8ff', w: 28 }, { n: 'EPIC', c: '#c77dff', w: 10 }, { n: 'LEGENDARY', c: '#ffb13b', w: 2.4 }];
var CARDS = [
  { id: 'c_gun', r: 0, ic: 'gun', max: 6, name: 'ツインガン', en: 'TWIN GUNS', d: '機関砲 +1門', f: function (S) { S.gunCount++; } },
  { id: 'c_dmg', r: 0, ic: 'bullet', name: '徹甲弾', en: 'AP ROUNDS', d: '機関砲ダメージ +25%', f: function (S) { S.gunDmg *= 1.25; } },
  { id: 'c_rate', r: 0, ic: 'rate', name: '高速給弾', en: 'RAPID FEED', d: '連射速度 +20%', f: function (S) { S.gunRate *= 1.2; } },
  { id: 'c_rack', r: 0, ic: 'msl', name: '増設ラック', en: 'EXTRA RACK', d: 'ミサイル搭載 +2 / 同時ロック +1', f: function (S, P) { S.mslAmmo += 2; S.mslMax += 1; P.mslAmmo += 2; } },
  { id: 'c_lock', r: 0, ic: 'lock', name: 'クイックロック', en: 'QUICK LOCK', d: 'ロック時間 -20% / 装填 +20%', f: function (S) { S.lockTime *= 0.8; S.mslRegen *= 1.2; } },
  { id: 'c_armor', r: 0, ic: 'armor', name: '追加装甲', en: 'ARMOR PLATE', d: '最大耐久 +25', f: function (S, P) { S.hpMax += 25; P.hp += 25; } },
  { id: 'c_boost', r: 0, ic: 'flame', name: 'アフターバーナー', en: 'AFTERBURNER', d: 'ブースト容量 +35% / 速度 +4%', f: function (S) { S.boostMax *= 1.35; S.boostRegen *= 1.3; S.speedMul *= 1.04; } },
  { id: 'c_wing', r: 0, ic: 'wing', name: '可変翼', en: 'AGILE WINGS', d: '旋回 +12% / ロール間隔 -15%', f: function (S) { S.turnMul *= 1.12; S.rollCd *= 0.85; } },
  { id: 'c_repair', r: 0, ic: 'wrench', max: 99, name: '応急修理', en: 'FIELD REPAIR', d: '耐久を60回復', f: function (S, P) { P.heal(60); } },
  { id: 'c_salv', r: 0, ic: 'coin', name: 'サルベージ', en: 'SALVAGE', d: '獲得クレジット +30% / スコア +10%', f: function (S) { S.creditMul += 0.3; S.scoreMul += 0.1; } },
  { id: 'r_micro', r: 1, ic: 'micro', max: 5, name: 'マイクロミサイル', en: 'MICRO MISSILES', d: '発射のたびに小型ミサイルが2発追従', f: function (S) { S.micro += 2; } },
  { id: 'r_pierce', r: 1, ic: 'pierce', max: 3, name: '貫通弾', en: 'PIERCING ROUNDS', d: '弾が敵を1体貫通', f: function (S) { S.pierce++; } },
  { id: 'r_homing', r: 1, ic: 'homing', max: 1, name: '誘導弾', en: 'SEEKER ROUNDS', d: '機関砲弾が敵へ曲がる', f: function (S) { S.homing = 1; } },
  { id: 'r_he', r: 1, ic: 'burst', max: 1, name: '炸裂弾', en: 'HE ROUNDS', d: '命中時に小爆発 / ダメージ +10%', f: function (S) { S.explosive = 1; S.gunDmg *= 1.1; } },
  { id: 'r_shield', r: 1, ic: 'shield', max: 4, name: 'エネルギーシールド', en: 'ENERGY SHIELD', d: '自動回復するシールド +30', f: function (S, P) { S.shield += 30; P.shieldV = S.shield; } },
  { id: 'r_regen', r: 1, ic: 'plus', max: 4, name: '自己修復', en: 'NANO REPAIR', d: '毎秒 1.2 回復', f: function (S) { S.regen += 1.2; } },
  { id: 'r_multi', r: 1, ic: 'lock', max: 4, name: 'マルチロック', en: 'MULTI LOCK', d: '同時ロック +3 / 搭載 +2', f: function (S, P) { S.mslMax += 3; S.mslAmmo += 2; P.mslAmmo += 2; } },
  { id: 'r_combo', r: 1, ic: 'chain', max: 3, name: 'チェインキーパー', en: 'CHAIN KEEPER', d: 'コンボ持続 +1.5秒', f: function (S) { S.comboTime += 1.5; } },
  { id: 'r_drone', r: 1, ic: 'drone', max: 4, name: 'オプション機', en: 'OPTION DRONE', d: '自動で撃つ小型機が随伴', f: function (S) { S.drones++; CB.setDrones(S.drones); } },
  { id: 'r_wide', r: 1, ic: 'bullet', max: 3, name: '大口径', en: 'WIDE BORE', d: '弾が太く当たりやすい / ダメージ +15%', f: function (S) { S.bulletW += 1; S.gunDmg *= 1.15; } },
  { id: 'e_laser', r: 2, ic: 'laser', max: 3, name: '翼端レーザー', en: 'WING LASER', d: 'SPで両翼から極太ピクセルレーザー', f: function (S) { if (S.laser) { S.laserDmg *= 1.4; S.laserDur *= 1.3; } S.laser = 1; } },
  { id: 'e_chain', r: 2, ic: 'burst', max: 3, name: '連鎖爆発', en: 'CHAIN REACTION', d: '撃墜すると周囲を巻き込む爆発', f: function (S) { S.chainExp++; } },
  { id: 'e_vamp', r: 2, ic: 'heart', max: 3, name: 'ヴァンパイア', en: 'VAMPIRE', d: '撃墜のたびに耐久を4回復', f: function (S) { S.healKill += 4; } },
  { id: 'e_mirror', r: 2, ic: 'mirror', max: 3, name: 'ミラーロール', en: 'MIRROR ROLL', d: 'バレルロールで敵弾を跳ね返す', f: function (S) { S.reflect++; S.rollCd *= 0.75; S.rollInv += 0.15; } },
  { id: 'e_cluster', r: 2, ic: 'cluster', max: 2, name: 'クラスター弾頭', en: 'CLUSTER WARHEAD', d: 'ミサイルが子爆弾をばら撒く', f: function (S) { S.cluster++; } },
  { id: 'e_bolt', r: 2, ic: 'bolt', max: 3, name: 'サンダーボルト', en: 'THUNDERBOLT', d: '撃墜時、近くの敵へ雷が走る', f: function (S) { S.bolt++; } },
  { id: 'e_pods', r: 2, ic: 'gun', max: 2, name: 'ガンポッド', en: 'GUN PODS', d: '機関砲 +2門 / 連射 +10%', f: function (S) { S.gunCount += 2; S.gunRate *= 1.1; } },
  { id: 'l_swarm', r: 3, ic: 'micro', max: 1, name: 'マイクロミサイル20連', en: 'SWARM x20', d: '発射のたび20発のマイクロミサイルが一斉に飛ぶ', f: function (S) { S.salvo20 = 1; } },
  { id: 'l_mega', r: 3, ic: 'laser', max: 1, name: 'メガレーザー', en: 'MEGA LASER', d: 'レーザーが極太化 / 威力 +60%', f: function (S) { S.laser = 1; S.laserW += 1.2; S.laserDmg *= 1.6; S.laserCool *= 1.5; } },
  { id: 'l_phoenix', r: 3, ic: 'phoenix', max: 1, name: 'フェニックス', en: 'PHOENIX', d: '撃墜されても一度だけ全快で復活', f: function (S) { S.phoenix = 1; } },
  { id: 'l_od', r: 3, ic: 'flame', max: 1, name: 'オーバードライブ', en: 'OVERDRIVE', d: '10コンボ以上でブースト無限・連射1.5倍', f: function (S) { S.overdrive = 1; } },
  { id: 'l_time', r: 3, ic: 'clock', max: 1, name: 'バレットタイム', en: 'BULLET TIME', d: '危機の瞬間、時間が遅くなる', f: function (S) { S.slowmo = 1; } },
  { id: 'l_gold', r: 3, ic: 'coin', max: 1, name: 'ゴールドラッシュ', en: 'GOLD RUSH', d: 'クレジット2倍 / スコア +50%', f: function (S) { S.creditMul += 1; S.scoreMul += 0.5; } }
];
var CARD_BY_ID = {}; CARDS.forEach(function (c) { CARD_BY_ID[c.id] = c; });

/* 24x24 pixel icons */
function cardIcon(kind, col) {
  var c = mkCanvas(24, 24), g = c.getContext('2d'); PX.use(g);
  var W = '#ffffff', D = '#1a1e2a', A = col;
  function f(x, y, w, h, cl) { PX.col(cl); PX.fill(x, y, w, h); }
  switch (kind) {
    case 'gun': f(3, 10, 14, 4, W); f(17, 11, 5, 2, A); f(5, 14, 4, 5, W); f(6, 8, 8, 2, A); f(17, 6, 4, 2, A); f(17, 16, 4, 2, A); break;
    case 'bullet': for (var i = 0; i < 3; i++) { f(4 + i * 6, 6, 4, 10, W); f(4 + i * 6, 4, 4, 2, A); f(5 + i * 6, 3, 2, 1, A); f(4 + i * 6, 16, 4, 3, '#a07a30'); } break;
    case 'rate': for (var j = 0; j < 4; j++) { f(2 + j * 5, 11, 3, 2, A); } f(20, 8, 2, 8, W); PX.col(W); PX.line(14, 5, 20, 11); PX.line(14, 18, 20, 12); break;
    case 'msl': f(4, 10, 14, 4, W); f(18, 11, 3, 2, A); f(21, 11, 1, 2, A); f(3, 8, 3, 2, A); f(3, 14, 3, 2, A); f(1, 11, 2, 2, '#ff8a2a'); break;
    case 'micro': for (var k = 0; k < 5; k++) { var yy = 3 + k * 4, xx = 2 + (k % 2) * 4; f(xx, yy, 10, 2, W); f(xx + 10, yy, 2, 2, A); f(xx - 2, yy, 2, 2, '#ff8a2a'); } break;
    case 'lock': PX.col(A); PX.rect(4, 4, 16, 16); f(11, 1, 2, 6, W); f(11, 17, 2, 6, W); f(1, 11, 6, 2, W); f(17, 11, 6, 2, W); f(11, 11, 2, 2, A); break;
    case 'armor': f(5, 4, 14, 3, W); f(4, 7, 16, 8, W); f(6, 15, 12, 3, W); f(8, 18, 8, 2, W); f(10, 20, 4, 2, W); f(8, 8, 8, 6, A); break;
    case 'flame': f(9, 3, 4, 3, '#ffe15a'); f(7, 6, 8, 5, '#ffb13b'); f(5, 11, 12, 6, '#ff6a2a'); f(7, 17, 8, 3, '#ff3a2a'); f(10, 12, 3, 4, '#ffe15a'); break;
    case 'wing': f(10, 2, 4, 20, W); f(2, 10, 20, 4, A); f(4, 9, 3, 1, A); f(17, 9, 3, 1, A); f(7, 18, 10, 2, W); break;
    case 'wrench': PX.col(W); for (var q = 0; q < 12; q++) f(5 + q, 17 - q, 3, 3, W); f(15, 3, 6, 3, A); f(18, 6, 3, 3, A); f(3, 17, 4, 4, A); break;
    case 'coin': PX.col('#ffd84a'); PX.disc(12, 12, 9); PX.col('#a07a20'); PX.circle(12, 12, 9); f(11, 6, 2, 12, '#a07a20'); f(9, 8, 6, 2, '#a07a20'); f(9, 14, 6, 2, '#a07a20'); break;
    case 'pierce': f(2, 11, 18, 2, W); f(18, 9, 2, 6, W); f(20, 10, 2, 4, W); f(8, 4, 3, 16, A); f(13, 4, 3, 16, A); break;
    case 'homing': PX.col(W); PX.arc(12, 14, 8, PI, TAU * 0.95); f(18, 6, 4, 2, A); f(19, 8, 2, 3, A); f(3, 14, 3, 3, W); break;
    case 'burst': for (var b = 0; b < 8; b++) { var a = b / 8 * TAU; PX.col(b % 2 ? A : W); PX.line(12, 12, 12 + Math.cos(a) * 10, 12 + Math.sin(a) * 10); } PX.col('#ffe15a'); PX.disc(12, 12, 3); break;
    case 'shield': PX.col(A); PX.circle(12, 12, 10); PX.circle(12, 12, 9); PX.col(W); PX.arc(12, 12, 6, PI * 1.1, PI * 1.6); break;
    case 'plus': f(9, 3, 6, 18, A); f(3, 9, 18, 6, A); f(10, 4, 4, 16, W); f(4, 10, 16, 4, W); break;
    case 'chain': PX.col(W); PX.rect(2, 8, 9, 7); PX.rect(13, 8, 9, 7); f(8, 11, 8, 1, A); break;
    case 'drone': f(8, 9, 8, 6, W); f(2, 11, 6, 2, A); f(16, 11, 6, 2, A); f(1, 8, 2, 8, W); f(21, 8, 2, 8, W); f(11, 11, 2, 2, A); break;
    case 'laser': f(1, 9, 22, 6, A); f(1, 11, 22, 2, W); f(1, 6, 4, 12, '#6a6e78'); break;
    case 'heart': f(4, 5, 6, 4, A); f(14, 5, 6, 4, A); f(3, 7, 18, 5, A); f(5, 12, 14, 3, A); f(8, 15, 8, 3, A); f(10, 18, 4, 2, A); f(6, 7, 2, 2, W); break;
    case 'mirror': PX.col(W); PX.line(4, 20, 20, 4); PX.line(5, 20, 20, 5); f(2, 6, 8, 2, A); f(14, 16, 8, 2, A); PX.col(A); PX.line(9, 7, 12, 12); PX.line(12, 12, 15, 17); break;
    case 'cluster': f(9, 2, 6, 6, W); for (var cc = 0; cc < 6; cc++) f(2 + cc * 3.5, 12 + (cc % 2) * 5, 3, 3, A); break;
    case 'bolt': f(12, 2, 6, 3, '#ffe15a'); f(9, 5, 6, 4, '#ffe15a'); f(6, 9, 12, 3, '#ffe15a'); f(11, 12, 5, 4, '#ffe15a'); f(9, 16, 4, 3, '#ffe15a'); f(7, 19, 3, 3, '#ffe15a'); break;
    case 'phoenix': f(10, 4, 4, 4, '#ffe15a'); f(2, 8, 8, 3, '#ff6a2a'); f(14, 8, 8, 3, '#ff6a2a'); f(5, 11, 14, 3, '#ffb13b'); f(9, 14, 6, 4, '#ff6a2a'); f(7, 18, 3, 4, '#ff3a2a'); f(14, 18, 3, 4, '#ff3a2a'); break;
    case 'clock': PX.col(W); PX.circle(12, 12, 10); PX.col(A); PX.line(12, 12, 12, 5); PX.line(12, 12, 17, 14); f(11, 1, 2, 2, W); break;
    default: f(6, 6, 12, 12, A);
  }
  return c;
}

/* ---------- controller ---------- */
var ROGUE_AREAS = [0, 3, 5, 9, 1, 16, 14, 19, 7, 11, 12, 6, 2, 17, 4, 8, 10, 13, 15, 18];
function RogueMode() { this.mode = 'rogue'; this.sector = 1; this.wave = 0; this.taken = {}; this.rerolls = 2; this.state = 'idle'; this.queue = []; this.t = 0; }
RogueMode.prototype.start = function () {
  this.loadSector(true);
};
RogueMode.prototype.loadSector = function (first) {
  var self = this, area = ROGUE_AREAS[(this.sector - 1) % ROGUE_AREAS.length];
  var W = this.W = Game.setWorld(area);
  if (first) { PL.stats = Game.baseStats(); }
  var keep = first ? null : { hp: PL.hp, msl: PL.mslAmmo, rev: PL.revived };
  var sp = W.spawn;
  var pos = new V3(sp.pos.x * 0.35, 0, sp.pos.z * 0.35); pos.y = liftClear(W, pos.x, 0, pos.z, 30, 220);
  // the run starts heading for the middle of the map: make sure the first few seconds don't end in a hillside
  var yaw = Math.atan2(pos.x, pos.z), hx = -Math.sin(yaw), hz = -Math.cos(yaw), top = -1e9;
  for (var d = 100; d <= 2000; d += 100) top = Math.max(top, W.surfaceAt(pos.x + hx * d, pos.z + hz * d));
  pos.y = Math.max(pos.y, top + 90);
  Game.respawn(pos, yaw, 0);
  if (keep) { PL.hp = Math.min(PL.stats.hpMax, keep.hp + PL.stats.hpMax * 0.3); PL.mslAmmo = PL.stats.mslAmmo; PL.revived = keep.rev; }
  CB.setDrones(PL.stats.drones);
  Game.view = Save.data.settings.view === 1 ? 'chase' : 'cockpit';
  Game.banner('SECTOR ' + this.sector, W.A.name + '  /  ' + W.A.en, 'ROGUE SORTIE');
  AU.music('combat');
  this.state = 'between'; this.betweenT = 3.1; // let the sector banner clear before WAVE 1 is called
  Game.timerShow = function () { return { text: 'W' + self.globalWave(), label: 'SECTOR ' + self.sector + '  WAVE ' + self.wave + '/5' }; };
};
RogueMode.prototype.globalWave = function () { return (this.sector - 1) * 5 + this.wave; };
RogueMode.prototype.startWave = function () {
  this.wave++;
  var d = this.globalWave(), hpMul = 1 + (d - 1) * 0.09, spd = 1 + Math.min(0.35, d * 0.012);
  this.state = 'fight'; this.t = 0; this.queue = []; this.waveKills = 0;
  var boss = this.wave === 5;
  var Q = this.queue, groups = boss ? 2 : 3;
  for (var g = 0; g < groups; g++) {
    var list = [];
    var nf = Math.floor((1 + d * 0.55) / groups + (g === 0 ? 1 : 0)), nd = Math.floor((2 + d * 1.25) / groups), nb = d >= 4 ? Math.floor((d - 2) / 3 / groups + (g === 1 ? 1 : 0)) : 0, ng = d >= 8 && g === groups - 1 ? 1 + Math.floor((d - 8) / 7) : 0, na = d >= 9 && d % 3 === 0 && g === groups - 1 ? 1 + Math.floor(d / 16) : 0;
    for (var i = 0; i < nf; i++) list.push('fighter');
    for (i = 0; i < nd; i++) list.push('drone');
    for (i = 0; i < nb; i++) list.push('bomber');
    for (i = 0; i < ng; i++) list.push('gunship');
    for (i = 0; i < na; i++) list.push('ace');
    Q.push({ at: g * 9, list: list, hp: hpMul, spd: spd });
  }
  if (boss) {
    var kind = this.sector % 2 ? 'airship' : 'battleship', W = this.W, self = this;
    var a = rnd(0, TAU), cx = PL.pos.x + Math.cos(a) * 900, cz = PL.pos.z + Math.sin(a) * 900;
    if (!inLimit(W, cx, cz, 0.7)) { cx *= 0.4; cz *= 0.4; }
    CB.spawnBoss(kind, new V3(cx, Math.max(420, liftClear(W, cx, 0, cz, 60, 260)), cz), { R: 650, hpMul: 0.8 + (this.sector - 1) * 0.55 });
    Game.bossHull = function (p, r) { return CB.boss ? CB.boss.hullHit(p, r) : null; };
    AU.music('boss');
    Game.banner('WARNING', (kind === 'airship' ? '超大型飛行船' : '空中戦艦') + '接近', 'BOSS');
    AU.sfx('alarm');
  } else {
    HUD.flash('WAVE ' + d, '#ffb13b', 3, 'SECTOR ' + this.sector + ' - ' + this.wave + '/5', 1.6);
    AU.sfx('go');
  }
};
RogueMode.prototype.spawnGroup = function (q) {
  var W = this.W, P = PL, a0 = rnd(0, TAU);
  q.list.forEach(function (type, i) {
    var a = a0 + rnd(-0.6, 0.6), d = rnd(900, 1500) + (type === 'bomber' ? 400 : 0);
    var x = P.pos.x + Math.cos(a) * d, z = P.pos.z + Math.sin(a) * d;
    if (!inLimit(W, x, z, 0.92)) { x = -x * 0.3; z = -z * 0.3; }
    var y = liftClear(W, x, P.pos.y + rnd(-120, 220), z, 30, type === 'bomber' ? 260 : 140);
    var o = { tag: 'r', hpMul: q.hp, spdMul: q.spd, dir: new V3(P.pos.x - x, 0, P.pos.z - z).normalize() };
    if (type === 'bomber') o.wp = new V3(-x, y, -z);
    if (type === 'gunship') o.home = new V3(x, y, z);
    CB.spawn(type, new V3(x, y, z), o);
  });
};
RogueMode.prototype.update = function (dt) {
  var P = PL;
  if (P.dead) {
    if (this.state !== 'over') { this.state = 'over'; this.overT = 2.6; }
    this.overT -= dt;
    if (this.overT <= 0 && this.state === 'over') { this.state = 'done'; this.finish(); }
    return;
  }
  if (this.state === 'between') { this.betweenT -= dt; if (this.betweenT <= 0) this.startWave(); return; }
  if (this.state !== 'fight') return;
  this.t += dt;
  for (var i = this.queue.length - 1; i >= 0; i--) if (this.t >= this.queue[i].at) { this.spawnGroup(this.queue[i]); this.queue.splice(i, 1); }
  // bombers that reach their waypoint loop around
  CB.enemies.forEach(function (e) { if (e.type === 'bomber' && e.alive && e.wp && !e.onArrive) e.onArrive = function (b) { b.wp.set(-b.wp.x, b.wp.y, -b.wp.z); }; });
  var left = CB.enemies.filter(function (e) { return e.alive && e.tag === 'r'; }).length;
  var bossUp = CB.boss && CB.boss.alive;
  Game.markers = [];
  if (!left && !this.queue.length && !bossUp && this.t > 1) this.clearWave();
  // pull stragglers toward the player so waves never stall
  if (this.t > 50) CB.enemies.forEach(function (e) { if (e.alive && e.tag === 'r' && e.pos.distanceTo(P.pos) > 1800 && e.T.speed) { e.pos.lerp(P.pos, 0.002); } });
};
RogueMode.prototype.clearWave = function () {
  var self = this;
  this.state = 'cards';
  var bonus = 300 * this.globalWave();
  Game.score += bonus;
  Game.addCredits(30 + this.globalWave() * 12);
  PL.heal(PL.stats.hpMax * 0.2, true);
  FX.slowmo(0.8, 0.3); JU.waveClear();
  HUD.flash(this.wave === 5 ? 'SECTOR CLEAR' : 'WAVE CLEAR', '#7dff8a', 3, '+' + fmtNum(bonus), 1.5);
  AU.sfx('clearJingle');
  setTimeout(function () { if (Game.ctrl === self && !PL.dead) self.offerCards(); }, 1500);
};
RogueMode.prototype.rollCards = function () {
  var luck = Math.min(1.8, 1 + (this.sector - 1) * 0.18), boss = this.wave === 5, taken = this.taken, out = [];
  var pool = CARDS.filter(function (c) { return (taken[c.id] || 0) < (c.max || 5); });
  if (!PL.stats.laser) pool = pool.filter(function (c) { return c.id !== 'l_mega' || Math.random() < 0.3; });
  for (var n = 0; n < 3 && pool.length; n++) {
    var tot = 0, ws = pool.map(function (c) { var w = RARITY[c.r].w * (c.r >= 2 ? luck : 1) * (boss && c.r < 2 ? 0.25 : 1); tot += w; return w; });
    var r = Math.random() * tot, k = 0; while (r > ws[k] && k < ws.length - 1) { r -= ws[k]; k++; }
    out.push(pool[k]); pool.splice(k, 1);
  }
  return out;
};
RogueMode.prototype.offerCards = function () {
  var self = this;
  Game.paused = true;
  UI.cards(this.rollCards(), {
    title: this.wave === 5 ? 'SECTOR ' + this.sector + ' CLEAR' : 'WAVE ' + this.globalWave() + ' CLEAR',
    sub: 'パーツを1つ選んで機体を改造',
    rerolls: this.rerolls,
    reroll: function () { if (self.rerolls <= 0) return null; self.rerolls--; AU.sfx('card'); return { cards: self.rollCards(), rerolls: self.rerolls }; },
    pick: function (c) {
      self.taken[c.id] = (self.taken[c.id] || 0) + 1;
      c.f(PL.stats, PL);
      PL.hp = Math.min(PL.hp, PL.stats.hpMax);
      AU.sfx('levelup');
      FX.popup(PL.pos.clone().addScaledVector(PL.fwd, 40), c.en, RARITY[c.r].c, true);
      Game.paused = false;
      if (self.wave >= 5) { self.sector++; self.wave = 0; if (self.sector % 2 === 1) self.rerolls++; UI.fadeThen(function () { self.loadSector(false); }); }
      else { self.state = 'between'; self.betweenT = 1.6; }
    }
  });
};
RogueMode.prototype.onDeath = function () { };
RogueMode.prototype.finish = function () {
  var gw = this.globalWave(), sc = Game.score;
  var cr = Game.runCredits + Math.floor(sc / 400);
  Save.addCredits(cr); Game.runCredits = 0;
  var best = Save.data.bestRogue || { score: 0, wave: 0 }, rec = sc > best.score;
  if (rec) Save.data.bestRogue = { score: sc, wave: gw };
  Save.data.rogueRuns = (Save.data.rogueRuns || 0) + 1;
  Save.saveSoon();
  var built = Object.keys(this.taken).map(function (k) { return CARD_BY_ID[k].en + (this.taken[k] > 1 ? ' x' + this.taken[k] : ''); }, this).join(' / ');
  UI.result({ ok: true, rogue: true, title: rec ? 'NEW RECORD' : 'SORTIE OVER', name: 'SECTOR ' + this.sector + ' - WAVE ' + this.wave, rank: gw >= 25 ? 'S' : gw >= 15 ? 'A' : gw >= 8 ? 'B' : 'C',
    rows: [['SCORE', fmtNum(sc)], ['WAVE', String(gw)], ['KILLS', String(Game.kills)], ['MAX CHAIN', String(Game.comboMax)], ['CREDITS', '+' + fmtNum(cr)], ['BEST', fmtNum(Save.data.bestRogue.score)]], note: built ? 'BUILD: ' + built : '' }, null);
  AU.music(null); AU.sfx('failJingle');
};
RogueMode.prototype.retry = function () { Game.begin(new RogueMode()); };
RogueMode.prototype.exit = function () { Game.paused = false; if (Game.runCredits) { Save.addCredits(Game.runCredits); Game.runCredits = 0; } };
