/**
 * BITWING  -  Google Apps Script server
 * (c) 2026 TOTAM.GAMES / tortam
 *
 * - doGet          : serves index.html
 * - api(req)       : single entry point called from the page via google.script.run
 *
 * Saves    : one row per 5-digit save code in an auto-created spreadsheet.
 *            A code is issued once and never changes; every save overwrites the same row.
 * Online   : rooms, WebRTC signalling and the relay fallback live in CacheService.
 *            Membership changes run under a script lock, so a double tap can never
 *            create two rooms and the same player can never occupy two seats.
 */

var CFG = {
  SHEET: 'saves',
  MAX_PLAYERS: 4,
  ROOM_TTL: 21600,      // seconds (cache max)
  HB_STALE: 30000,      // ms without heartbeat => member considered gone
  OUTBOX_MAX: 40,
  MAX_SAVE_CHARS: 45000
};

function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('BITWING')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Run once from the editor to create the save database and grant permissions. */
function setup() {
  var sh = db_();
  Logger.log('Save DB ready: ' + sh.getParent().getUrl());
}

function api(req) {
  try {
    if (typeof req === 'string') req = JSON.parse(req);
    if (!req || typeof req.op !== 'string') return { ok: false, err: 'bad_request' };
    switch (req.op) {
      case 'issue': return issueCode_(req);
      case 'load': return loadSave_(req);
      case 'save': return saveGame_(req);
      case 'rooms': return listRooms_(req);
      case 'create': return createRoom_(req);
      case 'join': return joinRoom_(req);
      case 'leave': return leaveRoom_(req);
      case 'room': return updateRoom_(req);
      case 'sync': return sync_(req);
      case 'ping': return { ok: true, t: Date.now() };
    }
    return { ok: false, err: 'bad_op' };
  } catch (e) {
    return { ok: false, err: String(e && e.message ? e.message : e) };
  }
}

/* ================================================================
   saves
   ================================================================ */
function db_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('DB_ID');
  var ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      id = props.getProperty('DB_ID');
      if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e2) { ss = null; } }
      if (!ss) {
        ss = SpreadsheetApp.create('BITWING_SAVE_DB');
        props.setProperty('DB_ID', ss.getId());
      }
    } finally { lock.releaseLock(); }
  }
  var sh = ss.getSheetByName(CFG.SHEET);
  if (!sh) {
    sh = ss.insertSheet(CFG.SHEET);
    sh.getRange(1, 1, 1, 5).setValues([['code', 'data', 'created', 'updated', 'device']]);
    sh.getRange('A:A').setNumberFormat('@');
    sh.getRange('E:E').setNumberFormat('@');
  }
  return sh;
}
function validCode_(c) { return typeof c === 'string' && /^[1-9]\d{4}$/.test(c); }
function findRow_(sh, col, value) {
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var hit = sh.getRange(2, col, last - 1, 1).createTextFinder(String(value)).matchEntireCell(true).findNext();
  return hit ? hit.getRow() : 0;
}
function rowOfCode_(sh, code) {
  var cache = CacheService.getScriptCache();
  var k = 'row_' + code, r = Number(cache.get(k) || 0);
  if (r > 1 && r <= sh.getLastRow() && String(sh.getRange(r, 1).getValue()) === code) return r;
  r = findRow_(sh, 1, code);
  if (r) cache.put(k, String(r), 21600);
  return r;
}
function cleanData_(data) {
  if (data === undefined || data === null) return '';
  var s = typeof data === 'string' ? data : JSON.stringify(data);
  if (s.length > CFG.MAX_SAVE_CHARS) throw new Error('save_too_large');
  return s;
}

/** Issue a save code. Idempotent per device: asking twice returns the same code. */
function issueCode_(req) {
  var dev = String(req.dev || '').slice(0, 40);
  if (!/^[a-z0-9]{8,40}$/.test(dev)) return { ok: false, err: 'bad_device' };
  var data = cleanData_(req.data);
  var cache = CacheService.getScriptCache();
  var known = cache.get('dev_' + dev);
  if (known) return { ok: true, code: known, existing: true };
  var sh = db_();
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var r = findRow_(sh, 5, dev);
    if (r) {
      var c0 = String(sh.getRange(r, 1).getValue());
      cache.put('dev_' + dev, c0, 21600);
      return { ok: true, code: c0, existing: true };
    }
    var code = '';
    for (var i = 0; i < 60 && !code; i++) {
      var c = String(10000 + Math.floor(Math.random() * 90000));
      if (!findRow_(sh, 1, c)) code = c;
    }
    if (!code) return { ok: false, err: 'no_code' };
    var t = Date.now();
    sh.appendRow([code, data, t, t, dev]);
    SpreadsheetApp.flush();
    cache.put('dev_' + dev, code, 21600);
    return { ok: true, code: code, updated: t };
  } finally {
    lock.releaseLock();
  }
}
function loadSave_(req) {
  var code = String(req.code || '');
  if (!validCode_(code)) return { ok: false, err: 'bad_code' };
  var sh = db_();
  var r = rowOfCode_(sh, code);
  if (!r) return { ok: false, err: 'not_found' };
  var row = sh.getRange(r, 1, 1, 4).getValues()[0];
  var data = null;
  if (row[1]) { try { data = JSON.parse(row[1]); } catch (e) { data = null; } }
  return { ok: true, code: code, data: data, updated: Number(row[3]) || 0 };
}
function saveGame_(req) {
  var code = String(req.code || '');
  if (!validCode_(code)) return { ok: false, err: 'bad_code' };
  var data = cleanData_(req.data);
  var sh = db_();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, err: 'busy' };
  try {
    var r = rowOfCode_(sh, code);
    if (!r) return { ok: false, err: 'not_found' };
    var t = Date.now();
    sh.getRange(r, 2).setValue(data);
    sh.getRange(r, 4).setValue(t);
    return { ok: true, code: code, updated: t };
  } finally {
    lock.releaseLock();
  }
}

/* ================================================================
   rooms  (CacheService)
   ================================================================ */
function C_() { return CacheService.getScriptCache(); }
function getJ_(k) { var v = C_().get(k); if (!v) return null; try { return JSON.parse(v); } catch (e) { return null; } }
function putJ_(k, o, ttl) { C_().put(k, JSON.stringify(o), ttl || CFG.ROOM_TTL); }
function validId_(s, n) { return typeof s === 'string' && s.length >= 4 && s.length <= (n || 40) && /^[a-z0-9_]+$/.test(s); }
function cleanName_(s) { s = String(s || 'PILOT').replace(/[<>&"'\u0000-\u001f]/g, '').slice(0, 10); return s || 'PILOT'; }
function roomKey_(id) { return 'room_' + id; }

function heartbeats_(room) {
  var keys = room.members.map(function (m) { return 'hb_' + room.id + '_' + m.pid; });
  var got = keys.length ? C_().getAll(keys) : {};
  var out = {};
  room.members.forEach(function (m) { var v = got['hb_' + room.id + '_' + m.pid]; out[m.pid] = v ? Number(v) : 0; });
  return out;
}
/** drop members whose heartbeat went stale; caller must hold the lock */
function prune_(room) {
  var hb = heartbeats_(room), now = Date.now();
  room.members = room.members.filter(function (m) {
    var last = Math.max(hb[m.pid] || 0, m.joined || 0);
    var alive = now - last < CFG.HB_STALE;
    if (!alive) C_().remove('own_' + m.pid);
    return alive;
  });
  if (room.members.length && !room.members.some(function (m) { return m.pid === room.host; })) room.host = room.members[0].pid;
  return room;
}
function saveRoom_(room) {
  room.ver = (room.ver || 0) + 1;
  var idx = getJ_('rooms_idx') || [];
  if (room.members.length) {
    putJ_(roomKey_(room.id), room);
    if (idx.indexOf(room.id) < 0) idx.push(room.id);
  } else {
    C_().remove(roomKey_(room.id));
    idx = idx.filter(function (x) { return x !== room.id; });
  }
  putJ_('rooms_idx', idx.slice(-60));
}
function publicRoom_(room) {
  var hb = heartbeats_(room), now = Date.now();
  return {
    id: room.id, host: room.host, mode: room.mode, area: room.area, state: room.state, ver: room.ver, start: room.start || 0,
    members: room.members.map(function (m) {
      var last = Math.max(hb[m.pid] || 0, m.joined || 0);
      return { pid: m.pid, name: m.name, color: m.color, j: m.joined || 0, alive: now - last < CFG.HB_STALE };
    })
  };
}
function removeFromRoom_(id, pid) {
  var room = getJ_(roomKey_(id));
  if (!room) return;
  room.members = room.members.filter(function (m) { return m.pid !== pid; });
  if (room.host === pid && room.members.length) room.host = room.members[0].pid;
  saveRoom_(room);
}
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, err: 'busy' };
  try { return fn(); } finally { lock.releaseLock(); }
}
function idem_(req, fn) {
  if (!validId_(req.req || '', 40)) return fn();
  var k = 'req_' + req.req, done = getJ_(k);
  if (done) return done;
  var res = fn();
  putJ_(k, res, 300);
  return res;
}

function listRooms_() {
  var idx = getJ_('rooms_idx') || [];
  if (!idx.length) return { ok: true, rooms: [] };
  var got = C_().getAll(idx.map(roomKey_)), out = [];
  idx.forEach(function (id) {
    var v = got[roomKey_(id)]; if (!v) return;
    var room; try { room = JSON.parse(v); } catch (e) { return; }
    var pub = publicRoom_(room);
    var alive = pub.members.filter(function (m) { return m.alive; });
    if (!alive.length) return;
    var host = pub.members.filter(function (m) { return m.pid === pub.host; })[0];
    out.push({ id: pub.id, mode: pub.mode, area: pub.area, state: pub.state, n: alive.length, host: host ? host.name : '' });
  });
  return { ok: true, rooms: out.slice(-20).reverse() };
}

function createRoom_(req) {
  var pid = String(req.pid || ''), sid = String(req.sid || '');
  if (!validId_(pid) || !validId_(sid)) return { ok: false, err: 'bad_id' };
  return withLock_(function () {
    return idem_(req, function () {
      var cur = C_().get('own_' + pid);
      if (cur) {
        var room0 = getJ_(roomKey_(cur));
        if (room0) {
          prune_(room0);
          var me0 = room0.members.filter(function (m) { return m.pid === pid; })[0];
          if (me0 && room0.host === pid) {
            // pressed twice / reloaded: hand back the room this player already hosts
            me0.sid = sid; me0.joined = Date.now(); me0.name = cleanName_(req.name);
            C_().put('hb_' + room0.id + '_' + pid, String(Date.now()), CFG.ROOM_TTL);
            saveRoom_(room0);
            return { ok: true, room: publicRoom_(room0), again: true };
          }
          removeFromRoom_(cur, pid);
        }
        C_().remove('own_' + pid);
      }
      var id = '';
      for (var i = 0; i < 40 && !id; i++) { var c = String(1000 + Math.floor(Math.random() * 9000)); if (!C_().get(roomKey_(c))) id = c; }
      if (!id) return { ok: false, err: 'no_room' };
      var now = Date.now();
      var room = {
        id: id, host: pid, mode: String(req.mode || 'free').slice(0, 12), area: Math.max(0, Math.min(19, Number(req.area) || 0)),
        state: 'lobby', created: now, ver: 0,
        members: [{ pid: pid, sid: sid, name: cleanName_(req.name), color: 0, joined: now }]
      };
      saveRoom_(room);
      C_().put('own_' + pid, id, CFG.ROOM_TTL);
      C_().put('hb_' + id + '_' + pid, String(now), CFG.ROOM_TTL);
      C_().remove('out_' + id + '_' + pid);
      return { ok: true, room: publicRoom_(room) };
    });
  });
}

function joinRoom_(req) {
  var pid = String(req.pid || ''), sid = String(req.sid || ''), id = String(req.room || '');
  if (!validId_(pid) || !validId_(sid) || !/^\d{4}$/.test(id)) return { ok: false, err: 'bad_id' };
  return withLock_(function () {
    return idem_(req, function () {
      var room = getJ_(roomKey_(id));
      if (!room) return { ok: false, err: 'not_found' };
      prune_(room);
      if (!room.members.length) { saveRoom_(room); return { ok: false, err: 'not_found' }; }
      var now = Date.now();
      var me = room.members.filter(function (m) { return m.pid === pid; })[0];
      if (me) {
        // same player again (double tap, second tab, reconnect): reuse the seat, newest session wins
        me.sid = sid; me.joined = now; me.name = cleanName_(req.name);
      } else {
        if (room.members.length >= CFG.MAX_PLAYERS) return { ok: false, err: 'full' };
        var cur = C_().get('own_' + pid);
        if (cur && cur !== id) removeFromRoom_(cur, pid);
        var used = room.members.map(function (m) { return m.color; }), col = 0;
        while (used.indexOf(col) >= 0) col++;
        room.members.push({ pid: pid, sid: sid, name: cleanName_(req.name), color: col, joined: now });
      }
      saveRoom_(room);
      C_().put('own_' + pid, id, CFG.ROOM_TTL);
      C_().put('hb_' + id + '_' + pid, String(now), CFG.ROOM_TTL);
      return { ok: true, room: publicRoom_(room) };
    });
  });
}

function leaveRoom_(req) {
  var pid = String(req.pid || ''), sid = String(req.sid || ''), id = String(req.room || '');
  if (!validId_(pid) || !/^\d{4}$/.test(id)) return { ok: false, err: 'bad_id' };
  return withLock_(function () {
    var room = getJ_(roomKey_(id));
    if (!room) return { ok: true };
    var me = room.members.filter(function (m) { return m.pid === pid; })[0];
    if (!me || (sid && me.sid !== sid)) return { ok: true };
    removeFromRoom_(id, pid);
    C_().remove('own_' + pid);
    C_().remove('hb_' + id + '_' + pid);
    return { ok: true };
  });
}

function updateRoom_(req) {
  var pid = String(req.pid || ''), sid = String(req.sid || ''), id = String(req.room || '');
  if (!validId_(pid) || !/^\d{4}$/.test(id)) return { ok: false, err: 'bad_id' };
  return withLock_(function () {
    var room = getJ_(roomKey_(id));
    if (!room) return { ok: false, err: 'not_found' };
    var me = room.members.filter(function (m) { return m.pid === pid; })[0];
    if (!me || me.sid !== sid) return { ok: false, err: 'kicked' };
    if (room.host !== pid) return { ok: false, err: 'not_host' };
    if (req.mode !== undefined) room.mode = String(req.mode).slice(0, 12);
    if (req.area !== undefined) room.area = Math.max(0, Math.min(19, Number(req.area) || 0));
    if (req.state === 'play' && room.state !== 'play') { room.state = 'play'; room.start = Date.now() + 4000; room.seed = Math.floor(Math.random() * 1e9); }
    if (req.state === 'lobby') { room.state = 'lobby'; room.start = 0; }
    saveRoom_(room);
    var pub = publicRoom_(room); pub.seed = room.seed || 0;
    return { ok: true, room: pub };
  });
}

/** lock-free hot path: heartbeat, outbox append, relay state, read everyone else's mail */
function sync_(req) {
  var pid = String(req.pid || ''), sid = String(req.sid || ''), id = String(req.room || '');
  if (!validId_(pid) || !/^\d{4}$/.test(id)) return { ok: false, err: 'bad_id' };
  var cache = C_();
  var room = getJ_(roomKey_(id));
  if (!room) return { ok: false, err: 'gone' };
  var me = room.members.filter(function (m) { return m.pid === pid; })[0];
  if (!me) return { ok: false, err: 'not_member' };
  if (me.sid !== sid) return { ok: false, err: 'kicked' };
  var now = Date.now();
  cache.put('hb_' + id + '_' + pid, String(now), CFG.ROOM_TTL);

  if (req.out && req.out.length) {
    var ok = 'out_' + id + '_' + pid, box = getJ_(ok) || { seq: 0, m: [] };
    req.out.slice(0, 20).forEach(function (msg) {
      box.seq++;
      box.m.push({ s: box.seq, to: String(msg.to || '*').slice(0, 40), k: String(msg.k || '').slice(0, 12), d: msg.d, t: now });
    });
    box.m = box.m.filter(function (x) { return now - x.t < 45000; }).slice(-CFG.OUTBOX_MAX);
    var js = JSON.stringify(box);
    while (js.length > 90000 && box.m.length > 1) { box.m.shift(); js = JSON.stringify(box); }
    cache.put(ok, js, 600);
  }
  if (req.st) cache.put('st_' + id + '_' + pid, JSON.stringify({ t: now, s: req.st }), 120);

  var others = room.members.filter(function (m) { return m.pid !== pid; });
  var keys = [];
  others.forEach(function (m) { keys.push('out_' + id + '_' + m.pid); if (req.wantSt) keys.push('st_' + id + '_' + m.pid); });
  var got = keys.length ? cache.getAll(keys) : {};
  var since = req.since || {}, msgs = {}, st = {};
  others.forEach(function (m) {
    var v = got['out_' + id + '_' + m.pid];
    if (v) {
      try {
        var b = JSON.parse(v), from = Number(since[m.pid] || 0);
        var list = b.m.filter(function (x) { return x.s > from && (x.to === '*' || x.to === pid); });
        if (list.length) msgs[m.pid] = list;
        else if (b.seq > from) msgs[m.pid] = [{ s: b.seq, k: '', d: null }];
      } catch (e) {}
    }
    if (req.wantSt) { var s = got['st_' + id + '_' + m.pid]; if (s) { try { st[m.pid] = JSON.parse(s); } catch (e2) {} } }
  });

  var pub = publicRoom_(room);
  pub.seed = room.seed || 0;
  // if the host vanished, the first live member repairs the room
  var hostAlive = pub.members.some(function (m) { return m.pid === pub.host && m.alive; });
  var firstAlive = pub.members.filter(function (m) { return m.alive; })[0];
  if (!hostAlive && firstAlive && firstAlive.pid === pid) {
    var lock = LockService.getScriptLock();
    if (lock.tryLock(1500)) {
      try { var fresh = getJ_(roomKey_(id)); if (fresh) { prune_(fresh); saveRoom_(fresh); pub = publicRoom_(fresh); pub.seed = fresh.seed || 0; } }
      finally { lock.releaseLock(); }
    }
  }
  return { ok: true, now: now, room: pub, msgs: msgs, st: st };
}
