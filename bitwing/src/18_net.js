/* ============================================================
   online: rooms via Apps Script, WebRTC mesh, GAS relay fallback
   ============================================================ */
var NET_COLORS = ['#5ee8ff', '#ffb13b', '#ff6af0', '#7dff8a'];
var NET_PAINT = [0, 1, 6, 2];
var Net = { active: false, room: null, me: null, sid: null, peers: {}, busy: false, inRoom: false, clock: 0, listeners: [] };
(function () {
  var syncT = 0, syncing = false, since = {}, outQ = [], stateT = 0, lastRoomVer = -1, reqN = 0;
  var ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
  Net.sid = uid(10);
  Net.pid = function () { return Save.code ? 'c' + Save.code : 'd' + Save.dev.slice(0, 20); };
  Net.name = function () { var n = (Save.data.settings.name || '').trim(); return n || ('PILOT' + (Save.code ? Save.code.slice(-3) : '')); };
  function rid() { return 'r' + Net.sid + (++reqN) + uid(4); }
  Net.on = function (fn) { Net.listeners.push(fn); };
  function emit(ev, d) { Net.listeners.forEach(function (f) { try { f(ev, d); } catch (e) { } }); }

  /* ---------- lobby calls (all guarded against double submits) ---------- */
  function guarded(fn) {
    if (Net.busy) return Promise.resolve({ ok: false, err: 'busy_local' });
    Net.busy = true; emit('busy', true);
    return fn().then(function (r) { Net.busy = false; emit('busy', false); return r; }, function (e) { Net.busy = false; emit('busy', false); return { ok: false, err: String(e && e.message || e) }; });
  }
  Net.list = function () { return Backend.call({ op: 'rooms' }).catch(function () { return { ok: false, err: 'offline' }; }); };
  Net.create = function (mode, area) {
    return guarded(function () {
      return Backend.call({ op: 'create', pid: Net.pid(), sid: Net.sid, name: Net.name(), mode: mode, area: area, req: rid() }).then(function (r) { if (r.ok) enter(r.room); return r; });
    });
  };
  Net.join = function (id) {
    if (Net.room && Net.room.id === id) return Promise.resolve({ ok: true, room: Net.room, again: true });
    return guarded(function () {
      var leaveFirst = Net.room ? Net.leave() : Promise.resolve();
      return leaveFirst.then(function () {
        return Backend.call({ op: 'join', pid: Net.pid(), sid: Net.sid, name: Net.name(), room: id, req: rid() });
      }).then(function (r) { if (r.ok) enter(r.room); return r; });
    });
  };
  Net.leave = function () {
    var room = Net.room; if (!room) return Promise.resolve({ ok: true });
    exitRoom();
    return Backend.call({ op: 'leave', pid: Net.pid(), sid: Net.sid, room: room.id }).catch(function () { return { ok: false }; });
  };
  Net.update = function (o) {
    if (!Net.room) return Promise.resolve({ ok: false });
    var req = { op: 'room', pid: Net.pid(), sid: Net.sid, room: Net.room.id };
    for (var k in o) req[k] = o[k];
    return guarded(function () { return Backend.call(req).then(function (r) { if (r.ok) applyRoom(r.room); else if (r.err === 'kicked') kicked(); return r; }); });
  };
  Net.isHost = function () { return Net.room && Net.room.host === Net.pid(); };
  function enter(room) {
    Net.room = room; Net.inRoom = true; since = {}; outQ = []; lastRoomVer = -1; syncT = 0;
    applyRoom(room);
    emit('enter', room);
  }
  function exitRoom() {
    for (var p in Net.peers) closePeer(p);
    Net.peers = {}; Net.room = null; Net.inRoom = false;
    emit('leave');
  }
  function kicked() { exitRoom(); emit('kicked'); }
  function applyRoom(room) {
    var prev = Net.room;
    Net.room = room;
    var me = Net.pid(), ids = room.members.map(function (m) { return m.pid; });
    // drop peers that left
    for (var p in Net.peers) if (ids.indexOf(p) < 0) { closePeer(p); delete Net.peers[p]; emit('peerLeft', p); }
    room.members.forEach(function (m) {
      if (m.pid === me) return;
      var pr = Net.peers[m.pid];
      // same pilot re-entered from another screen: drop the stale link and handshake again
      if (pr && pr.j && m.j && pr.j !== m.j) { closePeer(m.pid); var keepScore = pr.score; pr = Net.peers[m.pid] = newPeer(m); pr.score = keepScore; }
      if (!pr) { pr = Net.peers[m.pid] = newPeer(m); emit('peerJoined', m.pid); }
      pr.j = m.j;
      pr.name = m.name; pr.color = m.color; pr.alive = m.alive;
      if (!pr.pc && !pr.relay && me < m.pid) startOffer(pr);
    });
    if (room.ver !== lastRoomVer) { lastRoomVer = room.ver; emit('room', room); }
    if (prev && prev.state !== 'play' && room.state === 'play') emit('start', room);
    if (prev && prev.state === 'play' && room.state === 'lobby') emit('lobby', room);
  }

  /* ---------- peers ---------- */
  function newPeer(m) {
    return { pid: m.pid, j: m.j, name: m.name, color: m.color, pc: null, dc: null, rc: null, open: false, relay: false, t0: now(), snaps: [], mesh: null, tag: null, hp: 1, dead: false, score: 0, ring: 0, fin: 0, pendingCand: [] };
  }
  function closePeer(pid) {
    var p = Net.peers[pid]; if (!p) return;
    try { if (p.dc) p.dc.close(); } catch (e) { }
    try { if (p.rc) p.rc.close(); } catch (e) { }
    try { if (p.pc) p.pc.close(); } catch (e) { }
    if (p.mesh) GFX.scene.remove(p.mesh);
    if (p.tag && p.tag.parentNode) p.tag.parentNode.removeChild(p.tag);
    if (p.proxy) p.proxy.alive = false;
  }
  function hasRTC() { return typeof RTCPeerConnection !== 'undefined'; }
  function makePC(pr) {
    var pc = new RTCPeerConnection({ iceServers: ICE });
    pr.pc = pc; pr.t0 = now();
    pc.onconnectionstatechange = function () { if (pc.connectionState === 'failed') { pr.relay = true; emit('relay', pr.pid); } };
    return pc;
  }
  /* two channels per peer: 'g' unreliable for 15Hz state, 'r' reliable for events (hits, kills, finish) */
  function wireDC(pr, dc) {
    if (dc.label === 'r') { pr.rc = dc; dc.onclose = function () { pr.rc = null; }; }
    else {
      pr.dc = dc;
      dc.onopen = function () { pr.open = true; pr.relay = false; emit('p2p', pr.pid); };
      dc.onclose = function () { pr.open = false; };
    }
    dc.onmessage = function (ev) { var m; try { m = JSON.parse(ev.data); } catch (e) { return; } onPeerMsg(pr, m.k, m.d); };
  }
  /* signaling is stamped with both sessions' join times, so a stale screen of the same pilot can't answer */
  function myJ() { var me = Net.pid(), j = 0; if (Net.room) Net.room.members.forEach(function (m) { if (m.pid === me) j = m.j || 0; }); return j; }
  function sendSdp(pr, desc) { Net.send(pr.pid, 'sdp', { type: desc.type, sdp: desc.sdp, tj: pr.j || 0, fj: myJ() }); }
  function gatherThen(pc, cb) {
    var sent = false;
    function done() { if (sent) return; sent = true; cb(pc.localDescription); }
    if (pc.iceGatheringState === 'complete') { done(); return; }
    pc.onicegatheringstatechange = function () { if (pc.iceGatheringState === 'complete') done(); };
    setTimeout(done, 2500);
  }
  function startOffer(pr) {
    if (!hasRTC()) { pr.relay = true; return; }
    try {
      var pc = makePC(pr);
      wireDC(pr, pc.createDataChannel('g', { ordered: false, maxRetransmits: 0 }));
      wireDC(pr, pc.createDataChannel('r', { ordered: true }));
      pc.createOffer().then(function (o) { return pc.setLocalDescription(o); }).then(function () {
        gatherThen(pc, function (desc) { sendSdp(pr, desc); });
      }).catch(function () { pr.relay = true; });
    } catch (e) { pr.relay = true; }
  }
  function onSignal(pr, d) {
    if (!d || !d.type) return;
    if (d.tj && d.tj !== myJ()) return;
    if (d.fj && pr.j && d.fj !== pr.j) return;
    if (!hasRTC()) { pr.relay = true; return; }
    try {
      if (d.type === 'offer') {
        if (pr.pc) { try { pr.pc.close(); } catch (e) { } }
        var pc = makePC(pr);
        pc.ondatachannel = function (ev) { wireDC(pr, ev.channel); };
        pc.setRemoteDescription({ type: d.type, sdp: d.sdp }).then(function () { return pc.createAnswer(); }).then(function (a) { return pc.setLocalDescription(a); }).then(function () {
          gatherThen(pc, function (desc) { sendSdp(pr, desc); });
        }).catch(function () { pr.relay = true; });
      } else if (d.type === 'answer' && pr.pc && pr.pc.signalingState === 'have-local-offer') {
        pr.pc.setRemoteDescription({ type: d.type, sdp: d.sdp }).catch(function () { pr.relay = true; });
      }
    } catch (e) { pr.relay = true; }
  }

  /* ---------- messaging ---------- */
  Net.send = function (to, k, d) { outQ.push({ to: to || '*', k: k, d: d }); if (outQ.length > 60) outQ.splice(0, outQ.length - 60); };
  /* events go peer-to-peer when possible, else through the relay */
  Net.event = function (k, d, to) {
    for (var p in Net.peers) {
      if (to && to !== p) continue;
      var pr = Net.peers[p];
      if (pr.open && pr.rc && pr.rc.readyState === 'open') { try { pr.rc.send(JSON.stringify({ k: k, d: d })); continue; } catch (e) { } }
      Net.send(p, k, d);
    }
  };
  function onPeerMsg(pr, k, d) {
    if (k === 'st') { pushSnap(pr, d); return; }
    emit('msg', { from: pr.pid, k: k, d: d, peer: pr });
  }
  function pushSnap(pr, d) {
    if (!d || d.length < 11) return;
    if (d[0] <= (pr.lastStamp || 0)) return;
    pr.lastStamp = d[0];
    pr.snaps.push({ t: now(), p: new V3(d[1], d[2], d[3]), q: new QT(d[4], d[5], d[6], d[7]), sp: d[8], f: d[9], hp: d[10], paint: d[11] || 0 });
    if (pr.snaps.length > 30) pr.snaps.shift();
    pr.hp = d[10]; pr.dead = !!(d[9] & 4);
  }
  function myState() {
    var P = PL; if (!P) return null;
    var f = (P.boosting ? 1 : 0) | (P.gear ? 2 : 0) | (P.dead ? 4 : 0) | (P.gunFlash > 0 ? 8 : 0);
    var r = function (v) { return Math.round(v * 100) / 100; };
    return [Date.now(), r(P.pos.x), r(P.pos.y), r(P.pos.z), r(P.q.x), r(P.q.y), r(P.q.z), r(P.q.w), Math.round(P.speed), f, Math.round(P.hp / P.stats.hpMax * 100) / 100, Save.data.paint || 0];
  }

  /* ---------- sync loop ---------- */
  /* any peer without an open direct link gets our state through the server, both ways */
  function anyRelay() { for (var p in Net.peers) if (!Net.peers[p].open) return true; return false; }
  Net.tick = function (dt) {
    if (!Net.inRoom || !Net.room) return;
    var playing = Net.room.state === 'play' && Net.active;
    // fast state over data channels
    stateT -= dt;
    if (playing && stateT <= 0) {
      stateT = 1 / 15;
      var st = myState();
      if (st) for (var p in Net.peers) { var pr = Net.peers[p]; if (pr.open && pr.dc && pr.dc.readyState === 'open') { try { pr.dc.send(JSON.stringify({ k: 'st', d: st })); } catch (e) { } } }
    }
    for (var q in Net.peers) { var pp = Net.peers[q]; if (!pp.open && !pp.relay && now() - pp.t0 > 10) { pp.relay = true; emit('relay', pp.pid); } }
    syncT -= dt;
    if (syncT > 0 || syncing) return;
    var relay = playing && anyRelay();
    syncT = relay ? 0.3 : playing ? 2.2 : 1.2;
    syncing = true;
    var out = outQ.splice(0, 20);
    var req = { op: 'sync', pid: Net.pid(), sid: Net.sid, room: Net.room.id, since: since, out: out, wantSt: relay };
    if (relay) req.st = myState();
    var t0 = Date.now();
    Backend.call(req, 12000).then(function (r) {
      syncing = false;
      if (!r.ok) {
        if (r.err === 'kicked') kicked();
        else if (r.err === 'gone' || r.err === 'not_member') { exitRoom(); emit('gone'); }
        else outQ = out.concat(outQ);
        return;
      }
      var rtt = Date.now() - t0; Net.clock = r.now + rtt / 2 - Date.now();
      applyRoom(r.room);
      for (var pid in r.msgs) {
        var list = r.msgs[pid], pr = Net.peers[pid];
        list.forEach(function (m) {
          since[pid] = Math.max(since[pid] || 0, m.s);
          if (!m.k || !pr) return;
          if (m.k === 'sdp') onSignal(pr, m.d);
          else onPeerMsg(pr, m.k, m.d);
        });
      }
      if (r.st) for (var sp in r.st) { var pr2 = Net.peers[sp]; if (pr2 && !pr2.open && r.st[sp].s) pushSnap(pr2, r.st[sp].s); }
    }).catch(function () { syncing = false; outQ = out.concat(outQ); syncT = 2; });
  };
  Net.serverNow = function () { return Date.now() + Net.clock; };
  window.addEventListener('pagehide', function () { if (Net.room) { try { Backend.call({ op: 'leave', pid: Net.pid(), sid: Net.sid, room: Net.room.id }); } catch (e) { } } });

  /* ---------- in-game presentation ---------- */
  var _ip = new V3(), _iq = new QT(), oo = {};
  Net.draw = function (cam) {
    var tags = $('netTags');
    Game.peers = [];
    for (var p in Net.peers) {
      var pr = Net.peers[p];
      if (!pr.snaps.length) continue;
      // direct links interpolate tightly; relayed peers arrive in bursts so we buffer deeper
      pr.delay = approach(pr.delay || 0.15, pr.open ? 0.15 : 0.9, (Game.dt || 0.016) * 0.5);
      var tnow = now() - pr.delay;
      if (!pr.mesh) {
        pr.mesh = new THREE.Mesh(buildPlayerJet(PAINTS[NET_PAINT[pr.color % 4]]), litMat({ detail: TEX.panel, detAmt: 0.5 }));
        GFX.scene.add(pr.mesh);
        pr.tag = el('div', 'ntag'); pr.tag.textContent = pr.name; pr.tag.style.color = NET_COLORS[pr.color % 4]; tags.appendChild(pr.tag);
      }
      // interpolate between snapshots, extrapolate briefly
      var S = pr.snaps, a = S[0], b = S[S.length - 1];
      for (var i = S.length - 1; i > 0; i--) if (S[i - 1].t <= tnow) { a = S[i - 1]; b = S[i]; break; }
      if (tnow >= b.t) {
        var ex = Math.min(0.5, tnow - b.t);
        _iq.copy(b.q); _ip.set(0, 0, -1).applyQuaternion(_iq).multiplyScalar(b.sp * ex).add(b.p);
      } else {
        var k = clamp((tnow - a.t) / Math.max(0.001, b.t - a.t), 0, 1);
        _ip.copy(a.p).lerp(b.p, k); _iq.copy(a.q).slerp(b.q, k);
      }
      if (!pr.pos) { pr.pos = new V3(); pr.vel = new V3(); }
      pr.vel.copy(_ip).sub(pr.pos).divideScalar(Math.max(0.001, Game.dt || 0.016)); if (pr.vel.length() > 600) pr.vel.set(0, 0, 0);
      pr.pos.copy(_ip);
      pr.mesh.position.copy(_ip); pr.mesh.quaternion.copy(_iq);
      pr.mesh.visible = !pr.dead && now() - b.t < 6;
      if ((b.f & 1) && pr.mesh.visible) { _v1.set(0, 0, 6.2).applyQuaternion(_iq).add(_ip); FX.bb.push(_v1.x, _v1.y, _v1.z, 2.4, SPR.MUZZLE, 1, 0.75, 0.45, 1, Math.random() * 6); }
      // remote gunfire: harmless tracers so you can see who is shooting at you
      pr.gunT = (pr.gunT || 0) - (Game.dt || 0.016);
      if ((b.f & 8) && pr.mesh.visible && pr.gunT <= 0) {
        pr.gunT = 0.07;
        _v2.set(0, 0, -1).applyQuaternion(_iq);
        _v1.set(0, -0.3, -7.5).applyQuaternion(_iq).add(_ip);
        CB.fireEnemy(_v1, _v2.x * 1050 + pr.vel.x, _v2.y * 1050 + pr.vel.y, _v2.z * 1050 + pr.vel.z, 3, 0, 0, 0.9, 1);
        if (PL && _v1.distanceTo(PL.pos) < 900) AU.sfx('gun', { vol: 0.25 });
      }
      Game.peers.push({ pos: pr.pos, col: NET_COLORS[pr.color % 4] });
      // name tag
      if (pr.mesh.visible && projectToHud(_v1.copy(_ip).add(_v2.set(0, 6, 0)), oo) && oo.dist < 3000) {
        pr.tag.style.display = '';
        var c = $('gl').getBoundingClientRect();
        pr.tag.style.left = (c.left + oo.x * GFX.ps) + 'px'; pr.tag.style.top = (c.top + oo.y * GFX.ps) + 'px';
        pr.tag.textContent = pr.name + (Net.mode === 'dogfight' ? '  ' + pr.score : '') + '  ' + Math.round(oo.dist) + 'm';
      } else pr.tag.style.display = 'none';
      if (pr.proxy) { pr.proxy.pos.copy(pr.pos); pr.proxy.vel.copy(pr.vel); pr.proxy.alive = !pr.dead && pr.mesh.visible; }
    }
  };
  Net.clearScene = function () { for (var p in Net.peers) { var pr = Net.peers[p]; if (pr.mesh) { GFX.scene.remove(pr.mesh); pr.mesh = null; } if (pr.tag && pr.tag.parentNode) pr.tag.parentNode.removeChild(pr.tag); pr.tag = null; pr.proxy = null; } $('netTags').innerHTML = ''; };
  /* damage dealt to a remote proxy is sent to its owner, who is the authority */
  var hitAcc = {};
  Net.hit = function (proxy, dmg) {
    var pid = proxy.pid; hitAcc[pid] = (hitAcc[pid] || 0) + dmg;
    if (!hitAcc.t) { hitAcc.t = setTimeout(function () { for (var k in hitAcc) if (k !== 't' && hitAcc[k] > 0) Net.event('hit', { dmg: Math.round(hitAcc[k] * 10) / 10, by: Net.pid() }, k); hitAcc = {}; }, 90); }
  };
  Net.onLocalKill = function () { };
})();

/* ============================================================
   online match controller
   ============================================================ */
function NetMode(room) {
  this.mode = 'net'; this.room = room; this.kind = room.mode; this.area = room.area; this.t = 0; this.state = 'count'; this.scores = {}; this.lastBy = null; this.respawnT = 0; this.finished = {};
}
NetMode.prototype.start = function () {
  var self = this, room = this.room;
  Net.active = true; Net.mode = this.kind;
  this.inner = this.kind === 'free' ? new FreeMode(this.area) : null;
  if (this.inner) { this.inner.start(); }
  else {
    this.W = Game.setWorld(this.area);
    PL.stats = Game.baseStats();
    if (this.kind === 'race') {
      var c = courseFor(this.W, 'race', RNG(room.seed || 7));
      this.course = new RingCourse(c.pts, Math.max(c.r, 18));
      this.par = pathLen(c.pts) / 150;
      var p0 = c.pts[0], p1 = c.pts[1], d = new V3(p1[0] - p0[0], 0, p1[2] - p0[2]).normalize(), side = new V3(-d.z, 0, d.x);
      var slot = this.slot();
      var st = new V3(p0[0] - d.x * 300 + side.x * (slot - 1.5) * 26, 0, p0[2] - d.z * 300 + side.z * (slot - 1.5) * 26);
      st.y = liftClear(this.W, st.x, p0[1], st.z, 10, 20);
      Game.respawn(st, Math.atan2(-d.x, -d.z), 0);
    } else this.spawnDog();
    AU.music(this.kind === 'dogfight' ? 'combat' : 'flight');
  }
  Game.view = Save.data.settings.view === 1 ? 'chase' : 'cockpit';
  this.startAt = room.start || (Net.serverNow() + 3000);
  this.frozen = this.kind !== 'free';
  Net.on(this.listener = function (ev, d) { if (Game.ctrl === self) self.onNet(ev, d); });
  // proxies so local weapons can hit remote players in dogfight
  if (this.kind === 'dogfight') for (var p in Net.peers) this.makeProxy(Net.peers[p]);
  Game.timerShow = function () {
    if (self.state === 'count') return { text: String(Math.max(0, Math.ceil((self.startAt - Net.serverNow()) / 1000))), label: 'START' };
    if (self.kind === 'dogfight') { var left = 240 - self.t; return { text: fmtTime(left), label: 'DOGFIGHT', col: left < 15 && Cockpit.blink ? '#ff4d5a' : '#fff' }; }
    if (self.kind === 'race') return { text: fmtTime(self.t), label: 'RACE ' + (self.course ? Math.min(self.course.idx, self.course.rings.length) + '/' + self.course.rings.length : '') };
    return { text: Object.keys(Net.peers).length + 1 + 'P', label: 'ONLINE ' + Net.room.id };
  };
};
NetMode.prototype.slot = function () { var me = Net.pid(), i = 0; Net.room.members.forEach(function (m, k) { if (m.pid === me) i = k; }); return i; };
NetMode.prototype.spawnDog = function () {
  var W = this.W, slot = this.slot(), a = slot / 4 * TAU + rnd(-0.3, 0.3), d = 1300;
  var pos = new V3(Math.cos(a) * d, 0, Math.sin(a) * d); pos.y = liftClear(W, pos.x, 400, pos.z, 40, 300);
  Game.respawn(pos, Math.atan2(pos.x, pos.z), 0, Game.baseStats());
  PL.inv = 2.5;
};
NetMode.prototype.makeProxy = function (pr) {
  if (pr.proxy) return;
  pr.proxy = { id: 50000 + pr.color, pid: pr.pid, net: true, part: false, type: 'pvp', alive: false, lockable: true, pos: new V3(0, -9999, 0), vel: new V3(), r: 7, hp: 100, hpMax: 100, score: 0, cr: 0, ground: false, flash: 0, mat: null, mesh: { parent: null, visible: true }, T: { speed: 1 } };
  pr.proxy.update = function () { };
  CB.enemies.push(pr.proxy);
};
NetMode.prototype.onNet = function (ev, d) {
  var self = this;
  if (ev === 'msg') {
    var pr = d.peer;
    if (d.k === 'hit' && this.kind === 'dogfight' && !PL.dead && this.state === 'run') { this.lastBy = d.d.by; PL.damage(d.d.dmg, 'pvp'); HUD.hit(pr.pos || PL.pos); }
    if (d.k === 'down') {
      if (d.d.by === Net.pid()) {
        var mine = this.scores[Net.pid()] = (this.scores[Net.pid()] || 0) + 1;
        HUD.flash('SPLASH ' + pr.name, '#ffd84a', 2, '+1 KILL', 1.4); Game.addScore(1000, pr.pos, '#ffd84a', true); AU.sfx('combo', { n: 5 }); FX.slowmo(0.5, 0.35);
        Net.event('score', { s: mine });
      } else if (d.d.by && Net.peers[d.d.by]) Game.toast(Net.peers[d.d.by].name + ' > ' + pr.name);
      if (pr.pos) { FX.explode(pr.pos, 2.4, {}); AU.sfx('expl', { size: 2, vol: clamp(1.4 - pr.pos.distanceTo(PL.pos) / 1500, 0.2, 1) }); }
    }
    if (d.k === 'score') pr.score = d.d.s;
    if (d.k === 'race') { this.finished[pr.pid] = d.d.t; pr.fin = d.d.t; Game.toast(pr.name + ' FINISH ' + fmtTime(d.d.t)); }
    if (d.k === 'ring') pr.ring = d.d.i;
  }
  if (ev === 'peerJoined' && this.kind === 'dogfight') this.makeProxy(Net.peers[d]);
  if (ev === 'peerLeft') Game.toast('PILOT LEFT');
  if (ev === 'lobby' || ev === 'leave' || ev === 'kicked' || ev === 'gone') { if (this.state !== 'done') { this.state = 'done'; UI.netBack(ev); } }
};
NetMode.prototype.update = function (dt) {
  var P = PL;
  if (this.state === 'count') {
    var left = this.startAt - Net.serverNow();
    if (this.frozen && !P.dead) { P.speed = Math.max(P.speed, 120); }
    var sec = Math.ceil(left / 1000);
    if (sec !== this.lastSec && sec > 0 && sec <= 3) { this.lastSec = sec; HUD.flash(String(sec), '#ffffff', 4, null, 0.8); AU.sfx('count'); }
    if (left <= 0) { this.state = 'run'; HUD.flash('GO', '#7dff8a', 4, null, 0.8); AU.sfx('go'); }
    if (this.inner) this.inner.update(dt);
    return;
  }
  if (this.state !== 'run') return;
  this.t += dt;
  if (this.inner) { this.inner.update(dt); return; }
  if (this.kind === 'race') {
    P.prevPos = P.prevPos || P.pos.clone();
    this.course.update(this.t);
    if (!P.dead && this.course.check(P.prevPos, P.pos)) {
      AU.sfx('ring'); JU.ringPass(this.course.lastOff); Net.event('ring', { i: this.course.idx });
      if (this.course.idx >= this.course.rings.length && !this.myFin) {
        this.myFin = this.t; Net.event('race', { t: this.t }); this.finished[Net.pid()] = this.t;
        HUD.flash('FINISH', '#7dff8a', 3, fmtTime(this.t), 2); AU.sfx('clearJingle');
      }
    }
    Game.markers = this.course.markers();
    P.prevPos.copy(P.pos);
    if (P.dead) { this.respawnT += dt; if (this.respawnT > 2.5) { this.respawnT = 0; var g = this.course.rings[Math.max(0, this.course.idx - 1)]; Game.respawn(g.pos.clone().addScaledVector(g.dir, -60), Math.atan2(-g.dir.x, -g.dir.z), 0); P.prevPos.copy(P.pos); } }
    var all = Object.keys(this.finished).length >= Net.room.members.length;
    if ((all && this.t > 3) || this.t > this.par * 3 + 60) this.finish();
  } else if (this.kind === 'dogfight') {
    if (P.dead) { this.respawnT += dt; if (this.respawnT > 3) { this.respawnT = 0; this.spawnDog(); } }
    if (this.t >= 240) this.finish();
  }
};
NetMode.prototype.onDeath = function () {
  if (this.inner) { this.inner.onDeath(); return; }
  if (this.kind === 'dogfight') { Net.event('down', { by: this.lastBy }); this.lastBy = null; }
};
NetMode.prototype.onKill = function (e, s, p) { if (this.inner) this.inner.onKill(e, s, p); };
NetMode.prototype.onTouchdown = function (b, vs) { if (this.inner) this.inner.onTouchdown(b, vs); };
NetMode.prototype.onStopped = function (b) { if (this.inner) this.inner.onStopped(b); };
NetMode.prototype.draw = function (cam) { if (this.inner) this.inner.draw(cam); };
NetMode.prototype.finish = function () {
  if (this.state === 'done') return;
  this.state = 'done';
  var rows = [], me = Net.pid(), self = this;
  if (this.kind === 'race') {
    var list = [{ n: Net.name() + ' (YOU)', t: this.finished[me] }];
    for (var p in Net.peers) list.push({ n: Net.peers[p].name, t: this.finished[p] });
    list.sort(function (a, b) { return (a.t || 1e9) - (b.t || 1e9); });
    list.forEach(function (r, i) { rows.push([(i + 1) + '. ' + r.n, r.t ? fmtTime(r.t) : 'DNF']); });
  } else {
    var l2 = [{ n: Net.name() + ' (YOU)', s: this.scores[me] || 0 }];
    for (var q in Net.peers) l2.push({ n: Net.peers[q].name, s: Net.peers[q].score || 0 });
    l2.sort(function (a, b) { return b.s - a.s; });
    l2.forEach(function (r, i) { rows.push([(i + 1) + '. ' + r.n, r.s + ' KILLS']); });
  }
  Save.addCredits(200 + Game.runCredits); Game.runCredits = 0; Save.saveSoon();
  AU.music(null); AU.sfx('clearJingle');
  UI.result({ ok: true, net: true, title: this.kind === 'race' ? 'RACE RESULT' : 'DOGFIGHT RESULT', name: 'ROOM ' + Net.room.id, rank: '-', rows: rows, note: '+200 CR' }, null);
  if (Net.isHost()) setTimeout(function () { Net.update({ state: 'lobby' }); }, 1500);
};
NetMode.prototype.exit = function () {
  if (this.inner) this.inner.exit();
  if (this.course) this.course.dispose();
  var self = this;
  Net.listeners = Net.listeners.filter(function (f) { return f !== self.listener; });
  CB.enemies = CB.enemies.filter(function (e) { return !e.net; });
  Net.clearScene(); Net.active = false; Game.peers = null;
};
NetMode.prototype.retry = function () { };
