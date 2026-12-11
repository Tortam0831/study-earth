#!/usr/bin/env node
/*
 * BITWING build script.
 * Concatenates src/*.js into a single self-contained index.html
 * (the file Google Apps Script serves through HtmlService).
 *   node build.js
 */
'use strict';
var fs = require('fs');
var path = require('path');

var dir = path.join(__dirname, 'src');
var shell = fs.readFileSync(path.join(dir, 'shell.html'), 'utf8');
var loader = fs.readFileSync(path.join(dir, 'loader.js'), 'utf8');
var files = fs.readdirSync(dir).filter(function (f) { return /^\d\d_.*\.js$/.test(f); }).sort();
var body = files.map(function (f) {
  return '/* ---- ' + f + ' ---- */\n' + fs.readFileSync(path.join(dir, f), 'utf8');
}).join('\n');

var game = [
  'window.__BOOT = function () {',
  '  if (window.__BOOTED) return; window.__BOOTED = true;',
  '  try { BITWING(); } catch (e) {',
  '    var el = document.getElementById("bootErr"); if (el) el.textContent = "起動エラー: " + (e && e.message ? e.message : e);',
  '    if (window.console) console.error(e);',
  '  }',
  '};',
  'function BITWING() {',
  '"use strict";',
  body,
  '}',
  'if (window.__THREE_READY) window.__BOOT();'
].join('\n');

if (game.indexOf('</script') >= 0) throw new Error('source contains a closing script tag');
var out = shell.replace('/*__LOADER__*/', function () { return loader; }).replace('/*__GAME__*/', function () { return game; });
fs.writeFileSync(path.join(__dirname, 'index.html'), out);
console.log('built index.html', (out.length / 1024).toFixed(1) + ' KB from', files.length, 'modules');
