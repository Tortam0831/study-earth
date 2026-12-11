/* ============================================================
   input: keyboard / mouse / touch / gamepad
   ============================================================ */
var IN = {
  x: 0, y: 0, rawX: 0, rawY: 0,
  fire: false, msl: false, sp: false, boost: false, brake: false,
  edge: {}, enabled: false, mode: 'kb', touch: false, mouseX: 0, mouseY: 0, mouseIn: false,
  cursor: { x: 0, y: 0 }, invertY: false, sens: 1, mouseSteer: true,
  aimMode: false, aimDX: 0, aimDY: 0
};
(function () {
  var keys = {}, lastTap = { a: 0, d: 0 }, mouseBtn = 0, pad = null, padPrev = {};
  var touchStick = { id: null, ox: 0, oy: 0, x: 0, y: 0 }, touchSwipe = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
  var tb = { fire: false, msl: false, sp: false, boost: false, brake: false };
  function edge(n) { IN.edge[n] = true; }
  IN.consume = function (n) { var v = !!IN.edge[n]; IN.edge[n] = false; return v; };
  IN.endFrame = function () { IN.edge = {}; };
  var KEYMAP = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
    Space: 'fire', KeyF: 'msl', KeyR: 'sp', ShiftLeft: 'boost', ShiftRight: 'boost', ControlLeft: 'brake', ControlRight: 'brake', KeyX: 'brake'
  };
  window.addEventListener('keydown', function (e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    var k = e.code;
    if (!e.repeat) {
      if (k === 'KeyQ') edge('rollL'); if (k === 'KeyE') edge('rollR');
      if (k === 'KeyG') edge('gear'); if (k === 'KeyV' || k === 'KeyC') edge('view');
      if (k === 'KeyM' || k === 'Tab') edge('map');
      if (k === 'Escape' || k === 'KeyP') edge('pause');
      if (k === 'Enter') edge('enter');
      if (k === 'KeyA' || k === 'ArrowLeft') { var t = now(); if (t - lastTap.a < 0.26) edge('rollL'); lastTap.a = t; }
      if (k === 'KeyD' || k === 'ArrowRight') { var t2 = now(); if (t2 - lastTap.d < 0.26) edge('rollR'); lastTap.d = t2; }
      edge('key_' + k);
    }
    keys[k] = true;
    if (KEYMAP[k] && IN.enabled) { IN.mode = 'kb'; e.preventDefault(); }
    if (k === 'Tab' || k === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  window.addEventListener('blur', function () { keys = {}; mouseBtn = 0; tb.fire = tb.msl = tb.sp = tb.boost = tb.brake = false; });

  var stage = $('stage');
  stage.addEventListener('mousemove', function (e) {
    if (IN.touch && e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return;
    var dx = e.movementX || 0, dy = e.movementY || 0;
    if (document.pointerLockElement === stage && IN.aimMode) {
      // easy mode: mouse motion moves the aim point directly
      IN.aimDX += dx * 0.0021 * IN.sens; IN.aimDY += dy * 0.0021 * IN.sens;
      IN.cursor.x = 0; IN.cursor.y = 0;
      if (Math.abs(dx) + Math.abs(dy) > 0) IN.mode = 'mouse';
    } else if (document.pointerLockElement === stage) {
      IN.cursor.x = clamp(IN.cursor.x + dx / (Math.min(innerWidth, innerHeight) * 0.42), -1, 1);
      IN.cursor.y = clamp(IN.cursor.y + dy / (Math.min(innerWidth, innerHeight) * 0.42), -1, 1);
      var L = Math.hypot(IN.cursor.x, IN.cursor.y); if (L > 1) { IN.cursor.x /= L; IN.cursor.y /= L; }
      if (Math.abs(dx) + Math.abs(dy) > 0) IN.mode = 'mouse';
    } else {
      var ox = IN.mouseX, oy = IN.mouseY;
      IN.mouseX = e.clientX; IN.mouseY = e.clientY; IN.mouseIn = true;
      var R = Math.min(innerWidth, innerHeight) * 0.42;
      IN.cursor.x = clamp((e.clientX - innerWidth / 2) / R, -1.2, 1.2);
      IN.cursor.y = clamp((e.clientY - innerHeight / 2) / R, -1.2, 1.2);
      if (Math.abs(e.clientX - ox) + Math.abs(e.clientY - oy) > 3 && IN.enabled) IN.mode = 'mouse';
    }
  });
  stage.addEventListener('mouseleave', function () { IN.mouseIn = false; });
  stage.addEventListener('mousedown', function (e) {
    if (e.button === 0) mouseBtn |= 1; if (e.button === 2) mouseBtn |= 2; if (e.button === 1) { mouseBtn |= 4; e.preventDefault(); }
    if (IN.enabled && IN.lockPointer && document.pointerLockElement !== stage && stage.requestPointerLock) { try { var p = stage.requestPointerLock(); if (p && p.catch) p.catch(function () {}); } catch (err) {} }
  });
  window.addEventListener('mouseup', function (e) { if (e.button === 0) mouseBtn &= ~1; if (e.button === 2) mouseBtn &= ~2; if (e.button === 1) mouseBtn &= ~4; });
  stage.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('pointerlockchange', function () { if (document.pointerLockElement === stage) { IN.cursor.x = 0; IN.cursor.y = 0; } });
  IN.unlockPointer = function () { if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); };

  /* ---- touch ---- */
  function onTouchDevice() { if (!IN.touch) { IN.touch = true; if (typeof UI !== 'undefined') UI.touchChanged(); } }
  window.addEventListener('touchstart', onTouchDevice, { passive: true });
  if (navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches) IN.touch = true;
  function zoneStart(st, e, isStick) {
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i];
      if (st.id !== null) continue;
      st.id = t.identifier; st.ox = t.clientX; st.oy = t.clientY; st.lx = t.clientX; st.ly = t.clientY; st.x = 0; st.y = 0;
      if (isStick) { var s = $('stick'); s.style.left = t.clientX + 'px'; s.style.top = t.clientY + 'px'; s.classList.add('on'); $('stick').querySelector('.knob').style.transform = ''; }
    }
    e.preventDefault();
  }
  function zoneMove(st, e, isStick) {
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i]; if (t.identifier !== st.id) continue;
      if (!isStick && IN.aimMode) {
        // easy mode: the right half is a trackpad for the aim point
        IN.aimDX += (t.clientX - st.lx) * 0.0040 * IN.sens; IN.aimDY += (t.clientY - st.ly) * 0.0040 * IN.sens;
        st.lx = t.clientX; st.ly = t.clientY; st.x = 0; st.y = 0;
        continue;
      }
      var R = isStick ? 58 : 80, dx = (t.clientX - st.ox) / R, dy = (t.clientY - st.oy) / R, L = Math.hypot(dx, dy);
      if (L > 1) { dx /= L; dy /= L; }
      st.x = dx; st.y = dy;
      if (isStick) $('stick').querySelector('.knob').style.transform = 'translate(' + (dx * 44) + 'px,' + (dy * 44) + 'px)';
    }
    e.preventDefault();
  }
  function zoneEnd(st, e, isStick) {
    for (var i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier !== st.id) continue;
      st.id = null; st.x = 0; st.y = 0;
      if (isStick) $('stick').classList.remove('on');
    }
  }
  var zl = $('zoneL'), zr = $('zoneR');
  zl.addEventListener('touchstart', function (e) { zoneStart(touchStick, e, true); IN.mode = 'touch'; }, { passive: false });
  zl.addEventListener('touchmove', function (e) { zoneMove(touchStick, e, true); }, { passive: false });
  zl.addEventListener('touchend', function (e) { zoneEnd(touchStick, e, true); });
  zl.addEventListener('touchcancel', function (e) { zoneEnd(touchStick, e, true); });
  zr.addEventListener('touchstart', function (e) { zoneStart(touchSwipe, e, false); IN.mode = 'touch'; }, { passive: false });
  zr.addEventListener('touchmove', function (e) { zoneMove(touchSwipe, e, false); }, { passive: false });
  zr.addEventListener('touchend', function (e) { zoneEnd(touchSwipe, e, false); });
  zr.addEventListener('touchcancel', function (e) { zoneEnd(touchSwipe, e, false); });
  function holdBtn(id, name) {
    var b = $(id), n = 0;
    function on(e) { e.preventDefault(); e.stopPropagation(); n++; tb[name] = true; b.classList.add('on'); IN.mode = 'touch'; if (name === 'msl') edge('mslDown'); }
    function off(e) { e.preventDefault(); n = Math.max(0, n - (e.changedTouches ? e.changedTouches.length : 1)); if (!n) { tb[name] = false; b.classList.remove('on'); } }
    b.addEventListener('touchstart', on, { passive: false }); b.addEventListener('touchend', off, { passive: false }); b.addEventListener('touchcancel', off, { passive: false });
    b.addEventListener('mousedown', on); b.addEventListener('mouseup', off); b.addEventListener('mouseleave', function (e) { if (tb[name]) off(e); });
  }
  function tapBtn(id, name) {
    var b = $(id);
    function on(e) { e.preventDefault(); e.stopPropagation(); edge(name); b.classList.add('on'); setTimeout(function () { b.classList.remove('on'); }, 120); }
    b.addEventListener('touchstart', on, { passive: false }); b.addEventListener('mousedown', on);
  }
  holdBtn('tbFire', 'fire'); holdBtn('tbMsl', 'msl'); holdBtn('tbSp', 'sp'); holdBtn('tbBoost', 'boost'); holdBtn('tbBrake', 'brake');
  tapBtn('tbRollL', 'rollL'); tapBtn('tbRollR', 'rollR'); tapBtn('tbView', 'view'); tapBtn('tbGear', 'gear'); tapBtn('tbMap', 'map'); tapBtn('tbPause', 'pause');

  /* ---- per-frame poll ---- */
  var sx = 0, sy = 0;
  IN.poll = function (dt) {
    var kx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    var ky = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    var tx = 0, ty = 0;
    // gamepad
    var gp = null;
    try { var pads = navigator.getGamepads ? navigator.getGamepads() : []; for (var i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected) { gp = pads[i]; break; } } catch (e) {}
    var gfire = false, gmsl = false, gsp = false, gboost = false, gbrake = false;
    if (gp) {
      var ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
      if (Math.hypot(ax, ay) > 0.14) { tx = ax; ty = -ay; IN.mode = 'pad'; }
      var B = function (n) { return gp.buttons[n] && (gp.buttons[n].pressed || gp.buttons[n].value > 0.4); };
      gfire = B(7); gmsl = B(6); gsp = B(2); gboost = B(0); gbrake = B(1);
      var map = { 4: 'rollL', 5: 'rollR', 3: 'view', 9: 'pause', 8: 'map', 13: 'gear', 12: 'enter' };
      for (var bn in map) { var pr = B(+bn); if (pr && !padPrev[bn]) edge(map[bn]); padPrev[bn] = pr; }
      if (gfire || gmsl || gboost) IN.mode = 'pad';
    }
    if (IN.mode === 'kb' && (kx || ky)) { tx = kx; ty = ky; }
    else if (IN.mode === 'touch') {
      var st = touchStick.id !== null ? touchStick : touchSwipe;
      tx = st.x; ty = -st.y;
    } else if (IN.mode === 'mouse' && IN.aimMode && document.pointerLockElement === stage) {
      if (kx || ky) { tx = kx; ty = ky; }
    } else if (IN.mode === 'mouse' && IN.mouseSteer) {
      var cx = IN.cursor.x, cy = -IN.cursor.y, L = Math.hypot(cx, cy), dz = 0.07;
      if (L < dz) { tx = 0; ty = 0; } else { var k = Math.min(1, (L - dz) / (1 - dz)) / L; tx = cx * k; ty = cy * k; }
      if (kx || ky) { tx = kx; ty = ky; }
    } else if (kx || ky) { tx = kx; ty = ky; }
    if (IN.invertY) ty = -ty;
    tx = clamp(tx * IN.sens, -1, 1); ty = clamp(ty * IN.sens, -1, 1);
    // keyboard gets a ramp, analog gets a light filter
    var rate = IN.mode === 'kb' ? 5 : 18;
    sx = damp(sx, tx, rate, dt); sy = damp(sy, ty, rate, dt);
    IN.rawX = tx; IN.rawY = ty;
    IN.x = Math.abs(sx) < 0.004 ? 0 : sx; IN.y = Math.abs(sy) < 0.004 ? 0 : sy;
    var prevMsl = IN.msl;
    IN.fire = !!(keys.Space || (mouseBtn & 1) || tb.fire || gfire);
    IN.msl = !!(keys.KeyF || (mouseBtn & 2) || tb.msl || gmsl);
    IN.sp = !!(keys.KeyR || (mouseBtn & 4) || tb.sp || gsp);
    IN.boost = !!(keys.ShiftLeft || keys.ShiftRight || tb.boost || gboost);
    IN.brake = !!(keys.ControlLeft || keys.ControlRight || keys.KeyX || tb.brake || gbrake);
    if (IN.msl && !prevMsl) edge('mslDown');
    if (!IN.msl && prevMsl) edge('mslUp');
  };
})();
