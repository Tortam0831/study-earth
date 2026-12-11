/* ============================================================
   20 airspaces + world generation
   ============================================================ */
function sky(zen, hor, low, el, az, sunCol, o) { o = o || {}; o.zen = zen; o.hor = hor; o.low = low; o.el = el; o.az = az; o.sunCol = sunCol; return o; }
var AREAS = [
  { name: '南国諸島', en: 'TROPIC ATOLL', type: 'islands', seed: 101, desc: '透き通る環礁と白い砂浜。空母が待つ最初の空。',
    sky: sky(0x2f7fe0, 0xbfe6ff, 0x86c8ea, 52, 35, 0xfff2d8), fog: [0xbfe2f5, 1500, 6200], light: [0.62, 0x9cc8ff, 0x8a8060],
    water: { level: 0, deep: 0x125aa6, shallow: 0x37d2cc, foam: 0xf4fbff },
    pal: { bed: 0xcdb98a, beach: 0xf0dfa8, low: 0x4caa48, mid: 0x3a8a3c, high: 0x6c7a48, peak: 0x8c8a80, cliff: 0x8a7a62 },
    clouds: { alt: 700, n: 26, col: 0xffffff }, weather: 'clear', grade: [1.12, 1.05, 0xffffff], base: { t: 'carrier', x: 1700, z: 1400, hd: -130 }, music: 'sky' },
  { name: '夕暮れメガシティ', en: 'SUNSET METROPOLIS', type: 'city', seed: 202, desc: '摩天楼が夕陽に燃える大都市。大通りは超低空の舞台。',
    sky: sky(0x34346e, 0xff9a58, 0x5a4a6a, 5, -100, 0xffa868, { sunSize: 0.07 }), fog: [0xe2906a, 1100, 5400], light: [0.82, 0xa89ad8, 0x8a6a5a], night: 0.45,
    water: { level: 0, deep: 0x2e2e5e, shallow: 0x6a5a7a, foam: 0xffd0a0 },
    pal: { bed: 0x4a4a52, beach: 0x8a8070, low: 0x5c5a62, mid: 0x6a7a4e, high: 0x7a6a5a, peak: 0x9a8a7a, cliff: 0x6a5a50 },
    clouds: { alt: 900, n: 16, col: 0xffc0a0 }, weather: 'clear', grade: [1.15, 1.08, 0xfff0e0], base: { t: 'runway', x: -3000, z: 2700, hd: 90 }, music: 'city' },
  { name: '雪山渓谷', en: 'FROST CANYON', type: 'canyon', seed: 303, desc: '凍てつく岩壁が迫る渓谷。台地の滑走路は短い。',
    sky: sky(0x3f72c8, 0xd8e8ff, 0xb8c8dc, 30, 120, 0xfff8f0), fog: [0xd6e2f2, 1200, 5600], light: [0.66, 0xb8d0ff, 0x8a909a],
    water: { level: 26, deep: 0x2a5a7a, shallow: 0x6ab0c8, foam: 0xf0f8ff },
    pal: { bed: 0x6a7a8a, beach: 0x9aa4ae, low: 0xe8eef6, mid: 0xdfe8f2, high: 0xf2f6fa, peak: 0xffffff, cliff: 0x5e6270 },
    canyon: { plateau: 300, rough: 160, floor: 14, w: 150 }, trees: 'snowpine',
    clouds: { alt: 650, n: 18, col: 0xf6f8ff }, weather: 'snow', grade: [1.0, 1.06, 0xf4f8ff], base: { t: 'runway', x: 2600, z: -2500, hd: 30, len: 520 }, music: 'cold' },
  { name: 'ネオン電脳空域', en: 'NEON GRID', type: 'grid', seed: 404, desc: '光の格子が走る夜の電脳都市。ネオンの塔を縫って飛べ。',
    sky: sky(0x05020f, 0x3a0f5a, 0x0a0418, 20, 200, 0xb090ff, { stars: 0.7, sunSize: 0.0 }), fog: [0x1a0830, 700, 4600], light: [0.45, 0x5a3a9a, 0x1a1030], night: 1,
    pal: { bed: 0x0c0a18, beach: 0x0c0a18, low: 0x100c20, mid: 0x120e24, high: 0x161230, peak: 0x1a1638, cliff: 0x0e0c1c }, grid: [0xff3ad8, 0.85],
    clouds: { alt: 800, n: 8, col: 0x6a3a9a }, weather: 'data', grade: [1.25, 1.12, 0xffffff], base: { t: 'runway', x: -2600, z: -2600, hd: 45 }, music: 'neon' },
  { name: '天空城', en: 'CLOUD CITADEL', type: 'floating', seed: 505, desc: '雲海の上に浮かぶ古城。足元はどこまでも白い。',
    sky: sky(0x2366e2, 0xdaf0ff, 0xf2f8ff, 45, 60, 0xffffff), fog: [0xe6f2ff, 1800, 7200], light: [0.7, 0xb0d0ff, 0xe0e8f0],
    cloudsea: { y: -70, deep: 0xb8cce6, shallow: 0xeef4ff, foam: 0xffffff }, castle: true,
    pal: { grass: 0x5aa84a, rock: 0x7a6e60 },
    clouds: { alt: 300, n: 30, col: 0xffffff }, weather: 'clear', grade: [1.1, 1.04, 0xffffff], base: { t: 'pad', x: 900, z: 300, y: 240, hd: 0 }, music: 'sky' },
  { name: '火山火口', en: 'MAGMA CALDERA', type: 'volcano', seed: 606, desc: '溶岩の海にそびえる火山。灰と火の粉が舞う。',
    sky: sky(0x24161a, 0xc8502a, 0x3a1a14, 10, 250, 0xff8a4a, { sunSize: 0.06 }), fog: [0x6a3024, 900, 4800], light: [0.55, 0x9a5a4a, 0x5a2a1a], night: 0.4,
    water: { level: 0, deep: 0xd8320c, shallow: 0xff9a22, foam: 0xffe89a, lava: true },
    pal: { bed: 0x2a2222, beach: 0x3a3030, low: 0x3a3232, mid: 0x2e2828, high: 0x4a4240, peak: 0x5a504a, cliff: 0x241e1e },
    clouds: { alt: 1100, n: 14, col: 0x5a4a4a }, weather: 'ash', grade: [1.15, 1.1, 0xfff0e8], base: { t: 'runway', x: -2900, z: 2200, hd: 70 }, music: 'fire' },
  { name: '砂漠遺跡', en: 'DUNE RUINS', type: 'dunes', seed: 707, desc: '風紋の砂丘と古代のピラミッド。陽炎の向こうに何かいる。',
    sky: sky(0x3a8ae0, 0xf2dcb0, 0xe0c090, 60, 140, 0xfff0d0), fog: [0xf0d8b0, 1300, 6000], light: [0.62, 0xa8c8f0, 0xc8a070],
    pal: { bed: 0xd8b070, beach: 0xe8c488, low: 0xe2bc7c, mid: 0xd8ae6c, high: 0xc8965a, peak: 0xb88650, cliff: 0xa8704a },
    clouds: { alt: 1200, n: 6, col: 0xffffff }, weather: 'clear', grade: [1.1, 1.06, 0xfff6e8], base: { t: 'runway', x: 2600, z: 2600, hd: -45 }, music: 'desert' },
  { name: '翡翠の滝', en: 'JADE FALLS', type: 'canyon', seed: 808, desc: '苔むした断崖と幾筋もの滝。翡翠色の川が谷を走る。',
    sky: sky(0x4a9ad8, 0xd8f0e8, 0xa0c8b8, 40, 30, 0xfff8e0), fog: [0xa8d8c8, 1000, 5200], light: [0.64, 0xa0d8c8, 0x5a7a50],
    water: { level: 22, deep: 0x157a6a, shallow: 0x3ad8b0, foam: 0xf0fff8 },
    pal: { bed: 0x4a6a50, beach: 0x8a9a6a, low: 0x3e8a42, mid: 0x347a3a, high: 0x4a8a3e, peak: 0x5a9a48, cliff: 0x4a5a48 },
    canyon: { plateau: 260, rough: 140, floor: 8, w: 170, falls: true }, trees: 'tree',
    clouds: { alt: 600, n: 22, col: 0xffffff }, weather: 'mist', grade: [1.12, 1.04, 0xf0fff8], base: { t: 'runway', x: -2600, z: -2800, hd: 0 }, music: 'jungle' },
  { name: '極光氷原', en: 'AURORA SHELF', type: 'ice', seed: 909, desc: '月明かりとオーロラに照らされた氷の大地。',
    sky: sky(0x030a1a, 0x14304a, 0x0a1a2a, 25, 300, 0x9ab8e0, { stars: 1, aurora: 1, moon: 1, sunSize: 0.0 }), fog: [0x0e2234, 900, 5200], light: [0.5, 0x3a6a9a, 0x2a3a4a], night: 0.9,
    water: { level: 0, deep: 0x06121e, shallow: 0x1a3a52, foam: 0xa0c8e8 },
    pal: { bed: 0x1a2a3a, beach: 0x8aa8c0, low: 0xb8d0e2, mid: 0xc8dcea, high: 0xd8e8f2, peak: 0xffffff, cliff: 0x4a5a6a },
    clouds: { alt: 900, n: 10, col: 0x6a7a9a }, weather: 'snow', grade: [1.1, 1.08, 0xe8f4ff], base: { t: 'runway', x: 2400, z: -2400, hd: 120 }, music: 'night' },
  { name: '嵐の海', en: 'STORM SEA', type: 'stormsea', seed: 1010, desc: '雷鳴と横殴りの雨。荒れる海で空母が揺れる。',
    sky: sky(0x2a3038, 0x5a6670, 0x3a4450, 40, 90, 0x9aa4ae, { sunSize: 0.0 }), fog: [0x4a545e, 600, 3800], light: [0.62, 0x6a7a8a, 0x3a4048], night: 0.2,
    water: { level: 0, deep: 0x16262e, shallow: 0x34545e, foam: 0xc8d8e0 },
    pal: { bed: 0x2a3034, beach: 0x4a5054, low: 0x3a4a3a, mid: 0x4a5048, high: 0x5a5e5a, peak: 0x6a6e6a, cliff: 0x34383a },
    clouds: { alt: 450, n: 34, col: 0x6a747e }, weather: 'storm', grade: [0.9, 1.08, 0xe8f0f4], base: { t: 'carrier', x: 0, z: 1800, hd: 180 }, music: 'storm' },
  { name: '桜の峡谷', en: 'SAKURA VALLEY', type: 'valley', seed: 1111, desc: '満開の桜が谷を埋め尽くす春の空。',
    sky: sky(0x6aa8e8, 0xffe8f0, 0xd8c8d8, 22, 80, 0xfff0e8), fog: [0xf6e0ea, 1300, 6000], light: [0.66, 0xb8c8f0, 0x8a7a6a],
    water: { level: 12, deep: 0x2a6a9a, shallow: 0x6ac0d8, foam: 0xffffff },
    pal: { bed: 0x6a7a5a, beach: 0xb8b08a, low: 0x6aa85a, mid: 0x5a9a4e, high: 0x7a8a5a, peak: 0xe8eef2, cliff: 0x7a6e62 },
    canyon: { plateau: 220, rough: 120, floor: 4, w: 380 }, trees: 'sakura',
    clouds: { alt: 800, n: 18, col: 0xffffff }, weather: 'petals', grade: [1.08, 1.02, 0xfff4f8], base: { t: 'runway', x: -2800, z: 2600, hd: 20 }, music: 'spring' },
  { name: '石柱の森', en: 'PILLAR FOREST', type: 'pillars', seed: 1212, desc: '霧に浮かぶ無数の石柱。柱の間を抜ける度胸が試される。',
    sky: sky(0x7a9ab8, 0xdde6e8, 0xb8c4c4, 18, 40, 0xfff6e8), fog: [0xc8d4d8, 800, 4400], light: [0.66, 0xb0c4d8, 0x6a7a60],
    water: { level: 0, deep: 0x2a5a5a, shallow: 0x5a9a8a, foam: 0xe8f4f0 },
    pal: { bed: 0x3a5a40, beach: 0x6a7a5a, low: 0x3e7a3e, mid: 0x4a7a40, high: 0x5a7a4a, peak: 0x7a7a6a, cliff: 0x8a8274 },
    clouds: { alt: 380, n: 30, col: 0xf0f4f4 }, weather: 'mist', grade: [1.02, 1.02, 0xf8fff8], base: { t: 'runway', x: 2700, z: 2700, hd: -30 }, music: 'jungle' },
  { name: '月夜の港', en: 'MOONLIT HARBOR', type: 'harbor', seed: 1313, desc: '灯台の光が回る夜の港町。月が海に道を作る。',
    sky: sky(0x081030, 0x2a3a6a, 0x101830, 28, 230, 0xb8c8f0, { stars: 0.8, moon: 1, sunSize: 0.0 }), fog: [0x1a2440, 900, 5000], light: [0.5, 0x3a4a8a, 0x1a2030], night: 1,
    water: { level: 0, deep: 0x0a1430, shallow: 0x1a3058, foam: 0x8aa0d0 },
    pal: { bed: 0x1a2030, beach: 0x3a3a48, low: 0x2a2c38, mid: 0x2a3a2e, high: 0x3a3e3a, peak: 0x4a4e4a, cliff: 0x2a2a30 },
    clouds: { alt: 900, n: 14, col: 0x3a4a6a }, weather: 'clear', grade: [1.1, 1.08, 0xe8f0ff], base: { t: 'carrier', x: 2400, z: 600, hd: 0 }, music: 'night' },
  { name: '赤岩メサ', en: 'RED MESA', type: 'mesa', seed: 1414, desc: '赤い地層が刻まれた峡谷。乾いた風が谷底を吹き抜ける。',
    sky: sky(0x3a7ad0, 0xf8c8a0, 0xd8a080, 35, 200, 0xfff0d8), fog: [0xe8b898, 1200, 5600], light: [0.62, 0xa8c0e8, 0xa86a4a],
    pal: { bed: 0xc87a4a, beach: 0xd88a5a, low: 0xc06a42, mid: 0xb4573a, high: 0xd07a4a, peak: 0xe8a070, cliff: 0x8a3a28 },
    canyon: { plateau: 280, rough: 60, floor: 20, w: 160, terrace: true }, trees: 'shrub',
    clouds: { alt: 1000, n: 10, col: 0xffffff }, weather: 'clear', grade: [1.12, 1.06, 0xfff4ec], base: { t: 'runway', x: 2700, z: 2600, hd: 90 }, music: 'desert' },
  { name: '浮遊群島', en: 'DRIFT ISLES', type: 'floating', seed: 1515, desc: '夕焼けに染まる浮き島の群れ。島から島へ風が渡る。',
    sky: sky(0x4a3a8a, 0xffa86a, 0xffc8a0, 8, 150, 0xffb878, { sunSize: 0.065 }), fog: [0xf0a888, 1500, 6800], light: [0.6, 0x9a8ac8, 0xc88a6a], night: 0.2,
    cloudsea: { y: -90, deep: 0xc8889a, shallow: 0xffc8b0, foam: 0xffe8d8 },
    pal: { grass: 0x6a9a4a, rock: 0x8a6a5a },
    clouds: { alt: 250, n: 26, col: 0xffd0b8 }, weather: 'clear', grade: [1.15, 1.05, 0xfff0e8], base: { t: 'pad', x: -600, z: 900, y: 160, hd: 90 }, music: 'sky' },
  { name: '霧の湿原', en: 'MIST MARSH', type: 'marsh', seed: 1616, desc: '視界の利かない深い霧。計器だけが頼りになる。',
    sky: sky(0x8a9a9a, 0xc8d0c8, 0xa8b0a8, 30, 100, 0xf0f0e0), fog: [0xb8c4bc, 260, 2600], light: [0.7, 0xb8c4c0, 0x6a7060],
    water: { level: 0.5, deep: 0x3a4a3a, shallow: 0x6a7a5a, foam: 0xb8c0a8 },
    pal: { bed: 0x4a5040, beach: 0x6a6a4a, low: 0x5a6a42, mid: 0x6a7448, high: 0x7a7a5a, peak: 0x8a8a6a, cliff: 0x5a5a4a },
    clouds: { alt: 200, n: 24, col: 0xd8e0d8 }, weather: 'mist', grade: [0.85, 1.0, 0xf0f8f0], base: { t: 'runway', x: -2400, z: 2400, hd: 135 }, music: 'mist' },
  { name: '鋼鉄要塞', en: 'IRON BASTION', type: 'fortress', seed: 1717, desc: '山々に囲まれた敵の大要塞。砲台が空を睨む。',
    sky: sky(0x4a525e, 0x9aa2a8, 0x6a7078, 35, 60, 0xe8e8e8), fog: [0x8a9298, 1000, 5000], light: [0.62, 0x8a9aa8, 0x4a4a4a],
    pal: { bed: 0x4a4a4a, beach: 0x5a5a58, low: 0x4a5a42, mid: 0x5a5e52, high: 0x6a6a66, peak: 0xd8dce0, cliff: 0x3e4044 },
    clouds: { alt: 700, n: 24, col: 0xb8bec4 }, weather: 'clear', grade: [0.95, 1.1, 0xf4f8ff], base: { t: 'runway', x: -2900, z: -2600, hd: 60 }, music: 'drive' },
  { name: '珊瑚の浅瀬', en: 'CORAL SHALLOWS', type: 'islands', shallow: true, seed: 1818, desc: 'どこまでも続くエメラルドの浅瀬。水面ぎりぎりが気持ちいい。',
    sky: sky(0x1a8ae8, 0xc8f4ff, 0x9ad8f0, 62, 300, 0xfffaf0), fog: [0xc8ecf8, 1600, 6600], light: [0.66, 0xa8d8ff, 0xc0b090],
    water: { level: 0, deep: 0x1a8ab8, shallow: 0x5ef0d8, foam: 0xffffff },
    pal: { bed: 0xe8d8a8, beach: 0xfff0c0, low: 0x5ab84a, mid: 0x4aa040, high: 0x6a8a48, peak: 0x8a8a80, cliff: 0xa89a7a },
    clouds: { alt: 750, n: 22, col: 0xffffff }, weather: 'clear', grade: [1.15, 1.04, 0xffffff], base: { t: 'carrier', x: -1800, z: -1600, hd: 45 }, music: 'sky' },
  { name: '黄金の麦原', en: 'GOLDEN PLAINS', type: 'plains', seed: 1919, desc: '風車が回る黄金色の麦畑。夕陽が穂を揺らす。',
    sky: sky(0x5a8ad0, 0xffd890, 0xe8b870, 9, 260, 0xffc878, { sunSize: 0.06 }), fog: [0xf0c890, 1300, 6000], light: [0.6, 0xa8b8e0, 0xa08048], night: 0.1,
    water: { level: 2, deep: 0x2a5a7a, shallow: 0x6aa8b8, foam: 0xfff0d0 },
    pal: { bed: 0x6a6a4a, beach: 0xa8a070, low: 0xe0b848, mid: 0x8aa848, high: 0x7a9a48, peak: 0x8a8a6a, cliff: 0x8a7a5a },
    clouds: { alt: 900, n: 20, col: 0xffe0b0 }, weather: 'clear', grade: [1.12, 1.04, 0xfff4e0], base: { t: 'runway', x: 2500, z: -2600, hd: 0 }, music: 'spring' },
  { name: '星界の門', en: 'STARGATE RIM', type: 'space', seed: 2020, desc: '大気の果て、星々の海に浮かぶ巨大な門。最後の空域。',
    sky: sky(0x000006, 0x0a0a2a, 0x02020a, 20, 40, 0xf0f4ff, { stars: 1.3, sunSize: 0.03, aurora: 0.25 }), fog: [0x06061a, 2600, 9000], light: [0.4, 0x4a4a9a, 0x1a1a2a], night: 0.8,
    pal: { grass: 0x5a5a7a, rock: 0x4a4458 },
    clouds: { alt: 0, n: 0, col: 0x6a6aa0 }, weather: 'stars', grade: [1.15, 1.12, 0xf0f0ff], base: { t: 'pad', x: 0, z: 1600, y: 120, hd: 180 }, music: 'space' }
];

/* =================== world =================== */
var WORLD = null;

function smoothstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
function distToPath(x, z, pts) {
  var best = 1e9, bi = 0, bt = 0;
  for (var i = 0; i < pts.length - 1; i++) {
    var ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
    var dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
    var t = L > 0 ? clamp(((x - ax) * dx + (z - az) * dz) / L, 0, 1) : 0;
    var px = ax + dx * t - x, pz = az + dz * t - z, d = px * px + pz * pz;
    if (d < best) { best = d; bi = i; bt = t; }
  }
  return Math.sqrt(best);
}
function makeRiverPath(rng, noise, wob, amp) {
  var pts = [], a0 = rng() * PI;
  var dx = Math.cos(a0), dz = Math.sin(a0), nx = -dz, nz = dx;
  for (var s = -5200; s <= 5200; s += 160) {
    var off = Math.sin(s / wob + rng() * 0.2) * amp + noise.fbm(s / 1300, 3.3, 3) * amp * 0.9;
    pts.push([dx * s + nx * off, dz * s + nz * off]);
  }
  return pts;
}

function World(areaId) {
  var A = AREAS[areaId];
  this.A = A; this.id = areaId;
  this.S = 9600; this.N = 192; this.half = 4800; this.cell = 50; this.limit = 4000;
  this.wl = A.water ? A.water.level : -1e4;
  this.lava = !!(A.water && A.water.lava);
  this.meshes = []; this.cgrid = {}; this.cg = 260;
  this.clouds = []; this.bases = []; this.fluids = []; this.landmarks = [];
  this.floor = -1e4; this.noGround = false;
  this.rng = RNG(A.seed); this.noise = Noise(A.seed);
  this.night = A.night || 0;
  this.paths = {};
  this.group = new THREE.Group();
}
World.prototype.add = function (mesh) { this.group.add(mesh); this.meshes.push(mesh); return mesh; };
World.prototype.dispose = function () {
  GFX.scene.remove(this.group);
  this.meshes.forEach(function (m) { if (m.geometry) m.geometry.dispose(); if (m.material && m.material.dispose) m.material.dispose(); });
  this.meshes = [];
};

/* ---- heightfield ---- */
World.prototype.groundAt = function (x, z) {
  if (this.noGround) return -1e4;
  var gx = (x + this.half) / this.cell, gz = (z + this.half) / this.cell, N = this.N;
  if (gx < 0 || gz < 0 || gx >= N || gz >= N) return this.hfun(x, z);
  var i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j, H = this.H, R = N + 1;
  var h00 = H[j * R + i], h10 = H[j * R + i + 1], h01 = H[(j + 1) * R + i], h11 = H[(j + 1) * R + i + 1];
  if (fx + fz < 1) return h00 + (h10 - h00) * fx + (h01 - h00) * fz;
  return h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
};
World.prototype.fluidAt = function (x, z) {
  var y = this.wl;
  for (var i = 0; i < this.fluids.length; i++) { var f = this.fluids[i]; if ((x - f.x) * (x - f.x) + (z - f.z) * (z - f.z) < f.r * f.r) y = Math.max(y, f.y); }
  return y;
};
World.prototype.surfaceAt = function (x, z) {
  var g = this.groundAt(x, z), w = this.fluidAt(x, z), t = this.topAt(x, z);
  return Math.max(g, w, t);
};
World.prototype.computeHeights = function () {
  var N = this.N, R = N + 1, H = new Float32Array(R * R);
  for (var j = 0; j <= N; j++) for (var i = 0; i <= N; i++) H[j * R + i] = this.hfun(-this.half + i * this.cell, -this.half + j * this.cell);
  this.H = H;
};
World.prototype.flatten = function (cx, cz, hd, len, wid, y, blend) {
  var N = this.N, R = N + 1, H = this.H, ca = Math.cos(hd), sa = Math.sin(hd);
  for (var j = 0; j <= N; j++) for (var i = 0; i <= N; i++) {
    var x = -this.half + i * this.cell - cx, z = -this.half + j * this.cell - cz;
    var u = x * ca - z * sa, v = x * sa + z * ca; // u along width, v along length
    var du = Math.max(0, Math.abs(u) - wid / 2), dv = Math.max(0, Math.abs(v) - len / 2);
    var d = Math.sqrt(du * du + dv * dv), t = 1 - smoothstep(0, blend, d);
    if (t > 0) H[j * R + i] = lerp(H[j * R + i], y, t);
  }
};

/* ---- colliders ---- */
World.prototype._ins = function (c, x0, z0, x1, z1) {
  var g = this.cg;
  for (var gx = Math.floor(x0 / g); gx <= Math.floor(x1 / g); gx++) for (var gz = Math.floor(z0 / g); gz <= Math.floor(z1 / g); gz++) {
    var k = gx + ',' + gz; (this.cgrid[k] || (this.cgrid[k] = [])).push(c);
  }
};
World.prototype.addBox = function (x0, y0, z0, x1, y1, z1, tag) { var c = { t: 0, x0: Math.min(x0, x1), y0: y0, z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1: y1, z1: Math.max(z0, z1), tag: tag }; this._ins(c, c.x0, c.z0, c.x1, c.z1); return c; };
World.prototype.addCyl = function (x, z, r, y0, y1, tag) { var c = { t: 1, x: x, z: z, r: r, y0: y0, y1: y1, tag: tag }; this._ins(c, x - r, z - r, x + r, z + r); return c; };
World.prototype.addSph = function (x, y, z, r, tag) { var c = { t: 2, x: x, y: y, z: z, r: r, tag: tag }; this._ins(c, x - r, z - r, x + r, z + r); return c; };
World.prototype.near = function (x, z) { return this.cgrid[Math.floor(x / this.cg) + ',' + Math.floor(z / this.cg)]; };
World.prototype.collide = function (x, y, z, r) {
  var L = this.near(x, z); if (!L) return null;
  for (var i = 0; i < L.length; i++) {
    var c = L[i];
    if (c.dead) continue;
    if (c.t === 0) { if (x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r && y > c.y0 - r && y < c.y1 + r) return c; }
    else if (c.t === 1) { var dx = x - c.x, dz = z - c.z; if (y > c.y0 - r && y < c.y1 + r && dx * dx + dz * dz < (c.r + r) * (c.r + r)) return c; }
    else { var ex = x - c.x, ey = y - c.y, ez = z - c.z; if (ex * ex + ey * ey + ez * ez < (c.r + r) * (c.r + r)) return c; }
  }
  return null;
};
World.prototype.topAt = function (x, z) {
  var L = this.near(x, z), top = -1e4; if (!L) return top;
  for (var i = 0; i < L.length; i++) {
    var c = L[i]; if (c.dead) continue;
    if (c.t === 0) { if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) top = Math.max(top, c.y1); }
    else if (c.t === 1) { var dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < c.r * c.r) top = Math.max(top, c.y1); }
    else { var ex = x - c.x, ez = z - c.z, q = c.r * c.r - ex * ex - ez * ez; if (q > 0) top = Math.max(top, c.y + Math.sqrt(q)); }
  }
  return top;
};
/* free-air check for placing things */
World.prototype.baseAt = function (x, z) {
  for (var i = 0; i < this.bases.length; i++) {
    var b = this.bases[i], dx = x - b.x, dz = z - b.z, c = Math.cos(b.hd), s = Math.sin(b.hd);
    var u = dx * c - dz * s, v = dx * s + dz * c;
    if (Math.abs(u) < b.wid / 2 + 2 && Math.abs(v) < b.len / 2) return b;
  }
  return null;
};
/* local coords of a point relative to a base: u = lateral, v = along length (+v is the approach end) */
World.prototype.baseLocal = function (b, x, z, out) {
  var dx = x - b.x, dz = z - b.z, c = Math.cos(b.hd), s = Math.sin(b.hd);
  out.u = dx * c - dz * s; out.v = dx * s + dz * c; return out;
};
World.prototype.clearAt = function (x, y, z, r) { return y > this.surfaceAt(x, z) + r && !this.collide(x, y, z, r); };

/* ---- instancing helper ---- */
World.prototype.instances = function (geo, list, detAmt) {
  if (!list.length) return null;
  var mat = litMat({ detail: TEX.detail, detAmt: detAmt === undefined ? 0.25 : detAmt });
  var im = new THREE.InstancedMesh(geo, mat, list.length), m = new M4(), q = new QT(), s = new V3(), p = new V3();
  for (var i = 0; i < list.length; i++) {
    var e = list[i];
    q.setFromAxisAngle(UP, e[3]); s.set(e[4], e[5] || e[4], e[4]); p.set(e[0], e[1], e[2]);
    m.compose(p, q, s); im.setMatrixAt(i, m);
  }
  im.instanceMatrix.needsUpdate = true;
  im.frustumCulled = false;
  this.add(im);
  return im;
};

/* ---- facade buildings ---- */
function FB() { this.P = []; this.N = []; this.UV = []; this.CE = []; this.TI = []; }
FB.prototype.quad = function (a, b, c, d, n, uv, cell, tint) {
  var cx = (cell % 4) * 0.25, cy = 0.75 - Math.floor(cell / 4) * 0.25, self = this;
  [[a, uv[0]], [b, uv[1]], [c, uv[2]], [a, uv[0]], [c, uv[2]], [d, uv[3]]].forEach(function (e) {
    self.P.push(e[0][0], e[0][1], e[0][2]); self.N.push(n[0], n[1], n[2]); self.UV.push(e[1][0], e[1][1]); self.CE.push(cx, cy); self.TI.push(tint[0], tint[1], tint[2]);
  });
};
FB.prototype.box = function (x0, y0, z0, x1, y1, z1, cell, roofCell, tint, scale) {
  var s = scale || 32, w = x1 - x0, d = z1 - z0, h = y1 - y0, v0 = 0, v1 = h / s;
  tint = tint || [1, 1, 1];
  this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [[0, v0], [w / s, v0], [w / s, v1], [0, v1]], cell, tint);
  this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [[0, v0], [w / s, v0], [w / s, v1], [0, v1]], cell, tint);
  this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [[0, v0], [d / s, v0], [d / s, v1], [0, v1]], cell, tint);
  this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [[0, v0], [d / s, v0], [d / s, v1], [0, v1]], cell, tint);
  this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [[0, 0], [w / s, 0], [w / s, d / s], [0, d / s]], roofCell, tint);
};
FB.prototype.build = function () {
  var g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(this.UV, 2));
  g.setAttribute('cell', new THREE.Float32BufferAttribute(this.CE, 2));
  g.setAttribute('tint', new THREE.Float32BufferAttribute(this.TI, 3));
  g.computeBoundingSphere();
  return g;
};

/* =================== terrain generators =================== */
var GEN = {};
function ringMountains(x, z, n, h) {
  var r = Math.sqrt(x * x + z * z);
  var t = smoothstep(3900, 4800, r);
  return t * (h || 520) * (0.55 + 0.45 * n.ridge(x / 900, z / 900, 3));
}
GEN.islands = function (W, A) {
  var r = W.rng, n = W.noise, isl = [];
  var shallow = !!A.shallow;
  isl.push({ x: -300, z: -200, r: shallow ? 520 : 950, h: shallow ? 40 : 240 });
  var cnt = shallow ? 16 : 10;
  for (var i = 0; i < 80 && isl.length < cnt; i++) {
    var a = r() * TAU, d = r.range(900, 3600), x = Math.cos(a) * d, z = Math.sin(a) * d;
    var ok = true;
    isl.forEach(function (o) { if (Math.hypot(o.x - x, o.z - z) < o.r + 500) ok = false; });
    if (A.base && Math.hypot(A.base.x - x, A.base.z - z) < 700) ok = false;
    if (ok) isl.push({ x: x, z: z, r: r.range(shallow ? 120 : 220, shallow ? 380 : 620), h: r.range(shallow ? 10 : 30, shallow ? 40 : 150) });
  }
  W.isl = isl;
  W.hfun = function (x, z) {
    var base = shallow ? -4.2 + n.fbm(x / 520, z / 520, 3) * 3.4 : -34 + n.fbm(x / 900, z / 900, 3) * 10;
    if (shallow) { var bar = n.ridge(x / 700 + 9, z / 700, 3); if (bar > 0.72) base = Math.max(base, -0.6 + (bar - 0.72) * 9); }
    for (var i = 0; i < isl.length; i++) {
      var o = isl[i], d = Math.hypot(x - o.x, z - o.z) / o.r;
      if (d > 1.7) continue;
      var f = d < 1 ? Math.pow(1 - d * d, 1.3) : 0;
      var shelf = d < 1.7 ? (1.7 - d) / 0.7 : 0;
      var nn = 0.7 + 0.6 * n.fbm(x / 300 + i * 7, z / 300, 3);
      var v = -5 + (o.h + 5) * f * nn;
      if (i === 0 && !shallow) v += n.ridge(x / 260, z / 260, 3) * 160 * f * f;
      v = Math.max(v, lerp(base, -2.5, clamp(shelf, 0, 1)));
      if (v > base) base = v;
    }
    var rr = Math.sqrt(x * x + z * z);
    if (rr > 4400) base = lerp(base, -40, smoothstep(4400, 5200, rr));
    return base;
  };
};
GEN.city = function (W, A, harbor) {
  var n = W.noise;
  W.hfun = function (x, z) {
    var h = 2.5 + n.fbm(x / 800, z / 800, 2) * 0.8;
    var coast = harbor ? (x * 0.9 + z * 0.2 + n.fbm(x / 900, z / 900, 3) * 400) : (x * 0.75 + z * 0.45 + n.fbm(x / 900, z / 900, 3) * 300);
    var c0 = harbor ? 1100 : 2350;
    h = lerp(h, -20, smoothstep(c0, c0 + 220, coast));
    var r = Math.max(Math.abs(x), Math.abs(z));
    h += smoothstep(2700, 4200, r) * (60 + n.ridge(x / 700, z / 700, 3) * 380) * (coast < c0 ? 1 : 0.2);
    return h;
  };
  W.coastFn = function (x, z) { return (harbor ? (x * 0.9 + z * 0.2 + n.fbm(x / 900, z / 900, 3) * 400) : (x * 0.75 + z * 0.45 + n.fbm(x / 900, z / 900, 3) * 300)) < (harbor ? 1050 : 2300); };
};
GEN.harbor = function (W, A) { GEN.city(W, A, true); };
GEN.canyon = function (W, A) {
  var n = W.noise, r = W.rng, C = A.canyon;
  var path = makeRiverPath(r, n, 1100, C.w > 300 ? 900 : 1300);
  W.paths.river = path;
  W.hfun = function (x, z) {
    var d = distToPath(x, z, path);
    var plateau = C.plateau + n.ridge(x / 1300, z / 1300, 4) * C.rough + n.fbm(x / 300, z / 300, 2) * 20;
    var w = C.w * (0.8 + 0.5 * (n.fbm(x / 1500 + 5, z / 1500, 2) + 0.5));
    var t = smoothstep(w * 0.42, w * 1.3, d);
    if (C.terrace) { var q = t * 4; t = (Math.floor(q) + smoothstep(0.55, 1, q - Math.floor(q))) / 4; }
    var flo = C.floor + n.fbm(x / 400, z / 400, 2) * 6;
    var h = lerp(flo, plateau, t);
    if (C.w > 300) h = lerp(flo, plateau, Math.pow(t, 1.6));
    return h + ringMountains(x, z, n, 300);
  };
};
GEN.valley = GEN.canyon;
GEN.mesa = function (W, A) {
  GEN.canyon(W, A);
  var base = W.hfun, n = W.noise, r = W.rng, mesas = [];
  for (var i = 0; i < 9; i++) mesas.push({ x: r.range(-3400, 3400), z: r.range(-3400, 3400), r: r.range(150, 380), h: r.range(140, 300) });
  W.mesas = mesas;
  W.hfun = function (x, z) {
    var h = base(x, z);
    for (var i = 0; i < mesas.length; i++) {
      var m = mesas[i], d = Math.hypot(x - m.x, z - m.z) + n.fbm(x / 120, z / 120, 2) * 60;
      h = Math.max(h, m.h * (1 - smoothstep(m.r - 30, m.r + 30, d)));
    }
    return h;
  };
};
GEN.grid = function (W) { W.hfun = function (x, z) { var r = Math.max(Math.abs(x), Math.abs(z)); return smoothstep(4000, 4600, r) * 260; }; };
GEN.volcano = function (W) {
  var n = W.noise;
  W.hfun = function (x, z) {
    var r = Math.sqrt(x * x + z * z);
    var t = Math.max(0, 1 - r / 2900);
    var h = -24 + 1000 * Math.pow(t, 1.7) + n.ridge(x / 300, z / 300, 3) * 90 * t + n.fbm(x / 700, z / 700, 3) * 40;
    if (r < 460) h = Math.min(h, 560 + Math.pow(r / 460, 2) * 230);
    var outer = n.fbm(x / 600 + 3, z / 600, 3);
    if (r > 3000 && outer > 0.15) h = Math.max(h, (outer - 0.15) * 260);
    return h + ringMountains(x, z, n, 420);
  };
  W.fluids.push({ x: 0, z: 0, r: 430, y: 600 });
};
GEN.dunes = function (W) {
  var n = W.noise, r = W.rng, mesas = [];
  for (var i = 0; i < 6; i++) mesas.push({ x: r.range(-3300, 3300), z: r.range(-3300, 3300), r: r.range(180, 420), h: r.range(120, 220) });
  W.mesas = mesas;
  W.hfun = function (x, z) {
    var s = Math.sin((x * 0.7 + z * 0.35) / 170 + n.fbm(x / 600, z / 600, 2) * 4);
    var h = 30 + Math.pow(Math.abs(s), 0.7) * 22 + n.fbm(x / 1100, z / 1100, 3) * 70;
    for (var i = 0; i < mesas.length; i++) {
      var m = mesas[i], d = Math.hypot(x - m.x, z - m.z) + n.fbm(x / 140, z / 140, 2) * 70;
      h = Math.max(h, m.h * (1 - smoothstep(m.r - 25, m.r + 25, d)));
    }
    return h + ringMountains(x, z, n, 360);
  };
};
GEN.pillars = function (W) {
  var n = W.noise, r = W.rng;
  var path = makeRiverPath(r, n, 1300, 900); W.paths.river = path;
  W.hfun = function (x, z) {
    var d = distToPath(x, z, path);
    var h = 14 + n.fbm(x / 500, z / 500, 3) * 22;
    h = lerp(-6, h, smoothstep(40, 160, d));
    return h + ringMountains(x, z, n, 500);
  };
};
GEN.plains = function (W) {
  var n = W.noise, r = W.rng;
  var path = makeRiverPath(r, n, 1600, 900); W.paths.river = path;
  W.hfun = function (x, z) {
    var d = distToPath(x, z, path);
    var h = 18 + n.fbm(x / 1400, z / 1400, 3) * 70 + n.fbm(x / 400, z / 400, 2) * 6;
    h = lerp(-4, h, smoothstep(30, 140, d));
    return h + ringMountains(x, z, n, 260);
  };
};
GEN.ice = function (W) {
  var n = W.noise;
  W.hfun = function (x, z) {
    var h = 6 + n.fbm(x / 400, z / 400, 2) * 2.5;
    var crack = n.ridge(x / 1100, z / 1100, 3);
    if (crack > 0.83) h = lerp(h, -12, smoothstep(0.83, 0.9, crack));
    return h + ringMountains(x, z, n, 600);
  };
};
GEN.marsh = function (W) {
  var n = W.noise;
  W.hfun = function (x, z) { return 0.9 + n.fbm(x / 260, z / 260, 3) * 4 + n.fbm(x / 1400, z / 1400, 2) * 6 + ringMountains(x, z, n, 200); };
};
GEN.fortress = function (W) {
  var n = W.noise;
  W.hfun = function (x, z) {
    var r = Math.sqrt(x * x + z * z);
    var m = 60 + n.ridge(x / 900, z / 900, 4) * 520;
    var plat = 150;
    var h = lerp(plat, m, smoothstep(900, 1500, r));
    var vall = Math.abs(n.fbm(x / 1600, z / 1600, 2));
    if (r > 1500 && vall < 0.08) h = lerp(h, 80, smoothstep(0.08, 0.0, vall));
    return h + ringMountains(x, z, n, 300);
  };
};
GEN.stormsea = function (W) {
  var n = W.noise, r = W.rng, rocks = [];
  for (var i = 0; i < 9; i++) { var a = r() * TAU, d = r.range(600, 3600); rocks.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: r.range(90, 260), h: r.range(40, 160) }); }
  W.hfun = function (x, z) {
    var h = -40 + n.fbm(x / 900, z / 900, 3) * 8;
    for (var i = 0; i < rocks.length; i++) { var o = rocks[i], d = Math.hypot(x - o.x, z - o.z) / o.r; if (d < 1.2) h = Math.max(h, -8 + (o.h + 8) * Math.pow(Math.max(0, 1 - d), 0.8) * (0.7 + 0.6 * n.ridge(x / 90, z / 90, 2))); }
    return h;
  };
};
GEN.floating = function (W) { W.noGround = true; W.hfun = function () { return -1e4; }; W.floor = -320; };
GEN.space = function (W) { W.noGround = true; W.hfun = function () { return -1e4; }; W.floor = -900; };

/* =================== build =================== */
function buildWorld(areaId) {
  var W = new World(areaId), A = W.A, r = W.rng, n = W.noise;
  GEN[A.type](W, A);
  if (!W.noGround) W.computeHeights();
  setupAtmosphere(W);
  // base (flattening before terrain mesh)
  var b = A.base;
  if (b.t === 'runway' && !W.noGround) {
    var len = b.len || 900, hd = b.hd * DEG;
    var y0 = Math.max(W.groundAt(b.x, b.z), W.wl + 3);
    if (A.type === 'canyon' || A.type === 'mesa' || A.type === 'valley') y0 = Math.max(y0, W.hfun(b.x, b.z));
    W.flatten(b.x, b.z, hd, len + 120, 160, y0, 220);
    W.bases.push({ t: 'runway', x: b.x, z: b.z, y: y0, hd: hd, len: len, wid: 40 });
  }
  if (!W.noGround) buildTerrainMesh(W);
  if (A.water) buildWater(W);
  if (A.cloudsea) buildCloudSea(W);
  if (W.fluids.length) W.fluids.forEach(function (f) { buildLavaDisk(W, f); });
  PROPGEN[A.type] ? PROPGEN[A.type](W, A) : null;
  // bases
  if (b.t === 'carrier') buildCarrier(W, b.x, b.z, b.hd * DEG);
  W.bases.forEach(function (bs) { if (bs.t === 'runway') buildRunway(W, bs); });
  if (b.t === 'pad') buildPad(W, b);
  buildClouds(W);
  buildMinimap(W);
  W.spawn = spawnFor(W);
  GFX.scene.add(W.group);
  return W;
}

function setupAtmosphere(W) {
  var A = W.A, s = A.sky, su = GFX.sky.material.uniforms;
  su.uZen.value.setHex(s.zen); su.uHor.value.setHex(s.hor); su.uLow.value.setHex(s.low);
  var el = s.el * DEG, az = s.az * DEG;
  U.uSunDir.value.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).normalize();
  U.uSunCol.value.setHex(s.sunCol);
  su.uSunSize.value = s.sunSize === undefined ? 0.045 : s.sunSize;
  su.uStars.value = s.stars || 0; su.uAurora.value = s.aurora || 0; su.uMoon.value = s.moon || 0;
  su.uSunDisc.value.setHex(mixHex(s.sunCol, 0xffffff, 0.5));
  su.uMoonDir.value.copy(U.uSunDir.value).multiplyScalar(-1); su.uMoonDir.value.y = Math.abs(su.uMoonDir.value.y) + 0.35; su.uMoonDir.value.normalize();
  if (s.moon) { su.uMoonDir.value.copy(U.uSunDir.value); su.uMoonDir.value.y = Math.max(0.3, su.uMoonDir.value.y); su.uMoonDir.value.normalize(); }
  U.uFogCol.value.setHex(A.fog[0]); U.uFogNear.value = A.fog[1]; U.uFogFar.value = A.fog[2];
  U.uAmb.value = A.light[0]; U.uSkyCol.value.setHex(A.light[1]); U.uGndCol.value.setHex(A.light[2]);
  U.uNight.value = A.night || 0;
  var pu = GFX.post.mat.uniforms, g = A.grade || [1, 1, 0xffffff];
  pu.uSat.value = g[0]; pu.uCon.value = g[1]; pu.uTint.value.setHex(g[2]);
}

function terrainColor(W, h, slope, x, z, rng) {
  var P = W.A.pal, wl = W.wl, t = W.A.type, n = W.noise, c;
  if (h < wl - 0.5) c = P.bed;
  else if (h < wl + 4 && t !== 'grid' && t !== 'city' && t !== 'harbor') c = P.beach;
  else if (h < 70) c = P.low; else if (h < 220) c = P.mid; else if (h < 480) c = P.high; else c = P.peak;
  if (t === 'canyon' || t === 'valley' || t === 'mesa' || t === 'pillars') {
    if (h < wl + 3 && W.wl > -1000) c = P.beach;
    else if (h < 60) c = P.low; else if (h < 200) c = P.mid; else c = P.high;
  }
  if (slope > 0.42) c = P.cliff; else if (slope > 0.28) c = mixHex(c, P.cliff, 0.5);
  if (t === 'mesa') { var band = Math.floor(h / 22) % 3; c = band === 0 ? P.mid : band === 1 ? P.high : P.cliff; if (slope < 0.2 && h > 60) c = P.peak; }
  if (t === 'canyon' && W.A.trees === 'snowpine' && slope < 0.3 && h > W.wl + 2) c = mixHex(P.low, 0xffffff, 0.3);
  if (t === 'plains' && h > W.wl + 1.5 && slope < 0.25) {
    var fx = Math.floor((x + 9000) / 220), fz = Math.floor((z + 9000) / 160), hh = (fx * 73856093 ^ fz * 19349663) >>> 0;
    var k = hh % 5; c = k === 0 ? 0xe8c050 : k === 1 ? 0xd8a840 : k === 2 ? 0x8aa848 : k === 3 ? 0xf0d070 : 0x9a8a50;
  }
  if ((t === 'city' || t === 'harbor') && h > 0.5 && slope < 0.15) c = W.night > 0.5 ? 0x2a2c36 : 0x706c78;
  if (t === 'fortress' && slope < 0.1 && h > 140 && h < 160) c = 0x5a5e62;
  if (t === 'ice' && h < W.wl + 1 && h > W.wl - 2) c = 0x8aa8c0;
  var patch = n.fbm(x / 230 + 17, z / 230 - 9, 3);
  if (slope < 0.3 && h > W.wl + 3 && t !== 'grid' && t !== 'city' && t !== 'harbor' && t !== 'plains') {
    if (patch > 0.18) c = mixHex(c, shadeHex(c, 0.82), 0.8);
    else if (patch < -0.22) c = mixHex(c, mixHex(c, 0xfff2c0, 0.25), 0.8);
  }
  var j = 1 + (rng() - 0.5) * 0.09 + n.fbm(x / 160, z / 160, 2) * 0.1;
  return shadeHex(c, j);
}

function buildTerrainMesh(W) {
  var N = W.N, R = N + 1, H = W.H, cell = W.cell, half = W.half, rng = RNG(W.A.seed + 5);
  var tris = N * N * 2, P = new Float32Array(tris * 9), NN = new Float32Array(tris * 9), C = new Float32Array(tris * 9);
  var k = 0, a = new V3(), b = new V3(), c = new V3(), e1 = new V3(), e2 = new V3(), nrm = new V3();
  function emit(ax, az, ah, bx, bz, bh, cx, cz, ch) {
    a.set(ax, ah, az); b.set(bx, bh, bz); c.set(cx, ch, cz);
    e1.subVectors(b, a); e2.subVectors(c, a); nrm.crossVectors(e1, e2).normalize();
    if (nrm.y < 0) { nrm.negate(); var t = b; b = c; c = t; }
    var hAvg = (ah + bh + ch) / 3, col = terrainColor(W, hAvg, 1 - nrm.y, (ax + bx + cx) / 3, (az + bz + cz) / 3, rng), rgb = hexRGB(col);
    [a, b, c].forEach(function (v) { P[k] = v.x; P[k + 1] = v.y; P[k + 2] = v.z; NN[k] = nrm.x; NN[k + 1] = nrm.y; NN[k + 2] = nrm.z; C[k] = rgb[0]; C[k + 1] = rgb[1]; C[k + 2] = rgb[2]; k += 3; });
  }
  for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) {
    var x0 = -half + i * cell, z0 = -half + j * cell, x1 = x0 + cell, z1 = z0 + cell;
    var h00 = H[j * R + i], h10 = H[j * R + i + 1], h01 = H[(j + 1) * R + i], h11 = H[(j + 1) * R + i + 1];
    if (W.wl > -1000 && h00 < W.wl - 60 && h10 < W.wl - 60 && h01 < W.wl - 60 && h11 < W.wl - 60) continue;
    emit(x0, z0, h00, x1, z0, h10, x0, z1, h01);
    emit(x1, z0, h10, x1, z1, h11, x0, z1, h01);
  }
  var g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P.subarray(0, k), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(NN.subarray(0, k), 3));
  g.setAttribute('color', new THREE.BufferAttribute(C.subarray(0, k), 3));
  g.computeBoundingSphere();
  var m = terrainMat();
  if (W.A.grid) { m.uniforms.uGrid.value = W.A.grid[1]; m.uniforms.uGridCol.value.setHex(W.A.grid[0]); }
  var mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false;
  W.add(mesh); W.terrain = mesh;
}

function heightTexture(W) {
  var S = 256, d = new Uint8Array(S * S * 4);
  for (var j = 0; j < S; j++) for (var i = 0; i < S; i++) {
    var x = -W.half + (i + 0.5) / S * W.S, z = -W.half + (j + 0.5) / S * W.S;
    var h = W.noGround ? -100 : W.groundAt(x, z);
    var v = clamp(Math.round((h - W.wl) * 2 + 128), 0, 255), o = (j * S + i) * 4;
    d[o] = d[o + 1] = d[o + 2] = v; d[o + 3] = 255;
  }
  var t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
function buildWater(W) {
  var A = W.A, wa = A.water;
  var ht = heightTexture(W);
  var mat = waterMat(ht, [-W.half, -W.half, W.S, W.S], 0, wa.deep, wa.shallow, wa.foam, wa.lava);
  if (A.type === 'stormsea') mat.uniforms.uAmp.value = 2.2;
  var g = new THREE.PlaneBufferGeometry(W.S, W.S, 64, 64); g.rotateX(-PI / 2);
  var mesh = new THREE.Mesh(g, mat); mesh.position.y = W.wl; mesh.frustumCulled = false; W.add(mesh);
  var big = 26000, inner = W.S / 2;
  [[0, -(inner + big) / 2, big * 2 + W.S, big], [0, (inner + big) / 2, big * 2 + W.S, big], [-(inner + big) / 2, 0, big, W.S], [(inner + big) / 2, 0, big, W.S]].forEach(function (q) {
    var gg = new THREE.PlaneBufferGeometry(q[2], q[3], 2, 2); gg.rotateX(-PI / 2);
    var mm = new THREE.Mesh(gg, mat); mm.position.set(q[0], W.wl, q[1]); mm.frustumCulled = false; W.add(mm);
  });
  W.water = mesh;
}
function buildCloudSea(W) {
  var cs = W.A.cloudsea;
  var ht = heightTexture(W);
  var mat = waterMat(ht, [-W.half, -W.half, W.S, W.S], 0, cs.deep, cs.shallow, cs.foam, true);
  mat.uniforms.uAmp.value = 3; mat.uniforms.uFlow.value = 0.35; mat.uniforms.uScale.value = 280;
  var g = new THREE.PlaneBufferGeometry(40000, 40000, 40, 40); g.rotateX(-PI / 2);
  var mesh = new THREE.Mesh(g, mat); mesh.position.y = cs.y; mesh.frustumCulled = false; W.add(mesh);
  W.seaY = cs.y;
}
function buildLavaDisk(W, f) {
  var mat = waterMat(heightTexture(W), [-W.half, -W.half, W.S, W.S], 0, 0xd8320c, 0xff9a22, 0xffe89a, true);
  var g = new THREE.CircleBufferGeometry(f.r + 20, 24); g.rotateX(-PI / 2);
  var mesh = new THREE.Mesh(g, mat); mesh.position.set(f.x, f.y, f.z); W.add(mesh);
}

/* =================== props per type =================== */
var PROPGEN = {};
function scatter(W, count, fn, tries) {
  var out = [], r = W.rng;
  for (var i = 0; i < (tries || count * 6) && out.length < count; i++) {
    var x = r.range(-W.limit - 300, W.limit + 300), z = r.range(-W.limit - 300, W.limit + 300);
    var res = fn(x, z, r); if (res) out.push(res);
  }
  return out;
}
function slopeAt(W, x, z) { var e = 12, h = W.groundAt(x, z); return Math.max(Math.abs(W.groundAt(x + e, z) - h), Math.abs(W.groundAt(x, z + e) - h)) / e; }
function nearBase(W, x, z, d) { var b = W.A.base; return Math.hypot(x - b.x, z - b.z) < (d || 700); }

PROPGEN.islands = function (W, A) {
  var palms = scatter(W, A.shallow ? 500 : 900, function (x, z, r) {
    var h = W.groundAt(x, z); if (h < W.wl + 1.5 || h > 40 || slopeAt(W, x, z) > 0.4) return null;
    return [x, h - 0.5, z, r() * TAU, r.range(0.9, 1.4)];
  });
  W.instances(PROPS.palm, palms);
  var trees = scatter(W, 900, function (x, z, r) {
    var h = W.groundAt(x, z); if (h < 18 || slopeAt(W, x, z) > 0.55) return null;
    return [x, h - 1, z, r() * TAU, r.range(1.2, 2.2)];
  });
  W.instances(PROPS.tree, trees);
  var rocks = scatter(W, 120, function (x, z, r) { var h = W.groundAt(x, z); if (h < W.wl - 6 || h > W.wl + 2) return null; return [x, h, z, r() * TAU, r.range(1, 3)]; });
  W.instances(PROPS.rock, rocks);
  // lighthouse + radar on main island
  var m = new MB(5), i0 = W.isl[0];
  var hx = i0.x + i0.r * 0.55, hz = i0.z;
  var hy = W.groundAt(hx, hz);
  if (hy > 2) { m.push().tr(hx, hy - 1, hz); mbRadar(m); m.pop(); W.addCyl(hx, hz, 8, hy - 5, hy + 16); }
  W.add(new THREE.Mesh(m.build(), litMat({ detAmt: 0.2 })));
};
PROPGEN.city = function (W, A, harbor) {
  var r = W.rng, fb = new FB(), night = W.night > 0.5, ext = new MB(9);
  var block = 160, ave = 480, street = 36, lim = harbor ? 1920 : 2880;
  var dayCells = [0, 1, 2, 3], nightCells = [4, 5, 6, 4], dusk = W.night > 0.3 && !night;
  // race loop: avenues at z=-ave, z=+ave, x=-ave, x=+ave (rectangle)
  var loopR = harbor ? ave : ave * 2;
  W.paths.cityLoop = { r: loopR };
  for (var bx = -lim; bx < lim; bx += block) for (var bz = -lim; bz < lim; bz += block) {
    var cx = bx + block / 2, cz = bz + block / 2;
    if (!W.coastFn(cx, cz) || !W.coastFn(bx, bz) || !W.coastFn(bx + block, bz + block)) continue;
    var g = W.groundAt(cx, cz); if (g < 1 || g > 12) continue;
    if (nearBase(W, cx, cz, 900)) continue;
    // avenue gaps (wider streets)
    var onAve = function (v) { return Math.abs(((v % ave) + ave) % ave) < 1; };
    var x0 = bx + street / 2 + (onAve(bx) ? 40 : 0), x1 = bx + block - street / 2 - (onAve(bx + block) ? 40 : 0);
    var z0 = bz + street / 2 + (onAve(bz) ? 40 : 0), z1 = bz + block - street / 2 - (onAve(bz + block) ? 40 : 0);
    // plazas at race-loop corners
    var cornerNear = (Math.abs(Math.abs(cx) - loopR) < 260 && Math.abs(Math.abs(cz) - loopR) < 260);
    if (cornerNear) { W.lmPark = true; continue; }
    var dc = Math.hypot(cx, cz);
    var tall = 30 + 300 * Math.exp(-Math.pow(dc / (harbor ? 700 : 1100), 2)) * r.range(0.5, 1.2) + r.range(0, 40);
    if (r() < 0.07) continue;
    var split = r() < 0.5 ? 1 : 2;
    for (var s = 0; s < split; s++) for (var t = 0; t < split; t++) {
      var sx0 = lerp(x0, x1, s / split) + (s ? 4 : 0), sx1 = lerp(x0, x1, (s + 1) / split) - (s + 1 < split ? 4 : 0);
      var sz0 = lerp(z0, z1, t / split) + (t ? 4 : 0), sz1 = lerp(z0, z1, (t + 1) / split) - (t + 1 < split ? 4 : 0);
      var hh = Math.max(14, tall * r.range(0.45, 1.05));
      var cells = night || (dusk && r() < 0.45) ? nightCells : dayCells;
      var cell = hh > 140 ? cells[2] : hh > 60 ? cells[0] : cells[r.int(0, 3)];
      if (night && r() < 0.12) cell = 7;
      var tint = [r.range(0.9, 1.08), r.range(0.9, 1.05), r.range(0.9, 1.08)];
      fb.box(sx0, g - 2, sz0, sx1, g + hh, sz1, cell, 8, tint);
      W.addBox(sx0, g - 2, sz0, sx1, g + hh, sz1, 'bld');
      if (hh > 120 && r() < 0.5) {
        var ix = (sx0 + sx1) / 2, iz = (sz0 + sz1) / 2, iw = (sx1 - sx0) * 0.3;
        fb.box(ix - iw, g + hh, iz - iw, ix + iw, g + hh + hh * 0.18, iz + iw, cell, 8, tint);
        W.addBox(ix - iw, g + hh, iz - iw, ix + iw, g + hh * 1.18, iz + iw, 'bld');
        ext.push().tr(ix, g + hh * 1.18 + 14, iz).cyl(0.8, 0.3, 28, 4, 0x8a8e96).pop();
        ext.push().tr(ix, g + hh * 1.18 + 29, iz).box(2, 2, 2, 0xff3020, { em: 1 }).pop();
      }
    }
  }
  // skybridges over the race loop avenues
  for (var k = -2; k <= 2; k++) {
    if (k === 0) continue;
    var bzb = k * 230;
    var gy = W.groundAt(loopR, bzb); if (gy < 1) continue;
    fb.box(loopR - 70, gy + 52, bzb - 6, loopR + 70, gy + 60, bzb + 6, night ? 6 : 2, 8, [1, 1, 1]);
    W.addBox(loopR - 70, gy + 52, bzb - 6, loopR + 70, gy + 60, bzb + 6, 'bld');
  }
  W.add(new THREE.Mesh(fb.build(), facadeMat()));
  // park trees
  var trees = scatter(W, 900, function (x, z, rr) {
    var h = W.groundAt(x, z); if (h < 1 || !W.coastFn(x, z)) return null;
    if (W.collide(x, h + 4, z, 6)) return null;
    var dx = Math.abs(((x % block) + block) % block - block / 2), dz = Math.abs(((z % block) + block) % block - block / 2);
    if (dx > 54 || dz > 54) return null;
    return [x, h - 1, z, rr() * TAU, rr.range(1.0, 1.6)];
  }, 9000);
  W.instances(PROPS.tree, trees);
  var hill = scatter(W, 500, function (x, z, rr) { var h = W.groundAt(x, z); if (h < 30) return null; return [x, h - 1, z, rr() * TAU, rr.range(1.4, 2.4)]; });
  W.instances(PROPS.tree, hill);
  if (harbor) {
    ext.push().tr(1350, W.groundAt(1350, -1500) - 1, -1500); mbLighthouse(ext); ext.pop();
    W.addCyl(1350, -1500, 6, -10, W.groundAt(1350, -1500) + 40);
    W.landmarks.push({ x: 1350, y: W.groundAt(1350, -1500) + 34, z: -1500, kind: 'lighthouse' });
    for (var c = 0; c < 5; c++) { var px = 1000 + c * 10, pz = -600 + c * 260, py = W.groundAt(px - 100, pz); ext.push().tr(px - 100, Math.max(py, 2), pz); mbCrane(ext); ext.pop(); W.addBox(px - 102, 0, pz - 2, px - 98, Math.max(py, 2) + 42, pz + 2); }
  }
  W.add(new THREE.Mesh(ext.build(), litMat({ detAmt: 0.2 })));
};
PROPGEN.harbor = function (W, A) { PROPGEN.city(W, A, true); };
PROPGEN.canyon = function (W, A) {
  var kind = A.trees || 'tree', geo = PROPS[kind] || PROPS.tree;
  var trees = scatter(W, kind === 'sakura' ? 1600 : 1200, function (x, z, r) {
    var h = W.groundAt(x, z); if (h < W.wl + 2 || slopeAt(W, x, z) > 0.5) return null;
    if (nearBase(W, x, z, 520)) return null;
    return [x, h - 1, z, r() * TAU, r.range(1.1, 2.0)];
  });
  W.instances(geo, trees);
  var rocks = scatter(W, 160, function (x, z, r) { var h = W.groundAt(x, z); if (h < W.wl) return null; return [x, h, z, r() * TAU, r.range(1.5, 4)]; });
  W.instances(PROPS.rock, rocks);
  var m = new MB(6);
  if (A.canyon && A.canyon.falls) {
    // waterfalls along canyon walls
    var path = W.paths.river, rr = W.rng;
    for (var i = 6; i < path.length - 6; i += 7) {
      var p = path[i], q = path[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L, side = rr() < 0.5 ? -1 : 1;
      for (var d = 60; d < 400; d += 10) { var hx = p[0] + nx * d * side, hz = p[1] + nz * d * side, hh = W.groundAt(hx, hz); if (hh > 140) { var top = hh, ang = Math.atan2(nx * side, nz * side); m.push().tr(hx - nx * side * 8, (top + W.wl) / 2, hz - nz * side * 8).rot(0, ang, 0).box(34, top - W.wl, 4, 0xbff6ee, { em: 0.65, top: 0xffffff }).pop(); W.landmarks.push({ x: hx, y: W.wl + 4, z: hz, kind: 'falls' }); break; } }
    }
  }
  if (A.type === 'valley' || A.trees === 'sakura') {
    var rr2 = W.rng;
    for (var k = 0; k < 7; k++) {
      var px = rr2.range(-3000, 3000), pz = rr2.range(-3000, 3000), ph = W.groundAt(px, pz);
      if (ph < W.wl + 3 || slopeAt(W, px, pz) > 0.25 || nearBase(W, px, pz, 600)) continue;
      m.push().tr(px, ph - 1, pz).rot(0, rr2() * TAU, 0); mbPagoda(m, 3 + rr2.int(0, 2)); m.pop();
      W.addCyl(px, pz, 12, ph - 5, ph + 40);
    }
  }
  if (A.type === 'mesa') {
    var rr3 = W.rng;
    for (var a = 0; a < 6; a++) {
      var ax = rr3.range(-3000, 3000), az = rr3.range(-3000, 3000), ay = W.groundAt(ax, az);
      if (ay > 80 || ay < 10) continue;
      var aw = rr3.range(60, 110), ah = rr3.range(60, 120), rot = rr3() * PI;
      m.push().tr(ax, ay - 2, az).rot(0, rot, 0); mbArch(m, aw, ah); m.pop();
      var ca = Math.cos(rot), sa = Math.sin(rot);
      W.addCyl(ax - ca * aw / 2, az + sa * aw / 2, aw * 0.14, ay - 5, ay + ah);
      W.addCyl(ax + ca * aw / 2, az - sa * aw / 2, aw * 0.14, ay - 5, ay + ah);
      W.addSph(ax, ay + ah + aw * 0.1, az, aw * 0.16);
      W.landmarks.push({ x: ax, y: ay + ah * 0.5, z: az, kind: 'arch', rot: rot });
    }
  }
  W.add(new THREE.Mesh(m.build(), litMat({ detAmt: 0.25 })));
};
PROPGEN.valley = PROPGEN.canyon;
PROPGEN.mesa = PROPGEN.canyon;
PROPGEN.grid = function (W) {
  var r = W.rng, fb = new FB(), ext = new MB(8), cols = [0xff3ad8, 0x3ff2ff, 0xffe03a, 0x7aff5a];
  for (var bx = -2600; bx < 2600; bx += 200) for (var bz = -2600; bz < 2600; bz += 200) {
    if (nearBase(W, bx, bz, 800)) continue;
    if (Math.abs(Math.abs(bx + 95) - 995) < 260 && Math.abs(Math.abs(bz + 95) - 995) < 260) continue;
    if (r() < 0.35) continue;
    var dc = Math.hypot(bx, bz), hh = 30 + 260 * Math.exp(-Math.pow(dc / 1400, 2)) * r.range(0.4, 1.2);
    var w = r.range(40, 90), x0 = bx + 50, z0 = bz + 50;
    if (r() < 0.22) { ext.push().tr(x0 + 30, 0, z0 + 30); mbNeonTower(ext, hh + 60, pick(cols)); ext.pop(); W.addBox(x0 + 23, -5, z0 + 23, x0 + 37, hh + 60, z0 + 37); continue; }
    fb.box(x0, -2, z0, x0 + w, hh, z0 + w, r() < 0.35 ? 7 : r() < 0.5 ? 6 : 4, 12, [1, 1, 1]);
    W.addBox(x0, -2, z0, x0 + w, hh, z0 + w, 'bld');
  }
  W.add(new THREE.Mesh(fb.build(), facadeMat()));
  var beacons = scatter(W, 300, function (x, z, rr) { if (W.collide(x, 5, z, 8)) return null; return [x, 3, z, 0, rr.range(1.5, 3)]; });
  W.instances(PROPS.beacon, beacons, 0);
  W.add(new THREE.Mesh(ext.build(), litMat({ detAmt: 0.1 })));
  W.paths.cityLoop = { r: 995 };
};
PROPGEN.floating = function (W, A) {
  var r = W.rng, m = new MB(12), isl = [];
  var main = { x: 0, y: 200, z: 0, r: 260 };
  isl.push(main);
  for (var i = 0; i < 70 && isl.length < 26; i++) {
    var a = r() * TAU, d = r.range(500, 3800), x = Math.cos(a) * d, z = Math.sin(a) * d, y = r.range(-20, 620), rad = r.range(50, 200);
    var ok = isl.every(function (o) { return Math.hypot(o.x - x, o.z - z) > o.r + rad + 160 || Math.abs(o.y - y) > 260; });
    if (Math.hypot(x - A.base.x, z - A.base.z) < rad + 420) ok = false;
    if (ok) isl.push({ x: x, y: y, z: z, r: rad });
  }
  W.isl = isl;
  var pal = A.pal, trees = [];
  isl.forEach(function (o, idx) {
    m.push().tr(o.x, o.y, o.z); mbFloatIsland(m, o.r, r, pal.grass, pal.rock); m.pop();
    W.addCyl(o.x, o.z, o.r * 0.95, o.y - o.r * 0.9, o.y + 1, 'isl');
    W.addCyl(o.x, o.z, o.r * 0.5, o.y - o.r * 1.5, o.y - o.r * 0.6, 'isl');
    var nt = Math.floor(o.r / 18);
    for (var k = 0; k < nt; k++) { var aa = r() * TAU, dd = Math.sqrt(r()) * o.r * 0.85; if (idx === 0 && dd < 150) continue; trees.push([o.x + Math.cos(aa) * dd, o.y + 0.5, o.z + Math.sin(aa) * dd, r() * TAU, r.range(1, 1.8)]); }
  });
  W.instances(A.type === 'floating' && W.id === 14 ? PROPS.sakura : PROPS.tree, trees);
  if (A.castle) {
    var cy = main.y + 1;
    m.push().tr(0, cy, -60); m.box(120, 40, 70, 0xc8ccd4, { side: 0xb8bcc4 }); m.pop();
    W.addBox(-60, cy, -95, 60, cy + 40, -25);
    [[-70, -100], [70, -100], [-70, -20], [70, -20]].forEach(function (p) { m.push().tr(p[0], cy, p[1]); mbCastleTower(m, 70, 14); m.pop(); W.addCyl(p[0], p[1], 15, cy, cy + 85); });
    m.push().tr(0, cy + 40, -60); mbCastleTower(m, 90, 20); m.pop(); W.addCyl(0, -60, 21, cy, cy + 140);
    W.landmarks.push({ x: 0, y: cy + 150, z: -60, kind: 'castle' });
  }
  W.add(new THREE.Mesh(m.build(), litMat({ detAmt: 0.3 })));
};
PROPGEN.space = function (W) {
  var r = W.rng, m = new MB(13), rocks = [];
  for (var i = 0; i < 140; i++) {
    var x = r.range(-4200, 4200), y = r.range(-500, 1400), z = r.range(-4200, 4200), s = r.range(4, 26);
    if (Math.hypot(x, z) < 500 && Math.abs(y - 400) < 700) continue;
    if (Math.hypot(x - 0, z - 1600) < 400) continue;
    rocks.push([x, y, z, r() * TAU, s]); W.addSph(x, y, z, s * 5.2, 'rock');
  }
  W.instances(PROPS.rock, rocks, 0.4);
  // the gate: ring of blocks
  var R = 520, cy = 400;
  for (var k = 0; k < 28; k++) {
    var a = k / 28 * TAU;
    m.push().tr(Math.cos(a) * R, cy + Math.sin(a) * R, 0).rot(0, 0, a).box(60, 120, 70, k % 2 ? 0x4a4e66 : 0x3a3e56, { em: 0 }).pop();
    m.push().tr(Math.cos(a) * (R - 64), cy + Math.sin(a) * (R - 64), 0).rot(0, 0, a).box(8, 60, 72, 0x7ff6ff, { em: 1 }).pop();
    W.addSph(Math.cos(a) * R, cy + Math.sin(a) * R, 0, 62, 'gate');
  }
  W.landmarks.push({ x: 0, y: cy, z: 0, kind: 'stargate', r: R });
  W.add(new THREE.Mesh(m.build(), litMat({ detAmt: 0.3 })));
  PROPGEN.floatingMini(W);
};
PROPGEN.floatingMini = function (W) {
  var r = W.rng, m = new MB(14);
  var o = { x: 0, y: 120, z: 1600, r: 160 };
  m.push().tr(o.x, o.y, o.z); mbFloatIsland(m, o.r, r, 0x5a5a7a, 0x3a3648); m.pop();
  W.addCyl(o.x, o.z, o.r * 0.95, o.y - o.r * 0.9, o.y + 1, 'isl');
  W.add(new THREE.Mesh(m.build(), litMat({ detAmt: 0.3 })));
  W.isl = [o];
};
PROPGEN.volcano = function (W) {
  var lr = scatter(W, 260, function (x, z, r) { var h = W.groundAt(x, z); if (h < 2 || h > 500) return null; return [x, h - 1, z, r() * TAU, r.range(1.5, 4)]; });
  W.instances(PROPS.lavarock, lr);
  var m = new MB(15), r = W.rng;
  for (var i = 0; i < 4; i++) {
    var a = i / 4 * TAU + 0.4, d = 1700, x = Math.cos(a) * d, z = Math.sin(a) * d, y = W.groundAt(x, z);
    m.push().tr(x, y - 2, z).box(60, 30, 40, 0x3a3e46, { tx: 0.8 }).pop();
    m.push().tr(x + 20, y + 30, z).cyl(5, 4, 40, 6, 0x4a4e56).pop();
    W.addBox(x - 30, y - 5, z - 20, x + 30, y + 28, z + 20); W.addCyl(x + 20, z, 6, y, y + 50);
  }
  W.add(new THREE.Mesh(m.build(), litMat({ detAmt: 0.3 })));
};
PROPGEN.dunes = function (W) {
  var m = new MB(16), r = W.rng;
  var pyr = [[-900, -600, 220], [-600, -980, 160], [-1250, -1050, 120], [1500, 900, 180]];
  pyr.forEach(function (p) { var y = W.groundAt(p[0], p[1]); m.push().tr(p[0], y - 8, p[1]).rot(0, 0.3, 0); mbPyramid(m, p[2]); m.pop(); W.addCyl(p[0], p[1], p[2] * 0.3, y - 10, y + p[2] * 0.4); W.addCyl(p[0], p[1], p[2] * 0.5, y - 10, y + p[2] * 0.12); W.landmarks.push({ x: p[0], y: y + p[2] * 0.7, z: p[1], kind: 'pyramid' }); });
  var cols = scatter(W, 140, function (x, z, rr) { var h = W.groundAt(x, z); if (h > 70 || nearBase(W, x, z)) return null; return [x, h - 1, z, rr() * TAU, rr.range(1.4, 2.6)]; });
  W.instances(PROPS.column, cols);
  var sh = scatter(W, 300, function (x, z, rr) { var h = W.groundAt(x, z); if (h > 80) return null; return [x, h - 1, z, rr() * TAU, rr.range(0.8, 1.4)]; });
  W.instances(PROPS.shrub, sh);
  W.add(new THREE.Mesh(m.build(), litMat({ detAmt: 0.35 })));
};
PROPGEN.pillars = function (W) {
  var r = W.rng, m = new MB(17), trees = [], pil = [];
  for (var i = 0; i < 400 && pil.length < 95; i++) {
    var x = r.range(-3800, 3800), z = r.range(-3800, 3800), rad = r.range(28, 70);
    if (nearBase(W, x, z, 650)) continue;
    if (distToPath(x, z, W.paths.river) < rad + 60) continue;
    var ok = pil.every(function (p) { return Math.hypot(p.x - x, p.z - z) > p.r + rad + 70; });
    if (!ok) continue;
    var g = W.groundAt(x, z), h = r.range(140, 420);
    pil.push({ x: x, z: z, r: rad, g: g, h: h });
  }
  W.pillars = pil;
  pil.forEach(function (p) {
    var segs = 4, sh = p.h / segs;
    for (var s = 0; s < segs; s++) {
      var r0 = p.r * (1 - s * 0.06), r1 = p.r * (1 - (s + 1) * 0.06);
      m.push().tr(p.x + r.range(-4, 4), p.g + sh * s + sh / 2 - 4, p.z + r.range(-4, 4)).cyl(r0, r1, sh + 2, 7, shadeHex(0x8a8274, r.range(0.85, 1.08)), { a0: r() * TAU }).pop();
    }
    m.push().tr(p.x, p.g + p.h - 1, p.z).cyl(p.r * 0.8, p.r * 0.6, 6, 7, 0x4a8a3e).pop();
    W.addCyl(p.x, p.z, p.r * 0.97, p.g - 20, p.g + p.h + 4, 'pillar');
    for (var k = 0; k < 4; k++) { var a = r() * TAU, d = r() * p.r * 0.5; trees.push([p.x + Math.cos(a) * d, p.g + p.h + 1, p.z + Math.sin(a) * d, r() * TAU, r.range(1.2, 2)]); }
  });
  var ground = scatter(W, 1400, function (x, z, rr) { var h = W.groundAt(x, z); if (h < W.wl + 2) return null; if (W.collide(x, h + 5, z, 6)) return null; return [x, h - 1, z, rr() * TAU, rr.range(1.2, 2.2)]; });
  W.instances(PROPS.tree, trees.concat(ground));
  W.add(new THREE.Mesh(m.build(), litMat({ detail: TEX.detail, detAmt: 0.45 })));
};
PROPGEN.plains = function (W) {
  var r = W.rng, m = new MB(18);
  for (var i = 0; i < 14; i++) {
    var x = r.range(-3200, 3200), z = r.range(-3200, 3200), y = W.groundAt(x, z);
    if (y < W.wl + 2 || nearBase(W, x, z, 600)) continue;
    m.push().tr(x, y - 1, z).rot(0, r() * TAU, 0); mbWindmill(m); m.pop(); W.addCyl(x, z, 5, y - 4, y + 24);
    W.landmarks.push({ x: x, y: y + 12, z: z, kind: 'windmill' });
  }
  for (i = 0; i < 18; i++) {
    var tx = -2800 + i * 330, tz = 1800 + Math.sin(i) * 200, ty = W.groundAt(tx, tz);
    if (ty < W.wl + 2) continue;
    m.push().tr(tx, ty - 1, tz).rot(0, 0.2, 0); mbTurbine(m); m.pop(); W.addCyl(tx, tz, 3, ty - 4, ty + 74);
  }
  var wh = scatter(W, 1800, function (x, z, rr) { var h = W.groundAt(x, z); if (h < W.wl + 2 || slopeAt(W, x, z) > 0.2 || nearBase(W, x, z, 500)) return null; return [x, h - 0.5, z, rr() * TAU, rr.range(2.5, 4.5)]; });
  W.instances(PROPS.wheat, wh, 0.1);
  var trees = scatter(W, 500, function (x, z, rr) { var h = W.groundAt(x, z); if (h < W.wl + 2 || distToPath(x, z, W.paths.river) > 220) return null; return [x, h - 1, z, rr() * TAU, rr.range(1.2, 2)]; });
  W.instances(PROPS.tree, trees);
  W.add(new THREE.Mesh(m.build(), litMat({ detAmt: 0.25 })));
};
PROPGEN.ice = function (W) {
  var ice = scatter(W, 260, function (x, z, r) { var h = W.groundAt(x, z); if (h > 30 || nearBase(W, x, z, 500)) return null; return [x, h - 1, z, r() * TAU, r.range(1.5, 4.5)]; });
  W.instances(PROPS.icespike, ice, 0.2);
  var berg = new MB(19), r = W.rng;
  for (var i = 0; i < 26; i++) {
    var x = r.range(-3600, 3600), z = r.range(-3600, 3600), h = W.groundAt(x, z);
    if (h > 0 || nearBase(W, x, z, 600)) continue;
    var s = r.range(20, 60);
    berg.push().tr(x, s * 0.2, z).blob(s, 0xd8ecf8, { det: 1, jit: 0.35, sy: 0.8 }).pop();
    W.addSph(x, s * 0.2, z, s * 0.95);
  }
  W.add(new THREE.Mesh(berg.build(), litMat({ detAmt: 0.15 })));
};
PROPGEN.marsh = function (W) {
  var dead = new MB(20), r = W.rng;
  dead.push().tr(0, 4, 0).cyl(0.6, 0.3, 8, 4, 0x4a4436).pop();
  dead.push().tr(0.8, 6.5, 0).rot(0, 0, -0.8).cyl(0.25, 0.1, 3, 4, 0x4a4436).pop();
  dead.push().tr(-0.6, 5.5, 0.3).rot(0.4, 0, 0.9).cyl(0.25, 0.1, 2.5, 4, 0x4a4436).pop();
  var dg = dead.build();
  var trees = scatter(W, 900, function (x, z, rr) { var h = W.groundAt(x, z); if (h < W.wl - 1) return null; return [x, h - 0.5, z, rr() * TAU, rr.range(1, 2.2)]; });
  W.instances(dg, trees);
  var reeds = scatter(W, 700, function (x, z, rr) { var h = W.groundAt(x, z); if (Math.abs(h - W.wl) > 1.2) return null; return [x, h - 0.4, z, rr() * TAU, rr.range(2, 4)]; });
  W.instances(PROPS.wheat, reeds, 0.1);
  var m = new MB(21);
  for (var i = 0; i < 5; i++) { var x = r.range(-2500, 2500), z = r.range(-2500, 2500), y = W.groundAt(x, z); m.push().tr(x, Math.max(y, W.wl) - 1, z); mbRadar(m); m.pop(); W.addCyl(x, z, 8, y - 4, y + 18); }
  W.add(new THREE.Mesh(m.build(), litMat({ detAmt: 0.2 })));
};
PROPGEN.fortress = function (W) {
  var m = new MB(22), fb = new FB(), r = W.rng, y = 150;
  // central keep and walls
  fb.box(-120, y - 4, -80, 120, y + 70, 80, 8, 12, [0.9, 0.92, 1]); W.addBox(-120, y - 4, -80, 120, y + 70, 80, 'fort');
  fb.box(-60, y + 70, -40, 60, y + 120, 40, 8, 12, [0.85, 0.88, 0.95]); W.addBox(-60, y + 70, -40, 60, y + 120, 40, 'fort');
  for (var k = 0; k < 8; k++) {
    var a = k / 8 * TAU, x = Math.cos(a) * 650, z = Math.sin(a) * 650;
    fb.box(x - 40, y - 4, z - 40, x + 40, y + 60, z + 40, 14, 12, [1, 1, 1]); W.addBox(x - 40, y - 4, z - 40, x + 40, y + 60, z + 40, 'fort');
    var b = (k + 1) / 8 * TAU, x2 = Math.cos(b) * 650, z2 = Math.sin(b) * 650, mx = (x + x2) / 2, mz = (z + z2) / 2, len = Math.hypot(x2 - x, z2 - z), ang = Math.atan2(x2 - x, z2 - z);
    m.push().tr(mx, y + 14, mz).rot(0, ang, 0).box(16, 36, len - 60, 0x5a5e66).pop();
    W.addCyl(mx, mz, 30, y - 4, y + 32);
  }
  m.push().tr(0, y + 120, 0).cyl(4, 2, 80, 6, 0x3a3e46).pop();
  m.push().tr(0, y + 162, 0).box(5, 5, 5, 0xff3020, { em: 1 }).pop();
  W.add(new THREE.Mesh(fb.build(), facadeMat()));
  W.add(new THREE.Mesh(m.build(), litMat({ detAmt: 0.3 })));
  var trees = scatter(W, 900, function (x, z, rr) { var h = W.groundAt(x, z); if (h < 30 || slopeAt(W, x, z) > 0.45 || Math.hypot(x, z) < 1100) return null; return [x, h - 1, z, rr() * TAU, rr.range(1.2, 2)]; });
  W.instances(PROPS.pine, trees);
  W.landmarks.push({ x: 0, y: y + 60, z: 0, kind: 'fortress' });
};
PROPGEN.stormsea = function (W) {
  var rocks = scatter(W, 200, function (x, z, r) { var h = W.groundAt(x, z); if (h < -6 || h > 3) return null; return [x, h - 1, z, r() * TAU, r.range(2, 5)]; });
  W.instances(PROPS.rock, rocks);
  var m = new MB(23), x = -1600, z = -900, y = Math.max(W.groundAt(x, z), 0);
  m.push().tr(x, y - 1, z); mbLighthouse(m); m.pop(); W.addCyl(x, z, 6, -10, y + 40);
  W.add(new THREE.Mesh(m.build(), litMat({ detAmt: 0.2 })));
};

/* =================== bases =================== */
function runwayTexture(len) {
  var w = 24, h = 256, c = mkCanvas(w, h), g = c.getContext('2d'), r = RNG(3);
  g.fillStyle = '#3a3c42'; g.fillRect(0, 0, w, h);
  for (var i = 0; i < 400; i++) { g.fillStyle = r() < 0.5 ? '#34363c' : '#42444a'; g.fillRect(r.int(0, w - 1), r.int(0, h - 1), 1, 1); }
  g.fillStyle = '#e8e8e0'; g.fillRect(1, 0, 1, h); g.fillRect(w - 2, 0, 1, h);
  for (var y = 22; y < h - 22; y += 10) g.fillRect(11, y, 2, 5);
  for (var k = 0; k < 4; k++) { g.fillRect(3 + k * 2, 4, 1, 10); g.fillRect(w - 4 - k * 2, 4, 1, 10); g.fillRect(3 + k * 2, h - 14, 1, 10); g.fillRect(w - 4 - k * 2, h - 14, 1, 10); }
  g.fillStyle = '#f0c040'; g.fillRect(6, 30, 12, 1); g.fillRect(6, h - 31, 12, 1);
  var t = canvasTex(c, { clamp: true });
  return t;
}
function buildRunway(W, bs) {
  var tex = runwayTexture(bs.len);
  var g = new THREE.PlaneBufferGeometry(bs.wid, bs.len); g.rotateX(-PI / 2);
  var mat = texMat(tex);
  var mesh = new THREE.Mesh(g, mat); mesh.position.set(bs.x, bs.y + 0.15, bs.z); mesh.rotation.y = bs.hd;
  W.add(mesh);
  var m = new MB(30), ca = Math.cos(bs.hd), sa = Math.sin(bs.hd);
  function local(u, v) { return [bs.x + u * ca + v * sa, bs.z - u * sa + v * ca]; }
  // edge lights
  for (var v = -bs.len / 2; v <= bs.len / 2; v += 40) [-1, 1].forEach(function (s) { var p = local(s * (bs.wid / 2 + 3), v); m.push().tr(p[0], bs.y + 0.6, p[1]).box(1.2, 1.2, 1.2, 0xfff2a0, { em: 1 }).pop(); });
  // approach lights
  for (var a = 1; a <= 6; a++) { var p2 = local(0, bs.len / 2 + a * 30); m.push().tr(p2[0], bs.y + 1, p2[1]).box(2, 1.5, 2, a % 2 ? 0xff4030 : 0xffffff, { em: 1 }).pop(); var p3 = local(0, -bs.len / 2 - a * 30); m.push().tr(p3[0], bs.y + 1, p3[1]).box(2, 1.5, 2, a % 2 ? 0xff4030 : 0xffffff, { em: 1 }).pop(); }
  // tower + hangar
  var tp = local(bs.wid / 2 + 90, -bs.len * 0.2);
  m.push().tr(tp[0], bs.y + 18, tp[1]).box(10, 36, 10, 0xd8d8d0).pop();
  m.push().tr(tp[0], bs.y + 39, tp[1]).box(16, 7, 16, 0x6ad0ff, { tx: 1.15, tz: 1.15, em: 0.5 }).pop();
  W.addBox(tp[0] - 8, bs.y - 2, tp[1] - 8, tp[0] + 8, bs.y + 43, tp[1] + 8, 'tower');
  var hp = local(bs.wid / 2 + 80, bs.len * 0.15);
  m.push().tr(hp[0], bs.y + 10, hp[1]).rot(0, bs.hd, 0).box(60, 20, 46, 0x7a8088, { tx: 0.8 }).pop();
  W.addBox(hp[0] - 32, bs.y - 2, hp[1] - 32, hp[0] + 32, bs.y + 20, hp[1] + 32, 'hangar');
  W.add(new THREE.Mesh(m.build(), litMat({ detAmt: 0.2 })));
  bs.mesh = mesh;
}
function buildCarrier(W, x, z, hd) {
  var m = new MB(31), deckY = 20, L = 260, B = 46;
  m.uvs = 0.08;
  m.push().tr(0, 8, 0).box(36, 24, L - 30, 0x5a6068, { tx: 1.25, tz: 1, bottom: 0x3a3e44 }).pop();
  m.push().tr(0, 8, -L / 2 + 6).box(30, 24, 40, 0x5a6068, { tx: 1.3, tz: 0.2, oz: -14 }).pop();
  m.push().tr(0, deckY - 0.5, 0).box(B, 1, L, 0x3a3e44, { top: 0x464a52 }).pop();
  // island
  m.push().tr(B / 2 - 6, deckY + 12, 30).box(8, 24, 36, 0x6a7078).pop();
  m.push().tr(B / 2 - 6, deckY + 28, 34).box(4, 10, 4, 0x4a4e56).pop();
  m.push().tr(B / 2 - 9.9, deckY + 18, 30).box(0.3, 3, 30, 0x6ad0ff, { em: 0.6 }).pop();
  // deck markings
  for (var v = -L / 2 + 10; v < L / 2 - 10; v += 14) m.push().tr(0, deckY + 0.06, v).box(1, 0.05, 7, 0xe8e8e0).pop();
  m.push().tr(-B / 2 + 1, deckY + 0.06, 0).box(0.8, 0.05, L - 4, 0xf0c040).pop();
  m.push().tr(B / 2 - 14, deckY + 0.06, 0).box(0.8, 0.05, L - 4, 0xf0c040).pop();
  for (var w = 0; w < 3; w++) m.push().tr(0, deckY + 0.1, L / 2 - 40 - w * 14).box(B - 8, 0.15, 0.6, 0x9a9a9a).pop();
  for (v = -L / 2; v <= L / 2; v += 26) [-1, 1].forEach(function (s) { m.push().tr(s * (B / 2 - 0.5), deckY + 0.5, v).box(1, 1, 1, 0x7aff6a, { em: 1 }).pop(); });
  var mesh = new THREE.Mesh(m.build(), litMat({ detAmt: 0.25 }));
  mesh.position.set(x, W.wl, z); mesh.rotation.y = hd;
  W.add(mesh);
  var ca = Math.cos(hd), sa = Math.sin(hd);
  // collider (hull below deck) — coarse cylinders along length
  for (var k = -L / 2 + 20; k <= L / 2 - 20; k += 30) { var px = x + k * sa, pz = z + k * ca; W.addCyl(px, pz, 20, W.wl - 30, W.wl + deckY - 1, 'carrier'); }
  W.addBox(x + (B / 2 - 6) * ca + 30 * sa - 6, W.wl + deckY, z - (B / 2 - 6) * sa + 30 * ca - 6, x + (B / 2 - 6) * ca + 30 * sa + 6, W.wl + deckY + 34, z - (B / 2 - 6) * sa + 30 * ca + 6, 'island');
  W.bases.push({ t: 'carrier', x: x, z: z, y: W.wl + deckY, hd: hd, len: L, wid: B, mesh: mesh });
}
function buildPad(W, b) {
  var m = new MB(32), L = 520, B = 46, hd = b.hd * DEG;
  m.push().tr(0, -4, 0).box(B + 10, 8, L, 0x8a8e98, { top: 0x5a5e66 }).pop();
  m.push().tr(0, -14, 0).box(B, 12, L * 0.8, 0x6a6e78, { tx: 0.6 }).pop();
  for (var v = -L / 2 + 20; v < L / 2 - 20; v += 16) m.push().tr(0, 0.06, v).box(1, 0.05, 8, 0xe8e8e0).pop();
  for (v = -L / 2; v <= L / 2; v += 30) [-1, 1].forEach(function (s) { m.push().tr(s * (B / 2 + 3), 0.6, v).box(1.4, 1.4, 1.4, 0x7ff6ff, { em: 1 }).pop(); });
  [-1, 1].forEach(function (s) { m.push().tr(s * (B / 2 + 12), -20, 0).rot(PI / 2, 0, 0).cyl(6, 6, L * 0.6, 8, 0x4a4e56).pop(); m.push().tr(s * (B / 2 + 12), -20, L * 0.3 + 1).rot(PI / 2, 0, 0).cyl(5, 5, 1, 8, 0x7ff6ff, { em: 1 }).pop(); });
  var mesh = new THREE.Mesh(m.build(), litMat({ detAmt: 0.25 }));
  mesh.position.set(b.x, b.y, b.z); mesh.rotation.y = hd; W.add(mesh);
  var ca = Math.cos(hd), sa = Math.sin(hd);
  for (var k = -L / 2 + 20; k <= L / 2 - 20; k += 30) W.addCyl(b.x + k * sa, b.z + k * ca, 24, b.y - 30, b.y - 0.5, 'pad');
  W.bases.push({ t: 'pad', x: b.x, z: b.z, y: b.y, hd: hd, len: L, wid: B, mesh: mesh });
}

/* =================== clouds =================== */
function buildClouds(W) {
  var A = W.A, C = A.clouds, r = RNG(A.seed + 77);
  var puffs = [];
  var col = hexRGB(C.col || 0xffffff);
  for (var i = 0; i < C.n; i++) {
    var cx = r.range(-4200, 4200), cz = r.range(-4200, 4200), cy = C.alt + r.range(-150, 250);
    var rx = r.range(140, 360), ry = r.range(40, 90), rz = r.range(140, 360);
    W.clouds.push({ x: cx, y: cy, z: cz, rx: rx, ry: ry, rz: rz });
    var np = Math.floor((rx + rz) / 40);
    for (var k = 0; k < np; k++) {
      var a = r() * TAU, d = Math.sqrt(r());
      var px = cx + Math.cos(a) * rx * d * 0.9, pz = cz + Math.sin(a) * rz * d * 0.9, py = cy + r.range(-0.5, 0.8) * ry;
      puffs.push([px, py, pz, r.range(90, 190), SPR.CLOUD + r.int(0, 3)]);
    }
  }
  var bb = new BillboardBuffer(Math.max(1, puffs.length), { litK: 1, depthWrite: true });
  bb.begin();
  puffs.forEach(function (p) { bb.push(p[0], p[1], p[2], p[3], p[4], col[0], col[1], col[2], 0.95, 0); });
  bb.end();
  W.add(bb.mesh);
  W.cloudBB = bb;
}
World.prototype.cloudDensity = function (p) {
  var best = 0;
  for (var i = 0; i < this.clouds.length; i++) {
    var c = this.clouds[i], dx = (p.x - c.x) / c.rx, dy = (p.y - c.y) / (c.ry * 1.3), dz = (p.z - c.z) / c.rz;
    var d = dx * dx + dy * dy + dz * dz; if (d < 1) best = Math.max(best, 1 - d);
  }
  return best;
};

/* =================== minimap =================== */
function buildMinimap(W) {
  var S = 96, c = mkCanvas(S, S), g = c.getContext('2d'), img = g.createImageData(S, S), P = W.A.pal;
  var span = W.limit * 2;
  for (var j = 0; j < S; j++) for (var i = 0; i < S; i++) {
    var x = -W.limit + (i + 0.5) / S * span, z = -W.limit + (j + 0.5) / S * span, col;
    if (W.noGround) col = 0x0a1020; else {
      var h = W.groundAt(x, z), t = W.topAt(x, z);
      if (h < W.fluidAt(x, z)) col = W.lava ? 0x8a2a10 : 0x1a3a6a;
      else col = shadeHex(P.mid || 0x4a6a3a, 0.5 + clamp(h / 600, 0, 0.6));
      if (t > h + 5) col = 0x9aa0aa;
    }
    var rgb = hexRGB(col), o = (j * S + i) * 4;
    img.data[o] = rgb[0] * 255; img.data[o + 1] = rgb[1] * 255; img.data[o + 2] = rgb[2] * 255; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  if (W.isl && W.noGround) { g.fillStyle = '#4a6a4a'; W.isl.forEach(function (o) { g.beginPath(); g.arc((o.x + W.limit) / span * S, (o.z + W.limit) / span * S, Math.max(1.5, o.r / span * S), 0, TAU); g.fill(); }); }
  W.mapCanvas = c;
}

/* =================== spawn =================== */
function spawnFor(W) {
  var b = W.bases[0];
  if (!b) return { pos: new V3(0, 400, 0), hd: 0 };
  // in the air behind the base, heading toward its far end
  var back = b.len / 2 + 900;
  var x = b.x + Math.sin(b.hd) * back, z = b.z + Math.cos(b.hd) * back;
  var y = Math.max(W.surfaceAt(x, z) + 160, b.y + 140);
  return { pos: new V3(x, y, z), hd: b.hd };
}

/* area thumbnail (menu) */
function areaThumb(A, w, h) {
  var c = mkCanvas(w, h), g = c.getContext('2d');
  var s = A.sky, bands = 6;
  for (var i = 0; i < bands; i++) { g.fillStyle = cssHex(mixHex(s.zen, s.hor, i / (bands - 1))); g.fillRect(0, Math.floor(i * h * 0.62 / bands), w, Math.ceil(h * 0.62 / bands) + 1); }
  if ((s.sunSize === undefined || s.sunSize > 0) && s.el < 70) { g.fillStyle = cssHex(mixHex(s.sunCol, 0xffffff, 0.5)); var sx = Math.floor(w * (0.5 + Math.sin(s.az * DEG) * 0.35)), sy = Math.floor(h * 0.62 * (1 - s.el / 90)); g.fillRect(sx - 2, sy - 2, 5, 5); }
  if (s.stars) { var rr = RNG(A.seed); g.fillStyle = '#fff'; for (var k = 0; k < 18; k++) g.fillRect(rr.int(0, w), rr.int(0, Math.floor(h * 0.55)), 1, 1); }
  var P = A.pal, gy = Math.floor(h * 0.62);
  var ground = A.water ? A.water.deep : (P.low || P.grass || 0x444444);
  if (A.cloudsea) ground = A.cloudsea.shallow;
  g.fillStyle = cssHex(ground); g.fillRect(0, gy, w, h - gy);
  var rr2 = RNG(A.seed + 1);
  g.fillStyle = cssHex(P.mid || P.rock || 0x333333);
  for (var m = 0; m < 4; m++) { var mx = rr2.int(0, w), mw = rr2.int(6, 16), mh = rr2.int(3, 9); g.fillRect(mx - mw, gy - mh, mw * 2, mh); }
  g.fillStyle = cssHex(A.fog[0]); g.globalAlpha = 0.35; g.fillRect(0, gy - 2, w, 2); g.globalAlpha = 1;
  return c;
}
