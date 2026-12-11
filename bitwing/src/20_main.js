/* ============================================================
   boot
   ============================================================ */
(function () {
  var bar = $('bootBar');
  var steps = [
    [62, function () { buildTextures(); buildProps(); }],
    [70, function () { GFX.init(); FX.init(); }],
    [78, function () { Cockpit.init(); }],
    [84, function () { Save.init(); }],
    [90, function () { Game.init(); UI.init(); }],
    [100, function () { UI.title(); }]
  ];
  var i = 0;
  function next() {
    if (i >= steps.length) {
      setTimeout(function () { $('boot').classList.add('hidden'); }, 120);
      return;
    }
    var s = steps[i++];
    try { s[1](); } catch (e) {
      $('bootErr').textContent = '起動エラー: ' + (e && e.message ? e.message : e);
      if (window.console) console.error(e);
      return;
    }
    bar.style.width = s[0] + '%';
    setTimeout(next, 16);
  }
  next();
  window.__bw = { Game: Game, UI: UI, Save: Save, Net: Net, IN: IN, CB: CB, GFX: GFX, FX: FX, HUD: HUD, JU: JU, FreeMode: FreeMode, RogueMode: RogueMode, NetMode: NetMode, get PL() { return PL; } };
})();
