/* ============================================================
   menus, screens, overlays
   ============================================================ */
var UI = { cur: null, ret: 'title', sel: null };
(function () {
  var SCREENS = ['title', 'areas', 'cards', 'pause', 'result', 'hangar', 'options', 'howto', 'credits', 'codeEntry', 'online'];
  var MODAL = { cards: 1, result: 1 };
  var NET_MODES = [['free', '自由飛行', 'FREE FLIGHT'], ['dogfight', 'ドッグファイト', 'DOGFIGHT'], ['race', 'レース', 'RACE']];
  var thumbs = [];

  /* ---------- screen stack ---------- */
  function show(id) {
    SCREENS.forEach(function (s) { $(s).classList.toggle('hidden', s !== id); });
    UI.cur = id;
    if (UI.sel) UI.sel.classList.remove('sel');
    UI.sel = null;
    if (id) IN.unlockPointer();
    UI.touchChanged();
    if (id && IN.mode !== 'touch' && IN.mode !== 'mouse') setTimeout(selFirst, 0);
  }
  function hideAll() { show(null); }
  UI.open = function (id, from) { UI.ret = from || UI.cur || 'title'; show(id); };
  UI.back = function () {
    var c = UI.cur;
    if (!c || MODAL[c]) return;
    AU.sfx('uiBack');
    if (c === 'pause') { UI.resume(); return; }
    if (c === 'title') return;
    if (c === 'online' && Net.room) { leaveRoom(); return; }
    if (c === 'credits') stopCredits();
    if (UI.ret === 'pause') show('pause');
    else if (UI.ret === 'online') UI.openOnline();
    else show('title');
  };
  UI.fadeThen = function (fn) {
    var f = $('fade');
    f.classList.add('on');
    setTimeout(function () {
      try { fn(); } catch (e) { if (window.console) console.error(e); }
      setTimeout(function () { f.classList.remove('on'); }, 80);
    }, 360);
  };
  UI.touchChanged = function () {
    var t = Game.opts.touchUi || 0, want = t === 1 || (t === 0 && IN.touch);
    var inGame = Game.running && Game.mode !== 'title' && !UI.cur;
    $('touch').classList.toggle('hidden', !(want && inGame));
  };

  /* ---------- keyboard / pad menu navigation ---------- */
  function focusables() {
    if (!UI.cur) return [];
    var root = $(UI.cur);
    return Array.prototype.filter.call(root.querySelectorAll('button, .area, .card'), function (b) { return !b.disabled && b.offsetParent !== null && !b.classList.contains('hidden'); });
  }
  function setSel(b) {
    if (UI.sel === b) return;
    if (UI.sel) UI.sel.classList.remove('sel');
    UI.sel = b;
    if (b) { b.classList.add('sel'); if (b.scrollIntoView) { try { b.scrollIntoView({ block: 'nearest' }); } catch (e) { } } }
  }
  function selFirst() {
    var list = focusables(); if (!list.length) return;
    var pref = list.filter(function (b) { return b.classList.contains('primary'); })[0];
    if (UI.cur === 'title' || UI.cur === 'pause' || UI.cur === 'cards') pref = list[0];
    setSel(pref || list[0]);
  }
  function move(dx, dy) {
    var list = focusables(); if (!list.length) return;
    if (!UI.sel || list.indexOf(UI.sel) < 0) { selFirst(); return; }
    var r0 = UI.sel.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2, best = null, bs = 1e9;
    list.forEach(function (b) {
      if (b === UI.sel) return;
      var r = b.getBoundingClientRect(), x = r.left + r.width / 2 - cx, y = r.top + r.height / 2 - cy;
      var along = x * dx + y * dy; if (along <= 4) return;
      var across = Math.abs(x * dy - y * dx);
      var s = along + across * 2.4;
      if (s < bs) { bs = s; best = b; }
    });
    if (best) { setSel(best); AU.sfx('uiMove'); }
  }
  function activate() { if (UI.sel && !UI.sel.disabled) UI.sel.click(); }
  window.addEventListener('keydown', function (e) {
    if (!UI.cur) return;
    if (e.target && e.target.tagName === 'INPUT') { if (e.code === 'Enter' || e.code === 'Escape') e.target.blur(); return; }
    var k = e.code;
    if (UI.cur === 'codeEntry') {
      var dg = /^(Digit|Numpad)(\d)$/.exec(k);
      if (dg) { kpPress(dg[2]); e.preventDefault(); return; }
      if (k === 'Backspace') { kpPress('DEL'); e.preventDefault(); return; }
      if (k === 'Enter' || k === 'NumpadEnter') { $('kpOk').click(); e.preventDefault(); return; }
    }
    if (UI.cur === 'cards') { var m = /^Digit([1-4])$/.exec(k); if (m) { var cs = $('cardRow').children[+m[1] - 1]; if (cs) cs.click(); return; } }
    if (k === 'ArrowUp' || k === 'KeyW') { move(0, -1); e.preventDefault(); }
    else if (k === 'ArrowDown' || k === 'KeyS') { move(0, 1); e.preventDefault(); }
    else if (k === 'ArrowLeft' || k === 'KeyA') { move(-1, 0); e.preventDefault(); }
    else if (k === 'ArrowRight' || k === 'KeyD') { move(1, 0); e.preventDefault(); }
    else if (k === 'Enter' || k === 'Space') { if (UI.sel) { activate(); e.preventDefault(); } }
    else if (k === 'Backspace') { UI.back(); e.preventDefault(); }
  });
  document.addEventListener('mouseover', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('button, .area, .card') : null;
    if (b && UI.cur && $(UI.cur).contains(b) && !b.disabled) setSel(b);
  });
  // gamepad menus (game input handles the pad while flying)
  var padPrev = {}, padRep = 0, padDir = '';
  function padMenus() {
    requestAnimationFrame(padMenus);
    if (!UI.cur) return;
    var gp = null;
    try { var pads = navigator.getGamepads ? navigator.getGamepads() : []; for (var i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected) { gp = pads[i]; break; } } catch (e) { return; }
    if (!gp) return;
    var B = function (n) { return gp.buttons[n] && gp.buttons[n].pressed; };
    var ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    var dir = B(12) || ay < -0.6 ? 'u' : B(13) || ay > 0.6 ? 'd' : B(14) || ax < -0.6 ? 'l' : B(15) || ax > 0.6 ? 'r' : '';
    var t = now();
    if (dir && (dir !== padDir || t > padRep)) { padRep = t + (dir !== padDir ? 0.38 : 0.13); move(dir === 'l' ? -1 : dir === 'r' ? 1 : 0, dir === 'u' ? -1 : dir === 'd' ? 1 : 0); }
    padDir = dir;
    var a = B(0), b = B(1);
    if (a && !padPrev.a) { if (!UI.sel) selFirst(); else activate(); }
    if (b && !padPrev.b) UI.back();
    padPrev.a = a; padPrev.b = b;
  }

  /* ---------- logo ---------- */
  var GLY = {
    B: ['1111.', '11..1', '11..1', '1111.', '11..1', '11..1', '1111.'],
    I: ['11', '11', '11', '11', '11', '11', '11'],
    T: ['111111', '..11..', '..11..', '..11..', '..11..', '..11..', '..11..'],
    W: ['11...11', '11...11', '11...11', '11.1.11', '11.1.11', '1111111', '.11.11.'],
    N: ['11...1', '111..1', '1111.1', '11.111', '11..11', '11...1', '11...1'],
    G: ['.1111.', '11...1', '11....', '11.111', '11...1', '11...1', '.11111']
  };
  function drawLogo(t) {
    var c = $('logo'), g = c.getContext('2d'), W = c.width, H = c.height;
    g.clearRect(0, 0, W, H);
    var word = 'BITWING', S = 4, gap = 1, x = 0, cols = [];
    var total = 0; for (var i = 0; i < word.length; i++) total += GLY[word[i]][0].length * S + gap * S;
    total -= gap * S;
    var ox = Math.round((W - total) / 2), oy = 10;
    // streak behind the word
    g.fillStyle = '#1b2a6b'; g.fillRect(0, oy + 12, W, 6); g.fillStyle = '#2f6fd6'; g.fillRect(0, oy + 13, W, 2);
    for (var sx = (t * 140) % 40 - 40; sx < W; sx += 40) { g.fillStyle = '#7cc6ff'; g.fillRect(Math.round(sx), oy + 13, 10, 2); }
    var shine = ((t * 0.55) % 2.6) * (total + 60) - 30;
    function glyph(ch, gx, pass) {
      var rows = GLY[ch];
      for (var r = 0; r < rows.length; r++) for (var q = 0; q < rows[r].length; q++) {
        if (rows[r][q] !== '1') continue;
        var px = gx + q * S, py = oy + r * S;
        if (pass === 0) { g.fillStyle = '#000'; g.fillRect(px - 2, py - 2, S + 4, S + 4); }
        else if (pass === 1) { for (var d = 1; d <= 3; d++) { g.fillStyle = d === 3 ? '#000' : '#4a1420'; g.fillRect(px + d, py + d, S, S); } }
        else {
          var band = r <= 1 ? '#fff4c8' : r <= 3 ? '#ffc85a' : r <= 5 ? '#ff8a2a' : '#e0442a';
          var lx = px - ox - (shine - r * 3);
          if (lx > -6 && lx < 3) band = '#ffffff';
          g.fillStyle = band; g.fillRect(px, py, S, S);
          g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(px, py, S, 1);
        }
      }
    }
    for (var pass = 0; pass < 3; pass++) {
      x = ox;
      for (i = 0; i < word.length; i++) { glyph(word[i], x, pass); x += GLY[word[i]][0].length * S + gap * S; }
    }
    // little jet riding the streak, contrail behind it
    var jx = ox - 34 + Math.round(Math.sin(t * 1.3) * 2), jy = oy + 8 + Math.round(Math.cos(t * 1.7));
    var JET = ['11..........', '111.........', '1111111.....', '.11111111111', '..11111111..', '....111.....'];
    g.fillStyle = 'rgba(236,227,196,0.55)'; g.fillRect(0, jy + 6, jx, 1); g.fillRect(0, jy + 4, Math.max(0, jx - 12), 1);
    for (var pass2 = 0; pass2 < 2; pass2++) for (var r2 = 0; r2 < JET.length; r2++) for (var q2 = 0; q2 < JET[r2].length; q2++) {
      if (JET[r2][q2] !== '1') continue;
      if (!pass2) { g.fillStyle = '#000'; g.fillRect(jx + q2 * 2 - 1, jy + r2 * 2 - 1, 4, 4); }
      else { g.fillStyle = r2 === 3 && q2 > 6 && q2 < 9 ? '#38e0c1' : r2 >= 4 ? '#7a8294' : '#d9dce6'; g.fillRect(jx + q2 * 2, jy + r2 * 2, 2, 2); }
    }
    g.fillStyle = Math.sin(t * 30) > 0 ? '#ffb13b' : '#ff6a2a'; g.fillRect(jx - 4, jy + 6, 4, 3);
    // under-rule
    g.fillStyle = '#ece3c4'; g.fillRect(ox, oy + 7 * S + 8, total, 2);
    g.fillStyle = '#000'; g.fillRect(ox, oy + 7 * S + 10, total, 1);
  }
  function logoLoop() {
    requestAnimationFrame(logoLoop);
    if (UI.cur === 'title') drawLogo(now());
  }

  /* ---------- title ---------- */
  function pickTitleArea() {
    var ok = []; for (var i = 0; i < AREAS.length; i++) if (Save.areaUnlocked(i)) ok.push(i);
    var cur = Game.world ? Game.world.id : -1;
    if (ok.length > 1) ok = ok.filter(function (i) { return i !== cur; });
    return ok[Math.floor(Math.random() * ok.length)] || 0;
  }
  UI.toTitle = function (keepRoom) {
    if (Net.room && !keepRoom) Net.leave();
    UI.fadeThen(function () {
      Game.paused = false;
      $('hudHtml').classList.add('hidden');
      Game.begin(new Game.TitleMode(pickTitleArea()));
      show('title');
      Save.saveSoon();
    });
  };
  UI.codeStatus = function () {
    $('codeVal').textContent = Save.code || '-----';
    $('codeSt').textContent = { local: 'この端末に保存', offline: 'オフライン / 端末に保存', connecting: '接続中...', online: 'クラウド同期中', error: '同期エラー（端末には保存済み）' }[Save.status] || '';
  };
  UI.refresh = function () {
    UI.codeStatus();
    if (UI.cur === 'hangar') renderHangar();
    if (UI.cur === 'areas') renderAreas();
    if (UI.cur === 'options') renderOptions();
  };
  function play(make) {
    AU.sfx('confirm');
    UI.fadeThen(function () {
      hideAll();
      $('hudHtml').classList.remove('hidden');
      Game.begin(make());
      UI.touchChanged();
    });
  }

  /* ---------- area select ---------- */
  var areaSel = 0;
  function buildAreas() {
    var grid = $('areaGrid'); grid.innerHTML = '';
    AREAS.forEach(function (A, i) {
      var b = el('button', 'area pf');
      if (!thumbs[i]) thumbs[i] = areaThumb(A, 64, 36);
      var cv = mkCanvas(64, 36); cv.getContext('2d').drawImage(thumbs[i], 0, 0); b.appendChild(cv);
      var no = el('span', 'no'); no.textContent = pad(i + 1, 2); b.appendChild(no);
      var t = el('span', 't'); t.textContent = A.name; b.appendChild(t);
      var e = el('span', 'e'); e.textContent = A.en; b.appendChild(e);
      var s = el('span', 's'); b.appendChild(s);
      b.addEventListener('click', function () {
        if (areaSel === i && Save.areaUnlocked(i)) { $('aiGo').click(); return; }
        areaSel = i; AU.sfx(Save.areaUnlocked(i) ? 'ui' : 'deny'); renderAreaInfo();
      });
      grid.appendChild(b);
    });
  }
  function stars(n, of) { var s = ''; for (var i = 0; i < of; i++) s += i < n ? '★' : '☆'; return s; }
  function renderAreas() {
    if (!$('areaGrid').children.length) buildAreas();
    var tot = Save.totalStars();
    $('starTotal').textContent = '★ ' + tot + ' / ' + AREAS.length * 9 + '    CHIP ' + Save.totalChips() + ' / ' + AREAS.length * 5;
    Array.prototype.forEach.call($('areaGrid').children, function (b, i) {
      var un = Save.areaUnlocked(i), st = 0; for (var k = 0; k < 3; k++) st += Save.missionStars(i, k);
      b.classList.toggle('locked', !un);
      b.classList.toggle('cur', i === areaSel);
      b.querySelector('.s').textContent = un ? stars(st, 9) : 'LOCK  ★' + UNLOCK_STARS(i);
    });
    renderAreaInfo();
  }
  function renderAreaInfo() {
    var A = AREAS[areaSel], un = Save.areaUnlocked(areaSel);
    Array.prototype.forEach.call($('areaGrid').children, function (b, i) { b.classList.toggle('cur', i === areaSel); });
    $('aiName').textContent = pad(areaSel + 1, 2) + '  ' + A.name + '  /  ' + A.en;
    var d = $('aiDesc'); d.innerHTML = '';
    var p = el('div'); p.textContent = A.desc; d.appendChild(p);
    if (!un) { var l = el('div'); l.style.color = 'var(--red)'; l.textContent = 'あと ★' + (UNLOCK_STARS(areaSel) - Save.totalStars()) + ' で解放（ミッションでランクを取ると★が増えます）'; d.appendChild(l); }
    else MDEF[areaSel].forEach(function (m, k) {
      var r = el('div'); var b = Save.data.best[areaSel + '_' + k];
      r.textContent = stars(Save.missionStars(areaSel, k), 3) + '  ' + m[1] + '  ' + TYPE_TAG[m[0]] + (b ? '   BEST ' + fmtNum(b.s) : '');
      d.appendChild(r);
    });
    $('aiGo').disabled = !un;
  }
  UI.openAreas = function () {
    areaSel = Save.areaUnlocked(Save.data.lastArea || 0) ? Save.data.lastArea || 0 : 0;
    UI.open('areas', 'title'); renderAreas();
    setTimeout(function () { var b = $('areaGrid').children[areaSel]; if (b && IN.mode !== 'touch') setSel(b); }, 0);
  };

  /* ---------- hangar ---------- */
  function paintPreview(P) {
    var c = mkCanvas(31, 22), g = c.getContext('2d');
    g.fillStyle = '#0b1026'; g.fillRect(0, 0, 31, 22);
    function f(x, y, w, h, col) { g.fillStyle = cssHex(col); g.fillRect(x, y, w, h); }
    f(3, 9, 25, 4, P.wing); f(9, 7, 4, 8, P.wing); f(22, 5, 3, 12, P.wing);
    f(5, 10, 22, 2, P.body); f(25, 10, 4, 2, P.body); f(7, 10, 2, 2, P.acc); f(18, 10, 3, 2, P.stripe); f(26, 10, 2, 1, 0x24384a);
    f(3, 9, 2, 1, P.acc); f(3, 12, 2, 1, P.acc); f(1, 10, 2, 2, 0xffb13b);
    return c;
  }
  var paintSel = 0;
  function renderHangar() {
    var D = Save.data, list = $('hgList');
    $('hgMoney').textContent = fmtNum(D.credits || 0) + ' CR';
    list.innerHTML = '';
    var h1 = el('div', 'note'); h1.textContent = '機体強化（すべてのモードに反映）'; list.appendChild(h1);
    HANGAR.forEach(function (u) {
      var lv = (D.hangar || {})[u.k] || 0, row = el('div', 'up');
      var n = el('div', 'n'); n.textContent = u.name + '  '; var en = el('span', 'note'); en.textContent = u.en; n.appendChild(en); row.appendChild(n);
      var b = el('button', 'btn small' + (lv < 5 ? ' primary' : ''));
      if (lv >= 5) { b.textContent = 'MAX'; b.disabled = true; }
      else { b.textContent = fmtNum(u.cost[lv]) + ' CR'; if ((D.credits || 0) < u.cost[lv]) b.disabled = true; }
      b.addEventListener('click', function () {
        if (lv >= 5 || !Save.spend(u.cost[lv])) { AU.sfx('deny'); return; }
        D.hangar[u.k] = lv + 1; AU.sfx('levelup'); Save.saveSoon(); renderHangar();
      });
      row.appendChild(b);
      var d = el('div', 'd'); d.textContent = u.d + '  (LV ' + lv + ' / 5)'; row.appendChild(d);
      var pips = el('div', 'pips'); for (var i = 0; i < 5; i++) pips.appendChild(el('i', i < lv ? 'on' : '')); row.appendChild(pips);
      list.appendChild(row);
    });
    var h2 = el('div', 'note'); h2.style.marginTop = '16px'; h2.textContent = '塗装'; list.appendChild(h2);
    var row = el('div', 'paints');
    PAINTS.forEach(function (P, i) {
      var own = (D.paints || [0]).indexOf(i) >= 0;
      var b = el('button', 'paint' + (D.paint === i ? ' eq' : '') + (own ? '' : ' lock'));
      var cv = paintPreview(P); cv.style.width = '100%'; cv.style.height = '100%'; cv.style.imageRendering = 'pixelated'; b.appendChild(cv);
      b.addEventListener('click', function () { paintSel = i; AU.sfx('ui'); renderHangar(); });
      if (paintSel === i) b.style.outline = '3px dashed var(--amber)';
      row.appendChild(b);
    });
    list.appendChild(row);
    var P = PAINTS[paintSel], own2 = (D.paints || [0]).indexOf(paintSel) >= 0;
    var info = el('div', 'up');
    var nn = el('div', 'n'); nn.textContent = P.name; info.appendChild(nn);
    var pb = el('button', 'btn small' + (own2 && D.paint !== paintSel ? ' primary' : ''));
    if (D.paint === paintSel) { pb.textContent = '使用中'; pb.disabled = true; }
    else if (own2) pb.textContent = 'この塗装にする';
    else { pb.textContent = '購入 ' + fmtNum(P.cost) + ' CR'; if ((D.credits || 0) < P.cost) pb.disabled = true; }
    pb.addEventListener('click', function () {
      if (!own2) { if (!Save.spend(P.cost)) { AU.sfx('deny'); return; } D.paints = (D.paints || [0]).concat([paintSel]); AU.sfx('coin'); }
      D.paint = paintSel; Save.apply(); Save.saveSoon(); AU.sfx('confirm'); renderHangar();
    });
    info.appendChild(pb);
    var dd = el('div', 'd'); dd.textContent = own2 ? '所有済み' : '未所有'; info.appendChild(dd);
    list.appendChild(info);
    var rec = el('div', 'note'); rec.style.marginTop = '16px';
    var br = D.bestRogue || { score: 0, wave: 0 };
    rec.textContent = '記録  ★' + Save.totalStars() + '   データチップ ' + Save.totalChips() + '   ローグ最高 ' + fmtNum(br.score) + ' (WAVE ' + br.wave + ')   飛行時間 ' + Math.floor((D.playtime || 0) / 3600) + '時間' + Math.floor((D.playtime || 0) % 3600 / 60) + '分';
    list.appendChild(rec);
  }
  UI.openHangar = function () { paintSel = Save.data.paint || 0; UI.open('hangar', 'title'); renderHangar(); };

  /* ---------- options ---------- */
  var OPTS = [
    { h: '操縦' },
    { k: 'ctrl', n: '操縦方式', v: [[2, 'かんたん'], [0, 'アーケード'], [1, 'マニュアル']], d: 'かんたん：スワイプやマウスで狙った所へ機体が自動で向かう。アーケード：倒した方向へ曲がり続ける。マニュアル：左右でロール、上下でピッチ。' },
    { k: 'assist', n: 'アシスト', v: [[1, 'ON'], [0, 'OFF']], d: '敵に照準が吸い付き、地面に近づくと自動で機首を上げます。墜落ダメージも軽くなります。' },
    { k: 'auto', n: 'オート射撃', v: [[0, 'タッチ時'], [1, '常にON'], [2, 'OFF']], d: '照準に敵が重なると自動で機関砲を撃ちます。' },
    { k: 'invert', n: '上下反転', v: [[0, 'OFF'], [1, 'ON']] },
    { k: 'sens', n: '操縦感度', r: [0.5, 1.6, 0.1], f: function (v) { return 'x' + v.toFixed(1); } },
    { k: 'mouse', n: 'マウス操縦', v: [[1, 'ON'], [0, 'OFF']], d: 'マウスの位置へ機首を向けます。OFFならキーボードのみ。' },
    { k: 'lock', n: 'マウスを固定', v: [[0, 'OFF'], [1, 'ON']], d: 'クリックでカーソルを画面に固定（Escで解除）。' },
    { k: 'touch', n: 'タッチボタン', v: [[0, '自動'], [1, '表示'], [2, '非表示']] },
    { h: '画面' },
    { k: 'view', n: '出撃時の視点', v: [[0, 'コックピット'], [1, '後方']] },
    { k: 'pixel', n: 'ドットの細かさ', v: [[0, '標準'], [1, '細かい'], [2, '粗い']], d: '粗いほど軽くなります。' },
    { k: 'hud', n: 'HUDの色', v: [[0, 'グリーン'], [1, 'アンバー'], [2, 'シアン'], [3, 'ホワイト']] },
    { k: 'shake', n: '画面の揺れ', v: [[1, '強'], [0.5, '弱'], [0, 'なし']] },
    { h: 'サウンド' },
    { k: 'master', n: '全体音量', r: [0, 1, 0.05], f: function (v) { return Math.round(v * 100) + '%'; } },
    { k: 'music', n: 'BGM', r: [0, 1, 0.05], f: function (v) { return Math.round(v * 100) + '%'; } },
    { k: 'sfx', n: '効果音', r: [0, 1, 0.05], f: function (v) { return Math.round(v * 100) + '%'; } }
  ];
  function optLabel(o, v) {
    if (o.r) return o.f(v);
    for (var i = 0; i < o.v.length; i++) if (o.v[i][0] === v) return o.v[i][1];
    return o.v[0][1];
  }
  function optStep(o, dir) {
    var S = Save.data.settings, v = S[o.k];
    if (o.r) { v = clamp(Math.round((v + dir * o.r[2]) / o.r[2]) * o.r[2], o.r[0], o.r[1]); v = Math.round(v * 100) / 100; }
    else { var idx = 0; for (var i = 0; i < o.v.length; i++) if (o.v[i][0] === v) idx = i; idx = (idx + dir + o.v.length) % o.v.length; v = o.v[idx][0]; }
    S[o.k] = v; Save.apply(); Save.saveSoon(); AU.sfx('uiMove');
  }
  function renderOptions() {
    var list = $('optList'), keepSel = UI.sel && UI.sel.dataset ? UI.sel.dataset.key : null;
    list.innerHTML = '';
    OPTS.forEach(function (o) {
      if (o.h) { var h = el('div', 'note'); h.style.marginTop = '12px'; h.textContent = o.h; list.appendChild(h); return; }
      var row = el('div', 'opt');
      var n = el('div'); n.textContent = o.n; if (o.d) { var dd = el('div', 'note'); dd.style.fontSize = '11px'; dd.textContent = o.d; n.appendChild(dd); }
      row.appendChild(n);
      var v = el('div', 'v');
      var L = el('button', 'arrow l'); L.dataset.key = o.k + '<'; L.setAttribute('aria-label', 'prev');
      var b = el('b'); b.textContent = optLabel(o, Save.data.settings[o.k]);
      var R = el('button', 'arrow r'); R.dataset.key = o.k + '>'; R.setAttribute('aria-label', 'next');
      L.addEventListener('click', function () { optStep(o, -1); b.textContent = optLabel(o, Save.data.settings[o.k]); });
      R.addEventListener('click', function () { optStep(o, 1); b.textContent = optLabel(o, Save.data.settings[o.k]); });
      v.appendChild(L); v.appendChild(b); v.appendChild(R); row.appendChild(v);
      list.appendChild(row);
    });
    var h = el('div', 'note'); h.style.marginTop = '12px'; h.textContent = 'セーブデータ'; list.appendChild(h);
    var row = el('div', 'opt'); var n = el('div'); n.textContent = 'セーブコード  ' + (Save.code || '未発行');
    var dd = el('div', 'note'); dd.style.fontSize = '11px'; dd.textContent = '5分ごとに自動でクラウド保存。別の端末ではこのコードを入力すると続きから遊べます。'; n.appendChild(dd); row.appendChild(n);
    var bs = el('button', 'btn small'); bs.textContent = 'いますぐ保存'; bs.dataset.key = 'saveNow';
    bs.addEventListener('click', function () { bs.disabled = true; AU.sfx('save'); Save.saveNow().then(function () { bs.disabled = false; }); });
    row.appendChild(bs); list.appendChild(row);
    if (keepSel) { var again = list.querySelector('[data-key="' + keepSel + '"]'); if (again) setSel(again); }
  }
  UI.openOptions = function (from) { UI.open('options', from); renderOptions(); };

  /* ---------- manual ---------- */
  var HOWTO = [
    ['h', 'はじめに'],
    ['p', 'BITWING はドット絵の3D空戦ゲームです。操縦席に座ったまま、20の空域を飛び回り、ミッションとローグライク空戦に挑みます。'],
    ['h', 'かんたん操作（初期設定）'],
    ['p', '画面に出る白い丸が「照準」です。機体は自動で照準のほうへ機首を向け、翼の傾きも勝手に合わせます。手を離すと水平飛行に戻り、敵の近くでは照準が敵に吸い付きます。地面や崖に近づくと自動で機首を上げてくれるので、まずは撃つことに集中してください。慣れたら オプション → 操作方式 で「アーケード」「マニュアル」に切り替えられます。'],
    ['h', 'FEVER'],
    ['p', '撃墜・連続撃墜・リング通過・ニアミス（建物や岩をかすめる）で左上の FEVER ゲージがたまります。満タンで FEVER 発動。スコア2倍、連射と弾速アップ、ブースト無限。FEVER中に撃墜すると時間が延びます。撃墜した敵からはメダルが飛び出し、自動で吸い込まれてスコアとクレジットになります。'],
    ['h', 'PC（マウス + キーボード）'],
    ['k', [['マウス移動', 'カーソルの方向へ照準が動く（設定「マウスを固定」ONならマウスの動きで照準を動かす）'], ['左クリック / Space', '機関砲'], ['右クリック / F', 'ミサイル。押しっぱなしで複数ロック、離して一斉発射'], ['ホイール押し / R', 'SP（レーザーなど強化パーツ）'], ['W S A D / 矢印', '上昇・下降・旋回'], ['Shift', 'ブースト'], ['Ctrl / X', 'ブレーキ（減速して鋭く曲がる）'], ['Q E / A Dを2回', 'バレルロール（ロール中は無敵）'], ['G', '着陸脚の出し入れ'], ['V', 'コックピット / 後方視点'], ['M', 'レーダーの範囲切替'], ['Esc / P', 'ポーズ']]],
    ['h', 'iPad（タッチ）'],
    ['k', [['左半分をドラッグ', '仮想スティックで操縦'], ['右半分をスワイプ', '照準を動かす（かんたん操作）。指を離すと照準はその場に残る'], ['FIRE', '機関砲（敵に重なると自動射撃も可能）'], ['MSL', '押しっぱなしで複数ロック、離して発射'], ['SP / BOOST / BRAKE', '特殊兵装 / 加速 / 減速'], ['ROLL', 'バレルロール'], ['右上のボタン', '視点・着陸脚・レーダー範囲・ポーズ(II)']]],
    ['h', 'ゲームパッド'],
    ['k', [['左スティック', '操縦'], ['RT / LT', '機関砲 / ミサイル'], ['A / B / X', 'ブースト / ブレーキ / SP'], ['LB / RB', 'バレルロール'], ['Y', '視点'], ['十字キー下', '着陸脚'], ['BACK', 'レーダーの範囲切替'], ['START', 'ポーズ']]],
    ['h', '超低空ボーナス'],
    ['p', '地面や水面すれすれを飛ぶと LOW ALTITUDE が点灯し、速度とスコア倍率が上がります。高度が低いほど倍率は x1.5 → x2 → x3 へ。超低空のまま撃墜するとさらにボーナス。'],
    ['h', '着陸'],
    ['p', '空母や滑走路に降りると修理と補給ができます。G で着陸脚を出し、速度を約300km/h以下に落として、翼を水平に、機首を少し上げたまま滑走路の中心線に合わせて降下。接地したらブレーキで停止します。空母では甲板後方のワイヤーが機体を捕まえます。'],
    ['h', '空域探索'],
    ['p', '各空域にはオレンジのリングゲートが3つあります。くぐった瞬間にミッション開始。ランクに応じて★がもらえ、★を集めると新しい空域が開きます。空域に隠れたデータチップも探してみてください。'],
    ['h', 'ローグ出撃'],
    ['p', '敵の波を倒すたびに3枚のパーツから1つを選んで機体を改造します。5ウェーブごとに巨大な空中艦が出現。最初は機関砲1門でも、組み合わせ次第でミサイル20連射や極太レーザーの弾幕機に化けます。'],
    ['h', 'オンライン'],
    ['p', '「部屋を作る」で4桁の部屋番号が出ます。友達はその番号で参加。最大4人で自由飛行・ドッグファイト・レースが遊べます。通信は端末同士の直接接続（WebRTC）を使い、つながらない場合は自動でサーバー中継に切り替わります。ボタンを何度押しても部屋が2つできたり、同じプレイヤーが2人入ったりはしません。'],
    ['h', 'セーブ'],
    ['p', '初回起動時に5桁のセーブコードが1つだけ発行され、以後ずっと同じコードを使います。5分ごとと、ミッション終了時などに自動保存。別の端末ではタイトル画面の「コード入力」から続きを遊べます。']
  ];
  function renderHowto() {
    var b = $('howtoBody'); if (b.children.length) return;
    HOWTO.forEach(function (it) {
      if (it[0] === 'h') { var h = el('div'); h.style.cssText = 'color:var(--amber);font-size:16px;margin:16px 0 6px;letter-spacing:.1em'; h.textContent = it[1]; b.appendChild(h); }
      else if (it[0] === 'p') { var p = el('div'); p.style.lineHeight = '1.8'; p.textContent = it[1]; b.appendChild(p); }
      else {
        var g = el('div', 'resGrid'); g.style.fontSize = '14px'; g.style.gridTemplateColumns = 'minmax(120px,auto) 1fr';
        it[1].forEach(function (r) { var a = el('span'); a.style.color = '#fff'; a.textContent = r[0]; var c = el('span'); c.style.color = 'var(--line)'; c.textContent = r[1]; g.appendChild(a); g.appendChild(c); });
        b.appendChild(g);
      }
    });
  }

  /* ---------- credits ---------- */
  var credRaf = 0;
  function startCredits() {
    var r = $('credRoll'); r.innerHTML = '';
    var L = [['big', 'BITWING'], ['h', 'PIXEL COCKPIT AIR COMBAT'], ['', ''],
      ['h', 'A GAME BY'], ['big', 'TOTAM.GAMES'], ['', ''],
      ['h', 'DIRECTOR'], ['n', 'tortam'], ['h', 'GAME DESIGN'], ['n', 'tortam'], ['h', 'PROGRAMMING'], ['n', 'tortam'], ['h', 'PIXEL ART / 3D'], ['n', 'tortam'], ['h', 'MUSIC / SOUND'], ['n', 'tortam'], ['h', 'LEVEL DESIGN  20 AIRSPACES'], ['n', 'tortam'],
      ['', ''], ['h', 'BUILT WITH'], ['n', 'three.js'], ['n', 'Google Apps Script'], ['n', 'WebRTC'], ['', ''],
      ['h', 'SPECIAL THANKS'], ['n', 'YOU, THE PILOT'], ['', ''], ['', ''],
      ['big', 'THANK YOU FOR FLYING'], ['h', '(C) 2026 TOTAM.GAMES  /  CREATED BY tortam'], ['', ''], ['', ''], ['', '']];
    var pad0 = el('div'); pad0.style.height = '60vh'; r.appendChild(pad0);
    L.forEach(function (l) { var d = el('div', l[0]); d.textContent = l[1] || ' '; r.appendChild(d); });
    var pad1 = el('div'); pad1.style.height = '40vh'; r.appendChild(pad1);
    r.scrollTop = 0;
    var y = 0, lastT = now(), hold = 0;
    r.onwheel = r.ontouchstart = function () { hold = 3; };
    function tick() {
      credRaf = requestAnimationFrame(tick);
      var t = now(), dt = Math.min(0.05, t - lastT); lastT = t;
      if (hold > 0) { hold -= dt; y = r.scrollTop; return; }
      y += dt * 38; r.scrollTop = Math.floor(y);
      if (r.scrollTop + r.clientHeight >= r.scrollHeight - 2) y = r.scrollTop;
    }
    cancelAnimationFrame(credRaf); credRaf = requestAnimationFrame(tick);
    AU.music('calm');
  }
  function stopCredits() { cancelAnimationFrame(credRaf); AU.music('title'); }

  /* ---------- keypad (save code / room number) ---------- */
  var kp = { len: 5, val: '', ok: null, busy: false };
  function kpRender() {
    var spans = $('kpDisp').children;
    for (var i = 0; i < 5; i++) {
      spans[i].style.display = i < kp.len ? '' : 'none';
      spans[i].textContent = kp.val[i] || '';
      spans[i].classList.toggle('cur', i === kp.val.length);
    }
    $('kpOk').disabled = kp.busy || kp.val.length !== kp.len;
  }
  function kpPress(k) {
    if (kp.busy) return;
    if (k === 'DEL') kp.val = kp.val.slice(0, -1);
    else if (k === 'CLR') kp.val = '';
    else if (kp.val.length < kp.len) kp.val += k;
    AU.sfx('uiMove'); kpRender();
  }
  function buildKeypad() {
    var g = $('kpGrid'); g.innerHTML = '';
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLR', '0', 'DEL'].forEach(function (k) {
      var b = el('button', 'btn'); b.textContent = k; if (k.length > 1) b.style.fontSize = '14px';
      b.addEventListener('click', function () { kpPress(k); });
      g.appendChild(b);
    });
    $('kpOk').addEventListener('click', function () {
      if (kp.busy || kp.val.length !== kp.len || !kp.ok) return;
      kp.busy = true; kpRender(); $('kpMsg').textContent = '通信中...'; $('kpMsg').style.color = 'var(--dim)';
      kp.ok(kp.val).then(function (r) {
        kp.busy = false; kpRender();
        $('kpMsg').textContent = r.msg || ''; $('kpMsg').style.color = r.ok ? 'var(--green)' : 'var(--red)';
        AU.sfx(r.ok ? 'confirm' : 'deny');
        if (r.ok && r.after) setTimeout(r.after, 700);
      });
    });
  }
  UI.keypad = function (o) {
    kp.len = o.len; kp.val = ''; kp.ok = o.ok; kp.busy = false;
    var w = $('codeEntry').querySelector('.win');
    w.querySelector('h2').innerHTML = ''; w.querySelector('h2').appendChild(document.createTextNode(o.title + ' '));
    var sm = el('small'); sm.textContent = o.en; w.querySelector('h2').appendChild(sm);
    w.querySelector('.note').textContent = o.note;
    $('kpOk').textContent = o.okText || '決定';
    $('kpMsg').textContent = '';
    UI.open('codeEntry', o.from);
    kpRender();
  };
  function openCodeEntry() {
    UI.keypad({
      len: 5, title: 'セーブコード入力', en: 'LOAD', okText: '読み込む', from: 'title',
      note: '別の端末で発行された5桁のコードを入力すると、そのデータで続きから遊べます。' + (Save.code ? 'いまのデータはコード ' + Save.code + ' としてクラウドに残ります。' : ''),
      ok: function (code) {
        if (code === Save.code) return Promise.resolve({ ok: false, msg: 'すでにこのコードで遊んでいます' });
        var first = Save.code ? Save.push(false).catch(function () { }) : Promise.resolve();
        return first.then(function () { return Save.loadCode(code); }).then(function (r) {
          if (r.ok) { UI.refresh(); return { ok: true, msg: 'コード ' + code + ' のデータを読み込みました', after: function () { if (UI.cur === 'codeEntry') show('title'); } }; }
          return { ok: false, msg: { not_found: 'そのコードは見つかりません', bad_code: '5桁のコードを入力してください', offline: 'サーバーに接続できません（GASで公開すると使えます）' }[r.err] || '読み込みに失敗しました' };
        });
      }
    });
  }

  /* ---------- pause ---------- */
  UI.pause = function () {
    if (!Game.running || Game.mode === 'title' || UI.cur) return;
    Game.paused = true; AU.sfx('ui');
    var A = Game.world ? Game.world.A : null, info = [];
    if (A) info.push(A.name + '  /  ' + A.en);
    if (Game.mission) info.push('MISSION  ' + Game.mission.name);
    if (Game.mode === 'rogue') info.push('ROGUE SORTIE  SCORE ' + fmtNum(Game.score));
    if (Game.mode === 'net' && Net.room) info.push('ONLINE ROOM ' + Net.room.id + '（ポーズ中もゲームは進みます）');
    info.push('SAVE CODE  ' + (Save.code || '-----'));
    $('pauseInfo').innerHTML = ''; info.forEach(function (t) { var d = el('div'); d.textContent = t; $('pauseInfo').appendChild(d); });
    $('pRetry').classList.toggle('hidden', Game.mode === 'net');
    $('pRetry').textContent = Game.mission ? 'ミッションをやり直す' : Game.mode === 'rogue' ? '最初から出撃し直す' : '基地から再出撃';
    $('pQuit').textContent = Game.mode === 'net' ? '部屋に戻る' : 'タイトルへ';
    UI.ret = 'pause'; show('pause');
  };
  UI.resume = function () {
    if (UI.cur && MODAL[UI.cur]) return;
    hideAll();
    Game.paused = false;
  };

  /* ---------- result ---------- */
  var resCtx = null;
  UI.result = function (res, M) {
    if (UI.cur === 'result') return;
    if (UI.cur === 'pause' || UI.cur === 'options') hideAll();
    Game.paused = true;
    resCtx = { res: res, M: M };
    $('resHead').textContent = res.title;
    $('resHead').style.color = res.ok ? 'var(--amber)' : 'var(--red)';
    var rk = $('resRank'); rk.classList.remove('in'); rk.textContent = res.rank || '-';
    rk.style.color = res.rank === 'S' ? '#ffd84a' : res.rank === 'A' ? 'var(--teal)' : res.rank === '-' ? 'var(--dim)' : 'var(--line)';
    var g = $('resGrid'); g.innerHTML = '';
    if (res.name) { var nm = el('span', 'hl'); nm.textContent = res.name; nm.style.gridColumn = '1 / span 2'; g.appendChild(nm); }
    (res.rows || []).forEach(function (r, i) {
      var a = el('span'); a.textContent = r[0]; var b = el('b'); b.textContent = '';
      g.appendChild(a); g.appendChild(b);
      setTimeout(function () { b.textContent = r[1]; AU.sfx('uiMove'); }, 380 + i * 140);
    });
    $('resNote').textContent = res.note || '';
    $('resRetry').classList.toggle('hidden', !!res.net);
    $('resRetry').textContent = M ? 'もう一度' : 'もう一度出撃';
    $('resOk').textContent = res.net ? '部屋に戻る' : res.rogue ? 'タイトルへ' : '続ける';
    $('resRetry').disabled = $('resOk').disabled = true;
    show('result');
    setTimeout(function () { rk.classList.add('in'); if (res.rank === 'S') { AU.sfx('levelup'); FX.addShake(0.4); } else AU.sfx('thud'); }, 250);
    setTimeout(function () { $('resRetry').disabled = $('resOk').disabled = false; if (IN.mode !== 'touch') selFirst(); }, 700 + (res.rows || []).length * 140);
  };
  function resultOk() {
    var c = resCtx; if (!c) return; resCtx = null;
    if (c.res.net) { UI.toOnline(); return; }
    if (c.res.rogue) { UI.toTitle(); return; }
    hideAll(); Game.paused = false;
    if (c.M && c.M.fm) c.M.fm.endMission(false);
  }
  function resultRetry() {
    var c = resCtx; if (!c) return; resCtx = null;
    if (c.res.rogue) { play(function () { return new RogueMode(); }); return; }
    hideAll(); Game.paused = false;
    if (c.M && c.M.fm) UI.fadeThen(function () { c.M.fm.endMission(true); });
  }

  /* ---------- upgrade cards ---------- */
  var cardCtx = null;
  UI.cards = function (cards, o) {
    if (UI.cur === 'pause' || UI.cur === 'options') hideAll();
    cardCtx = { o: o, armed: false, done: false };
    $('cardTitle').textContent = o.title; $('cardSub').textContent = o.sub;
    renderCards(cards, o.rerolls);
    show('cards');
    AU.sfx('card');
    setTimeout(function () { if (cardCtx) cardCtx.armed = true; }, 650);
  };
  function renderCards(cards, rerolls) {
    var row = $('cardRow'); row.innerHTML = '';
    cards.forEach(function (c, i) {
      var R = RARITY[c.r];
      var b = el('button', 'card pf r' + c.r);
      var rar = el('div', 'rar'); rar.textContent = R.n; b.appendChild(rar);
      var ic = cardIcon(c.ic, R.c); ic.className = 'ic'; b.appendChild(ic);
      var nm = el('div', 'nm'); nm.textContent = c.name; b.appendChild(nm);
      var en = el('div', 'note'); en.style.fontSize = '11px'; en.style.letterSpacing = '.16em'; en.textContent = c.en; b.appendChild(en);
      var ds = el('div', 'ds'); ds.textContent = c.d; b.appendChild(ds);
      var lv = el('div', 'lv'); lv.textContent = IN.mode === 'touch' ? 'TAP' : 'KEY ' + (i + 1); b.appendChild(lv);
      b.addEventListener('click', function () {
        if (!cardCtx || !cardCtx.armed || cardCtx.done) return;
        cardCtx.done = true;
        var o = cardCtx.o; cardCtx = null;
        b.style.transform = 'translateY(-14px) scale(1.06)';
        setTimeout(function () { hideAll(); o.pick(c); }, 160);
      });
      row.appendChild(b);
      setTimeout(function () { b.classList.add('in'); AU.sfx('uiMove'); }, 80 + i * 110);
    });
    var rb = $('rerollBtn');
    rb.textContent = 'リロール  残り' + (rerolls || 0);
    rb.disabled = !(rerolls > 0);
  }

  /* ---------- online ---------- */
  var netMsg = '', listT = 0;
  function setNetMsg(t, bad) { netMsg = t || ''; var s = $('netStatus'); s.textContent = netMsg; s.style.color = bad ? 'var(--red)' : 'var(--dim)'; }
  function modeName(m) { for (var i = 0; i < NET_MODES.length; i++) if (NET_MODES[i][0] === m) return NET_MODES[i][1]; return m; }
  function refreshRooms() {
    if (!Backend.available()) return;
    Net.list().then(function (r) {
      if (UI.cur !== 'online' || Net.room) return;
      var L = $('roomList'); L.innerHTML = '';
      if (!r.ok) { setNetMsg('部屋一覧を取得できませんでした', true); return; }
      if (!r.rooms.length) { var e = el('div', 'note'); e.textContent = 'いま募集中の部屋はありません。「部屋を作る」で最初の部屋を開こう。'; L.appendChild(e); }
      r.rooms.forEach(function (rm) {
        var b = el('button', 'roomRow pf');
        var a = el('div'); var rn = el('div', 'rn'); rn.textContent = rm.id; a.appendChild(rn);
        var mm = el('div', 'rm'); mm.textContent = modeName(rm.mode) + '  /  ' + (AREAS[rm.area] ? AREAS[rm.area].name : '') + '  /  HOST ' + rm.host; a.appendChild(mm);
        b.appendChild(a);
        var st = el('div', 'rm'); st.textContent = rm.n + ' / 4  ' + (rm.state === 'play' ? 'プレイ中' : '募集中'); b.appendChild(st);
        if (rm.n >= 4) b.disabled = true;
        b.addEventListener('click', function () { doJoin(rm.id); });
        L.appendChild(b);
      });
      if (!netMsg || /部屋一覧/.test(netMsg)) setNetMsg('');
      if (IN.mode !== 'touch' && (!UI.sel || !UI.sel.offsetParent)) selFirst();
    });
  }
  function errText(e) {
    return { full: 'その部屋は満員です', not_found: 'その番号の部屋は見つかりません', busy: 'サーバーが混み合っています。少し待ってもう一度', busy_local: '処理中です', offline: 'サーバーに接続できません', bad_id: '番号が正しくありません', no_room: '部屋を作れませんでした', timeout: '通信がタイムアウトしました' }[e] || ('エラー: ' + e);
  }
  function doCreate() {
    if (Net.busy || Net.room) return;
    $('onCreate').disabled = true;
    setNetMsg('部屋を作成中...');
    var area = Save.areaUnlocked(Save.data.lastArea || 0) ? Save.data.lastArea || 0 : 0;
    Net.create('free', area).then(function (r) {
      if (r.ok) { setNetMsg(r.again ? '作成済みの部屋に戻りました' : '部屋を作りました'); AU.sfx('confirm'); }
      else { setNetMsg(errText(r.err), true); AU.sfx('deny'); }
      renderOnline();
    });
  }
  function doJoin(id) {
    if (Net.busy) return;
    setNetMsg('部屋 ' + id + ' に参加中...');
    Array.prototype.forEach.call($('roomList').querySelectorAll('button'), function (b) { b.disabled = true; });
    return Net.join(id).then(function (r) {
      if (r.ok) { setNetMsg('参加しました'); AU.sfx('confirm'); }
      else { setNetMsg(errText(r.err), true); AU.sfx('deny'); }
      renderOnline();
      return r;
    });
  }
  function leaveRoom() {
    setNetMsg('退出しました');
    Net.leave().then(function () { renderOnline(); refreshRooms(); });
    renderOnline();
  }
  function memState(m) {
    var me = m.pid === Net.pid(), pr = Net.peers[m.pid], t = [];
    if (Net.room && m.pid === Net.room.host) t.push('HOST');
    if (me) t.push('YOU');
    else if (pr) t.push(pr.open ? 'P2P' : pr.relay ? 'RELAY' : '接続中');
    if (!m.alive) t.push('応答なし');
    return t.join('  ');
  }
  function renderOnline() {
    if (UI.cur !== 'online') return;
    var room = Net.room, inRoom = !!room, host = Net.isHost(), off = !Backend.available();
    $('onLobbyList').classList.toggle('hidden', inRoom);
    $('roomList').classList.toggle('hidden', inRoom);
    $('onRoom').classList.toggle('hidden', !inRoom);
    $('onStart').classList.toggle('hidden', !(inRoom && host));
    $('onCreate').disabled = Net.busy || off;
    $('onJoinNum').disabled = Net.busy || off;
    $('onRefresh').disabled = off;
    $('onBack').textContent = inRoom ? '部屋を出る' : '戻る';
    if (off) setNetMsg('オンラインは Google Apps Script で公開したページで遊べます', true);
    if (!inRoom) return;
    $('roomNo').textContent = room.id;
    $('roomHint').textContent = host ? 'この番号を友達に伝えよう' : 'ホストの出撃を待っています';
    var ml = $('memList'); ml.innerHTML = '';
    room.members.forEach(function (m) {
      var r = el('div', 'mem');
      var d = el('span', 'dot'); d.style.background = NET_COLORS[m.color % 4]; r.appendChild(d);
      var n = el('span'); n.textContent = m.name; r.appendChild(n);
      var tg = el('span', 'tag'); tg.textContent = memState(m); r.appendChild(tg);
      ml.appendChild(r);
    });
    for (var k = room.members.length; k < 4; k++) { var e = el('div', 'mem'); e.style.opacity = '.4'; e.textContent = '- 空き -'; ml.appendChild(e); }
    var ms = $('modeSeg'); ms.innerHTML = '';
    NET_MODES.forEach(function (m) {
      var b = el('button', 'btn small' + (room.mode === m[0] ? ' primary' : ''));
      b.textContent = m[1];
      b.disabled = !host || Net.busy || room.state === 'play';
      if (!host && room.mode !== m[0]) b.style.display = 'none';
      b.addEventListener('click', function () { if (room.mode !== m[0]) Net.update({ mode: m[0] }).then(renderOnline); });
      ms.appendChild(b);
    });
    var as = $('netAreaSeg'); as.innerHTML = '';
    AREAS.forEach(function (A, i) {
      if (!host && room.area !== i) return;
      if (host && !Save.areaUnlocked(i) && room.area !== i) return;
      var b = el('button', 'btn small' + (room.area === i ? ' primary' : ''));
      b.textContent = pad(i + 1, 2) + ' ' + A.name;
      b.disabled = !host || Net.busy || room.state === 'play';
      b.addEventListener('click', function () { if (room.area !== i) Net.update({ area: i }).then(renderOnline); });
      as.appendChild(b);
    });
    $('onStart').disabled = Net.busy || room.state === 'play';
    $('onStart').textContent = room.state === 'play' ? 'プレイ中' : '出撃開始';
  }
  UI.openOnline = function (msg) {
    UI.open('online', 'title');
    $('pilotName').value = Save.data.settings.name || '';
    setNetMsg(msg || '');
    renderOnline();
    if (!Net.room) refreshRooms();
  };
  UI.toOnline = function (msg) {
    UI.fadeThen(function () {
      Game.paused = false;
      $('hudHtml').classList.add('hidden');
      Game.begin(new Game.TitleMode(pickTitleArea()));
      UI.openOnline(msg);
    });
  };
  UI.netBack = function (ev) {
    var msg = { lobby: 'ホストがロビーに戻りました', kicked: '同じプレイヤーが別の画面から参加したため、この画面は退出しました', gone: '部屋がなくなりました', leave: '部屋を出ました' }[ev] || '';
    if (UI.cur === 'result') return;
    UI.toOnline(msg);
  };
  UI.startNet = function (room) {
    if (Game.ctrl instanceof NetMode) return;
    play(function () { return new NetMode(room); });
  };
  Net.on(function (ev, d) {
    if (ev === 'busy') { renderOnline(); return; }
    if (ev === 'start') { UI.startNet(d); return; }
    if (ev === 'enter' && d.state === 'play' && UI.cur === 'online') { UI.startNet(d); return; }
    if (ev === 'kicked') { setNetMsg('同じプレイヤーが別の画面から参加したため退出しました', true); if (UI.cur === 'online') { renderOnline(); refreshRooms(); } return; }
    if (ev === 'gone') { setNetMsg('部屋がなくなりました', true); if (UI.cur === 'online') { renderOnline(); refreshRooms(); } return; }
    if (UI.cur === 'online') renderOnline();
  });

  /* ---------- init ---------- */
  UI.init = function () {
    // first gesture unlocks audio (iOS needs this)
    function unlock() {
      AU.init(); AU.startLoops();
      if (AU.ctx && AU.ctx.state !== 'suspended') { window.removeEventListener('pointerdown', unlock, true); window.removeEventListener('keydown', unlock, true); window.removeEventListener('touchend', unlock, true); }
    }
    window.addEventListener('pointerdown', unlock, true); window.addEventListener('keydown', unlock, true); window.addEventListener('touchend', unlock, true);

    // title menu
    Array.prototype.forEach.call(document.querySelectorAll('#mainMenu .btn'), function (b) {
      b.addEventListener('click', function () {
        var go = b.dataset.go; AU.sfx('ui');
        if (go === 'free') UI.openAreas();
        else if (go === 'rogue') play(function () { return new RogueMode(); });
        else if (go === 'online') UI.openOnline();
        else if (go === 'hangar') UI.openHangar();
        else if (go === 'options') UI.openOptions('title');
        else if (go === 'howto') { UI.open('howto', 'title'); renderHowto(); }
        else if (go === 'credits') { UI.open('credits', 'title'); startCredits(); }
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-back]'), function (b) { b.addEventListener('click', function () { UI.back(); }); });
    $('codeLoadBtn').addEventListener('click', function () { AU.sfx('ui'); openCodeEntry(); });
    $('aiGo').addEventListener('click', function () {
      if (!Save.areaUnlocked(areaSel)) { AU.sfx('deny'); return; }
      Save.data.lastArea = areaSel; Save.saveSoon();
      var a = areaSel; play(function () { return new FreeMode(a); });
    });
    // pause
    $('pResume').addEventListener('click', function () { AU.sfx('ui'); UI.resume(); });
    $('pView').addEventListener('click', function () { Game.toggleView(); UI.resume(); });
    $('pSave').addEventListener('click', function () { AU.sfx('save'); $('pSave').disabled = true; Save.saveNow().then(function () { $('pSave').disabled = false; }); });
    $('pOpt').addEventListener('click', function () { AU.sfx('ui'); UI.openOptions('pause'); });
    $('pRetry').addEventListener('click', function () {
      AU.sfx('confirm');
      var c = Game.ctrl; hideAll();
      UI.fadeThen(function () { Game.paused = false; if (c && c.retry) c.retry(); });
    });
    $('pQuit').addEventListener('click', function () {
      if (Game.mode === 'net') { Net.leave(); UI.toOnline(''); return; }
      UI.toTitle();
    });
    // result
    $('resOk').addEventListener('click', function () { AU.sfx('confirm'); resultOk(); });
    $('resRetry').addEventListener('click', function () { AU.sfx('confirm'); resultRetry(); });
    // cards
    $('rerollBtn').addEventListener('click', function () {
      if (!cardCtx || !cardCtx.armed || cardCtx.done) return;
      var r = cardCtx.o.reroll(); if (!r) { AU.sfx('deny'); return; }
      cardCtx.armed = false; renderCards(r.cards, r.rerolls);
      setTimeout(function () { if (cardCtx) cardCtx.armed = true; }, 350);
    });
    // keypad
    buildKeypad();
    // online
    $('pilotName').addEventListener('change', function () { Save.data.settings.name = $('pilotName').value.replace(/[<>&"']/g, '').trim().slice(0, 10); $('pilotName').value = Save.data.settings.name; Save.saveSoon(); });
    $('onCreate').addEventListener('click', doCreate);
    $('onRefresh').addEventListener('click', function () { AU.sfx('ui'); setNetMsg('更新中...'); refreshRooms(); });
    $('onJoinNum').addEventListener('click', function () {
      AU.sfx('ui');
      UI.keypad({
        len: 4, title: '部屋番号で参加', en: 'JOIN', okText: '参加する', from: 'online',
        note: '友達の画面に表示されている4桁の部屋番号を入力してください。',
        ok: function (code) {
          return doJoin(code).then(function (r) { return r.ok ? { ok: true, msg: '参加しました', after: function () { if (UI.cur === 'codeEntry') UI.openOnline('参加しました'); } } : { ok: false, msg: errText(r.err) }; });
        }
      });
    });
    $('onBack').addEventListener('click', function () { AU.sfx('uiBack'); if (Net.room) leaveRoom(); else show('title'); });
    $('onStart').addEventListener('click', function () {
      if (!Net.isHost() || Net.busy) return;
      $('onStart').disabled = true; AU.sfx('confirm');
      setNetMsg('まもなく出撃...');
      Net.update({ state: 'play' }).then(function (r) { if (!r.ok) setNetMsg(errText(r.err), true); renderOnline(); });
    });
    setInterval(function () { if (UI.cur === 'online' && !Net.room && Backend.available()) { listT++; if (listT % 6 === 0) refreshRooms(); } }, 1000);

    UI.codeStatus();
    requestAnimationFrame(logoLoop);
    requestAnimationFrame(padMenus);
  };
  UI.title = function () {
    Game.begin(new Game.TitleMode(pickTitleArea()));
    $('hudHtml').classList.add('hidden');
    show('title');
  };
})();
