// ---------- drawing: hi-bit pixel art with real lighting, on the GPU ----------
// 1. the world shader paints every pixel of the view (about 480 x 270) from the tile map: rock texture, rounded
//    corners, dusty top edges, cracks, back walls, water, sky. Each pixel keeps a height in alpha.
// 2. sprites (miners, pickaxes, boulders, ore, particles) go on top in one draw call.
// 3. the light pass turns heights into normals, lights them from a light map (built on the CPU each frame,
//    one value per tile, with shadows), cuts the light into bands with a dither, and adds glow.
// 4. a blit scales the small picture up to the screen with hard pixel edges.
import * as THREE from 'three';
import { W, H, TILE, NMAT, SOLID, M, crack, inside } from './world.js';
import { ATLAS_W, ATLAS_H, SPR_W, SPR_H, makeTileAtlas, makeSprites, RIM } from './art.js';

const VS = 'out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }';

const WORLD_FS = /* glsl */`
precision highp float; precision highp int;
uniform sampler2D uTiles, uAtlas; uniform vec2 uCam, uView; uniform float uTime, uPulse; uniform vec3 uRim[${NMAT}];
out vec4 fragColor;
ivec4 T(ivec2 t){ if(t.x<0||t.y<0||t.x>=${W}||t.y>=${H}) return ivec4(3,3,0,0); return ivec4(texelFetch(uTiles,t,0)*255.0+0.5); }
vec4 atl(int m, ivec2 p){ return texelFetch(uAtlas, ivec2(p.x & 127, m*128 + (p.y & 127)), 0); }
float hOf(float a){ return a < 0.74 ? a/0.7 : 0.8; }
vec4 enc(vec3 c, float h, float e){ return vec4(c, e > 0.0 ? 0.75 + 0.25*min(e,1.0) : max(1.0/255.0, clamp(h,0.0,1.0)*0.7)); }
float hsh(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
void main(){
  ivec2 wp = ivec2(uCam) + ivec2(int(gl_FragCoord.x), int(uView.y) - 1 - int(gl_FragCoord.y));
  ivec2 t = ivec2(floor(vec2(wp) / 16.0)); ivec2 l = wp - t * 16;
  ivec4 c = T(t); int m = c.r;
  ivec4 U = T(t+ivec2(0,-1)), D = T(t+ivec2(0,1)), L = T(t+ivec2(-1,0)), R = T(t+ivec2(1,0));
  bool au = U.r==0, ad = D.r==0, al = L.r==0, ar = R.r==0;
  vec2 lp = vec2(l) + 0.5; const float RR = 5.0;
  bool solid = m != 0;
  if (solid) {
    if (au && al && lp.x < RR && lp.y < RR && length(lp - vec2(RR)) > RR) solid = false;
    if (au && ar && lp.x > 16.0-RR && lp.y < RR && length(lp - vec2(16.0-RR, RR)) > RR) solid = false;
    if (ad && al && lp.x < RR && lp.y > 16.0-RR && length(lp - vec2(RR, 16.0-RR)) > RR) solid = false;
    if (ad && ar && lp.x > 16.0-RR && lp.y > 16.0-RR && length(lp - vec2(16.0-RR)) > RR) solid = false;
  }
  if (solid) {
    vec4 a = atl(m, wp); vec3 col = a.rgb; float h = hOf(a.a), e = a.a >= 0.74 ? (a.a - 0.75) / 0.25 : 0.0;
    if (au && l.y < 3) { float k = l.y == 0 ? 0.75 : l.y == 1 ? 0.55 : 0.25; if (hsh(vec2(wp.x, 3)) < 0.8 || l.y == 0) { col = mix(col, uRim[m], k); h = 0.85 - float(l.y) * 0.15; } }
    if ((al && l.x == 1) || (ar && l.x == 14) || (ad && l.y == 14)) { col = mix(col, uRim[m], 0.3); h = 0.8; }
    if ((al && l.x == 0) || (ar && l.x == 15) || (ad && l.y == 15)) { col *= 0.4; h = 0.05; }
    if (m == ${M.HEART} && e > 0.0) e *= 0.35 + uPulse * 0.9;
    if (e > 0.0 && m != ${M.HEART} && !(au || ad || al || ar)) e = m == ${M.CRYST} ? e * 0.3 : 0.0; // buried ore keeps its glint to itself
    if (m == ${M.HEART}) col *= 0.85 + uPulse * 0.25;
    int st = c.b; if (st > 0) { vec4 k = texelFetch(uAtlas, ivec2((st-1)*16 + l.x, ${NMAT * 128} + l.y), 0); if (k.a > 0.5) { col *= 0.2; h = 0.0; e = 0.0; } }
    fragColor = enc(col, h, e); return;
  }
  // open space: the back wall (what was dug out, darker), or the sky above the crater
  int b = c.g; vec3 col; float h, e = 0.0;
  if (b == 0) {
    float k = clamp(float(wp.y) / 300.0, 0.0, 1.0);
    col = mix(vec3(0.05,0.03,0.08), vec3(0.32,0.12,0.12), k*k);
    float s = hsh(vec2(wp)); if (s > 0.9975) col = vec3(0.9,0.85,1.0) * (0.5 + 0.5*hsh(vec2(wp.yx)));
    float ridge = 260.0 + 26.0*sin(float(wp.x)*0.013) + 12.0*sin(float(wp.x)*0.041+1.3);
    if (float(wp.y) > ridge) col = vec3(0.13,0.06,0.07);
    fragColor = enc(col, 0.0, 0.9);
  } else {
    vec4 a = atl(b, wp); col = mix(a.rgb, vec3(dot(a.rgb, vec3(0.33))), 0.55) * vec3(0.36, 0.38, 0.46); h = hOf(a.a) * 0.3;
    float dl = al ? 99.0 : float(l.x), dr = ar ? 99.0 : float(15 - l.x), du = au ? 99.0 : float(l.y), dd = ad ? 99.0 : float(15 - l.y);
    float dm = min(min(dl, dr), min(du, dd)); col *= 0.35 + 0.65 * clamp(dm / 6.0, 0.0, 1.0);
    fragColor = enc(col, h, 0.0);
  }
  // water: fills the tile from the bottom; a bright line where the surface is
  int wv = c.a; if (wv > 0) {
    int topw = U.a; float wave = (topw == 0) ? floor(sin(uTime*2.6 + float(wp.x)*0.35) * 0.9 + 0.5) : 0.0;
    float surf = 16.0 - float(wv) + wave;
    if (lp.y > surf) {
      bool isTop = topw == 0 && lp.y < surf + 1.0;
      vec3 wc = isTop ? vec3(0.55,0.85,1.0) : mix(col, vec3(0.1,0.3,0.48), 0.7);
      fragColor = enc(wc, 0.3, isTop ? 0.35 : 0.0);
    }
  }
}`;

const LIGHT_FS = /* glsl */`
precision highp float; precision highp int;
uniform sampler2D uAlb, uLight; uniform vec2 uCam, uView, uWorld; uniform float uSteps; uniform vec3 uAmb;
out vec4 fragColor;
const float BAY[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
float hAt(ivec2 p){ vec4 a = texelFetch(uAlb, clamp(p, ivec2(0), ivec2(uView) - 1), 0); return a.a < 0.74 ? a.a/0.7 : 0.8; }
float em(ivec2 p){ vec4 a = texelFetch(uAlb, clamp(p, ivec2(0), ivec2(uView) - 1), 0); return a.a >= 0.74 ? (a.a-0.75)/0.25 : 0.0; }
vec3 LM(vec2 w){ return texture(uLight, w / uWorld).rgb * 2.0; }
float lum(vec3 c){ return dot(c, vec3(0.3,0.5,0.2)); }
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 A = texelFetch(uAlb, p, 0);
  float hl = hAt(p+ivec2(-1,0)), hr = hAt(p+ivec2(1,0)), hu = hAt(p+ivec2(0,1)), hd = hAt(p+ivec2(0,-1));
  vec3 n = normalize(vec3((hl-hr)*2.2, (hu-hd)*2.2, 1.0));
  vec2 w = uCam + vec2(gl_FragCoord.x, uView.y - gl_FragCoord.y);
  vec3 Lc = LM(w);
  float gx = lum(LM(w + vec2(7.0,0.0))) - lum(LM(w - vec2(7.0,0.0))), gy = lum(LM(w + vec2(0.0,7.0))) - lum(LM(w - vec2(0.0,7.0)));
  vec3 dir = normalize(vec3(gx * 3.0, gy * 3.0, 0.55 + lum(Lc) * 0.4));
  float ndl = max(0.0, dot(n, dir));
  vec3 lit = Lc * (0.25 + 0.9 * ndl);
  float b = (BAY[(p.y & 3) * 4 + (p.x & 3)] + 0.5) / 16.0;
  lit = floor(clamp(lit, 0.0, 1.6) * uSteps + 0.5 + (b - 0.5) * 0.55) / uSteps + uAmb;
  vec3 col = A.rgb * lit;
  if (A.a >= 0.74) { float e = (A.a - 0.75) / 0.25; col = max(col, A.rgb * e * 1.1); }
  else {
    float g = 0.0; vec3 gc = vec3(0.0);
    for (int k = 0; k < 4; k++) { ivec2 o = k == 0 ? ivec2(1,0) : k == 1 ? ivec2(-1,0) : k == 2 ? ivec2(0,1) : ivec2(0,-1);
      for (int s = 1; s <= 2; s++) { float e = em(p + o * s); if (e > 0.5) { g += 1.0 / float(s); gc += texelFetch(uAlb, p + o * s, 0).rgb; } } }
    if (g > 0.0) col += gc / max(1.0, g) * min(g, 3.0) * 0.06;
  }
  fragColor = vec4(col, 1.0);
}`;

const BLIT_FS = /* glsl */`
precision highp float; precision highp int;
uniform sampler2D uSrc; uniform float uScale; uniform vec2 uOff, uView;
out vec4 fragColor;
void main(){ ivec2 p = ivec2(floor((gl_FragCoord.xy + uOff) / uScale)); fragColor = texelFetch(uSrc, clamp(p, ivec2(0), ivec2(uView) - 1), 0); }`;

const SPR_VS = /* glsl */`
in vec4 iRect; in vec4 iUv; in vec4 iTint;
uniform vec2 uCam, uView;
out vec2 vL; flat out vec4 vUv; flat out vec4 vTint;
void main(){ vec2 wp = iRect.xy + position.xy * iRect.zw; vec2 s = wp - uCam;
  gl_Position = vec4(s.x / uView.x * 2.0 - 1.0, 1.0 - s.y / uView.y * 2.0, 0.0, 1.0); vL = position.xy * iRect.zw; vUv = iUv; vTint = iTint; }`;
const SPR_FS = /* glsl */`
precision highp float; precision highp int;
uniform sampler2D uAtlas; in vec2 vL; flat in vec4 vUv; flat in vec4 vTint; out vec4 fragColor;
void main(){
  int mode = int(vTint.a + 0.5);
  if (mode == 1) { fragColor = vec4(vTint.rgb, 0.4); return; }
  if (mode == 3) { fragColor = vec4(vTint.rgb, 0.97); return; }
  ivec2 lp = ivec2(floor(vL)); if (mode == 2) lp.x = int(vUv.z) - 1 - lp.x;
  vec4 a = texelFetch(uAtlas, ivec2(vUv.xy) + lp, 0); if (a.a < 0.002) discard;
  fragColor = vec4(a.rgb * vTint.rgb, a.a);
}`;

const MAXSPR = 3000;

export function createView(renderer, colors) {
  const V = { vw: 480, vh: 270, scale: 4, cam: { x: 0, y: 0 }, steps: 6, amb: [0.045, 0.045, 0.06] };
  const tex = (data, w, h, filter = THREE.NearestFilter) => { const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = filter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
  const tileData = new Uint8Array(W * H * 4), tiles = tex(tileData, W, H);
  const lightData = new Uint8Array(W * H * 4), lightTex = tex(lightData, W, H, THREE.LinearFilter);
  const atlas = tex(makeTileAtlas(), ATLAS_W, ATLAS_H), sprites = tex(makeSprites(colors), SPR_W, SPR_H);
  const rt = () => new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false });
  const rtA = rt(), rtB = rt();
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.PlaneGeometry(1, 1);
  const pass = (fs, uniforms) => { const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending }); const s = new THREE.Scene(); const m = new THREE.Mesh(quad, mat); m.frustumCulled = false; s.add(m); return { s, u: uniforms }; };
  const rim = RIM.map(c => new THREE.Vector3(...c));
  const world = pass(WORLD_FS, { uTiles: { value: tiles }, uAtlas: { value: atlas }, uCam: { value: new THREE.Vector2() }, uView: { value: new THREE.Vector2() }, uTime: { value: 0 }, uPulse: { value: 0 }, uRim: { value: rim } });
  const light = pass(LIGHT_FS, { uAlb: { value: rtA.texture }, uLight: { value: lightTex }, uCam: { value: new THREE.Vector2() }, uView: { value: new THREE.Vector2() }, uWorld: { value: new THREE.Vector2(W * TILE, H * TILE) }, uSteps: { value: 6 }, uAmb: { value: new THREE.Vector3() } });
  const blit = pass(BLIT_FS, { uSrc: { value: rtB.texture }, uScale: { value: 4 }, uOff: { value: new THREE.Vector2() }, uView: { value: new THREE.Vector2() } });

  // sprites: one instanced quad batch
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const aRect = new THREE.InstancedBufferAttribute(new Float32Array(MAXSPR * 4), 4), aUv = new THREE.InstancedBufferAttribute(new Float32Array(MAXSPR * 4), 4), aTint = new THREE.InstancedBufferAttribute(new Float32Array(MAXSPR * 4), 4);
  for (const a of [aRect, aUv, aTint]) a.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iRect', aRect); g.setAttribute('iUv', aUv); g.setAttribute('iTint', aTint);
  const sprU = { uAtlas: { value: sprites }, uCam: world.u.uCam, uView: world.u.uView };
  const sprMesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SPR_VS, fragmentShader: SPR_FS, uniforms: sprU, depthTest: false, depthWrite: false, blending: THREE.NoBlending, side: THREE.DoubleSide }));
  sprMesh.frustumCulled = false; const sprScene = new THREE.Scene(); sprScene.add(sprMesh);
  let n = 0;
  // draw: x, y top-left in world px; uv [x, y, w, h] in the sprite atlas; flip; tint [r,g,b]
  V.sprite = (x, y, uv, flip = false, tint = null) => { if (n >= MAXSPR) return; const k = n++ * 4; aRect.array.set([Math.round(x), Math.round(y), uv[2], uv[3]], k); aUv.array.set(uv, k); aTint.array.set(tint ? [tint[0], tint[1], tint[2], flip ? 2 : 0] : [1, 1, 1, flip ? 2 : 0], k); };
  // a solid block of colour (particles); glow: it lights itself
  V.rect = (x, y, w, h, c, glow = false) => { if (n >= MAXSPR) return; const k = n++ * 4; aRect.array.set([Math.round(x), Math.round(y), w, h], k); aUv.array.set([0, 0, w, h], k); aTint.array.set([c[0], c[1], c[2], glow ? 3 : 1], k); };

  // ---- tiles to the GPU ----
  let tilesDirty = true;
  V.syncTiles = (w, list) => {
    if (list) for (const i of list) { const o = i * 4; tileData[o] = w.mat[i]; tileData[o + 1] = w.back[i]; tileData[o + 2] = crack(w, i); tileData[o + 3] = w.water[i]; }
    else for (let i = 0; i < W * H; i++) { const o = i * 4; tileData[o] = w.mat[i]; tileData[o + 1] = w.back[i]; tileData[o + 2] = crack(w, i); tileData[o + 3] = w.water[i]; }
    tilesDirty = true;
  };

  // ---- the light map: one RGB value per tile, from every light in or near the view, with shadows ----
  const LR = new Float32Array(W * H), LG = new Float32Array(W * H), LB = new Float32Array(W * H);
  let lx0 = 0, ly0 = 0, lx1 = 0, ly1 = 0;
  V.lights = [];
  V.light = (x, y, r, c, i = 1, cone = null) => V.lights.push({ x: x / TILE, y: y / TILE, r, c, i, cone });
  function castLights(w) {
    const mat = w.mat, water = w.water;
    // clear last frame's area, set this frame's (view plus the longest light)
    for (let y = ly0; y < ly1; y++) { const o = y * W; LR.fill(0, o + lx0, o + lx1); LG.fill(0, o + lx0, o + lx1); LB.fill(0, o + lx0, o + lx1); }
    lx0 = Math.max(0, Math.floor(V.cam.x / TILE) - 14); ly0 = Math.max(0, Math.floor(V.cam.y / TILE) - 14);
    lx1 = Math.min(W, Math.ceil((V.cam.x + V.vw) / TILE) + 14); ly1 = Math.min(H, Math.ceil((V.cam.y + V.vh) / TILE) + 14);
    // the sky lights everything open to it
    for (let x = lx0; x < lx1; x++) for (let y = 0; y < ly1; y++) { const i = y * W + x; if (w.back[i] !== 0 && SOLID[mat[i]]) { LR[i] += 0.55; LG[i] += 0.32; LB[i] += 0.32; const j = i + W; if (y + 1 < H) { LR[j] += 0.22; LG[j] += 0.12; LB[j] += 0.13; } break; } if (w.back[i] !== 0) break; if (y >= ly0) { LR[i] += 0.42; LG[i] += 0.24; LB[i] += 0.26; } }
    for (const L of V.lights) {
      const r = L.r, x0 = Math.max(lx0, Math.floor(L.x - r)), x1 = Math.min(lx1 - 1, Math.ceil(L.x + r)), y0 = Math.max(ly0, Math.floor(L.y - r)), y1 = Math.min(ly1 - 1, Math.ceil(L.y + r));
      const sx = Math.floor(L.x), sy = Math.floor(L.y);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        const dx = tx + 0.5 - L.x, dy = ty + 0.5 - L.y, d = Math.sqrt(dx * dx + dy * dy); if (d > r) continue;
        let att = 1 - d / r; att *= (0.55 + 0.45 * att) * L.i;
        if (L.cone && d > 1.2) { let a = Math.atan2(dy, dx) - L.cone[0]; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (a > L.cone[1]) att *= 0.06; else if (a > L.cone[1] * 0.65) att *= 0.45; }
        if (att < 0.01) continue;
        // walk the line toward the light; a solid tile in between casts a shadow, water dims it
        const steps = Math.ceil(d * 1.6); let blocked = false;
        for (let k = 1; k < steps; k++) { const cx = Math.floor(L.x + (dx * k) / steps), cy = Math.floor(L.y + (dy * k) / steps); if (cx === tx && cy === ty) break; if (cx === sx && cy === sy) continue; const j = cy * W + cx; if (SOLID[mat[j]]) { blocked = true; break; } if (water[j] > 8) att *= 0.86; }
        if (blocked) continue;
        const i = ty * W + tx; LR[i] += L.c[0] * att; LG[i] += L.c[1] * att; LB[i] += L.c[2] * att;
      }
    }
    for (let y = ly0; y < ly1; y++) for (let x = lx0; x < lx1; x++) { const i = y * W + x, o = i * 4; lightData[o] = Math.min(255, LR[i] * 127.5); lightData[o + 1] = Math.min(255, LG[i] * 127.5); lightData[o + 2] = Math.min(255, LB[i] * 127.5); lightData[o + 3] = 255; }
    lightTex.needsUpdate = true; V.lights.length = 0;
  }
  // what a tile's light is right now (for tests and for things that react to light)
  V.lightAt = (tx, ty) => inside(tx, ty) ? LR[ty * W + tx] + LG[ty * W + tx] + LB[ty * W + tx] : 0;

  // ---- size: the picture is ~270 px tall, scaled up by a whole number when the screen allows ----
  V.resize = () => {
    const bw = renderer.domElement.width, bh = renderer.domElement.height; let s = bh / 270; if (s >= 2) s = Math.round(s);
    V.scale = s; V.vw = Math.ceil(bw / s); V.vh = Math.ceil(bh / s);
    rtA.setSize(V.vw, V.vh); rtB.setSize(V.vw, V.vh);
    blit.u.uOff.value.set((V.vw * s - bw) / 2, (V.vh * s - bh) / 2);
  };
  // screen (CSS px) to world px
  V.toWorld = (cx, cy) => { const r = renderer.domElement.getBoundingClientRect(), k = renderer.domElement.width / r.width; return { x: V.cam.x + ((cx - r.left) * k + blit.u.uOff.value.x) / V.scale, y: V.cam.y + ((cy - r.top) * k + blit.u.uOff.value.y) / V.scale }; };
  V.toScreen = (x, y) => { const r = renderer.domElement.getBoundingClientRect(), k = renderer.domElement.width / r.width; return { x: r.left + ((x - V.cam.x) * V.scale - blit.u.uOff.value.x) / k, y: r.top + ((y - V.cam.y) * V.scale - blit.u.uOff.value.y) / k }; };

  V.render = (w, t, pulse) => {
    if (V.vw !== rtA.width || V.vh !== rtA.height) V.resize();
    if (tilesDirty) { tiles.needsUpdate = true; tilesDirty = false; }
    castLights(w);
    const cam = [Math.round(V.cam.x), Math.round(V.cam.y)];
    world.u.uCam.value.set(...cam); world.u.uView.value.set(V.vw, V.vh); world.u.uTime.value = t; world.u.uPulse.value = pulse;
    light.u.uCam.value.set(...cam); light.u.uView.value.set(V.vw, V.vh); light.u.uSteps.value = V.steps; light.u.uAmb.value.set(...V.amb);
    blit.u.uScale.value = V.scale; blit.u.uView.value.set(V.vw, V.vh);
    g.instanceCount = n; aRect.needsUpdate = aUv.needsUpdate = aTint.needsUpdate = true;
    const ac = renderer.autoClear; renderer.autoClear = false;
    renderer.setRenderTarget(rtA); renderer.render(world.s, quadCam); if (n) renderer.render(sprScene, quadCam);
    renderer.setRenderTarget(rtB); renderer.render(light.s, quadCam);
    renderer.setRenderTarget(null); renderer.render(blit.s, quadCam);
    renderer.autoClear = ac; n = 0;
  };
  V.resize();
  return V;
}
