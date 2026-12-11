/* ============================================================
   procedural pixel textures and sprite atlas
   ============================================================ */
var TEX = {};

function canvasTex(c, opts) {
  opts = opts || {};
  var t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = opts.mip ? THREE.NearestMipmapNearestFilter : THREE.NearestFilter;
  t.generateMipmaps = !!opts.mip;
  t.wrapS = t.wrapT = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.anisotropy = 1;
  return t;
}
function mkCanvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function buildTextures() {
  var r = RNG(9137), n = Noise(311);
  var x, y, i;

  /* --- detail (terrain / generic) 64x64 grey, mean ~0.62 --- */
  (function () {
    var c = mkCanvas(64, 64), g = c.getContext('2d'), d = g.createImageData(64, 64);
    for (y = 0; y < 64; y++) for (x = 0; x < 64; x++) {
      var v = 0.62 + (n.fbm(x / 9, y / 9, 3)) * 0.16 + (r() - 0.5) * 0.08;
      if (r() < 0.035) v -= 0.12;
      if (r() < 0.025) v += 0.1;
      v = Math.round(v * 12) / 12;
      i = (y * 64 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = clamp(v * 255, 0, 255); d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0); TEX.detail = canvasTex(c, { mip: true });
  })();

  /* --- panel lines for aircraft / structures 32x32 --- */
  (function () {
    var c = mkCanvas(32, 32), g = c.getContext('2d');
    g.fillStyle = 'rgb(160,160,160)'; g.fillRect(0, 0, 32, 32);
    g.fillStyle = 'rgb(172,172,172)'; g.fillRect(1, 1, 14, 14); g.fillRect(17, 1, 14, 6); g.fillRect(17, 9, 14, 6); g.fillRect(1, 17, 30, 14);
    g.fillStyle = 'rgb(120,120,120)';
    g.fillRect(0, 16, 32, 1); g.fillRect(16, 0, 1, 16); g.fillRect(16, 8, 16, 1);
    for (i = 2; i < 32; i += 5) { g.fillRect(i, 18, 1, 1); g.fillRect(i, 29, 1, 1); }
    g.fillStyle = 'rgb(186,186,186)'; g.fillRect(3, 3, 3, 1); g.fillRect(20, 3, 6, 1);
    TEX.panel = canvasTex(c, { mip: true });
  })();

  /* --- water pattern 64x64 (R,G two layers) --- */
  (function () {
    var c = mkCanvas(64, 64), g = c.getContext('2d'), d = g.createImageData(64, 64), n2 = Noise(77);
    for (y = 0; y < 64; y++) for (x = 0; x < 64; x++) {
      var a = n2.fbm(x / 7, y / 11, 3), b = n2.fbm(x / 10 + 40, y / 6, 3);
      var ra = Math.sin((x + y * 0.5) / 64 * TAU * 2 + a * 4) * 0.5 + 0.5, rb = Math.sin((x * 0.4 - y) / 64 * TAU * 3 + b * 4) * 0.5 + 0.5;
      i = (y * 64 + x) * 4;
      d.data[i] = Math.round(ra * 4) / 4 * 255; d.data[i + 1] = Math.round(rb * 4) / 4 * 255; d.data[i + 2] = 0; d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0); TEX.water = canvasTex(c, { mip: true });
  })();

  /* --- building facade atlas 256x256 = 4x4 cells of 64 --- */
  (function () {
    var c = mkCanvas(256, 256), g = c.getContext('2d');
    function cell(ci, fn) { var cx = (ci % 4) * 64, cy = Math.floor(ci / 4) * 64; g.save(); g.translate(cx, cy); g.beginPath(); g.rect(0, 0, 64, 64); g.clip(); fn(); g.restore(); }
    function win(cols, rows, wall, glass, frame, lit, litChance, rr) {
      g.fillStyle = wall; g.fillRect(0, 0, 64, 64);
      var cw = 64 / cols, ch = 64 / rows;
      for (var yy = 0; yy < rows; yy++) for (var xx = 0; xx < cols; xx++) {
        var px = Math.floor(xx * cw), py = Math.floor(yy * ch), ww = Math.max(2, Math.floor(cw) - 3), hh = Math.max(2, Math.floor(ch) - 3);
        var isLit = rr() < litChance;
        g.fillStyle = frame; g.fillRect(px + 1, py + 1, ww + 1, hh + 1);
        g.fillStyle = isLit ? lit : glass; g.fillRect(px + 1, py + 1, ww, hh);
        if (!isLit) { g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(px + 1, py + 1, 1, hh); }
      }
    }
    var rr = RNG(42);
    // alpha channel = emissive mask; we encode lit windows separately afterwards
    cell(0, function () { win(8, 8, '#c9c2b0', '#5a7ea8', '#8e887a', '#ffe9a6', 0.0, rr); });            // office day
    cell(1, function () { win(4, 8, '#d8cfb9', '#6f8aa6', '#a39a86', '#ffe9a6', 0.0, rr); });            // apartment
    cell(2, function () { win(8, 16, '#7a8a9a', '#88b4d8', '#56626e', '#ffe9a6', 0.0, rr); });           // glass tower
    cell(3, function () { win(6, 6, '#b89070', '#4a5e78', '#7a5c44', '#ffe9a6', 0.0, rr); });            // brick
    cell(4, function () { win(8, 8, '#2a2c3a', '#1a1d2c', '#111320', '#ffd77a', 0.45, rr); });           // night office
    cell(5, function () { win(4, 8, '#2e2a30', '#1c1a24', '#141218', '#ffcf86', 0.55, rr); });           // night apt
    cell(6, function () { win(8, 16, '#181a2c', '#141830', '#0b0c18', '#9ef3ff', 0.35, rr); });           // night tower cyan
    cell(7, function () { g.fillStyle = '#0d0a1a'; g.fillRect(0, 0, 64, 64); for (var k = 0; k < 64; k += 8) { g.fillStyle = k % 16 ? '#ff4fd8' : '#3ff2ff'; g.fillRect(0, k + 2, 64, 2); } for (var k2 = 0; k2 < 64; k2 += 16) { g.fillStyle = '#24183c'; g.fillRect(k2, 0, 2, 64); } }); // neon bands
    cell(8, function () { g.fillStyle = '#8a8f96'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#6c7178'; for (var k = 0; k < 64; k += 8) g.fillRect(0, k, 64, 1); for (var k3 = 0; k3 < 64; k3 += 16) g.fillRect(k3, 0, 1, 64); g.fillStyle = '#a6abb2'; for (k = 4; k < 64; k += 16) g.fillRect(k, 4, 3, 2); }); // metal plates
    cell(9, function () { g.fillStyle = '#e8e0cc'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#c63a2e'; g.fillRect(0, 0, 64, 8); g.fillStyle = '#5c3e2c'; for (var k = 12; k < 64; k += 13) { g.fillRect(6, k, 10, 8); g.fillRect(27, k, 10, 8); g.fillRect(48, k, 10, 8); } }); // pagoda / traditional
    cell(10, function () { g.fillStyle = '#d6b27e'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#b48c58'; for (var k = 0; k < 64; k += 6) g.fillRect(0, k, 64, 1); for (var k4 = 0; k4 < 64; k4 += 12) for (var j = 0; j < 64; j += 12) g.fillRect(k4 + ((j / 12) % 2) * 6, j, 1, 6); }); // sandstone
    cell(11, function () { g.fillStyle = '#9aa0a8'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#7e848c'; for (var k = 0; k < 64; k += 8) for (var j = 0; j < 64; j += 8) g.fillRect(k + ((j / 8) % 2) * 4, j, 7, 7); g.fillStyle = '#b4bac2'; for (k = 0; k < 64; k += 8) for (j = 0; j < 64; j += 8) g.fillRect(k + ((j / 8) % 2) * 4, j, 7, 1); }); // castle stone
    cell(12, function () { g.fillStyle = '#20232e'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#ffcf66'; for (var k = 0; k < 64; k += 16) g.fillRect(0, k + 6, 64, 3); }); // hangar / bunker with light strip
    cell(13, function () { g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#d23b32'; g.fillRect(0, 0, 64, 16); g.fillRect(0, 32, 64, 16); }); // lighthouse stripes
    cell(14, function () { g.fillStyle = '#3a4a3a'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#2c3a2c'; for (var k = 0; k < 64; k += 4) g.fillRect(((k * 7) % 64), k, 10, 2); }); // camo / bunker
    cell(15, function () { g.fillStyle = '#d9d9d9'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#b8b8b8'; g.fillRect(0, 0, 64, 2); g.fillRect(0, 31, 64, 2); }); // plain plaster
    // emissive mask texture (same layout): only night cells + neon + hangar strip
    var e = mkCanvas(256, 256), ge = e.getContext('2d'), src = g.getImageData(0, 0, 256, 256), dst = ge.createImageData(256, 256);
    for (i = 0; i < src.data.length; i += 4) {
      var px = (i / 4) % 256, py = Math.floor(i / 4 / 256), ci = Math.floor(py / 64) * 4 + Math.floor(px / 64);
      var R = src.data[i], G2 = src.data[i + 1], B = src.data[i + 2], lum = (R + G2 + B) / 3;
      var em = 0;
      if (ci >= 4 && ci <= 7) em = lum > 110 ? 255 : 0;
      if (ci === 12) em = (R > 200 && G2 > 150) ? 255 : 0;
      dst.data[i] = dst.data[i + 1] = dst.data[i + 2] = em; dst.data[i + 3] = 255;
    }
    ge.putImageData(dst, 0, 0);
    TEX.facade = canvasTex(c, {}); TEX.facadeEm = canvasTex(e, {});
  })();

  /* --- sprite atlas 256x256, 8x8 cells of 32 --- */
  (function () {
    var S = 32, c = mkCanvas(256, 256), g = c.getContext('2d'), img = g.createImageData(256, 256), D = img.data;
    var nz = Noise(1234);
    function put(cx, cy, px, py, col, a) {
      if (px < 0 || py < 0 || px >= S || py >= S) return;
      var k = ((cy * S + py) * 256 + cx * S + px) * 4; D[k] = col[0]; D[k + 1] = col[1]; D[k + 2] = col[2]; D[k + 3] = a === undefined ? 255 : a;
    }
    // row 0: explosion 8 frames
    var pal = [[60, 52, 58], [110, 92, 86], [196, 58, 34], [242, 128, 34], [255, 206, 74], [255, 250, 214]];
    for (var f = 0; f < 8; f++) {
      var t = f / 7, rad = 6 + t * 9.5;
      for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
        var dx = x - 15.5, dy = y - 15.5, d = Math.sqrt(dx * dx + dy * dy);
        var nn = nz.fbm(x / 4.5 + f * 3.1, y / 4.5 - f * 1.7, 3);
        var e = 1 - d / rad + nn * 0.55;
        if (e <= 0) continue;
        var heat = e * (1.25 - t * 1.05) + nn * 0.2;
        if (t > 0.45 && d < rad * (t - 0.35) * 1.2 + nn * 3) continue; // hollow out late frames
        var pi = heat > 0.95 ? 5 : heat > 0.7 ? 4 : heat > 0.48 ? 3 : heat > 0.3 ? 2 : heat > 0.14 ? 1 : 0;
        if (t > 0.7 && pi > 2) pi = 2;
        put(f, 0, x, y, pal[pi]);
      }
    }
    // row 1: smoke 0-3, cloud puffs 4-7
    for (f = 0; f < 8; f++) {
      var isCloud = f >= 4, rr = RNG(500 + f);
      var blobs = [];
      var nb = isCloud ? 6 : 4;
      for (var b = 0; b < nb; b++) blobs.push([rr.range(9, 23), rr.range(isCloud ? 12 : 9, 22), rr.range(isCloud ? 5 : 5, isCloud ? 9 : 8)]);
      if (isCloud) blobs.push([16, 18, 9]);
      for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
        var m = 0, lx = 0;
        for (b = 0; b < blobs.length; b++) { var bx = x - blobs[b][0], by = y - blobs[b][1], v = 1 - Math.sqrt(bx * bx + by * by) / blobs[b][2]; if (v > m) { m = v; lx = (-bx - by) / blobs[b][2]; } }
        if (m <= 0) continue;
        var nn2 = nz.fbm(x / 3 + f * 9, y / 3, 2) * 0.35;
        var sh = lx * 0.5 + m * 0.6 + nn2;
        var lv = sh > 0.75 ? 255 : sh > 0.42 ? 222 : sh > 0.1 ? 188 : 160;
        var alpha = m > 0.22 ? 255 : m > 0.1 ? 150 : 70;
        if (isCloud && y > 22) lv = Math.min(lv, 196);
        put(f, 1, x, y, [lv, lv, Math.min(255, lv + 6)], alpha);
      }
    }
    // row 2: spark, orb(white), ring, muzzle, debris, star, dot, diamond
    function circle(cx, cy, rad, col, a, fill) {
      for (y = 0; y < S; y++) for (x = 0; x < S; x++) { var d = Math.hypot(x - 15.5, y - 15.5); if (fill ? d <= rad : (d <= rad && d > rad - 2)) put(cx, cy, x, y, col, a); }
    }
    // spark: plus shape
    for (i = -6; i <= 6; i++) { var aa = 255 - Math.abs(i) * 30; put(0, 2, 16 + i, 16, [255, 255, 255], aa); put(0, 2, 16, 16 + i, [255, 255, 255], aa); }
    for (i = -2; i <= 2; i++) for (var j = -2; j <= 2; j++) if (Math.abs(i) + Math.abs(j) <= 2) put(0, 2, 16 + i, 16 + j, [255, 255, 255]);
    circle(1, 2, 7, [255, 255, 255], 255, true);
    circle(2, 2, 14, [255, 255, 255], 255, false); circle(2, 2, 12, [200, 200, 200], 140, false);
    // muzzle: star burst
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var dx2 = x - 15.5, dy2 = y - 15.5, d2 = Math.hypot(dx2, dy2), an = Math.atan2(dy2, dx2);
      var rr2 = 6 + Math.max(0, Math.cos(an * 4)) * 8;
      if (d2 < rr2) put(3, 2, x, y, d2 < 4 ? [255, 255, 240] : [255, 214, 110]);
    }
    // debris
    var dbr = RNG(8);
    for (y = 10; y < 22; y++) for (x = 9; x < 24; x++) if (Math.abs(x - 16) + Math.abs(y - 16) * 1.4 < 8 + dbr() * 2) put(4, 2, x, y, (x + y) % 5 === 0 ? [140, 140, 140] : [90, 90, 96]);
    // star (4-point flare)
    for (i = -12; i <= 12; i++) { var a3 = Math.max(0, 255 - Math.abs(i) * 20); put(5, 2, 16 + i, 16, [255, 255, 255], a3); put(5, 2, 16, 16 + i, [255, 255, 255], a3); }
    circle(5, 2, 2.5, [255, 255, 255], 255, true);
    circle(6, 2, 3.5, [255, 255, 255], 255, true);
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) { if (Math.abs(x - 15.5) + Math.abs(y - 15.5) < 13 && Math.abs(x - 15.5) + Math.abs(y - 15.5) > 10) put(7, 2, x, y, [255, 255, 255]); }
    // row 3: coloured orbs (enemy bullets)
    var orbCols = [[255, 70, 170], [70, 220, 255], [255, 180, 50], [120, 255, 90], [255, 70, 60], [190, 110, 255], [255, 255, 255], [255, 120, 40]];
    for (f = 0; f < 8; f++) {
      var oc = orbCols[f];
      for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
        var d3 = Math.hypot(x - 15.5, y - 15.5);
        if (d3 > 11) continue;
        var col = d3 < 5 ? [255, 255, 255] : d3 < 8 ? [Math.min(255, oc[0] + 90), Math.min(255, oc[1] + 90), Math.min(255, oc[2] + 90)] : d3 < 10 ? oc : [oc[0] * 0.45, oc[1] * 0.45, oc[2] * 0.45];
        put(f, 3, x, y, col, d3 < 10 ? 255 : 180);
      }
    }
    // row 4: chip / ring gate glyphs etc: 0 data chip, 1 coin, 2 arrow, 3 lightning, 4 leaf(sakura), 5 snow, 6 ember, 7 drop
    for (y = 8; y < 24; y++) for (x = 8; x < 24; x++) { var edge = x === 8 || x === 23 || y === 8 || y === 23; put(0, 4, x, y, edge ? [40, 255, 210] : ((x + y) % 4 === 0 ? [180, 255, 240] : [20, 120, 110])); }
    circle(1, 4, 9, [255, 200, 60], 255, true); circle(1, 4, 9, [150, 90, 20], 255, false);
    for (y = 6; y < 26; y++) for (x = 0; x < S; x++) { var w = 26 - y; if (Math.abs(x - 15.5) < w * 0.5) put(2, 4, x, y, [255, 255, 255]); }
    var lpts = [[18, 2], [10, 15], [16, 15], [12, 29], [22, 13], [16, 13], [20, 2]];
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) { if (pointInPoly(x + 0.5, y + 0.5, lpts)) put(3, 4, x, y, [230, 240, 255]); }
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) { var dd = Math.hypot((x - 15.5) * 1.6, y - 15.5); if (dd < 8) put(4, 4, x, y, dd < 4 ? [255, 236, 244] : [255, 178, 210]); }
    for (i = -7; i <= 7; i++) { put(5, 4, 16 + i, 16, [255, 255, 255]); put(5, 4, 16, 16 + i, [255, 255, 255]); put(5, 4, 16 + Math.round(i * 0.7), 16 + Math.round(i * 0.7), [255, 255, 255]); put(5, 4, 16 + Math.round(i * 0.7), 16 - Math.round(i * 0.7), [255, 255, 255]); }
    circle(6, 4, 4, [255, 160, 60], 255, true); circle(6, 4, 2, [255, 240, 180], 255, true);
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) { var ddy = y - 18, ddx = x - 15.5; if ((ddx * ddx + ddy * ddy < 36) || (y < 18 && y > 6 && Math.abs(ddx) < (y - 6) * 0.5)) put(7, 4, x, y, (ddx < -1 && ddy < 0) ? [255, 255, 255] : [170, 220, 255], 220); }
    g.putImageData(img, 0, 0);
    TEX.atlas = canvasTex(c, { clamp: true });
    TEX.atlasCanvas = c;
  })();
}
function pointInPoly(x, y, pts) {
  var inside = false;
  for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    var xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}
/* sprite frame ids */
var SPR = {
  EXPL: 0, SMOKE: 8, CLOUD: 12, SPARK: 16, ORB: 17, RING: 18, MUZZLE: 19, DEBRIS: 20, STAR: 21, DOT: 22, DIAMOND: 23,
  ORBC: 24, CHIP: 32, COIN: 33, ARROW: 34, BOLT: 35, PETAL: 36, SNOW: 37, EMBER: 38, DROP: 39
};

/* label texture for gates / signs */
function labelTexture(text, color, bg) {
  var w = Font.width(text, 1) + 6, h = 11;
  var c = mkCanvas(w, h), g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  Font.draw(g, text, 3, 3, color, 1, 'left', bg ? false : '#000');
  var t = canvasTex(c, { clamp: true });
  t.userData = { w: w, h: h };
  return t;
}
