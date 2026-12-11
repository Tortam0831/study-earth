/* ============================================================
   backend bridge + save data (5-digit code, autosave)
   ============================================================ */
var Backend = {
  available: function () { return !!(window.google && google.script && google.script.run); },
  call: function (req, timeoutMs) {
    return new Promise(function (res, rej) {
      if (!Backend.available()) { rej(new Error('offline')); return; }
      var done = false, to = setTimeout(function () { if (!done) { done = true; rej(new Error('timeout')); } }, timeoutMs || 20000);
      try {
        google.script.run
          .withSuccessHandler(function (r) { if (done) return; done = true; clearTimeout(to); res(r || { ok: false, err: 'empty' }); })
          .withFailureHandler(function (e) { if (done) return; done = true; clearTimeout(to); rej(e instanceof Error ? e : new Error(String(e && e.message || e))); })
          .api(req);
      } catch (e) { done = true; clearTimeout(to); rej(e); }
    });
  }
};

var HANGAR = [
  { k: 'armor', name: '装甲', en: 'ARMOR', d: '最大耐久 +15', cost: [600, 1200, 2200, 3600, 5400], apply: function (S, l) { S.hpMax += 15 * l; } },
  { k: 'guns', name: '機関砲', en: 'GUNS', d: 'ダメージ +12% / 連射 +5%', cost: [700, 1400, 2500, 4000, 6000], apply: function (S, l) { S.gunDmg *= 1 + 0.12 * l; S.gunRate *= 1 + 0.05 * l; if (l >= 3) S.gunCount += 1; } },
  { k: 'msl', name: 'ミサイル', en: 'MISSILES', d: '搭載数 +1 / 装填 +10%', cost: [700, 1400, 2500, 4000, 6000], apply: function (S, l) { S.mslAmmo += l; S.mslRegen *= 1 + 0.1 * l; S.mslMax += (l >= 2 ? 1 : 0) + (l >= 4 ? 1 : 0); } },
  { k: 'engine', name: 'エンジン', en: 'ENGINE', d: '速度 +2.5% / ブースト +12%', cost: [600, 1200, 2200, 3600, 5400], apply: function (S, l) { S.speedMul *= 1 + 0.025 * l; S.boostMax *= 1 + 0.12 * l; S.boostRegen *= 1 + 0.08 * l; } },
  { k: 'wings', name: '主翼', en: 'WINGS', d: '旋回 +4.5% / ロール間隔 -6%', cost: [600, 1200, 2200, 3600, 5400], apply: function (S, l) { S.turnMul *= 1 + 0.045 * l; S.rollCd *= 1 - 0.06 * l; } },
  { k: 'fcs', name: '火器管制', en: 'FIRE CONTROL', d: 'ロック時間 -8% / コンボ持続 +0.25秒', cost: [800, 1600, 2800, 4400, 6600], apply: function (S, l) { S.lockTime *= 1 - 0.08 * l; S.comboTime += 0.25 * l; } }
];
var UNLOCK_STARS = function (i) { return i === 0 ? 0 : Math.round(i * 2.6); };

var Save = {
  code: null, dev: null, status: 'local', busy: false, autoT: 0, playT: 0, dirty: false, soonT: 0, lastServer: 0, newUnlock: 0,
  data: null
};
(function () {
  function defaults() {
    return {
      v: 1, credits: 0, stars: {}, best: {}, chips: {}, hangar: {}, paint: 0, paints: [0], bestRogue: { score: 0, wave: 0 }, rogueRuns: 0, playtime: 0, lastArea: 0,
      settings: { ctrl: 2, assist: 1, invert: 0, sens: 1, mouse: 1, lock: 0, auto: 0, pixel: 0, hud: 0, master: 0.85, music: 0.6, sfx: 0.85, view: 0, shake: 1, touch: 0, name: '' }
    };
  }
  function merge(d, s) {
    if (!s || typeof s !== 'object') return d;
    for (var k in s) {
      if (!Object.prototype.hasOwnProperty.call(s, k)) continue;
      if (d[k] && typeof d[k] === 'object' && !Array.isArray(d[k]) && s[k] && typeof s[k] === 'object' && !Array.isArray(s[k])) merge(d[k], s[k]);
      else d[k] = s[k];
    }
    return d;
  }
  Save.defaults = defaults;
  Save.init = function () {
    Save.data = merge(defaults(), Store.get('data', null));
    Save.code = Store.get('code', null);
    Save.dev = Store.get('dev', null);
    if (!Save.dev || !/^[a-z0-9]{8,40}$/.test(Save.dev)) { Save.dev = uid(20).toLowerCase().replace(/[^a-z0-9]/g, 'x'); Store.set('dev', Save.dev); }
    Save.apply();
    Save.connect();
  };
  /* reach the server: issue a code once per device, or pull newer data for an existing code */
  Save.connect = function () {
    if (!Backend.available()) { Save.setStatus('offline'); return; }
    Save.setStatus('connecting');
    if (!Save.code) {
      Backend.call({ op: 'issue', dev: Save.dev, data: JSON.stringify(Save.data) }).then(function (r) {
        if (r.ok && r.code) {
          Save.code = r.code; Store.set('code', r.code); Save.setStatus('online');
          if (r.existing) return Save.pull(true); else Save.push();
        } else Save.setStatus('error');
      }).catch(function () { Save.setStatus('offline'); });
    } else Save.pull(false);
  };
  Save.pull = function (preferServer) {
    return Backend.call({ op: 'load', code: Save.code }).then(function (r) {
      if (r.ok) {
        var sd = r.data;
        if (sd && (preferServer || (sd.playtime || 0) > (Save.data.playtime || 0) + 5)) { Save.data = merge(defaults(), sd); Store.set('data', Save.data); Save.apply(); if (typeof UI !== 'undefined') UI.refresh(); }
        else Save.push();
        Save.setStatus('online');
      } else if (r.err === 'not_found') { Save.code = null; Store.del('code'); Save.connect(); }
      else Save.setStatus('error');
    }).catch(function () { Save.setStatus('offline'); });
  };
  Save.push = function (manual) {
    Store.set('data', Save.data);
    if (!Save.code || !Backend.available()) { if (manual) chip('LOCAL SAVE'); return Promise.resolve(false); }
    if (Save.busy) { Save.dirty = true; return Promise.resolve(false); }
    Save.busy = true; Save.lastServer = now();
    return Backend.call({ op: 'save', code: Save.code, data: JSON.stringify(Save.data) }).then(function (r) {
      Save.busy = false;
      if (r.ok) { Save.setStatus('online'); if (manual !== false) chip('SAVED ' + Save.code); }
      else { Save.setStatus('error'); if (manual) chip('SAVE FAILED'); }
      if (Save.dirty) { Save.dirty = false; setTimeout(function () { Save.push(false); }, 1500); }
      return r.ok;
    }).catch(function () { Save.busy = false; Save.setStatus('offline'); if (manual) chip('OFFLINE'); return false; });
  };
  Save.loadCode = function (code) {
    if (!/^[1-9]\d{4}$/.test(code)) return Promise.resolve({ ok: false, err: 'bad_code' });
    if (!Backend.available()) return Promise.resolve({ ok: false, err: 'offline' });
    return Backend.call({ op: 'load', code: code }).then(function (r) {
      if (r.ok) {
        Save.code = code; Store.set('code', code);
        Save.data = merge(defaults(), r.data || {}); Store.set('data', Save.data);
        Save.apply(); Save.setStatus('online');
      }
      return r;
    }).catch(function (e) { return { ok: false, err: 'offline' }; });
  };
  function chip(t) { var c = $('saveChip'); c.textContent = t; c.classList.add('on'); clearTimeout(chip.t); chip.t = setTimeout(function () { c.classList.remove('on'); }, 2200); }
  Save.chip = chip;
  Save.setStatus = function (s) { Save.status = s; if (typeof UI !== 'undefined' && UI.codeStatus) UI.codeStatus(); };
  /* autosave every 5 minutes; debounced saves after big events */
  Save.tick = function (dt) {
    if (!Save.data) return;
    Save.playT += dt; Save.data.playtime = (Save.data.playtime || 0) + dt;
    Save.autoT += dt;
    if (Save.autoT >= 300) { Save.autoT = 0; Save.push(false).then(function (ok) { if (ok) chip('AUTO SAVE'); }); }
    if (Save.soonT > 0) { Save.soonT -= dt; if (Save.soonT <= 0) { if (now() - Save.lastServer > 25) Save.push(false); else Store.set('data', Save.data); } }
  };
  Save.saveSoon = function () { Store.set('data', Save.data); Save.soonT = 1.5; };
  Save.saveNow = function () { Save.autoT = 0; return Save.push(true); };
  window.addEventListener('pagehide', function () { if (Save.data) Store.set('data', Save.data); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden' && Save.data) { Store.set('data', Save.data); if (now() - Save.lastServer > 20) Save.push(false); } });

  /* ---- progress helpers ---- */
  Save.missionStars = function (a, i) { return Save.data.stars[a + '_' + i] || 0; };
  Save.totalStars = function () { var t = 0, s = Save.data.stars; for (var k in s) t += s[k]; return t; };
  Save.areaUnlocked = function (i) { return Save.totalStars() >= UNLOCK_STARS(i); };
  Save.recordMission = function (a, i, stars, score, time) {
    var before = [];
    for (var k = 0; k < AREAS.length; k++) before.push(Save.areaUnlocked(k));
    var key = a + '_' + i;
    if (stars > (Save.data.stars[key] || 0)) Save.data.stars[key] = stars;
    var b = Save.data.best[key];
    if (!b || score > b.s) Save.data.best[key] = { s: score, t: Math.round(time * 100) / 100 };
    Save.newUnlock = 0;
    for (k = 0; k < AREAS.length; k++) if (!before[k] && Save.areaUnlocked(k)) { Save.newUnlock = k + 1; break; }
  };
  Save.addCredits = function (n) { n = Math.floor(n || 0); if (n <= 0) return; Save.data.credits = (Save.data.credits || 0) + n; Save.dirtyLocal = true; };
  Save.spend = function (n) { if ((Save.data.credits || 0) < n) return false; Save.data.credits -= n; Save.saveSoon(); return true; };
  Save.chipMask = function (a) { return Save.data.chips[a] || 0; };
  Save.gotChip = function (a, i) { Save.data.chips[a] = (Save.data.chips[a] || 0) | (1 << i); };
  Save.totalChips = function () { var t = 0; for (var k in Save.data.chips) { var m = Save.data.chips[k]; while (m) { t += m & 1; m >>= 1; } } return t; };

  /* ---- settings ---- */
  Save.apply = function () {
    var s = Save.data.settings;
    IN.invertY = !!s.invert; IN.sens = s.sens || 1; IN.mouseSteer = s.mouse !== 0; IN.lockPointer = !!s.lock;
    // the old default (arcade) moves to the new easy aim mode once; a deliberate choice afterwards sticks
    if (!s.cv) { if (!s.ctrl) s.ctrl = 2; s.cv = 1; }
    Game.opts.ctrl = s.ctrl === undefined ? 2 : s.ctrl; Game.opts.assist = s.assist !== 0;
    Game.opts.autoFire = s.auto === 1; Game.opts.touchAuto = s.auto === 0;
    Game.opts.shake = s.shake === undefined ? 1 : s.shake; Game.opts.touchUi = s.touch || 0;
    AU.masterVol = s.master; AU.musicVol = s.music; AU.sfxVol = s.sfx; AU.applyVol();
    HUD.setColor(s.hud || 0);
    if (GFX.pixelPref !== (s.pixel || 0)) { GFX.pixelPref = s.pixel || 0; if (GFX.renderer) GFX.resize(); }
    if (PL && Save.data.paint !== PL.paint) { PL.paint = Save.data.paint; PL.setPaint(Save.data.paint); }
    if (typeof UI !== 'undefined' && UI.touchChanged) UI.touchChanged();
  };
})();
