(function () {
  var URLS = window.__THREE_URLS || [
    'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
    'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js',
    'https://unpkg.com/three@0.128.0/build/three.min.js'
  ];
  var bar = document.getElementById('bootBar');
  function fail() {
    document.getElementById('bootErr').textContent = '3Dエンジンの読み込みに失敗しました。通信環境を確認してページを再読み込みしてください。';
  }
  function ready() {
    window.__THREE_READY = true;
    bar.style.width = '55%';
    if (window.__BOOT) window.__BOOT();
  }
  function load(i) {
    if (window.THREE) return ready();
    if (i >= URLS.length) return fail();
    bar.style.width = (12 + i * 12) + '%';
    var s = document.createElement('script');
    var done = false;
    var to = setTimeout(function () { if (done) return; done = true; load(i + 1); }, 12000);
    s.src = URLS[i];
    s.async = true;
    s.onload = function () { if (done) return; done = true; clearTimeout(to); if (window.THREE) ready(); else load(i + 1); };
    s.onerror = function () { if (done) return; done = true; clearTimeout(to); load(i + 1); };
    document.head.appendChild(s);
  }
  load(0);
})();
