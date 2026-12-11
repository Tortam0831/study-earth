/* ============================================================
   audio: synthesized sfx + chiptune sequencer
   ============================================================ */
var AU = { ctx: null, on: false, masterVol: 0.85, musicVol: 0.6, sfxVol: 0.8, song: null, loops: {} };
(function () {
  var ctx, master, sfxBus, musBus, noiseBuf, pulse25, pulse125, comp;
  AU.init = function () {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { ctx = new AC(); } catch (e) { return; }
    AU.ctx = ctx;
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 9500;
    master = ctx.createGain(); master.gain.value = 0.9;
    sfxBus = ctx.createGain(); musBus = ctx.createGain();
    sfxBus.connect(master); musBus.connect(master); master.connect(lp); lp.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    pulse25 = makePulse(0.25); pulse125 = makePulse(0.125);
    AU.on = true; AU.applyVol();
    // unlock on iOS
    var b = ctx.createBufferSource(); b.buffer = ctx.createBuffer(1, 1, 22050); b.connect(ctx.destination); try { b.start(0); } catch (e) {}
    if (ctx.state === 'suspended') ctx.resume();
    setInterval(schedule, 25);
    // a song requested before the first gesture starts now
    if (AU.song) { var pend = AU.song; AU.song = null; AU.music(pend); }
  };
  AU.applyVol = function () { if (!ctx) return; master.gain.value = AU.masterVol * 1.05; sfxBus.gain.value = AU.sfxVol * 0.75; musBus.gain.value = AU.musicVol * 0.32; };
  function makePulse(duty) {
    var n = 32, re = new Float32Array(n), im = new Float32Array(n);
    for (var k = 1; k < n; k++) { re[k] = (2 / (k * PI)) * Math.sin(k * PI * duty); im[k] = 0; }
    return ctx.createPeriodicWave(re, im);
  }
  function T() { return ctx.currentTime; }
  function env(g, t, a, peak, dec, sus, rel, end) {
    g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * sus), t + a + dec);
    if (end) { g.gain.setValueAtTime(Math.max(0.0001, peak * sus), end); g.gain.exponentialRampToValueAtTime(0.0001, end + rel); }
  }
  function osc(type, f, t, dur, vol, out, opt) {
    opt = opt || {};
    var o = ctx.createOscillator(), g = ctx.createGain();
    if (type === 'p25') o.setPeriodicWave(pulse25); else if (type === 'p12') o.setPeriodicWave(pulse125); else o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (opt.to) o.frequency.exponentialRampToValueAtTime(opt.to, t + (opt.toT || dur));
    if (opt.det) o.detune.value = opt.det;
    env(g, t, opt.a || 0.004, vol, opt.d || dur * 0.6, opt.s === undefined ? 0.5 : opt.s, opt.r || 0.04, t + dur);
    o.connect(g); g.connect(out || sfxBus);
    o.start(t); o.stop(t + dur + (opt.r || 0.04) + 0.05);
    return o;
  }
  function noise(t, dur, vol, ftype, f0, f1, q, out, a) {
    var s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    var f = ctx.createBiquadFilter(); f.type = ftype; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur); f.Q.value = q || 1;
    var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (a || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(out || sfxBus);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  var lastShot = 0, lastMedal = 0;
  AU.sfx = function (name, p) {
    if (!ctx || !AU.on) return;
    var t = T(); p = p || {};
    var v = p.vol === undefined ? 1 : p.vol;
    switch (name) {
      case 'gun':
        if (t - lastShot < 0.045) return; lastShot = t;
        noise(t, 0.07, 0.32 * v, 'bandpass', 2600, 900, 0.9); osc('square', 140, t, 0.05, 0.16 * v, null, { to: 60 }); break;
      case 'egun': noise(t, 0.06, 0.12 * v, 'bandpass', 1400, 600, 1.2); break;
      case 'hit': osc('square', 1400 + Math.random() * 300, t, 0.03, 0.08 * v, null, { to: 700 }); break;
      case 'hitBig': osc('square', 500, t, 0.06, 0.14 * v, null, { to: 180 }); noise(t, 0.08, 0.2 * v, 'highpass', 3000); break;
      case 'expl':
        var s = p.size || 1;
        noise(t, 0.5 + s * 0.5, 0.7 * v, 'lowpass', 2400, 120, 0.8);
        osc('sine', 110, t, 0.4 + s * 0.3, 0.6 * v, null, { to: 30, s: 0.3 });
        if (s > 1.5) noise(t + 0.05, 1.4, 0.4 * v, 'lowpass', 900, 60, 0.7, null, 0.05);
        break;
      case 'mslLaunch': noise(t, 0.55, 0.35 * v, 'bandpass', 500, 2600, 2); osc('sawtooth', 90, t, 0.25, 0.08 * v, null, { to: 300 }); break;
      case 'lockPip': osc('square', 1046 + (p.n || 0) * 70, t, 0.045, 0.12, null, { s: 0.8 }); break;
      case 'locked': osc('square', 1760, t, 0.05, 0.1); osc('square', 1760, t + 0.07, 0.05, 0.1); break;
      case 'alarm': osc('square', 940, t, 0.09, 0.13, null, { s: 0.9 }); osc('square', 720, t + 0.11, 0.09, 0.13, null, { s: 0.9 }); break;
      case 'warn': osc('p25', 520, t, 0.12, 0.12, null, { s: 0.9 }); break;
      case 'ui': osc('p25', 880, t, 0.05, 0.12, null, { to: 1320 }); break;
      case 'uiMove': osc('p25', 660, t, 0.03, 0.08); break;
      case 'uiBack': osc('p25', 660, t, 0.06, 0.1, null, { to: 330 }); break;
      case 'confirm': [523, 659, 784, 1046].forEach(function (f, i) { osc('p25', f, t + i * 0.05, 0.08, 0.12, null, { s: 0.7 }); }); break;
      case 'deny': osc('square', 200, t, 0.12, 0.12, null, { to: 120 }); break;
      case 'combo': osc('p25', 440 * Math.pow(2, Math.min(24, p.n || 0) / 12), t, 0.08, 0.13, null, { s: 0.6 }); osc('p12', 880 * Math.pow(2, Math.min(24, p.n || 0) / 12), t + 0.03, 0.06, 0.07); break;
      case 'ring': osc('p25', 1046, t, 0.07, 0.14); osc('p25', 1568, t + 0.06, 0.12, 0.14); break;
      case 'chip': [1318, 1568, 2093, 2637].forEach(function (f, i) { osc('p12', f, t + i * 0.04, 0.06, 0.1); }); break;
      case 'coin': osc('square', 988, t, 0.05, 0.08); osc('square', 1318, t + 0.05, 0.12, 0.08); break;
      case 'card': [392, 523, 659, 784, 1046, 1318].forEach(function (f, i) { osc('p25', f, t + i * 0.045, 0.1, 0.11, null, { s: 0.6 }); }); break;
      case 'levelup': [523, 659, 784, 1046, 784, 1046, 1318].forEach(function (f, i) { osc('square', f, t + i * 0.07, 0.12, 0.1, null, { s: 0.7 }); }); break;
      case 'gear': noise(t, 0.22, 0.25, 'lowpass', 600, 200, 1); osc('square', 90, t + 0.12, 0.08, 0.12, null, { to: 50 }); break;
      case 'touch': noise(t, 0.45, 0.35, 'bandpass', 3200, 1800, 3); osc('sine', 80, t, 0.25, 0.4, null, { to: 40 }); break;
      case 'thud': osc('sine', 70, t, 0.3, 0.6, null, { to: 30 }); noise(t, 0.2, 0.3, 'lowpass', 500, 100); break;
      case 'wire': noise(t, 0.6, 0.3, 'bandpass', 1200, 400, 4); osc('sawtooth', 60, t, 0.5, 0.15, null, { to: 30 }); break;
      case 'roll': noise(t, 0.4, 0.22, 'bandpass', 800, 3000, 1.5); break;
      case 'boost': noise(t, 0.7, 0.35, 'lowpass', 300, 2200, 1); break;
      case 'reflect': osc('p25', 1800, t, 0.05, 0.08, null, { to: 2600 }); break;
      case 'thunder': noise(t, 2.6, 0.7, 'lowpass', 400, 50, 0.6, null, 0.02); noise(t, 0.3, 0.5, 'highpass', 1500, 600, 0.5); break;
      case 'shield': osc('sine', 1200, t, 0.12, 0.15, null, { to: 600 }); break;
      case 'heal': [784, 988, 1175].forEach(function (f, i) { osc('p12', f, t + i * 0.05, 0.08, 0.08); }); break;
      case 'laserOn': osc('sawtooth', 220, t, 0.2, 0.15, null, { to: 880 }); break;
      case 'chain': noise(t, 0.3, 0.3 * v, 'bandpass', 1800, 500, 1.5); osc('square', 300, t, 0.1, 0.08 * v, null, { to: 900 }); break;
      case 'bolt': noise(t, 0.12, 0.3, 'highpass', 4000, 1200, 1); osc('square', 2200, t, 0.06, 0.06, null, { to: 300 }); break;
      case 'save': osc('p12', 1568, t, 0.05, 0.06); osc('p12', 2093, t + 0.06, 0.08, 0.06); break;
      case 'count': osc('p25', 784, t, 0.1, 0.12, null, { s: 0.8 }); break;
      case 'go': osc('p25', 1568, t, 0.3, 0.14, null, { s: 0.8 }); osc('p25', 784, t, 0.3, 0.1, null, { s: 0.8 }); break;
      case 'clearJingle': [523, 659, 784, 1046].forEach(function (f, i) { osc('square', f, t + i * 0.09, 0.14, 0.12, null, { s: 0.7 }); }); osc('p25', 1046, t + 0.4, 0.6, 0.12, null, { s: 0.8 }); osc('p25', 1318, t + 0.4, 0.6, 0.1, null, { s: 0.8 }); osc('triangle', 262, t + 0.4, 0.6, 0.3, null, { s: 0.8 }); break;
      case 'thump':
        osc('sine', p.big ? 150 : 190, t, p.big ? 0.32 : 0.2, 0.75 * v, null, { to: 38, s: 0.25 });
        osc('square', p.big ? 220 : 330, t, 0.05, 0.12 * v, null, { to: 90 });
        noise(t, p.big ? 0.35 : 0.18, 0.45 * v, 'lowpass', 3800, 200, 0.7);
        break;
      case 'streak':
        var sb = 523 * Math.pow(2, Math.min(9, p.n || 0) * 2 / 12);
        [1, 1.26, 1.5, 2].forEach(function (k, i) { osc('p25', sb * k, t + i * 0.035, 0.22, 0.1, null, { s: 0.7 }); });
        osc('p12', sb * 4, t + 0.14, 0.3, 0.07, null, { s: 0.8 });
        noise(t, 0.35, 0.18, 'highpass', 6000, 2500, 0.8);
        break;
      case 'medal':
        if (t - lastMedal < 0.028) return; lastMedal = t;
        var mf = 1318 * Math.pow(2, Math.min(19, p.n || 0) / 12);
        osc('p12', mf, t, 0.035, 0.07, null, { s: 0.6 }); osc('p12', mf * 1.5, t + 0.03, 0.05, 0.06, null, { s: 0.5 });
        break;
      case 'whoosh': noise(t, 0.4, 0.5, 'bandpass', 600, 3800, 2.2, null, 0.08); osc('sine', 1600, t, 0.15, 0.05, null, { to: 2400 }); break;
      case 'fever':
        [523, 659, 784, 1046, 1318, 1568, 2093].forEach(function (f, i) { osc('square', f, t + i * 0.045, 0.14, 0.1, null, { s: 0.7 }); osc('p12', f * 2, t + i * 0.045 + 0.02, 0.1, 0.05); });
        noise(t, 0.9, 0.42, 'bandpass', 400, 7000, 1.4, null, 0.3);
        osc('sawtooth', 110, t, 0.8, 0.12, null, { to: 440, s: 0.6 });
        osc('sine', 80, t + 0.32, 0.5, 0.6, null, { to: 35, s: 0.3 });
        break;
      case 'feverEnd': [1046, 784, 659, 523].forEach(function (f, i) { osc('p25', f, t + i * 0.06, 0.1, 0.09, null, { s: 0.6 }); }); break;
      case 'perfect': [1568, 2093, 2637].forEach(function (f, i) { osc('p12', f, t + i * 0.04, 0.12, 0.1, null, { s: 0.7 }); }); noise(t, 0.3, 0.2, 'highpass', 5000, 9000, 0.8); break;
      case 'failJingle': [494, 466, 440, 415].forEach(function (f, i) { osc('square', f, t + i * 0.16, 0.18, 0.12, null, { s: 0.7 }); }); osc('triangle', 110, t + 0.64, 0.6, 0.3); break;
    }
  };

  /* ---- continuous loops (engine, wind, rain, laser, lock tone) ---- */
  AU.startLoops = function () {
    if (!ctx || AU.loops.engine) return;
    function noiseLoop(type, f, q) { var s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; var fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || 1; var g = ctx.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(sfxBus); s.start(); return { src: s, f: fl, g: g }; }
    var e1 = ctx.createOscillator(); e1.type = 'sawtooth'; var e2 = ctx.createOscillator(); e2.type = 'sawtooth'; e2.detune.value = 9;
    var ef = ctx.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 400; ef.Q.value = 2;
    var eg = ctx.createGain(); eg.gain.value = 0;
    e1.connect(ef); e2.connect(ef); ef.connect(eg); eg.connect(sfxBus); e1.start(); e2.start();
    AU.loops.engine = { o1: e1, o2: e2, f: ef, g: eg };
    AU.loops.roar = noiseLoop('lowpass', 500, 0.7);
    AU.loops.wind = noiseLoop('bandpass', 900, 0.6);
    AU.loops.rain = noiseLoop('highpass', 3000, 0.5);
    var lz = ctx.createOscillator(); lz.type = 'sawtooth'; lz.frequency.value = 110; var lz2 = ctx.createOscillator(); lz2.type = 'square'; lz2.frequency.value = 165;
    var lf = ctx.createBiquadFilter(); lf.type = 'bandpass'; lf.frequency.value = 900; lf.Q.value = 1.2; var lg = ctx.createGain(); lg.gain.value = 0;
    lz.connect(lf); lz2.connect(lf); lf.connect(lg); lg.connect(sfxBus); lz.start(); lz2.start();
    AU.loops.laser = { g: lg, f: lf, o: lz };
    var lk = ctx.createOscillator(); lk.type = 'square'; lk.frequency.value = 1568; var lkg = ctx.createGain(); lkg.gain.value = 0; lk.connect(lkg); lkg.connect(sfxBus); lk.start();
    AU.loops.lock = { g: lkg, o: lk };
  };
  AU.setLoops = function (o) {
    if (!ctx || !AU.loops.engine) return;
    var t = T(), L = AU.loops, k = 0.06;
    var thr = o.throttle || 0, spd = o.speed || 0;
    L.engine.o1.frequency.setTargetAtTime(40 + thr * 40 + spd * 0.18, t, k);
    L.engine.o2.frequency.setTargetAtTime(41 + thr * 41 + spd * 0.18, t, k);
    L.engine.f.frequency.setTargetAtTime(250 + thr * 900 + (o.boost ? 900 : 0), t, k);
    L.engine.g.gain.setTargetAtTime(o.active ? (o.cockpit ? 0.1 : 0.07) + thr * 0.05 : 0, t, 0.1);
    L.roar.f.frequency.setTargetAtTime(o.boost ? 1400 : 500, t, 0.1);
    L.roar.g.gain.setTargetAtTime(o.active ? (o.boost ? 0.32 : 0.06 + thr * 0.05) : 0, t, 0.12);
    L.wind.f.frequency.setTargetAtTime(500 + spd * 7 + (o.low ? 900 : 0), t, 0.1);
    L.wind.g.gain.setTargetAtTime(o.active ? clamp(spd / 260, 0, 1) * (o.cockpit ? 0.09 : 0.16) + (o.low ? 0.08 : 0) : 0, t, 0.15);
    L.rain.g.gain.setTargetAtTime(o.active ? (o.rain || 0) * 0.16 : 0, t, 0.3);
    L.laser.g.gain.setTargetAtTime(o.laser ? 0.2 : 0, t, 0.02);
    L.laser.f.frequency.setTargetAtTime(700 + Math.random() * 500, t, 0.02);
    L.lock.g.gain.setTargetAtTime(o.lockTone ? 0.05 : 0, t, 0.01);
  };

  /* ---- chiptune sequencer ---- */
  var NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function freq(tok) {
    var m = /^([A-G])([#b]?)(\d)$/.exec(tok); if (!m) return 0;
    var n = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
    return 440 * Math.pow(2, (n - 69) / 12);
  }
  function parse(s) { return s.trim().split(/\s+/); }
  var SONGS = {};
  function song(name, bpm, parts, opt) { SONGS[name] = { bpm: bpm, parts: parts, opt: opt || {} }; }
  function rep(s, n) { var a = []; for (var i = 0; i < n; i++) a.push(s); return a.join(' '); }
  function bassLine(roots, oct) { return roots.map(function (r) { var lo = r + oct, hi = r + (oct + 1); return [lo, '.', hi, '.', lo, '.', hi, '.', lo, '.', hi, '.', lo, '.', hi, '.'].join(' '); }).join(' '); }
  function arpLine(chords, oct) { return chords.map(function (c) { var n = c.split(','); var seq = []; for (var i = 0; i < 16; i++) seq.push(n[i % n.length] + (oct + (i % 8 >= 4 ? 1 : 0))); return seq.join(' '); }).join(' '); }

  // FLIGHT  (D major, adventurous)
  song('flight', 132, {
    lead: [
      'A4 . . . F#4 . A4 . D5 . . . C#5 . B4 .', 'C#5 . . . A4 . . . E4 . . . A4 . . .',
      'B4 . . . D5 . F#5 . E5 . . . D5 . C#5 .', 'D5 . . . B4 . . . G4 . . . - . . .',
      'A4 . . . F#4 . A4 . D5 . . . E5 . F#5 .', 'E5 . . . C#5 . . . A4 . . . C#5 . E5 .',
      'D5 . . . B4 . D5 . G5 . . . F#5 . E5 .', 'E5 . . . . . . . C#5 . . . A4 . . .'
    ].join(' '),
    arp: arpLine(['D,F#,A', 'A,C#,E', 'B,D,F#', 'G,B,D', 'D,F#,A', 'A,C#,E', 'G,B,D', 'A,C#,E'], 4),
    bass: bassLine(['D', 'A', 'B', 'G', 'D', 'A', 'G', 'A'], 2),
    drum: rep('k - h - s - h - k - h k s - h h', 8)
  }, { leadType: 'square', arpType: 'p12', arpVol: 0.05 });
  // COMBAT (E minor, driving)
  song('combat', 152, {
    lead: [
      'E5 . . D5 . . B4 . G4 . . A4 . B4 . .', 'C5 . . B4 . . G4 . E4 . . G4 . C5 . .',
      'D5 . . C5 . . A4 . F#4 . . A4 . D5 . .', 'D#5 . . . F#5 . . . B5 . . . A5 . F#5 .',
      'G5 . . F#5 . . E5 . B4 . . E5 . G5 . .', 'A5 . . G5 . . E5 . C5 . . E5 . A5 . .',
      'F#5 . . E5 . . D5 . A4 . . D5 . F#5 . .', 'B5 . . . A5 . . . F#5 . . . D#5 . . .'
    ].join(' '),
    arp: arpLine(['E,G,B', 'C,E,G', 'D,F#,A', 'B,D#,F#', 'E,G,B', 'C,E,G', 'D,F#,A', 'B,D#,F#'], 4),
    bass: ['E', 'C', 'D', 'B', 'E', 'C', 'D', 'B'].map(function (r) { return rep(r + '2 . ' + r + '2 . ' + r + '3 . ' + r + '2 .', 2); }).join(' '),
    drum: rep('k - h - s - h k k - h - s - h s', 8)
  }, { leadType: 'square', arpType: 'p12', arpVol: 0.045 });
  // BOSS (C minor, intense)
  song('boss', 164, {
    lead: [
      'C5 . Eb5 . G5 . C6 . B5 . G5 . Eb5 . D5 .', 'C5 . . . G4 . . . Ab4 . . . Bb4 . . .',
      'Ab4 . C5 . Eb5 . Ab5 . G5 . Eb5 . C5 . Bb4 .', 'B4 . . . D5 . . . F5 . . . G5 . . .',
      'C6 . . Bb5 . . Ab5 . G5 . . F5 . Eb5 . .', 'D5 . . Eb5 . . F5 . G5 . . . . . . .',
      'Ab5 . . G5 . . F5 . Eb5 . . D5 . C5 . .', 'B4 . D5 . F5 . G5 . B5 . . . G5 . . .'
    ].join(' '),
    arp: arpLine(['C,Eb,G', 'C,Eb,G', 'Ab,C,Eb', 'G,B,D', 'Ab,C,Eb', 'Bb,D,F', 'Ab,C,Eb', 'G,B,D'], 4),
    bass: ['C', 'C', 'Ab', 'G', 'Ab', 'Bb', 'Ab', 'G'].map(function (r) { return rep(r + '2 ' + r + '2 ' + r + '3 ' + r + '2', 4); }).join(' '),
    drum: rep('k h s h k k s h k h s h k k s s', 8)
  }, { leadType: 'square', arpType: 'p25', arpVol: 0.04 });
  // TITLE (G major, anthem)
  song('title', 112, {
    lead: [
      'D5 . . . . . G4 . B4 . D5 . G5 . . .', 'F#5 . . . E5 . . . B4 . . . . . . .',
      'E5 . . . . . C5 . E5 . G5 . C6 . . .', 'B5 . . . A5 . . . F#5 . . . D5 . . .',
      'D5 . . . . . G4 . B4 . D5 . G5 . . .', 'A5 . . . G5 . . . E5 . . . G5 . . .',
      'E5 . . . G5 . . . C6 . . . B5 . A5 .', 'G5 . . . . . . . . . . . - . . .'
    ].join(' '),
    arp: arpLine(['G,B,D', 'E,G,B', 'C,E,G', 'D,F#,A', 'G,B,D', 'E,G,B', 'C,E,G', 'D,F#,A'], 4),
    bass: bassLine(['G', 'E', 'C', 'D', 'G', 'E', 'C', 'D'], 2),
    drum: rep('k - h - s - h - k - h - s - h k', 8)
  }, { leadType: 'p25', arpType: 'p12', arpVol: 0.045 });
  // CALM (A minor, night / ambient)
  song('calm', 92, {
    lead: [
      'E5 . . . . . . . C5 . . . D5 . . .', 'A4 . . . . . . . - . . . . . . .',
      'G4 . . . A4 . . . C5 . . . E5 . . .', 'D5 . . . . . . . B4 . . . . . . .',
      'E5 . . . . . G5 . A5 . . . . . . .', 'F5 . . . E5 . . . C5 . . . . . . .',
      'E5 . . . D5 . . . C5 . . . G4 . . .', 'B4 . . . . . . . - . . . . . . .'
    ].join(' '),
    arp: arpLine(['A,C,E', 'F,A,C', 'C,E,G', 'G,B,D', 'A,C,E', 'F,A,C', 'C,E,G', 'G,B,D'], 4),
    bass: ['A', 'F', 'C', 'G', 'A', 'F', 'C', 'G'].map(function (r) { return r + '2 . . . . . . . ' + r + '3 . . . . . . .'; }).join(' '),
    drum: rep('- - h - - - h - - - h - - - h h', 8)
  }, { leadType: 'triangle', leadVol: 0.2, arpType: 'p12', arpVol: 0.04 });
  // HANGAR (F major, easy shuffle)
  song('hangar', 104, {
    lead: [
      'A4 . C5 . F5 . . . E5 . C5 . A4 . . .', 'D5 . . . F5 . . . A4 . . . . . . .',
      'Bb4 . D5 . F5 . . . G5 . F5 . D5 . . .', 'C5 . . . E5 . . . G5 . . . . . . .'
    ].join(' '),
    arp: arpLine(['F,A,C', 'D,F,A', 'Bb,D,F', 'C,E,G'], 4),
    bass: bassLine(['F', 'D', 'Bb', 'C'], 2),
    drum: rep('k - h h s - h - k - h h s - h -', 4)
  }, { leadType: 'p25', arpType: 'p12', arpVol: 0.04 });

  var seq = null;
  AU.music = function (name) {
    if (AU.song === name) return;
    AU.song = name;
    if (!ctx) return;
    if (seq) { seq.fade = T(); }
    if (!name || !SONGS[name]) { seq = null; return; }
    var S = SONGS[name];
    var bus = ctx.createGain(); bus.gain.value = 0; bus.connect(musBus); bus.gain.linearRampToValueAtTime(1, T() + 0.6);
    var old = seq;
    if (old) { old.bus.gain.cancelScheduledValues(T()); old.bus.gain.setValueAtTime(old.bus.gain.value, T()); old.bus.gain.linearRampToValueAtTime(0, T() + 0.5); setTimeout(function () { try { old.bus.disconnect(); } catch (e) {} }, 900); }
    seq = { S: S, bus: bus, step: 0, t: T() + 0.08, dur: 60 / S.bpm / 4, tracks: {} };
    for (var k in S.parts) seq.tracks[k] = parse(S.parts[k]);
  };
  function holdLen(arr, i) { var n = 1; while (arr[(i + n) % arr.length] === '.' && n < 32) n++; return n; }
  function schedule() {
    if (!ctx || !seq) return;
    var ahead = T() + 0.12, s = seq, o = s.S.opt;
    while (s.t < ahead) {
      var st = s.step;
      var L = s.tracks.lead, A = s.tracks.arp, B = s.tracks.bass, D = s.tracks.drum;
      var tok, i;
      if (L) { i = st % L.length; tok = L[i]; if (tok !== '.' && tok !== '-') { var f = freq(tok); if (f) osc(o.leadType || 'square', f, s.t, holdLen(L, i) * s.dur * 0.92, o.leadVol || 0.13, s.bus, { s: 0.65, d: 0.12, det: 4 }); } }
      if (A) { i = st % A.length; tok = A[i]; if (tok !== '.' && tok !== '-') { var fa = freq(tok); if (fa) osc(o.arpType || 'p12', fa, s.t, s.dur * 0.7, o.arpVol || 0.05, s.bus, { s: 0.4, d: 0.05 }); } }
      if (B) { i = st % B.length; tok = B[i]; if (tok !== '.' && tok !== '-') { var fb = freq(tok); if (fb) osc('triangle', fb, s.t, holdLen(B, i) * s.dur * 0.9, 0.34, s.bus, { s: 0.85, d: 0.05 }); } }
      if (D) {
        i = st % D.length; tok = D[i];
        if (tok === 'k') { osc('sine', 150, s.t, 0.12, 0.5, s.bus, { to: 42, toT: 0.1, s: 0.2 }); }
        else if (tok === 's') { noise(s.t, 0.12, 0.22, 'bandpass', 2000, 1200, 0.8, s.bus); osc('triangle', 220, s.t, 0.05, 0.12, s.bus, { to: 140 }); }
        else if (tok === 'h') { noise(s.t, 0.035, 0.08, 'highpass', 7500, 0, 0.7, s.bus); }
      }
      s.step++; s.t += s.dur;
    }
  }
})();
