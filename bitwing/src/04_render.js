/* ============================================================
   renderer: low-res pixel pipeline, shaders, sky, sprites
   ============================================================ */
var GFX = {
  ps: 3, iw: 320, ih: 180, dpr: 1, pixelPref: 0, baseFov: 70,
  renderer: null, rt: null, scene: null, camera: null, cockScene: null, cockCam: null,
  hud: null, hctx: null, post: null, sky: null,
  shake: 0, flash: 0, flashCol: new COL(1, 1, 1), hurt: 0
};

var U = {
  uTime: { value: 0 },
  uSunDir: { value: new V3(0.4, 0.6, 0.3).normalize() },
  uSunCol: { value: new COL(1, 0.95, 0.85) },
  uSkyCol: { value: new COL(0.6, 0.75, 1) },
  uGndCol: { value: new COL(0.3, 0.28, 0.25) },
  uAmb: { value: 0.6 },
  uFogCol: { value: new COL(0.7, 0.8, 0.95) },
  uFogNear: { value: 900 },
  uFogFar: { value: 5200 },
  uNight: { value: 0 }
};

var GLSL_COMMON = [
  'uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uSkyCol; uniform vec3 uGndCol; uniform float uAmb;',
  'uniform vec3 uFogCol; uniform float uFogNear; uniform float uFogFar; uniform float uNight;',
  // haze is mostly horizontal: the ground straight below stays clear however high you climb, the horizon still melts into the sky
  'float fogF(vec3 wp){ vec3 dv = wp - cameraPosition; float d = length(dv.xz) + abs(dv.y) * 0.3; return clamp((d - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0); }',
  'float bayer2(vec2 a){ a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }',
  'float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a); }',
  'float band(float d){ return floor(d * 4.0 + 0.5) / 4.0; }'
].join('\n');

/* ---------- lit material (objects, props, aircraft) ---------- */
var LIT_VS = [
  'attribute float emis;',
  'varying vec3 vCol; varying float vEm; varying vec3 vN; varying vec3 vWP; varying vec2 vUv;',
  'void main(){',
  '  vec4 lp = vec4(position, 1.0); vec3 nn = normal;',
  '  #ifdef USE_INSTANCING',
  '  lp = instanceMatrix * lp; nn = mat3(instanceMatrix) * nn;',
  '  #endif',
  '  vec4 wp = modelMatrix * lp; vWP = wp.xyz; vN = normalize(mat3(modelMatrix) * nn);',
  '  vCol = color;',
  '  #ifdef USE_INSTANCING_COLOR',
  '  vCol *= instanceColor;',
  '  #endif',
  '  vEm = emis; vUv = uv;',
  '  gl_Position = projectionMatrix * viewMatrix * wp;',
  '}'
].join('\n');
var LIT_FS = [
  GLSL_COMMON,
  'uniform sampler2D uDetail; uniform float uDetAmt; uniform float uFlash; uniform float uFogOn;',
  'varying vec3 vCol; varying float vEm; varying vec3 vN; varying vec3 vWP; varying vec2 vUv;',
  'void main(){',
  '  vec3 n = normalize(vN);',
  '  float d = band(max(dot(n, uSunDir), 0.0));',
  '  vec3 hemi = mix(uGndCol, uSkyCol, n.y * 0.5 + 0.5);',
  '  vec3 c = vCol * (hemi * uAmb + uSunCol * d * 0.95);',
  '  float det = texture2D(uDetail, vUv).r;',
  '  c *= mix(1.0, det * 1.55, uDetAmt);',
  '  c = mix(c, vCol, vEm);',
  '  c = mix(c, vec3(1.0, 0.96, 0.88), uFlash);',
  '  c = mix(c, uFogCol, fogF(vWP) * uFogOn);',
  '  gl_FragColor = vec4(c, 1.0);',
  '}'
].join('\n');

function litMat(opts) {
  opts = opts || {};
  var un = {
    uDetail: { value: opts.detail || TEX.panel }, uDetAmt: { value: opts.detAmt === undefined ? 0.5 : opts.detAmt },
    uFlash: { value: 0 }, uFogOn: { value: opts.noFog ? 0 : 1 }
  };
  var src = opts.uniforms || U;
  for (var k in src) un[k] = src[k];
  var m = new THREE.ShaderMaterial({ uniforms: un, vertexShader: LIT_VS, fragmentShader: LIT_FS, vertexColors: true, side: opts.side || THREE.FrontSide });
  return m;
}

/* ---------- terrain ---------- */
var TER_VS = [
  'varying vec3 vCol; varying vec3 vN; varying vec3 vWP;',
  'void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vWP = wp.xyz; vN = normal; vCol = color; gl_Position = projectionMatrix * viewMatrix * wp; }'
].join('\n');
var TER_FS = [
  GLSL_COMMON,
  'uniform sampler2D uDetail; uniform float uGrid; uniform vec3 uGridCol;',
  'varying vec3 vCol; varying vec3 vN; varying vec3 vWP;',
  'void main(){',
  '  vec3 n = normalize(vN);',
  '  float d = band(max(dot(n, uSunDir), 0.0));',
  '  vec3 hemi = mix(uGndCol, uSkyCol, n.y * 0.5 + 0.5);',
  '  vec3 c = vCol * (hemi * uAmb + uSunCol * d * 0.9);',
  '  float det = texture2D(uDetail, vWP.xz / 22.0).r * 0.6 + texture2D(uDetail, vWP.xz / 97.0 + 0.37).r * 0.4;',
  '  c *= det * 1.6;',
  '  if (uGrid > 0.0) { vec2 g = abs(fract(vWP.xz / 80.0) - 0.5); float l = step(0.47, max(g.x, g.y)); c = mix(c, uGridCol, l * uGrid); }',
  '  c = mix(c, uFogCol, fogF(vWP));',
  '  gl_FragColor = vec4(c, 1.0);',
  '}'
].join('\n');
function terrainMat() {
  var un = { uDetail: { value: TEX.detail }, uGrid: { value: 0 }, uGridCol: { value: new COL(1, 0.3, 0.9) } };
  for (var k in U) un[k] = U[k];
  return new THREE.ShaderMaterial({ uniforms: un, vertexShader: TER_VS, fragmentShader: TER_FS, vertexColors: true });
}

/* ---------- water / lava ---------- */
var WAT_VS = [
  'uniform float uTime; uniform float uAmp;',
  'varying vec3 vWP;',
  'void main(){ vec4 wp = modelMatrix * vec4(position,1.0);',
  '  wp.y += (sin(wp.x * 0.013 + uTime * 0.9) + sin(wp.z * 0.017 + uTime * 1.2)) * uAmp;',
  '  vWP = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }'
].join('\n');
var WAT_FS = [
  GLSL_COMMON,
  'uniform sampler2D uWTex; uniform sampler2D uHMap; uniform vec4 uHMapRect; uniform float uLevel;',
  'uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uFoam; uniform float uLava; uniform float uFlow; uniform float uScale;',
  'varying vec3 vWP;',
  'void main(){',
  '  vec2 huv = (vWP.xz - uHMapRect.xy) / uHMapRect.zw;',
  '  float th = (texture2D(uHMap, huv).r * 255.0 - 128.0) * 0.5;',
  '  if (huv.x < 0.0 || huv.y < 0.0 || huv.x > 1.0 || huv.y > 1.0) th = -64.0;',
  '  float depth = uLevel - th;',
  '  vec2 uv = vWP.xz / uScale;',
  '  float sp = uLava > 0.5 ? 0.25 : 1.0;',
  '  float t1 = texture2D(uWTex, uv + vec2(uTime * 0.021, uTime * 0.013) * sp * uFlow).r;',
  '  float t2 = texture2D(uWTex, uv * 0.73 - vec2(uTime * 0.016, -uTime * 0.012) * sp * uFlow).g;',
  '  float pat = t1 * t2;',
  '  vec3 c = mix(uShallow, uDeep, clamp(depth / 26.0, 0.0, 1.0));',
  '  vec3 V = normalize(cameraPosition - vWP);',
  '  if (uLava > 0.5) {',
  '    c = mix(uDeep, uShallow, step(0.55, pat + 0.25 * sin(uTime * 0.8 + vWP.x * 0.01)));',
  '    c = mix(c, uFoam, step(0.8, pat));',
  '  } else {',
  '    c += pat * 0.22 * mix(vec3(1.0), uSunCol, 0.4);',
  '    vec3 N = normalize(vec3((t1 - 0.5) * 0.5, 1.0, (t2 - 0.5) * 0.5));',
  '    float spec = pow(max(dot(reflect(-uSunDir, N), V), 0.0), 90.0);',
  '    c += uSunCol * step(0.5, spec) * step(0.62, t1) * (1.0 - uNight * 0.6);',
  '    float fr = pow(1.0 - max(V.y, 0.0), 4.0);',
  '    c = mix(c, uSkyCol, fr * 0.45);',
  '    float foam = step(depth, 0.35 + pat * 1.4 + 0.35 * sin(uTime * 1.7 + vWP.x * 0.05 + vWP.z * 0.03));',
  '    c = mix(c, uFoam, foam * 0.9);',
  '  }',
  '  c = mix(c, uFogCol, fogF(vWP));',
  '  gl_FragColor = vec4(c, 1.0);',
  '}'
].join('\n');
function waterMat(hmapTex, rect, level, deep, shallow, foam, lava) {
  var un = {
    uWTex: { value: TEX.water }, uHMap: { value: hmapTex }, uHMapRect: { value: new THREE.Vector4(rect[0], rect[1], rect[2], rect[3]) },
    uLevel: { value: level }, uDeep: { value: new COL(deep) }, uShallow: { value: new COL(shallow) }, uFoam: { value: new COL(foam) },
    uLava: { value: lava ? 1 : 0 }, uAmp: { value: lava ? 0.3 : 0.7 }, uFlow: { value: 1 }, uScale: { value: 46 }
  };
  for (var k in U) un[k] = U[k];
  return new THREE.ShaderMaterial({ uniforms: un, vertexShader: WAT_VS, fragmentShader: WAT_FS });
}

/* ---------- facade (buildings) ---------- */
var FAC_VS = [
  'attribute vec2 cell; attribute vec3 tint;',
  'varying vec2 vUv; varying vec2 vCell; varying vec3 vN; varying vec3 vWP; varying vec3 vTint;',
  'void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vWP = wp.xyz; vN = normal; vUv = uv; vCell = cell; vTint = tint; gl_Position = projectionMatrix * viewMatrix * wp; }'
].join('\n');
var FAC_FS = [
  GLSL_COMMON,
  'uniform sampler2D uFac; uniform sampler2D uFacEm;',
  'varying vec2 vUv; varying vec2 vCell; varying vec3 vN; varying vec3 vWP; varying vec3 vTint;',
  'void main(){',
  '  vec2 u = vCell + fract(vUv) * 0.25;',
  '  vec3 tx = texture2D(uFac, u).rgb * vTint; float em = texture2D(uFacEm, u).r;',
  '  float dist = distance(vWP, cameraPosition);',
  '  vec3 avg = texture2D(uFac, vCell + 0.125).rgb * vTint;',
  '  float far = step(1500.0, dist);',
  '  tx = mix(tx, avg * 0.92, far); em *= 1.0 - far * 0.5;',
  '  vec3 n = normalize(vN);',
  '  float d = band(max(dot(n, uSunDir), 0.0));',
  '  vec3 hemi = mix(uGndCol, uSkyCol, n.y * 0.5 + 0.5);',
  '  vec3 c = tx * (hemi * uAmb + uSunCol * d * 0.9);',
  '  c = mix(c, tx * 1.2, em * (0.35 + uNight * 0.65));',
  '  c = mix(c, uFogCol, fogF(vWP) * (1.0 - em * uNight * 0.5));',
  '  gl_FragColor = vec4(c, 1.0);',
  '}'
].join('\n');
function facadeMat() {
  var un = { uFac: { value: TEX.facade }, uFacEm: { value: TEX.facadeEm } };
  for (var k in U) un[k] = U[k];
  return new THREE.ShaderMaterial({ uniforms: un, vertexShader: FAC_VS, fragmentShader: FAC_FS });
}

/* ---------- textured flat surface (runways, signs) ---------- */
var TEX_VS = 'varying vec2 vUv; varying vec3 vWP; varying vec3 vN; void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vWP = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }';
var TEX_FS = [
  GLSL_COMMON,
  'uniform sampler2D uMap; uniform float uEm;',
  'varying vec2 vUv; varying vec3 vWP; varying vec3 vN;',
  'void main(){ vec4 t = texture2D(uMap, vUv); if (t.a < 0.5) discard; vec3 n = normalize(vN);',
  '  vec3 c = t.rgb * (mix(uGndCol, uSkyCol, n.y * 0.5 + 0.5) * uAmb + uSunCol * band(max(dot(n, uSunDir), 0.0)) * 0.9);',
  '  c = mix(c, t.rgb, uEm);',
  '  gl_FragColor = vec4(mix(c, uFogCol, fogF(vWP)), 1.0); }'
].join('\n');
function texMat(tex, em, side) {
  var un = { uMap: { value: tex }, uEm: { value: em || 0 } };
  for (var k in U) un[k] = U[k];
  return new THREE.ShaderMaterial({ uniforms: un, vertexShader: TEX_VS, fragmentShader: TEX_FS, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: side || THREE.FrontSide });
}

/* ---------- sky ---------- */
var SKY_VS = 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }';
var SKY_FS = [
  GLSL_COMMON,
  'uniform vec3 uZen; uniform vec3 uHor; uniform vec3 uLow; uniform float uSunSize; uniform float uStars; uniform float uAurora; uniform vec3 uMoonDir; uniform float uMoon; uniform vec3 uSunDisc;',
  'varying vec3 vDir;',
  'float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }',
  'void main(){',
  '  vec3 d = normalize(vDir); float h = d.y;',
  '  vec3 c = h > 0.0 ? mix(uHor, uZen, pow(clamp(h, 0.0, 1.0), 0.5)) : mix(uHor, uLow, clamp(pow(-h, 0.35), 0.0, 1.0));',
  '  float sd = dot(d, uSunDir);',
  '  c += uSunCol * (pow(max(sd, 0.0), 6.0) * 0.28 + pow(max(sd, 0.0), 60.0) * 0.5);',
  '  if (sd > cos(uSunSize)) c = uSunDisc;',
  '  else if (sd > cos(uSunSize * 1.45)) c = mix(c, uSunDisc, 0.45);',
  '  if (uMoon > 0.0) { float md = dot(d, uMoonDir); if (md > 0.9993) { vec3 mp = d - uMoonDir * md; c = mix(c, vec3(0.93, 0.95, 1.0), uMoon * (0.85 + 0.15 * step(0.0, dot(mp, vec3(0.6, 0.6, 0.0))))); } else c += vec3(0.25, 0.3, 0.4) * pow(max(md, 0.0), 200.0) * uMoon; }',
  '  if (uStars > 0.0 && h > -0.02) {',
  '    vec3 p = floor(d * 160.0); float r = h3(p);',
  '    if (r > 0.9955) c += vec3(0.9, 0.92, 1.0) * uStars * (0.55 + 0.45 * sin(uTime * 2.3 + r * 400.0)) * clamp(h * 6.0 + 0.2, 0.0, 1.0);',
  '  }',
  '  if (uAurora > 0.0 && h > 0.0) {',
  '    float a = sin(d.x * 6.0 + uTime * 0.15 + sin(d.z * 4.0 + uTime * 0.1) * 1.5) * 0.5 + 0.5;',
  '    float band2 = smoothstep(0.12, 0.3, h) * smoothstep(0.75, 0.35, h);',
  '    float curtain = pow(a, 3.0) * band2 * (0.6 + 0.4 * sin(d.x * 40.0 + uTime * 0.6));',
  '    c += mix(vec3(0.1, 1.0, 0.55), vec3(0.6, 0.3, 1.0), smoothstep(0.3, 0.6, h)) * curtain * uAurora * 0.7;',
  '  }',
  '  gl_FragColor = vec4(c, 1.0);',
  '}'
].join('\n');

/* ---------- billboards (instanced, dithered alpha) ---------- */
var BB_VS = [
  'attribute vec3 aPos; attribute vec4 aCol; attribute vec4 aPar;',
  'varying vec2 vUv; varying vec4 vCol; varying vec3 vWP;',
  'void main(){',
  '  vec4 mv = viewMatrix * vec4(aPos, 1.0);',
  '  float s = aPar.x, rot = aPar.z;',
  '  vec2 cr = position.xy; float cs = cos(rot), sn = sin(rot);',
  '  cr = vec2(cr.x * cs - cr.y * sn, cr.x * sn + cr.y * cs);',
  '  mv.xy += cr * s;',
  '  float f = floor(aPar.y + 0.5); vec2 cell = vec2(mod(f, 8.0), floor(f / 8.0));',
  '  vUv = (cell + vec2(uv.x, 1.0 - uv.y)) / 8.0; vUv.y = 1.0 - vUv.y;',
  '  vCol = aCol; vWP = aPos;',
  '  gl_Position = projectionMatrix * mv;',
  '}'
].join('\n');
var BB_FS = [
  GLSL_COMMON,
  'uniform sampler2D uAtlas; uniform float uFogK; uniform float uLitK;',
  'varying vec2 vUv; varying vec4 vCol; varying vec3 vWP;',
  'void main(){',
  '  vec4 t = texture2D(uAtlas, vUv);',
  '  float a = t.a * vCol.a;',
  '  if (a < bayer4(gl_FragCoord.xy) * 0.94 + 0.03) discard;',
  '  vec3 c = t.rgb * vCol.rgb;',
  '  c *= mix(vec3(1.0), uSunCol * 0.7 + uSkyCol * 0.45, uLitK);',
  '  c = mix(c, uFogCol, fogF(vWP) * uFogK);',
  '  gl_FragColor = vec4(c, 1.0);',
  '}'
].join('\n');

function BillboardBuffer(max, opts) {
  opts = opts || {};
  var base = new THREE.PlaneBufferGeometry(1, 1);
  var g = new THREE.InstancedBufferGeometry();
  g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
  this.max = max; this.n = 0;
  this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.par = new Float32Array(max * 4);
  this.aPos = new THREE.InstancedBufferAttribute(this.pos, 3); this.aPos.setUsage(THREE.DynamicDrawUsage);
  this.aCol = new THREE.InstancedBufferAttribute(this.col, 4); this.aCol.setUsage(THREE.DynamicDrawUsage);
  this.aPar = new THREE.InstancedBufferAttribute(this.par, 4); this.aPar.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aPos', this.aPos); g.setAttribute('aCol', this.aCol); g.setAttribute('aPar', this.aPar);
  g.instanceCount = 0;
  var un = { uAtlas: { value: TEX.atlas }, uFogK: { value: opts.fogK === undefined ? 1 : opts.fogK }, uLitK: { value: opts.litK || 0 } };
  for (var k in U) un[k] = U[k];
  this.mat = new THREE.ShaderMaterial({ uniforms: un, vertexShader: BB_VS, fragmentShader: BB_FS, depthWrite: opts.depthWrite !== false });
  this.geo = g;
  this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false;
  if (opts.order !== undefined) this.mesh.renderOrder = opts.order;
}
BillboardBuffer.prototype.begin = function () { this.n = 0; };
BillboardBuffer.prototype.push = function (x, y, z, size, frame, r, g, b, a, rot) {
  if (this.n >= this.max) return;
  var i = this.n++, i3 = i * 3, i4 = i * 4;
  this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z;
  this.col[i4] = r; this.col[i4 + 1] = g; this.col[i4 + 2] = b; this.col[i4 + 3] = a;
  this.par[i4] = size; this.par[i4 + 1] = frame; this.par[i4 + 2] = rot || 0; this.par[i4 + 3] = 0;
};
BillboardBuffer.prototype.end = function () {
  var n = this.n;
  this.geo.instanceCount = n;
  if (!n) return;
  this.aPos.updateRange.offset = 0; this.aPos.updateRange.count = n * 3; this.aPos.needsUpdate = true;
  this.aCol.updateRange.offset = 0; this.aCol.updateRange.count = n * 4; this.aCol.needsUpdate = true;
  this.aPar.updateRange.offset = 0; this.aPar.updateRange.count = n * 4; this.aPar.needsUpdate = true;
};

/* ---------- screen-space lines (tracers, lasers, rain) ---------- */
var LN_VS = [
  'attribute vec3 aA; attribute vec3 aB; attribute vec4 aC;',
  'uniform vec2 uRes;',
  'varying vec3 vCol; varying vec3 vWP;',
  'void main(){',
  '  vec4 va = viewMatrix * vec4(aA, 1.0); vec4 vb = viewMatrix * vec4(aB, 1.0);',
  '  float nz = -0.6;',
  '  vCol = aC.rgb; vWP = mix(aA, aB, position.x);',
  '  if (va.z > nz && vb.z > nz) { gl_Position = vec4(3.0, 3.0, 3.0, 1.0); return; }',
  '  if (va.z > nz) va = mix(va, vb, (va.z - nz) / (va.z - vb.z));',
  '  if (vb.z > nz) vb = mix(vb, va, (vb.z - nz) / (vb.z - va.z));',
  '  vec4 ca = projectionMatrix * va; vec4 cb = projectionMatrix * vb;',
  '  vec2 sa = ca.xy / ca.w * uRes * 0.5; vec2 sb = cb.xy / cb.w * uRes * 0.5;',
  '  vec2 dir = sb - sa; float L = length(dir); dir = L > 0.001 ? dir / L : vec2(1.0, 0.0);',
  '  vec2 nr = vec2(-dir.y, dir.x);',
  '  vec4 c = position.x < 0.5 ? ca : cb;',
  '  vec2 off = nr * position.y * aC.w + dir * (position.x - 0.5) * max(aC.w, 1.0);',
  '  c.xy += off / uRes * 2.0 * c.w;',
  '  gl_Position = c;',
  '}'
].join('\n');
var LN_FS = [
  GLSL_COMMON,
  'uniform float uFogK;',
  'varying vec3 vCol; varying vec3 vWP;',
  'void main(){ gl_FragColor = vec4(mix(vCol, uFogCol, fogF(vWP) * uFogK), 1.0); }'
].join('\n');
function LineBuffer(max, opts) {
  opts = opts || {};
  var g = new THREE.InstancedBufferGeometry();
  var p = new Float32Array([0, -0.5, 0, 1, -0.5, 0, 1, 0.5, 0, 0, 0.5, 0]);
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  this.max = max; this.n = 0;
  this.A = new Float32Array(max * 3); this.B = new Float32Array(max * 3); this.C = new Float32Array(max * 4);
  this.aA = new THREE.InstancedBufferAttribute(this.A, 3); this.aA.setUsage(THREE.DynamicDrawUsage);
  this.aB = new THREE.InstancedBufferAttribute(this.B, 3); this.aB.setUsage(THREE.DynamicDrawUsage);
  this.aC = new THREE.InstancedBufferAttribute(this.C, 4); this.aC.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aA', this.aA); g.setAttribute('aB', this.aB); g.setAttribute('aC', this.aC);
  g.instanceCount = 0;
  var un = { uRes: { value: new THREE.Vector2(320, 180) }, uFogK: { value: opts.fogK === undefined ? 1 : opts.fogK } };
  for (var k in U) un[k] = U[k];
  this.mat = new THREE.ShaderMaterial({ uniforms: un, vertexShader: LN_VS, fragmentShader: LN_FS, side: THREE.DoubleSide });
  this.geo = g; this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false;
  if (opts.order !== undefined) this.mesh.renderOrder = opts.order;
}
LineBuffer.prototype.begin = function () { this.n = 0; };
LineBuffer.prototype.push = function (ax, ay, az, bx, by, bz, r, g, b, w) {
  if (this.n >= this.max) return;
  var i = this.n++, i3 = i * 3, i4 = i * 4;
  this.A[i3] = ax; this.A[i3 + 1] = ay; this.A[i3 + 2] = az; this.B[i3] = bx; this.B[i3 + 1] = by; this.B[i3 + 2] = bz;
  this.C[i4] = r; this.C[i4 + 1] = g; this.C[i4 + 2] = b; this.C[i4 + 3] = w;
};
LineBuffer.prototype.end = function () {
  var n = this.n; this.geo.instanceCount = n;
  this.mat.uniforms.uRes.value.set(GFX.iw, GFX.ih);
  if (!n) return;
  this.aA.updateRange.count = n * 3; this.aA.needsUpdate = true;
  this.aB.updateRange.count = n * 3; this.aB.needsUpdate = true;
  this.aC.updateRange.count = n * 4; this.aC.needsUpdate = true;
};

/* ---------- post (grade + posterize + dither) ---------- */
var POST_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
var POST_FS = [
  'uniform sampler2D tD; uniform float uLevels; uniform float uSat; uniform float uCon; uniform float uBri; uniform vec3 uTint; uniform float uFlash; uniform vec3 uFlashCol; uniform float uVig; uniform float uHurt; uniform float uWhite;',
  'varying vec2 vUv;',
  'float bayer2(vec2 a){ a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }',
  'float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a); }',
  'void main(){',
  '  vec3 c = texture2D(tD, vUv).rgb;',
  '  float l = dot(c, vec3(0.299, 0.587, 0.114));',
  '  c = mix(vec3(l), c, uSat);',
  '  c = (c - 0.5) * uCon + 0.5 + uBri;',
  '  c *= uTint;',
  '  vec2 q = vUv - 0.5; float vg = dot(q, q);',
  '  c *= 1.0 - vg * uVig;',
  '  c = mix(c, vec3(0.75, 0.05, 0.06), clamp(uHurt * (vg * 3.2), 0.0, 0.85));',
  '  c = mix(c, vec3(0.92, 0.95, 1.0), uWhite);',
  '  c = mix(c, uFlashCol, uFlash);',
  '  float b = bayer4(gl_FragCoord.xy) - 0.5;',
  '  c = floor(c * uLevels + 0.5 + b * 0.9) / uLevels;',
  '  gl_FragColor = vec4(c, 1.0);',
  '}'
].join('\n');

GFX.init = function () {
  var cv = $('gl');
  var r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false, stencil: false });
  r.setPixelRatio(1);
  r.autoClear = false;
  GFX.renderer = r;
  GFX.scene = new THREE.Scene();
  GFX.camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.5, 14000);
  GFX.camera.rotation.order = 'YXZ';
  GFX.cockScene = new THREE.Scene();
  GFX.cockCam = new THREE.PerspectiveCamera(70, 16 / 9, 0.02, 20);
  GFX.rt = new THREE.WebGLRenderTarget(320, 180, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RGBAFormat, depthBuffer: true, stencilBuffer: false });
  var pm = new THREE.ShaderMaterial({
    uniforms: {
      tD: { value: GFX.rt.texture }, uLevels: { value: 22 }, uSat: { value: 1.1 }, uCon: { value: 1.06 }, uBri: { value: 0 }, uTint: { value: new COL(1, 1, 1) },
      uFlash: { value: 0 }, uFlashCol: { value: new COL(1, 1, 1) }, uVig: { value: 0.55 }, uHurt: { value: 0 }, uWhite: { value: 0 }
    }, vertexShader: POST_VS, fragmentShader: POST_FS, depthTest: false, depthWrite: false
  });
  var ps = new THREE.Scene(), pc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  var quad = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2), pm); quad.frustumCulled = false; ps.add(quad);
  GFX.post = { scene: ps, cam: pc, mat: pm };
  // sky
  var sg = new THREE.SphereBufferGeometry(1, 32, 16);
  var su = { uZen: { value: new COL() }, uHor: { value: new COL() }, uLow: { value: new COL() }, uSunSize: { value: 0.045 }, uStars: { value: 0 }, uAurora: { value: 0 }, uMoonDir: { value: new V3(0, 1, 0) }, uMoon: { value: 0 }, uSunDisc: { value: new COL(1, 1, 0.9) } };
  for (var k in U) su[k] = U[k];
  var sm = new THREE.ShaderMaterial({ uniforms: su, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, depthTest: false });
  GFX.sky = new THREE.Mesh(sg, sm); GFX.sky.scale.setScalar(100); GFX.sky.renderOrder = -10; GFX.sky.frustumCulled = false;
  GFX.scene.add(GFX.sky);
  GFX.hud = $('hud'); GFX.hctx = GFX.hud.getContext('2d');
  GFX.resize();
  window.addEventListener('resize', function () { GFX.resize(); });
  window.addEventListener('orientationchange', function () { setTimeout(GFX.resize, 200); });
};

GFX.resize = function () {
  var W = window.innerWidth, H = window.innerHeight, dpr = window.devicePixelRatio || 1;
  var target = GFX.pixelPref === 1 ? 420 : GFX.pixelPref === 2 ? 260 : 340;
  var psDev = Math.max(1, Math.round(H * dpr / target));
  var ps = psDev / dpr;
  var iw = Math.ceil(W / ps), ih = Math.ceil(H / ps);
  GFX.ps = ps; GFX.iw = iw; GFX.ih = ih; GFX.dpr = dpr;
  GFX.renderer.setSize(iw, ih, false);
  GFX.rt.setSize(iw, ih);
  var cssW = iw * ps, cssH = ih * ps, ox = Math.floor((W - cssW) / 2), oy = Math.floor((H - cssH) / 2);
  [$('gl'), GFX.hud].forEach(function (c) { c.style.width = cssW + 'px'; c.style.height = cssH + 'px'; c.style.left = ox + 'px'; c.style.top = oy + 'px'; });
  GFX.hud.width = iw; GFX.hud.height = ih;
  GFX.hctx.imageSmoothingEnabled = false;
  var asp = iw / ih;
  GFX.baseFov = asp >= 1.25 ? 70 : clamp(2 * Math.atan(Math.tan(41 * DEG) / asp) / DEG, 70, 102);
  GFX.camera.aspect = asp; GFX.camera.fov = GFX.baseFov; GFX.camera.updateProjectionMatrix();
  GFX.cockCam.aspect = asp; GFX.cockCam.fov = GFX.baseFov; GFX.cockCam.updateProjectionMatrix();
  if (typeof Cockpit !== 'undefined' && Cockpit.onResize) Cockpit.onResize();
};

GFX.render = function (withCockpit) {
  var r = GFX.renderer;
  GFX.sky.position.copy(GFX.camera.position);
  r.setRenderTarget(GFX.rt);
  r.setClearColor(0x000000, 1);
  r.clear(true, true, false);
  r.render(GFX.scene, GFX.camera);
  if (withCockpit) { r.clearDepth(); r.render(GFX.cockScene, GFX.cockCam); }
  r.setRenderTarget(null);
  var pu = GFX.post.mat.uniforms;
  pu.uFlash.value = GFX.flash; pu.uFlashCol.value.copy(GFX.flashCol); pu.uHurt.value = GFX.hurt;
  r.render(GFX.post.scene, GFX.post.cam);
};

/* project a world point into HUD pixel coords; returns false if behind */
var _proj = new V3();
function projectToHud(p, out) {
  var cam = GFX.camera;
  _proj.copy(p).applyMatrix4(cam.matrixWorldInverse);
  var behind = _proj.z > -0.1;
  out.dist = _proj.length();
  if (behind) {
    // direction on screen for off-screen arrows
    var bx = _proj.x, by = _proj.y; if (Math.abs(bx) + Math.abs(by) < 1e-3) by = -1;
    out.x = GFX.iw / 2 + bx * 1000; out.y = GFX.ih / 2 - by * 1000; out.behind = true; return false;
  }
  _proj.applyMatrix4(cam.projectionMatrix);
  out.x = (_proj.x * 0.5 + 0.5) * GFX.iw; out.y = (-_proj.y * 0.5 + 0.5) * GFX.ih; out.behind = false;
  return out.x >= 0 && out.y >= 0 && out.x < GFX.iw && out.y < GFX.ih;
}
