// ---------- drawing: hi-bit pixel art with real lighting, on the GPU ----------
// 1. the world shader paints every pixel of the view (about 480 x 270) from the grain map: rock texture, edges
//    smoothed between grains, dusty top edges, cracks, back walls, water, sky. Each pixel keeps a height in alpha.
// 2. sprites (miners, pickaxes, boulders, ore, particles) go on top in one draw call.
// 3. the light pass turns heights into normals, lights them from a light map (built on the CPU each frame,
//    one value per tile, with shadows), cuts the light into bands with a dither, and adds glow.
// 4. a blit scales the small picture up to the screen with hard pixel edges.
import * as THREE from 'three';
import { TW, TH, CW, CH, TILE, CELL, NMAT, M } from './world.js';
import { ATLAS_W, ATLAS_H, SPR_W, SPR_H, makeTileAtlas, makeSprites, RIM, rimFor } from './art.js';
import { biome } from './biome.js';

const W = TW, H = TH;
const VS = 'out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }';

const WORLD_FS = /* glsl */`
precision highp float; precision highp int;
uniform sampler2D uCells, uAtlas; uniform vec2 uCam, uView, uRig; uniform float uTime, uPulse; uniform vec3 uRim[${NMAT}]; uniform vec3 uWall, uWater, uWaterTop;
out vec4 fragColor;
ivec4 C(ivec2 c){ if(c.x<0||c.y<0||c.x>=${CW}||c.y>=${CH}) return ivec4(3,3,0,0); return ivec4(texelFetch(uCells,c,0)*255.0+0.5); }
bool sol(int m){ return m != 0 && m != ${M.WATER} && m != ${M.LAVA} && m != ${M.DOOR}; }
float so(ivec2 c){ return sol(C(c).r) ? 1.0 : 0.0; }
// is this pixel rock? The four nearest grains are blended, so edges run smooth and loose grains come out round
bool S(vec2 p){ vec2 g = p / ${CELL}.0 - 0.5; ivec2 b = ivec2(floor(g)); vec2 f = g - vec2(b);
  return mix(mix(so(b), so(b + ivec2(1,0)), f.x), mix(so(b + ivec2(0,1)), so(b + ivec2(1,1)), f.x), f.y) > 0.5; }
vec4 atl(int m, ivec2 p){ if (m == ${M.METAL}) p -= ivec2(uRig); return texelFetch(uAtlas, ivec2(p.x & 127, m*128 + (p.y & 127)), 0); } // the hull's plates ride down with the Rig
float hOf(float a){ return a < 0.74 ? a/0.7 : 0.8; }
vec4 enc(vec3 c, float h, float e){ return vec4(c, e > 0.0 ? 0.75 + 0.25*min(e,1.0) : max(1.0/255.0, clamp(h,0.0,1.0)*0.7)); }
float hsh(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
// the back wall (what was dug out, darker), or the sky above the crater. shade: 0 right against rock .. 1 well clear
vec4 wall(int b, ivec2 wp, float shade){
  if (b == 0) {
    float k = clamp(float(wp.y) / 300.0, 0.0, 1.0);
    vec3 col = mix(vec3(0.05,0.03,0.08), vec3(0.32,0.12,0.12), k*k);
    float s = hsh(vec2(wp)); if (s > 0.9975) col = vec3(0.9,0.85,1.0) * (0.5 + 0.5*hsh(vec2(wp.yx)));
    float ridge = 260.0 + 26.0*sin(float(wp.x)*0.013) + 12.0*sin(float(wp.x)*0.041+1.3);
    if (float(wp.y) > ridge) col = vec3(0.13,0.06,0.07);
    return enc(col, 0.0, 0.9);
  }
  vec4 a = atl(b, wp); vec3 col = mix(a.rgb, vec3(dot(a.rgb, vec3(0.33))), 0.55) * uWall;
  return enc(col * (0.35 + 0.65 * shade), hOf(a.a) * 0.3, 0.0);
}
void main(){
  ivec2 wp = ivec2(uCam) + ivec2(int(gl_FragCoord.x), int(uView.y) - 1 - int(gl_FragCoord.y));
  vec2 p = vec2(wp) + 0.5;
  ivec2 t = ivec2(floor(vec2(wp) / ${CELL}.0)); ivec2 l = wp - t * ${CELL};
  ivec4 c = C(t);
  // most of the picture is deep inside rock or well out in the open: the grain map says so, and those pixels are cheap
  if (c.a == 1) {
    int m = c.r; vec4 a = atl(m, wp); vec3 col = a.rgb; float h = hOf(a.a), e = a.a >= 0.74 ? (a.a - 0.75) / 0.25 : 0.0;
    if (m == ${M.HEART}) { e *= 0.35 + uPulse * 0.9; col *= 0.85 + uPulse * 0.25; } else if (e > 0.0) e = m == ${M.CRYST} ? e * 0.3 : m == ${M.FUNGUS} ? e : 0.0;
    if (c.b > 0) { float k = hsh(vec2(wp >> 1) + 7.0); col *= 1.0 - 0.1 * float(c.b); if (k < 0.14 * float(c.b)) { col *= 0.25; h = 0.0; e = 0.0; } }
    fragColor = enc(col, h, e); return;
  }
  if (c.a == 2) { fragColor = wall(c.g, wp, 1.0); return; }
  ivec4 U = C(t+ivec2(0,-1)), D = C(t+ivec2(0,1)), L = C(t+ivec2(-1,0)), R = C(t+ivec2(1,0));
  bool sU2 = sol(C(t+ivec2(0,-2)).r), sD2 = sol(C(t+ivec2(0,2)).r), sL2 = sol(C(t+ivec2(-2,0)).r), sR2 = sol(C(t+ivec2(2,0)).r);
  bool sU = sol(U.r), sD = sol(D.r), sL = sol(L.r), sR = sol(R.r);
  if (S(p)) {
    // which grain's rock is this pixel: its own, or the nearest solid one when smoothing pushed the edge out
    int m = c.r; int st = c.b;
    if (!sol(m)) { ivec2 o = ivec2(l.x < 2 ? -1 : 1, l.y < 2 ? -1 : 1); ivec4 q = C(t + ivec2(o.x, 0)); if (!sol(q.r)) q = C(t + ivec2(0, o.y)); if (!sol(q.r)) q = C(t + o); m = q.r; st = q.b; }
    vec4 a = atl(m, wp); vec3 col = a.rgb; float h = hOf(a.a), e = a.a >= 0.74 ? (a.a - 0.75) / 0.25 : 0.0;
    bool oU = !S(p + vec2(0,-1)), oD = !S(p + vec2(0,1)), oL = !S(p + vec2(-1,0)), oR = !S(p + vec2(1,0));
    // dust on top: three pixels deep, a little ragged
    int top = oU ? 0 : !S(p + vec2(0,-2)) ? 1 : !S(p + vec2(0,-3)) ? 2 : 9;
    if (top < 3 && (top == 0 || hsh(vec2(wp.x, 3)) < 0.8)) { float k = top == 0 ? 0.75 : top == 1 ? 0.5 : 0.22; col = mix(col, uRim[m], k); h = 0.85 - float(top) * 0.15; }
    else if (oL || oR || oD) { col *= 0.4; h = 0.05; }
    else if (!S(p + vec2(-2,0)) || !S(p + vec2(2,0)) || !S(p + vec2(0,2))) { col = mix(col, uRim[m], 0.28); h = 0.8; }
    if (m == ${M.HEART} && e > 0.0) e *= 0.35 + uPulse * 0.9;
    if (m == ${M.FLESH} && e > 0.0) e *= 0.2 + uPulse * 0.9; // the veins in a cut wall throb with it
    bool open = !(sU && sD && sL && sR && sU2 && sD2 && sL2 && sR2);
    if (e > 0.0 && m != ${M.HEART} && m != ${M.FUNGUS} && !open) e = m == ${M.CRYST} ? e * 0.3 : 0.0; // buried ore keeps its glint to itself
    if (m == ${M.HEART}) col *= 0.85 + uPulse * 0.25;
    // cracks: a grain that has taken hits goes dark and pitted before it breaks
    if (st > 0) { float k = hsh(vec2(wp >> 1) + 7.0); col *= 1.0 - 0.1 * float(st); if (k < 0.14 * float(st)) { col *= 0.25; h = 0.0; e = 0.0; } }
    fragColor = enc(col, h, e); return;
  }
  // open space near rock: darker close to it, the wall sits back in the shade
  float fx = float(l.x) + 0.5, fy = float(l.y) + 0.5;
  float dl = sL ? fx : sL2 ? fx + 4.0 : 99.0, dr = sR ? 4.0 - fx : sR2 ? 8.0 - fx : 99.0, du = sU ? fy : sU2 ? fy + 4.0 : 99.0, dd = sD ? 4.0 - fy : sD2 ? 8.0 - fy : 99.0;
  float dm = sol(c.r) ? 0.0 : min(min(dl, dr), min(du, dd));
  fragColor = wall(c.g, wp, clamp(dm / 6.0, 0.0, 1.0));
  // water: a bright line where the surface is, a blue wash under it
  if (c.r == ${M.WATER}) {
    bool surface = U.r != ${M.WATER} && !sU;
    float wave = surface ? floor(sin(uTime*2.6 + float(wp.x)*0.35) * 0.9 + 0.5) : -1.0;
    if (float(l.y) >= wave) {
      bool isTop = surface && float(l.y) < wave + 1.0;
      vec3 wc = isTop ? uWaterTop : mix(fragColor.rgb, uWater, 0.7);
      fragColor = enc(wc, 0.3, isTop ? 0.35 : 0.0);
    }
  }
  // lava: a slow churn of orange and gold under a skin that crusts dark and cracks, bright all through (it lights itself)
  if (c.r == ${M.LAVA}) {
    bool surface = U.r != ${M.LAVA} && !sU;
    float wave = surface ? floor(sin(uTime*0.9 + float(wp.x)*0.21) * 0.9 + 0.5) : -1.0;
    if (float(l.y) >= wave) {
      vec2 q = vec2(wp) * 0.09 + vec2(uTime * 0.12, -uTime * 0.05);
      float n = hsh(floor(q)) * 0.6 + hsh(floor(q * 2.3 + 7.0)) * 0.4, f = 0.5 + 0.5 * sin(uTime * 1.7 + n * 6.283);
      vec3 lc = mix(vec3(0.85, 0.2, 0.03), vec3(1.0, 0.72, 0.22), n * 0.7 + f * 0.3);
      bool isTop = surface && float(l.y) < wave + 1.0, crust = surface && float(l.y) < wave + 3.0 && hsh(vec2(wp.x >> 2, floor(uTime * 0.4))) > 0.55;
      if (crust) lc = mix(vec3(0.16, 0.07, 0.05), lc, isTop ? 0.15 : 0.45);
      fragColor = enc(lc, 0.3, crust ? 0.25 : isTop ? 1.0 : 0.55 + 0.35 * f);
    }
  }
  // an airlock curtain: a field that holds the air in and lets a suit through
  if (c.r == ${M.DOOR}) {
    float k = fract(float(wp.x + wp.y) * 0.125 - uTime * 0.9), f = hsh(vec2(wp) + floor(uTime * 12.0));
    vec3 cc = mix(fragColor.rgb, vec3(0.25, 0.85, 1.0), 0.3 + 0.25 * step(k, 0.25));
    fragColor = enc(cc, 0.3, k < 0.12 || f > 0.985 ? 0.7 : 0.18);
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
  ivec2 lp = ivec2(floor(vL)); if (mode == 2 || mode == 6) lp.x = int(vUv.z) - 1 - lp.x;
  vec4 a = texelFetch(uAtlas, ivec2(vUv.xy) + lp, 0); if (a.a < 0.002) discard;
  if (mode >= 4) { if (((lp.x + lp.y) & 1) == 1 && a.a < 0.74) discard; float l = dot(a.rgb, vec3(0.3, 0.55, 0.15)); fragColor = vec4((0.45 + 0.9 * l) * vTint.rgb, 0.9); return; } // a ghost: every other pixel, pale and lit from inside
  fragColor = vec4(a.rgb * vTint.rgb, a.a);
}`;

const MAXSPR = 3000;

export function createView(renderer, colors) {
  const V = { vw: 480, vh: 270, scale: 4, cam: { x: 0, y: 0 }, steps: 6, amb: [0.045, 0.045, 0.06] };
  const tex = (data, w, h, filter = THREE.NearestFilter) => { const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = filter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
  const cellData = new Uint8Array(CW * CH * 4), cells = tex(cellData, CW, CH);
  const lightData = new Uint8Array(W * H * 4), lightTex = tex(lightData, W, H, THREE.LinearFilter);
  const sprPix = makeSprites(colors), atlas = tex(makeTileAtlas(), ATLAS_W, ATLAS_H), sprites = tex(sprPix, SPR_W, SPR_H);
  const rt = () => new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false });
  const rtA = rt(), rtB = rt();
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.PlaneGeometry(1, 1);
  const pass = (fs, uniforms) => { const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending }); const s = new THREE.Scene(); const m = new THREE.Mesh(quad, mat); m.frustumCulled = false; s.add(m); return { s, u: uniforms }; };
  const rim = RIM.map(c => new THREE.Vector3(...c));
  const world = pass(WORLD_FS, { uCells: { value: cells }, uAtlas: { value: atlas }, uCam: { value: new THREE.Vector2() }, uView: { value: new THREE.Vector2() }, uRig: { value: new THREE.Vector2() }, uTime: { value: 0 }, uPulse: { value: 0 }, uRim: { value: rim }, uWall: { value: new THREE.Vector3(0.36, 0.38, 0.46) }, uWater: { value: new THREE.Vector3(0.1, 0.3, 0.48) }, uWaterTop: { value: new THREE.Vector3(0.55, 0.85, 1) } });
  // a layer's own paint: its ground, the dust on it, the dark behind it, its water and the light there is with the lamps off
  let biomeKey = 'crust';
  V.setBiome = key => {
    if (key === biomeKey) return; biomeKey = key; const b = biome(key);
    atlas.image.data.set(makeTileAtlas(b.pal)); atlas.needsUpdate = true;
    rimFor(b.rim).forEach((c, m) => rim[m].set(...c));
    world.u.uWall.value.set(...b.wall); world.u.uWater.value.set(...b.water); world.u.uWaterTop.value.set(...b.waterTop); V.amb = b.amb.slice();
  };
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
  // draw: x, y top-left in world px; uv [x, y, w, h] in the sprite atlas; flip; tint [r,g,b]; ghost: half its pixels, pale, glowing
  // (written straight into the arrays: a few hundred of these a frame, and three throwaway arrays each added up to work for the garbage collector)
  const R = aRect.array, U = aUv.array, T = aTint.array;
  V.sprite = (x, y, uv, flip = false, tint = null, ghost = false) => { if (n >= MAXSPR) return; const k = n++ * 4; R[k] = Math.round(x); R[k + 1] = Math.round(y); R[k + 2] = uv[2]; R[k + 3] = uv[3]; U[k] = uv[0]; U[k + 1] = uv[1]; U[k + 2] = uv[2]; U[k + 3] = uv[3]; if (tint) { T[k] = tint[0]; T[k + 1] = tint[1]; T[k + 2] = tint[2]; } else T[k] = T[k + 1] = T[k + 2] = 1; T[k + 3] = (flip ? 2 : 0) + (ghost ? 4 : 0); };
  // a solid block of colour (particles); glow: it lights itself
  V.rect = (x, y, w, h, c, glow = false) => { if (n >= MAXSPR) return; const k = n++ * 4; R[k] = Math.round(x); R[k + 1] = Math.round(y); R[k + 2] = w; R[k + 3] = h; U[k] = 0; U[k + 1] = 0; U[k + 2] = w; U[k + 3] = h; T[k] = c[0]; T[k + 1] = c[1]; T[k + 2] = c[2]; T[k + 3] = glow ? 3 : 1; };

  // ---- grains to the GPU: only the rows that changed are sent ----
  let dirty0 = 0, dirty1 = CH - 1, first = true;
  // alpha says where a grain sits: 1 deep in rock, 2 well out in the open (every grain within two is the same), else 0 near an edge
  const mark = new Uint8Array(CW * CH); let todo = [];
  const isSol = m => m !== 0 && m !== M.WATER && m !== M.LAVA && m !== M.DOOR;
  function flag(w, i) {
    const x = i % CW, y = (i / CW) | 0, mat = w.mat, m = mat[i]; if (x < 2 || y < 2 || x >= CW - 2 || y >= CH - 2 || m === M.WATER || m === M.LAVA || m === M.DOOR) return 0;
    const s = isSol(m);
    for (let j = -2; j <= 2; j++) { const o = i + j * CW; for (let k = -2; k <= 2; k++) { const q = mat[o + k]; if (s ? !isSol(q) : q !== 0) return 0; } }
    return s ? 1 : 2;
  }
  V.syncCells = (w, list) => {
    const put = i => { const o = i * 4; cellData[o] = w.mat[i]; cellData[o + 1] = w.back[i]; cellData[o + 2] = w.stg[i]; };
    if (list) {
      for (const i of list) { put(i); const x = i % CW, y = (i / CW) | 0; for (let j = Math.max(0, y - 2); j <= Math.min(CH - 1, y + 2); j++) for (let k = Math.max(0, x - 2); k <= Math.min(CW - 1, x + 2); k++) { const q = j * CW + k; if (!mark[q]) { mark[q] = 1; todo.push(q); } } }
      for (const q of todo) { mark[q] = 0; cellData[q * 4 + 3] = flag(w, q); const y = (q / CW) | 0; if (y < dirty0) dirty0 = y; if (y > dirty1) dirty1 = y; }
      todo.length = 0;
    } else { for (let i = 0; i < CW * CH; i++) { put(i); cellData[i * 4 + 3] = flag(w, i); } dirty0 = 0; dirty1 = CH - 1; }
  };
  // a whole box of grains at once (the Rig moving)
  V.syncRect = (w, x0, y0, x1, y1) => {
    for (let y = y0; y <= y1; y++) for (let x = x0, i = y * CW + x0, o = i * 4; x <= x1; x++, i++, o += 4) { cellData[o] = w.mat[i]; cellData[o + 1] = w.back[i]; cellData[o + 2] = w.stg[i]; }
    const a = Math.max(0, x0 - 2), b = Math.min(CW - 1, x1 + 2), c = Math.max(0, y0 - 2), d = Math.min(CH - 1, y1 + 2);
    for (let y = c; y <= d; y++) for (let x = a, i = y * CW + a; x <= b; x++, i++) cellData[i * 4 + 3] = flag(w, i);
    if (c < dirty0) dirty0 = c; if (d > dirty1) dirty1 = d;
  };
  V.rig = { x: 0, y: 0 };
  function uploadCells() {
    if (dirty1 < dirty0) return;
    if (first) { cells.needsUpdate = true; first = false; renderer.initTexture(cells); }
    else {
      const gl = renderer.getContext(), P = renderer.properties.get(cells);
      if (!P.__webglTexture) { cells.needsUpdate = true; }
      else {
        renderer.state.bindTexture(gl.TEXTURE_2D, P.__webglTexture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, dirty0, CW, dirty1 - dirty0 + 1, gl.RGBA, gl.UNSIGNED_BYTE, cellData, dirty0 * CW * 4);
        renderer.state.unbindTexture();
      }
    }
    dirty0 = CH; dirty1 = -1;
  }

  // ---- the light map: one RGB value per tile, from every light in or near the view, with shadows ----
  const LR = new Float32Array(W * H), LG = new Float32Array(W * H), LB = new Float32Array(W * H);
  let lx0 = 0, ly0 = 0, lx1 = 0, ly1 = 0;
  V.lights = [];
  V.light = (x, y, r, c, i = 1, cone = null) => V.lights.push({ x: x / TILE, y: y / TILE, r, c, i, cone });
  function castLights(w) {
    const fill = w.fill, back = w.back;
    // clear last frame's area, set this frame's (view plus the longest light)
    for (let y = ly0; y < ly1; y++) { const o = y * W; LR.fill(0, o + lx0, o + lx1); LG.fill(0, o + lx0, o + lx1); LB.fill(0, o + lx0, o + lx1); }
    lx0 = Math.max(0, Math.floor(V.cam.x / TILE) - 14); ly0 = Math.max(0, Math.floor(V.cam.y / TILE) - 14);
    lx1 = Math.min(W, Math.ceil((V.cam.x + V.vw) / TILE) + 14); ly1 = Math.min(H, Math.ceil((V.cam.y + V.vh) / TILE) + 14);
    // the sky lights everything open to it
    for (let x = lx0; x < lx1; x++) for (let y = 0; y < ly1; y++) {
      const i = y * W + x, under = back[(y * 4 + 2) * CW + x * 4 + 2] !== 0;
      if (under && fill[i] >= 7) { LR[i] += 0.55; LG[i] += 0.32; LB[i] += 0.32; const j = i + W; if (y + 1 < H) { LR[j] += 0.22; LG[j] += 0.12; LB[j] += 0.13; } break; }
      if (under) break; if (y >= ly0) { LR[i] += 0.42; LG[i] += 0.24; LB[i] += 0.26; }
    }
    for (const L of V.lights) {
      const r = L.r, x0 = Math.max(lx0, Math.floor(L.x - r)), x1 = Math.min(lx1 - 1, Math.ceil(L.x + r)), y0 = Math.max(ly0, Math.floor(L.y - r)), y1 = Math.min(ly1 - 1, Math.ceil(L.y + r));
      const sx = Math.floor(L.x), sy = Math.floor(L.y);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        const dx = tx + 0.5 - L.x, dy = ty + 0.5 - L.y, d = Math.sqrt(dx * dx + dy * dy); if (d > r) continue;
        let att = 1 - d / r; att *= (0.55 + 0.45 * att) * L.i;
        if (L.cone && d > 1.2) { let a = Math.atan2(dy, dx) - L.cone[0]; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (a > L.cone[1]) att *= 0.06; else if (a > L.cone[1] * 0.65) att *= 0.45; }
        if (att < 0.01) continue;
        // walk the line toward the light; each tile in between lets through as much as it is empty
        const steps = Math.ceil(d * 1.6); let last = -1;
        for (let k = 1; k < steps && att > 0.01; k++) { const cx = Math.floor(L.x + (dx * k) / steps), cy = Math.floor(L.y + (dy * k) / steps); if (cx === tx && cy === ty) break; if (cx === sx && cy === sy) continue; const j = cy * W + cx; if (j === last) continue; last = j; const f = fill[j]; if (f) att *= f >= 15 ? 0 : 1 - f / 16; }
        if (att < 0.01) continue;
        const i = ty * W + tx; LR[i] += L.c[0] * att; LG[i] += L.c[1] * att; LB[i] += L.c[2] * att;
      }
    }
    for (let y = ly0; y < ly1; y++) for (let x = lx0; x < lx1; x++) { const i = y * W + x, o = i * 4; lightData[o] = Math.min(255, LR[i] * 127.5); lightData[o + 1] = Math.min(255, LG[i] * 127.5); lightData[o + 2] = Math.min(255, LB[i] * 127.5); lightData[o + 3] = 255; }
    lightTex.needsUpdate = true; V.lights.length = 0;
  }
  // what a tile's light is right now (for tests and for things that react to light)
  V.lightAt = (tx, ty) => tx >= 0 && ty >= 0 && tx < W && ty < H ? LR[ty * W + tx] + LG[ty * W + tx] + LB[ty * W + tx] : 0;

  // ---- size: the picture is ~270 px tall, scaled up by a whole number when the screen allows ----
  // (where the canvas lies on the page is asked once a frame: asked again for every name tag, straight after the last tag was moved, it had the browser lay the page out seven times a frame)
  let box = null; const boxOf = () => box || (box = renderer.domElement.getBoundingClientRect());
  V.resize = () => {
    box = null; const bw = renderer.domElement.width, bh = renderer.domElement.height; let s = bh / 270; if (s >= 2) s = Math.round(s);
    V.scale = s; V.vw = Math.ceil(bw / s); V.vh = Math.ceil(bh / s); V.bw = bw; V.bh = bh;
    rtA.setSize(V.vw, V.vh); rtB.setSize(V.vw, V.vh);
    blit.u.uOff.value.set((V.vw * s - bw) / 2, (V.vh * s - bh) / 2);
  };
  // screen (CSS px) to world px
  V.spritePix = sprPix; // the sprite sheet's pixels, for the screens that draw miners outside the game's picture
  V.toWorld = (cx, cy) => { const r = boxOf(), k = renderer.domElement.width / r.width; return { x: V.cam.x + ((cx - r.left) * k + blit.u.uOff.value.x) / V.scale, y: V.cam.y + ((cy - r.top) * k + blit.u.uOff.value.y) / V.scale }; };
  V.toScreen = (x, y) => { const r = boxOf(), k = renderer.domElement.width / r.width; return { x: r.left + ((x - V.cam.x) * V.scale - blit.u.uOff.value.x) / k, y: r.top + ((y - V.cam.y) * V.scale - blit.u.uOff.value.y) / k }; };

  V.render = (w, t, pulse) => {
    box = null;
    // (the canvas changes its size in pixels without the window changing: the quality level sets the pixel ratio, and Auto moves it mid-dig)
    if (V.vw !== rtA.width || V.vh !== rtA.height || renderer.domElement.width !== V.bw || renderer.domElement.height !== V.bh) V.resize();
    uploadCells();
    castLights(w);
    const cam = [Math.round(V.cam.x), Math.round(V.cam.y)];
    world.u.uCam.value.set(...cam); world.u.uView.value.set(V.vw, V.vh); world.u.uTime.value = t; world.u.uPulse.value = pulse; world.u.uRig.value.set(V.rig.x, V.rig.y);
    light.u.uCam.value.set(...cam); light.u.uView.value.set(V.vw, V.vh); light.u.uSteps.value = V.steps; light.u.uAmb.value.set(...V.amb);
    blit.u.uScale.value = V.scale; blit.u.uView.value.set(V.vw, V.vh);
    g.instanceCount = n; aRect.needsUpdate = aUv.needsUpdate = aTint.needsUpdate = true;
    const ac = renderer.autoClear; renderer.autoClear = false;
    renderer.setRenderTarget(rtA); renderer.render(world.s, quadCam); if (n) renderer.render(sprScene, quadCam);
    renderer.setRenderTarget(rtB); renderer.render(light.s, quadCam);
    renderer.setRenderTarget(null); renderer.render(blit.s, quadCam);
    renderer.autoClear = ac; n = 0;
  };
  // a frame nobody will see: drop what was queued for the picture
  V.skip = () => { n = 0; V.lights.length = 0; box = null; };
  V.resize();
  return V;
}
