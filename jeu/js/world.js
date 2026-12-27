// The world: sky, sun, city, ground, level crossings, terminus. Everything static around the trains.
// Scenery = instanced kits from world.glb, all drawn with ONE material that reads a 20-layer texture array.
import * as THREE from 'three';

const DIR = 'assets/world/';
const SUN = new THREE.Vector3(0.5207, 0.515, 0.6810).normalize();      // towards the sun: behind the runner, to the right
const SUN_COLOR = new THREE.Color(1.0, 0.775, 0.53), SUN_POWER = 9.6;
const HAZE = new THREE.Color(0.60, 0.685, 0.80);
const GROUND_Y = -0.34;                                                 // land beside the ballast; street and rail top are y=0
const LAYERS = 'brick buff concrete oldplaster plaster board stonewall corrugated metal roofing planks ashlar paving asphalt gravel grass dirt tiles windows doors dark white redA redB amber green yellow black steel glass wood'.split(' ');
const L = Object.fromEntries(LAYERS.map((n, i) => [n, i]));
const TILE = { asphalt: 3, paving: 2, concrete: 4, gravel: 3, grass: 3 };

const hash = (n) => { let t = (n + 0x6d2b79f5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rng = (seed) => { let i = 0; const r = (a = 1, b) => { const v = hash(seed * 7919 + i++ * 104729); return b === undefined ? v * a : a + v * (b - a); }; r.pick = (a) => a[Math.floor(r() * a.length)]; return r; };

/* ---------- textures ---------- */
async function pixels(url, cell) {
  const b = await (await fetch(url)).blob(), im = await createImageBitmap(b), c = document.createElement('canvas');
  c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); im.close?.();
  const cols = c.width / cell, rows = c.height / cell, out = new Uint8Array(cell * cell * 4 * cols * rows);
  for (let i = 0; i < cols * rows; i++) out.set(g.getImageData((i % cols) * cell, Math.floor(i / cols) * cell, cell, cell).data, i * cell * cell * 4);
  c.width = c.height = 0; return { data: out, depth: cols * rows };
}
async function arrayTexture(url, cell, srgb, aniso) {
  const { data, depth } = await pixels(url, cell), t = new THREE.DataArrayTexture(data, cell, cell, depth);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
const texture = async (url, { srgb = true, repeat = false, aniso = 1, flip = false, mips = true } = {}) => {
  const t = await new THREE.TextureLoader().loadAsync(url); t.flipY = flip; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (!mips) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } return t;
};

/* ---------- materials ---------- */
const glv = (c) => `vec3(${c.map((x) => x.toFixed(3)).join(',')})`;
// flat colours of layers 20.. : dark white redA redB amber green yellow black steel glass wood
const PAL = [[0.045, 0.047, 0.05], [0.62, 0.61, 0.57], [0.25, 0.01, 0.01], [0.25, 0.01, 0.01], [0.3, 0.12, 0.01], [0.02, 0.2, 0.07], [0.62, 0.42, 0.05], [0.018, 0.018, 0.02], [0.42, 0.43, 0.43], [0.55, 0.64, 0.68], [0.105, 0.085, 0.065]];
const ROUGH = [0.55, 0.7, 0.3, 0.3, 0.3, 0.3, 0.7, 0.6, 0.42, 0.12, 0.9];
const VARY = `varying vec2 vUvM; varying vec4 vDat; varying vec3 vWp; varying vec3 vTint;`;
function cityMaterial(U, ground) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aData;${VARY}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wq = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq;
        #endif
        vWp = (modelMatrix * wq).xyz; vUvM = uv; vDat = aData;
        #ifdef USE_INSTANCING_COLOR
          vTint = instanceColor;
        #else
          vTint = vec3(1.);
        #endif`).replace('#include <color_vertex>', '');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray uAlb, uNor; uniform sampler2D uNoise; uniform vec4 uTime;${VARY}
      const vec3 PAL[11] = vec3[11](${PAL.map(glv).join(',')}); const float RGH[11] = float[11](${ROUGH.map((x) => x.toFixed(2)).join(',')});
      vec3 cityN; float cityR, glassy;
      vec3 bump(vec3 N, vec3 P, vec2 uv, vec3 n){ vec3 q0=dFdx(P),q1=dFdy(P); vec2 s0=dFdx(uv),s1=dFdy(uv); vec3 a=cross(q1,N),b=cross(N,q0); vec3 T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y; float d=max(dot(T,T),dot(B,B)); float k=d==0.?0.:inversesqrt(d); return normalize(T*(n.x*k)+B*(n.y*k)+N*n.z); }`)
      .replace('#include <map_fragment>', `
        int Li = int(vDat.w * 255. / 8. + .5); vec2 np = vWp.xz + vWp.y * vec2(.37, .61);
        vec3 nA = texture2D(uNoise, np * .021).rgb, nB = texture2D(uNoise, np * .17).rgb; float ao = vDat.x, met = 0., keep = 1.; glassy = 0.;
        ${ground ? `
        vec2 gu = vWp.xz / 3.; vec4 gv = texture(uAlb, vec3(gu, 14.)); vec3 gg = texture(uAlb, vec3(gu * 1.07 + .3, 15.)).rgb, gd = texture(uAlb, vec3(gu * .93 + .6, 16.)).rgb;
        float ax = abs(vWp.x), gm = smoothstep(.46, .60, nA.r * .55 + nB.g * .30 + nB.b * .15 + .10 * smoothstep(8., 16., ax) + (.42 - gv.g) * .35) * smoothstep(6.3, 8.6, ax + nB.r * 2.);
        float dm = smoothstep(.45, .62, nA.g) * .75;
        gg *= vec3(.66, .74, .60) * (.75 + .5 * nB.g); vec3 alb0 = mix(gv.rgb * vec3(.86,.84,.82), gd * vec3(.80,.80,.82), dm); vec3 alb = mix(alb0, gg, gm); vec3 nn = texture(uNor, vec3(gu, 14.)).rgb; alb *= .72 + .5 * nA.b;
        alb = mix(alb, alb * vec3(.62,.50,.42), smoothstep(8.2, 6.2, ax) * .55); vUvN = gu;` : `
        vUvN = vUvM; bool flatc = Li > 19; bool paint = (Li == 21 || Li == 26) && vDat.y > .5;
        if (paint) vUvN = vWp.xz / 3.;
        float lay = flatc ? 13. : float(Li);
        vec3 alb = texture(uAlb, vec3(vUvN, lay)).rgb, nn = texture(uNor, vec3(vUvN, lay)).rgb;
        if (Li == 13 || paint) { // asphalt: old repairs, polished wheel paths, dust at the edges
          float rep = smoothstep(.60, .615, nA.g); alb *= mix(.92 + .55 * nA.r, .74, rep * .8) ; alb += (nB.b - .5) * .03; nn.b -= .12 * nA.b; }
        else if (Li != 18) alb *= (.80 + .42 * nA.r) * (.88 + .24 * nB.g);
        if (flatc) { int k = Li - 20; vec3 c = PAL[k]; float w = paint ? smoothstep(.70, .52, nB.r * .55 + nB.b * .30 + nA.g * .25 - .02) : 1.;
          alb = mix(alb, c * (.86 + .28 * nB.g), w); if (!paint) nn = vec3(.5, .5, RGH[k]); else nn.b = .75; met = k == 8 ? .25 : 0.; glassy = k == 9 ? 1. : 0.; }
        if (Li == 18) { glassy = smoothstep(.30, .16, nn.b); }
        if (Li == 7) met = .25;
        if (!paint) alb *= mix(vec3(1.), vTint, vDat.y);
        float dirt = vDat.z * clamp(nB.r * 1.1 + nA.b * .7 - .25, 0., 1.); alb = mix(alb, alb * vec3(.40, .36, .31), clamp(dirt, 0., .85));
        if (Li == 15) alb *= vec3(.95, .98, .9);`}
        diffuseColor.rgb = alb; cityN = vec3(nn.x * 2. - 1., 1. - nn.y * 2., 0.); cityN.xy *= ${ground ? '1.2' : '1.15'}; cityN.z = sqrt(max(.1, 1. - dot(cityN.xy, cityN.xy))); cityR = nn.b;`)
      .replace('void main() {', 'vec2 vUvN;\nvoid main() {')
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cityR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = met;')
      .replace('#include <normal_fragment_maps>', 'normal = bump(normal, -vViewPosition, vUvN, cityN);')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.specularColor = mix(material.specularColor, vec3(.26, .29, .32), glassy);`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= mix(ao, 1., glassy * .7); reflectedLight.directDiffuse *= .55 + .45 * ao;`)
      .replace('#include <emissivemap_fragment>', ground ? '' : `
        if (Li == 22) totalEmissiveRadiance += vec3(5., .25, .12) * uTime.y; if (Li == 23) totalEmissiveRadiance += vec3(5., .25, .12) * uTime.z;
        if (Li == 25) totalEmissiveRadiance += vec3(.15, 3., 1.2); if (Li == 24) totalEmissiveRadiance += vec3(3., 1.4, .1); if (Li == 29) totalEmissiveRadiance += vec3(.17, .21, .25);`);
  };
  m.customProgramCacheKey = () => 'city' + !!ground; return m;
}
function leafMaterial(U, map, alphaMap) {
  const m = new THREE.MeshStandardMaterial({ map, alphaMap, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75, metalness: 0 });
  const wind = `float ph = instanceMatrix[3].x + instanceMatrix[3].z; transformed.xz += vec2(sin(uTime.x * 1.7 + ph + position.y * .8), cos(uTime.x * 1.3 + ph + position.x)) * .012 * max(0., position.y);`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aData; uniform vec4 uTime; varying vec2 vLeaf;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvLeaf = aData.xy; ${wind}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLeaf; uniform vec3 uSunV;')
      .replace('#include <map_fragment>', `#include <map_fragment>\ndiffuseColor.rgb *= mix(vec3(.60, .68, .60), vec3(.70, .70, .54), vLeaf.y);`)
      .replace('#include <alphamap_fragment>', `vec2 tx = vMapUv * 1024.; float lod = .5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx))) + 1e-5); diffuseColor.a = texture2D(alphaMap, vAlphaMapUv).g * (1. + max(0., lod) * .10); vec3 fN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); diffuseColor.a *= smoothstep(.12, .42, abs(dot(fN, normalize(vViewPosition))));`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= vLeaf.x; reflectedLight.directDiffuse *= .35 + .65 * vLeaf.x; reflectedLight.indirectSpecular *= .35 * vLeaf.x; reflectedLight.directSpecular *= .5 * vLeaf.x;
        reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.62, .74, .22) * (.35 + .65 * vLeaf.x) * (.6 + .65 * max(0., -dot(normal, uSunV)));`);
  };
  return m;
}

/* ---------- small mesh builder for the crossings (same vertex layout as world.glb) ---------- */
class Build {
  p = []; n = []; u = []; d = [];
  quad(a, b, c, e, lay, { tint = 0, dirt = 0, ao = 1, uv } = {}) {
    const A = new THREE.Vector3(...a), U = new THREE.Vector3(...b).sub(A), W = new THREE.Vector3(...c).sub(A), N = U.clone().cross(W).normalize(), z = TILE[lay] || 2;
    const f = (v) => Math.abs(N.y) > 0.5 ? [v[0] / z, v[2] / z] : [(v[0] + v[2]) / z, -v[1] / z];
    [a, b, c, a, c, e].forEach((v) => { this.p.push(...v); this.n.push(N.x, N.y, N.z); this.u.push(...f(v)); this.d.push(ao, tint, dirt, L[lay] * 8 / 255); });
  }
  // horizontal rectangle, facing up (z grows towards the camera)
  flat(x0, x1, z0, z1, y, lay, o) { this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], lay, o); }
  // raised slab with the four sides
  slab(x0, x1, z0, z1, y0, y1, lay, side, o) {
    this.flat(x0, x1, z0, z1, y1, lay, o);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], side, { dirt: 0.4 }); this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], side, { dirt: 0.4 });
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], side, { dirt: 0.4 }); this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], side, { dirt: 0.4 });
  }
  line(x0, z0, x1, z1, w, y, lay) { const dx = x1 - x0, dz = z1 - z0, k = w / 2 / Math.hypot(dx, dz), a = -dz * k, b = dx * k; this.quad([x0 + a, y, z0 + b], [x1 + a, y, z1 + b], [x1 - a, y, z1 - b], [x0 - a, y, z0 - b], lay, { tint: 1 }); }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('aData', f(this.d, 4)); return g;
  }
}
const REACH = 105;                                                      // the side street is built up to this |x|
function crossingGeometry(c) {
  const b = new Build(), z0 = -(c.s + c.len), z1 = -c.s, T = 6.2, y = 0;
  const roads = [...c.roads].sort((a, q) => a.s - q.s), groups = [];
  for (const r of roads) { const g = groups[groups.length - 1]; if (g && r.s - g[g.length - 1].s < 3.4 + 0.9) g.push(r); else groups.push([r]); }
  let s = c.s;
  const pave = (a, e) => { // sidewalk outside the tracks, concrete crossing panels between the rails
    if (e - a < 0.05) return;
    for (const q of [-1, 1]) { const x0 = q < 0 ? -REACH : T, x1 = q < 0 ? -T : REACH; b.slab(x0, x1, -e, -a, GROUND_Y - 0.1, y + 0.13, 'paving', 'concrete'); }
    b.slab(-T, T, -e, -a, GROUND_Y - 0.1, y, 'asphalt', 'concrete', { dirt: 0.15 });
  };
  for (const g of groups) {
    const a = g[0].s - 1.7, e = g[g.length - 1].s + 1.7; pave(s, a); b.slab(-REACH, REACH, -e, -a, GROUND_Y - 0.1, y, 'asphalt', 'concrete'); s = e;
    // kerbs
    for (const q of [-1, 1]) for (const [k, d] of [[a, -1], [e, 1]]) b.slab(q < 0 ? -REACH : T, q < 0 ? -T : REACH, -(k + (d > 0 ? 0.16 : 0)), -(k - (d < 0 ? 0.16 : 0)), y, y + 0.135, 'concrete', 'concrete');
    // edge lines, centre lines, stop lines, zebra
    const M = 0.006;
    for (const q of [-1, 1]) {
      for (const k of [a + 0.22, e - 0.22]) b.line(q * 14.6, -k, q * REACH, -k, 0.1, M, 'white');
      g.forEach((r, i) => {
        const n = g[i + 1]; if (n) { const m = (r.s + n.s) / 2; if (n.dir !== r.dir) { for (const o of [-0.11, 0.11]) b.line(q * 14.6, -m + o, q * REACH, -m + o, 0.1, M, 'white'); } else for (let x = 15; x < REACH; x += 6) b.line(q * x, -m, q * (x + 3), -m, 0.11, M, 'white'); }
        if (r.dir === -q) { b.line(q * 14.1, -(r.s - 1.62), q * 14.1, -(r.s + 1.62), 0.42, M, 'white'); b.line(q * 8.3, -(r.s - 1.62), q * 8.3, -(r.s + 1.62), 0.42, M, 'white'); }
      });
      for (let k = a + 0.5; k < e - 0.3; k += 1.0) b.line(q * 9.6, -k, q * 13.0, -k, 0.5, M, 'white');
    }
    // yellow box hatching over the tracks
    const A = a + 0.15, E = e - 0.15, w = E - A, st = 2.6, X = 5.9;
    for (const [p, q, u, v] of [[-X, A, X, A], [-X, E, X, E], [-X, A, -X, E], [X, A, X, E]]) b.line(p, -q, u, -v, 0.13, M, 'yellow');
    for (let k = -X - w; k < X; k += st) for (const m of [1, -1]) { const x0 = Math.max(k, -X), x1 = Math.min(k + w, X); if (x1 - x0 > 0.4) { const f = (x) => m > 0 ? A + (x - k) : E - (x - k); b.line(x0, -f(x0), x1, -f(x1), 0.1, M, 'yellow'); } }
  }
  pave(s, c.s + c.len);
  // flush rails with their flange grooves
  for (const x of [-3.6, 0, 3.6]) {
    for (const q of [-1, 1]) { const r = x + q * 0.7525; b.flat(r - 0.036, r + 0.036, z0, z1, y + 0.009, 'steel', { dirt: 0.9 }); b.flat(r - q * 0.036 - (q > 0 ? 0.07 : 0), r - q * 0.036 + (q > 0 ? 0 : 0.07), z0, z1, y + 0.008, 'black'); }
    // concrete crossing panels, 1.8 m long, between and beside the rails; a few were replaced
    const n = Math.round((z1 - z0) / 1.8), h = (z1 - z0) / n;
    for (let i = 0; i < n; i++) for (const [p, w] of [[0, 0.655], [-1.13, 0.3], [1.13, 0.3]]) { const v = hash(i * 31 + Math.round((x + p) * 100)); b.flat(x + p - w, x + p + w, z0 + i * h + 0.012, z0 + (i + 1) * h - 0.012, y + 0.004, v > 0.93 ? 'asphalt' : 'concrete', { dirt: 0.6 + v * 0.4, ao: 0.75 + 0.2 * v }); }
    b.flat(x - 1.45, x + 1.45, z0, z1, y + 0.0025, 'black');
  }
  return b.geometry();
}

/* ---------- placement ---------- */
const TINT = { // wall paints and metal paints
  wall: ['#e9dcc3', '#dcc6a0', '#e6e0d4', '#d8a98a', '#c9cfca', '#e3c9b0', '#cdbfae', '#b9c4c8'], metal: ['#5d6b66', '#3f5a50', '#6a6f73', '#7b6a55', '#46566a', '#8a8f8c'], shed: ['#9fb0b5', '#c4b79c', '#8fa08c', '#b5b9ba', '#a5745c'], skip: ['#b98a2b', '#3f6a86', '#8c4a34'],
};
// kind: [width along the corridor, height]
const HOUSE = { apt: [19, 18.4], haus: [17, 20.2], ware: [24, 16.1], slab: [22, 26.8], office: [22, 28.7], shed: [26, 7.8], houses: [21, 9.6], tower: [18, 61] };
const TREES = ['tree1', 'tree2', 'tree3'];
class Layout {
  constructor(seed) { this.seed = seed; this.items = []; this.decals = []; }
  put(kind, x, y, s, ry = 0, tint = null, sc = 1, sy = sc) { this.items.push({ kind, x, y, s, ry, tint, sc, sy }); }
  // decal on a wall (tilt leans it back) or on the ground (flat)
  decal(cell, x, y, s, w, h, ry, flat = false, tilt = 0) { this.decals.push({ cell, x, y, s, w, h, ry, flat, tilt }); }
  house(r, kind, side, x, y, s, ry) { const shed = kind === 'shed' || kind === 'ware' || kind === 'office'; this.put(kind, side * x, y, s, ry ?? (side < 0 ? 0 : Math.PI), r.pick(shed ? TINT.shed : TINT.wall)); }
  tree(r, x, y, s, k = r.pick(TREES)) { const c = r(0.8, 1.2), t = r(6.28); this.put(k, x, y, s, t, null, c); this.put(k + '_leaf', x, y, s, t, null, c); }
  /* line-side scenery of one side between two streets, metres a..b */
  side(a, b, side, idx) {
    const r = rng(this.seed * 31 + idx * 17 + (side > 0 ? 5 : 2)), face = side < 0 ? 0 : Math.PI, sunny = side > 0; let s = a, last = '';
    while (s < b - 6) {
      let zone; do zone = r.pick(sunny ? ['yard', 'green', 'wall', 'halt', 'green', 'yard', 'tight'] : ['yard', 'wall', 'tight', 'halt', 'wall', 'green', 'tight']); while (zone === last); last = zone;
      const n = Math.min(Math.ceil((b - s) / 12), zone === 'halt' ? 4 : 3 + Math.floor(r(3))), e = Math.min(b, s + n * 12), mid = (i) => s + 6 + i * 12, full = Math.floor((e - s) / 12);
      const row = (x, y, kinds, gap = 1.5, from = s, to = e) => { let q = from + r(0, 3); while (true) { const k = r.pick(kinds), w = HOUSE[k][0]; if (q + w > to) { const f = kinds.find((m) => q + HOUSE[m][0] <= to); if (!f) break; this.house(r, f, side, x + r(0, 1.2), y, q + HOUSE[f][0] / 2); break; } this.house(r, k, side, x + r(0, 1.5), y, q + w / 2); q += w + r(gap * 0.4, gap * 2); } };
      for (let i = 0; i < full; i++) if (zone !== 'halt') this.put('trough', side * 6.95, GROUND_Y, mid(i), face);
      if (zone === 'wall') {
        const k = r.pick(['wall_board', 'wall_stone']), h = k === 'wall_board' ? 3.0 : 3.4, x = 8.6;
        for (let i = 0; i < full; i++) {
          this.put(k, side * x, GROUND_Y, mid(i), face);
          if (r() < 0.55) this.decal(r.pick([0, 1, 2, 3]), side * (x - 0.03 - 0.0), GROUND_Y + 1.28, mid(i) + r(-2, 2), r(3.6, 5.4), r(1.7, 2.2), face, false, k === 'wall_board' ? 0.05 : 0.088);
          for (let q = 0; q < 2; q++) this.decal(10, side * (x - 0.05), GROUND_Y + h - 1.05, mid(i) + r(-5, 5), r(1.6, 4), 2.0, face, false, k === 'wall_board' ? 0.05 : 0.088);
          if (r() < 0.6) this.put('weeds_leaf', side * (x - 0.75), GROUND_Y, mid(i), r() < 0.5 ? 0 : Math.PI, null, 0.8);
          if (r() < 0.5) this.put('lamp', side * (x + 3.0), GROUND_Y + h, mid(i), side < 0 ? Math.PI : 0);
          if (r() < 0.55) this.tree(r, side * (x + r(1.5, 2.4)), GROUND_Y + h, mid(i) + r(-4, 4), 'tree3');
        }
        row(sunny ? 20 : 17, GROUND_Y + h, sunny ? ['houses', 'houses', 'ware'] : ['haus', 'apt', 'houses', 'haus', 'apt'], 1.2, s, s + full * 12);
      } else if (zone === 'tight') {
        row(sunny ? 13 : 10.6, GROUND_Y, sunny ? ['shed'] : ['ware', 'shed', 'ware'], 3);
        for (let i = 0; i < full; i++) {
          if (r() < 0.5) this.put(r.pick(['sleepers', 'rails', 'cabinet', 'skip']), side * 8.6, GROUND_Y, mid(i) + r(-4, 4), face + r(-0.1, 0.1), r.pick(TINT.skip)); this.put('grass_leaf', side * 8.2, GROUND_Y, mid(i), r(6) > 3 ? 0 : Math.PI);
          if (!sunny && r() < 0.5) this.decal(r.pick([0, 1, 2, 3]), side * 10.2, GROUND_Y + 1.1, mid(i), 4.2, 1.8, face);
        }
      } else if (zone === 'halt') {
        for (let i = 0; i < full; i++) { this.put('platform', side * 6.95, GROUND_Y, mid(i), face, '#4e6a78'); if (i % 2 === 0) this.put('shelter', side * 7.2, GROUND_Y, mid(i) + 5, face, '#4e6a78'); this.put('lamp', side * 11.2, GROUND_Y + 1, mid(i) - 5, face); }
        for (let i = 0; i < full; i++) if (r() < 0.7) this.tree(r, side * r(13, 15), GROUND_Y, mid(i) + r(-4, 4));
        row(sunny ? 21 : 17, GROUND_Y, sunny ? ['houses', 'ware', 'houses'] : ['apt', 'haus', 'office', 'slab'], 4);
      } else {
        const f = r.pick(['fence', 'fence', 'wall_brick', 'fence_wood']), fx = zone === 'green' ? 9.4 : 10.2, col = r.pick(TINT.metal);
        for (let i = 0; i < full; i++) {
          this.put(f, side * fx, GROUND_Y, mid(i), face, col); this.put('grass_leaf', side * r(8, 8.6), GROUND_Y, mid(i), r() < 0.5 ? 0 : Math.PI); if (r() < 0.7) this.put('weeds_leaf', side * (fx - 0.7), GROUND_Y, mid(i), r() < 0.5 ? 0 : Math.PI);
          if (f === 'wall_brick' && r() < 0.6) this.decal(r.pick([0, 1, 2, 3]), side * (fx - 0.17), GROUND_Y + 1.25, mid(i) + 1.5 * (r() < 0.5 ? -1 : 1), 4.6, 1.9, face);
          if (r() < 0.75) this.tree(r, side * r(fx + 2, fx + 5), GROUND_Y, mid(i) + r(-5, 5)); if (zone === 'green') { this.tree(r, side * r(fx + 5, fx + 10), GROUND_Y, mid(i) + r(-5, 5)); this.put('bush_leaf', side * (fx + 1.3), GROUND_Y, mid(i) + r(-4, 4), face, null, r(0.8, 1.3)); this.put('bush_leaf', side * (fx + 1.6), GROUND_Y, mid(i) + r(-4, 4), 0, null, r(0.8, 1.2)); }
          const t = r(); if (t < 0.22) this.put('relay', side * 8.8, GROUND_Y, mid(i) + 2, face); else if (t < 0.42) this.put('cabinet', side * 8.3, GROUND_Y, mid(i) + 2, face, col); else if (t < 0.55) this.put('sleepers', side * 8.6, GROUND_Y, mid(i) + 2, face); else if (t < 0.65) this.put('rails', side * 8.4, GROUND_Y, mid(i), face);
        }
        row(zone === 'green' ? (sunny ? 25 : 23) : (sunny ? 21 : 16.5), GROUND_Y, sunny ? ['houses', 'ware', 'houses', 'apt'] : ['apt', 'slab', 'houses', 'haus', 'office'], 5);
      }
      if (r() < 0.6) this.put('signal', side * 7.6, GROUND_Y, s + 2, 0); if (r() < 0.6) this.put('board_km', side * 7.4, GROUND_Y, s + 8, 0);
      s = e;
    }
    // second row and skyline (own random stream: the first row may still grow when the next street becomes known)
    const r2 = rng(this.seed * 37 + idx * 19 + (side > 0 ? 3 : 1));
    for (let q = a + r2(5, 15); q < b - 10; q += r2(24, 34)) { this.house(r2, r2.pick(sunny ? ['apt', 'haus', 'slab', 'office'] : ['slab', 'office', 'apt', 'slab']), side, sunny ? r2(46, 56) : r2(38, 50), GROUND_Y, q); if (r2() < 0.42) this.house(r2, 'tower', side, r2(78, 130), GROUND_Y - r2(0, 14), q + 8); }
    if (idx % 2 && side < 0 && b - a > 90) this.put('foot', 0, GROUND_Y, Math.round((a + (b - a) * r(0.45, 0.6)) / 48) * 48 + 24, 0, '#5c7568', 1, 1.32);
  }
  /* furniture and buildings of one crossing */
  street(c, idx) {
    const r = rng(this.seed * 13 + idx * 101 + 7), s0 = c.s, s1 = c.s + c.len, P = 0.13;
    const near = Math.min(...c.roads.map((q) => q.s)) - 1.7, far = Math.max(...c.roads.map((q) => q.s)) + 1.7;
    for (const q of [-1, 1]) {
      const f = q < 0 ? 0 : Math.PI;
      // far side: facades that look at the runner; near side: backs that frame the street
      for (const [s, x0, kinds] of [[s1 + 1.5, 15, ['haus', 'apt', 'haus', 'ware', 'houses', 'apt', 'office']]]) { let x = x0 + r(0, 2); while (x < REACH) { const k = r.pick(kinds), w = HOUSE[k][0]; this.house(r, k, 1, q * (x + w / 2), GROUND_Y + 0.3, s + r(0, 0.8), -Math.PI / 2); this.items[this.items.length - 1].x = q * (x + w / 2); x += w + r(0.2, 3); } }
      { let x = 34 + r(0, 6); while (x < REACH) { const k = r.pick(['haus', 'apt', 'houses', 'ware']), w = HOUSE[k][0]; this.house(r, k, 1, x + w / 2, GROUND_Y, s0 - 17, -Math.PI / 2); this.items[this.items.length - 1].x = q * (x + w / 2); x += w + r(0.5, 4); } }
      this.house(r, r.pick(['apt', 'slab', 'haus']), q, REACH + 12, GROUND_Y, (s0 + s1) / 2, f);
      // furniture kept thin and away from the sight lines
      this.put('xsign', q * 7.7, P, near - 0.9, -Math.PI / 2 * 0, null); this.put('xsign', q * 7.7, P, far + 0.9, 0);
      this.put('tlight', q * 14.4, P, far + 0.7, q < 0 ? 0 : Math.PI);
      for (let x = 17; x < 95; x += 15) { this.put('lamp', q * x, P, far + 0.8, Math.PI / 2, null); if (x > 30) this.put('lamp', q * (x + 7), P, near - 0.8, -Math.PI / 2, null); }
      for (let x = 21; x < 90; x += 8.5) if (r() < 0.8) this.tree(r, q * x, P - 0.05, far + 1.6 + Math.min(1, (s1 - far) * 0.2), r.pick(['tree1', 'tree3', 'tree1']));
      for (let x = 45; x < 90; x += 11) if (r() < 0.7) this.tree(r, q * x, P - 0.05, near - 1.8, 'tree1');
      for (let i = 0; i < 4; i++) { this.put('bollard', q * (6.7 + i * 1.6), P, s1 - 0.5); this.put('bollard', q * (6.7 + i * 1.6), P, s0 + 0.5); }
      if (s1 - far > 3) this.put('busstop', q * 27, P, far + 2.0, -Math.PI / 2);
      // wear on the road
      for (let i = 0; i < 5; i++) { const g = r.pick(c.roads); this.decal(r.pick([4, 4, 5, 6, 8, 8]), q * r(1, 30), 0.012, g.s + r(-1, 1), r(1.6, 3.6), r(1.6, 3), r.pick([0, 1.57, 3.14]), true); }
      this.decal(7, q * 17.5, 0.012, r.pick(c.roads).s + 0.7, 0.75, 0.75, 0, true);
      for (const g of c.roads) if (g.dir === -q) this.decal(9, q * 19.5, 0.013, g.s, 2.6, 1.6, q > 0 ? Math.PI / 2 : -Math.PI / 2, true);
    }
    for (let i = 0; i < 4; i++) this.decal(r.pick([4, 5, 5, 6]), r(-6, 6), 0.012, r.pick(c.roads).s + r(-1, 1), r(2, 3.4), r(2, 3.4), r.pick([0, 1.57]), true);
  }
}
/* ---------- the world ---------- */
export async function createWorld({ scene, renderer, loadGLB, quality = 'mid' }) {
  const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const [gltf, alb, nor, noise, skyT, leafC, leafA, decalT, envBuf, trackG] = await Promise.all([
    loadGLB('assets/world.glb'), arrayTexture(DIR + 'mat_a.webp', 512, true, aniso), arrayTexture(DIR + 'mat_n.webp', 256, false, 1),
    texture(DIR + 'noise.webp', { srgb: false, repeat: true }), texture(DIR + 'sky.webp', { mips: false }), texture(DIR + 'leaf_c.webp'), texture(DIR + 'leaf_a.webp', { srgb: false }),
    texture(DIR + 'decal.webp', { aniso }), fetch(DIR + 'env.bin').then((r) => r.arrayBuffer()), loadGLB('assets/track.glb').catch(() => null)]);
  const U = { uAlb: { value: alb }, uNor: { value: nor }, uNoise: { value: noise }, uTime: { value: new THREE.Vector4() }, uSunV: { value: new THREE.Vector3() } };

  /* light, sky, haze */
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const env = new THREE.DataTexture(new Uint32Array(envBuf), 256, 128, THREE.RGBFormat, THREE.UnsignedInt5999Type, THREE.EquirectangularReflectionMapping);
  env.internalFormat = 'RGB9_E5'; env.minFilter = env.magFilter = THREE.LinearFilter; env.flipY = false; env.generateMipmaps = false;
  { // the data starts at the zenith, three expects the nadir first
    const d = env.image.data, o = new Uint32Array(d.length); for (let y = 0; y < 128; y++) o.set(d.subarray((127 - y) * 256, (128 - y) * 256), y * 256); env.image.data = o; env.needsUpdate = true;
  }
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(env).texture; pm.dispose(); env.dispose(); scene.environmentIntensity = 1.15;
  scene.background = HAZE.clone(); scene.fog = new THREE.FogExp2(HAZE, 0.0035);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { map: { value: skyT }, haze: { value: HAZE } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * .99999; }',
    fragmentShader: `varying vec3 d; uniform sampler2D map; uniform vec3 haze; void main(){ vec3 v = normalize(d); float el = asin(v.y) / 1.5707963;
      vec2 uv = vec2(atan(v.z, v.x) / 6.2831853 + .5, 1. - max(el, .001)); vec3 c = textureGrad(map, uv, vec2(0.), vec2(0.)).rgb * 2.4; c = max(vec3(0.), mix(vec3(dot(c, vec3(.3, .5, .2))), c, 1.28)); c = mix(haze, c, smoothstep(-.005, .055, el)); gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  sky.frustumCulled = false; sky.renderOrder = 5; scene.add(sky);
  const sun = new THREE.DirectionalLight(SUN_COLOR, SUN_POWER); sun.castShadow = true; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; scene.add(sun, sun.target);

  /* kits -> instanced meshes */
  const city = cityMaterial(U, false), groundM = cityMaterial(U, true), leaf = leafMaterial(U, leafC, leafA), geo = {};
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return; const g = new THREE.BufferGeometry(), src = o.geometry, F = (n, k) => { const a = src.attributes[n], out = new Float32Array(a.count * k); for (let i = 0; i < a.count; i++) for (let j = 0; j < k; j++) out[i * k + j] = a.getComponent(i, j); return new THREE.BufferAttribute(out, k); };
    g.setAttribute('position', F('position', 3)); g.setAttribute('normal', F('normal', 3)); g.setAttribute('uv', F('uv', 2));
    const c = src.attributes.color, d = new Uint8Array(c.count * 4); for (let i = 0; i < c.count; i++) for (let j = 0; j < 4; j++) d[i * 4 + j] = Math.round(c.getComponent(i, j) * 255); g.setAttribute('aData', new THREE.BufferAttribute(d, 4, true));
    g.setIndex(src.index); g.applyMatrix4(o.matrixWorld); let name = o.name; if (!name || /^(Mesh|Object)/i.test(name)) name = o.parent.name; geo[name] = g;
  });
  const pools = {}, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
  const root = new THREE.Group(); root.name = 'world'; scene.add(root);
  function pool(name, geometry, material, cap, shadow) {
    const m = new THREE.InstancedMesh(geometry, material, cap); m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; m.count = 0; m.name = name;
    if (material === city) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); root.add(m); return (pools[name] = m);
  }
  for (const [n, g] of Object.entries(geo)) {
    if (/_lod/.test(n)) continue;
    const lf = n.endsWith('_leaf'), far = n.endsWith('_far'), cap = HOUSE[n] ? 40 : far ? 80 : /^tree/.test(n) ? 170 : 60;
    pool(n, g, lf ? leaf : city, cap, !far && n !== 'tower' && !['grass_leaf', 'trough', 'terrace'].includes(n));
    if (/^tree/.test(n)) { const p = pool(n + '~', geo[n.replace('_leaf', '_lod_leaf')] || g, lf ? leaf : city, cap, false); p.receiveShadow = false; }  // trees beyond the shadow map
  }
  /* tracks and masts: track.glb if present, else a plain stand-in */
  // glass lets the sun through: the trusses draw their shadows on the platforms
  const depthM = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depthM.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aData; varying float vLay;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLay = aData.w * 31.875;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLay;').replace('void main() {', 'void main() {\nif (vLay > 28.5 && vLay < 29.5) discard;'); };
  for (const n of ['hall', 'hallfront']) if (pools[n]) pools[n].customDepthMaterial = depthM;
  const strip = (o) => { const out = []; o?.updateWorldMatrix(true, true); const inv = o && new THREE.Matrix4().copy(o.matrixWorld).invert(); o?.traverse((m) => { if (m.isMesh) out.push([m.geometry.clone(), m.material, new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)]); }); return out; };
  const trackKit = {};
  function addKit(name, parts, cap, shadow) { trackKit[name] = parts.map(([g, m, mat], i) => { const p = pool(`#${name}${i}`, g, m, cap, shadow); p.userData.local = mat; return p; }); }
  const node = (n) => trackG?.scene.getObjectByName(n);
  // far tracks: flat sleepers and rails in the shared material (also the stand-in when track.glb is missing)
  { const b = new Build(); b.flat(-1.8, 1.8, -12, 0, -0.2, 'gravel', { ao: 0.75, dirt: 0.55 }); for (let i = 0; i < 20; i++) { const z = -i * 0.6 - 0.3; b.flat(-1.3, 1.3, z - 0.13, z + 0.13, -0.15, 'concrete', { dirt: 0.5 }); b.quad([-1.3, -0.22, z + 0.13], [1.3, -0.22, z + 0.13], [1.3, -0.15, z + 0.13], [-1.3, -0.15, z + 0.13], 'concrete', { dirt: 0.8 }); }
    for (const q of [-0.7525, 0.7525]) { b.flat(q - 0.034, q + 0.034, -12, 0, 0, 'steel'); for (const e of [-1, 1]) { const x = q + e * 0.034; e > 0 ? b.quad([x, -0.17, 0], [x, -0.17, -12], [x, 0, -12], [x, 0, 0], 'wood') : b.quad([x, -0.17, -12], [x, -0.17, 0], [x, 0, 0], [x, 0, -12], 'wood'); } }
    addKit('trackFar', [[b.geometry(), city, new THREE.Matrix4()]], 90, false); }
  if (node('track')) addKit('track', strip(node('track')), 12, false);
  if (node('track_lo') || node('track')) addKit('trackLo', strip(node('track_lo') || node('track')), 24, false);
  if (node('mast')) { // anything between the camera and the runner dissolves
    const parts = strip(node('mast')); for (const q of parts) { q[1] = q[1].clone(); q[1].onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif (smoothstep(6.5, 11., vViewPosition.z) <= fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(.0671, .00584))))) discard;'); }; q[1].customProgramCacheKey = () => 'mast'; }
    addKit('mast', parts, 12, true);
  }
  if (node('buffer')) addKit('buffer', strip(node('buffer')), 3, true);
  if (node('wires')) { // thin wires: dissolve near the camera, which rides at about their height
    const parts = strip(node('wires')); for (const q of parts) { q[1] = q[1].clone(); q[1].transparent = true; q[1].onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a *= smoothstep(9., 24., vViewPosition.z) * .85;'); }; }
    addKit('wires', parts, 24, false);
  }

  /* ground, decals */
  const land = new THREE.Mesh(new THREE.PlaneGeometry(440, 560).rotateX(-Math.PI / 2), groundM); land.geometry.setAttribute('aData', new THREE.BufferAttribute(new Float32Array(16).fill(1), 4)); land.position.y = GROUND_Y; land.receiveShadow = true; land.frustumCulled = false; root.add(land);
  const decalG = new THREE.PlaneGeometry(1, 1), CAP = 260, cells = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); decalG.setAttribute('aCell', cells);
  const decalM = new THREE.MeshStandardMaterial({ map: decalT, transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  decalM.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCell;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = aCell.xy + vec2(uv.x, 1. - uv.y) * aCell.zw;'); };
  const decals = new THREE.InstancedMesh(decalG, decalM, CAP); decals.frustumCulled = false; decals.receiveShadow = true; decals.renderOrder = 1; root.add(decals);
  const cellRect = (c) => c < 4 ? [(c % 2) * 0.5, Math.floor(c / 2) * 0.25, 0.5, 0.25] : [((c - 4) % 4) * 0.25, 0.5 + Math.floor((c - 4) / 4) * 0.25, 0.25, 0.25];

  /* course -> scenery */
  let key = '', course = [], gaps = [], built = -1e9, streets = [], known = [], knownSeed = null;
  const cache = new Map();
  function plan(game) {
    const seed = (Number(game?.seed) || 7) % 9973, list = game?.crossings || [];
    if (seed !== knownSeed) { known = []; knownSeed = seed; }
    for (const c of list) if (!known.length || c.s > known[known.length - 1].s + 1) known.push(c);  // the game forgets streets that lie behind
    const cs = known, fin = isFinite(game?.finish) ? game.finish : Infinity;
    const k = [seed, fin, cs.length, cs[0]?.s, cs[cs.length - 1]?.s].join(); if (k === key) return; key = k; built = -1e9; course = []; gaps = [];
    const hallS = fin - 48; let a = -190;
    const block = (from, to, i) => {
      const id = [seed, from, to, i].join(); let l = cache.get(id);
      if (!l) { l = new Layout(seed); const lo = i ? from + 1.5 : from, hi = to; l.side(lo, hi, -1, i); l.side(lo, hi, 1, i); cache.set(id, l); } l.from = from; l.to = to; course.push(l);
    };
    let i = 0; const M = 11;                                             // nothing tall in the last metres before a street
    for (const c of cs) { if (c.s > hallS) break; block(a, c.s - M, i); const id = 'x' + [seed, c.s, i].join(); let l = cache.get(id); if (!l) { l = new Layout(seed); l.street(c, i); cache.set(id, l); } l.from = c.s - 20; l.to = c.s + c.len + 20; course.push(l); gaps.push([c.s, c.s + c.len]); a = c.s + c.len + 16; i++; }
    block(a, Math.min(hallS - 2, a + 700), i);
    if (isFinite(fin)) { const l = new Layout(seed), T = '#46635c'; for (let j = 0; j < 8; j++) l.put('hall', 0, 0, hallS + j * 10, 0, T); l.put('hallfront', 0, 0, hallS, 0, T); l.put('hallend', 0, 0, hallS + 80, 0, T); { const r = rng(seed + 77); // the town around the terminus
        for (const q of [-1, 1]) { for (let u = hallS - 6; u < fin + 90;) { const k = r.pick(q > 0 ? ['haus', 'ware', 'houses', 'apt'] : ['haus', 'apt', 'ware', 'office']), w = HOUSE[k][0]; l.house(r, k, q, q > 0 ? 31 : 28, GROUND_Y, u + w / 2); u += w + r(1, 5); }
          for (let u = hallS - 20; u < fin + 120; u += 27) { l.house(r, r.pick(['slab', 'office', 'apt', 'tower']), q, r(58, 95), GROUND_Y, u); if (r() < 0.6) l.tree(r, q * 24, GROUND_Y, u); }
          for (let u = -2; u < 3; u++) l.house(r, r.pick(['slab', 'office', 'haus', 'tower']), 1, q * (14 + Math.abs(u) * 26) * 1, GROUND_Y, fin + 75, -Math.PI / 2); } }
      l.from = hallS; l.to = fin + 60; course.push(l); gaps.push([fin + 27, 1e9]); }
    // rails: straight pieces between the streets, tiles slightly stretched so that they end exactly at the kerb
    rails.length = 0; let s = -192; for (const [g0, g1] of [...gaps, [Math.min(s + 6000, isFinite(fin) ? fin + 27 : 1e9), 1e9]]) { const n = Math.max(1, Math.round((g0 - s) / 12)), d = (g0 - s) / n; if (g0 > s) for (let j = 0; j < Math.min(n, 500); j++) rails.push([s + j * d, d / 12]); s = g1; if (s > 1e8) break; }
    // one mesh per street, kept from plan to plan
    const want = new Map(cs.filter((c) => c.s <= hallS).slice(-8).map((c) => [[seed, c.s, c.len, c.roads.map((q) => [q.s, q.dir])].join(), c]));
    streets = streets.filter((m) => { if (want.delete(m.name)) return true; root.remove(m); m.geometry.dispose(); return false; });
    for (const [id, c] of want) { const m = new THREE.Mesh(crossingGeometry(c), city); m.name = id; m.receiveShadow = true; m.userData = { from: c.s, to: c.s + c.len }; m.visible = false; root.add(m); streets.push(m); }
    finish = fin; if (cache.size > 60) for (const kk of [...cache.keys()].slice(0, 20)) cache.delete(kk);
  }
  const rails = []; let finish = Infinity, range = 280, nearR = 92, hiTrack = -99, loTrack = 30;
  const setTo = (p, x, y, s, ry, sx, sy, tint) => { if (p.count >= p.instanceMatrix.count) return; Q.setFromAxisAngle(Y, ry); M4.compose(V.set(x, y, -s), Q, S.set(sx, sy, sx)); p.setMatrixAt(p.count, M4); if (tint !== undefined && p.instanceColor) p.instanceColor.setXYZ(p.count, ...(tint ? C.set(tint).toArray() : [1, 1, 1])); p.count++; };
  function fill(camS) { // refresh all instances for the stretch in view
    built = camS; const back = camS < 30 ? 80 : 28, a = camS - back, b = camS + range; for (const p of Object.values(pools)) p.count = 0; decals.count = 0;
    for (const l of course) {
      if (l.to < a - 30 || l.from > b) continue;
      for (const o of l.items) {
        const d = o.s - camS, big = HOUSE[o.kind]; if (o.s < a - (big ? 14 : 0) || o.s > b) continue; if (!big && d > 150 && !/^(tree|hall|foot|wall|fence|platform)/.test(o.kind)) continue; if (/_leaf$/.test(o.kind) && !/^tree/.test(o.kind) && (d > 70 || range < 230)) continue;
        let k = o.kind; if (big && k !== 'tower' && (d > nearR || d < -24 || Math.abs(o.x) > 44)) k += '_far'; else if (/^tree/.test(k) && (d > 80 || d < -20 || Math.abs(o.x) > 40)) k += '~';
        if (pools[k]) setTo(pools[k], o.x, o.y, o.s, o.ry, o.sc, o.sy, o.tint);
      }
      for (const o of l.decals) if (o.s > camS - 26 && o.s < camS + 100 && decals.count < CAP) {
        Q.setFromAxisAngle(Y, o.flat ? o.ry : o.ry + Math.PI / 2); if (o.flat) Q.multiply(new THREE.Quaternion().setFromAxisAngle(V.set(1, 0, 0), -Math.PI / 2)); else if (o.tilt) Q.multiply(new THREE.Quaternion().setFromAxisAngle(V.set(1, 0, 0), -o.tilt));
        M4.compose(V.set(o.x + (o.flat ? 0 : -Math.sign(o.x) * 0.02), o.y, -o.s), Q, S.set(o.w, o.h, 1)); decals.setMatrixAt(decals.count, M4); cells.setXYZW(decals.count++, ...cellRect(o.cell));
      }
    }
    // horizon: a hazy row of blocks that always stays at the end of the view
    const r = rng(3); for (let x = -190; x < 190; x += 24) if (Math.abs(x) > 20) { const k = r.pick(['slab_far', 'office_far', 'apt_far', 'tower']); setTo(pools[k], x, GROUND_Y - r(0, 6), camS + range + r(15, 60), -Math.PI / 2, 1, r(0.8, 1.15), '#c9c6bf'); }
    if (isFinite(finish) && camS > finish - range - 40) for (const k of ['slab_far', 'office_far', 'apt_far', 'tower']) void k;
    const kit = (name, x, s, sz) => { for (const p of trackKit[name] || []) { if (p.count >= p.instanceMatrix.count) continue; M4.makeScale(1, 1, sz).setPosition(x, 0, -s).multiply(p.userData.local); p.setMatrixAt(p.count++, M4); } };
    for (const [s, k] of rails) { const d = s - camS; if (d > -24 && d < 210) for (const x of [-3.6, 0, 3.6]) kit(d < hiTrack && trackKit.track ? 'track' : d < loTrack && trackKit.trackLo ? 'trackLo' : 'trackFar', x, s, k); }
    for (let q = Math.ceil((a - 60) / 60) * 60; q < b - 60; q += 60) { let s = q; for (const [g0, g1] of gaps) if (s > g0 - 1 && s < g1 + 1) s = s - g0 < g1 - s ? g0 - 1 : g1 + 1; if (s < finish - 78) kit('mast', 0, s, 1); }
    for (let s = Math.ceil((camS - 24) / 12) * 12; s < camS + 160; s += 12) if (s < finish - 60) kit('wires', 0, s, 1);
    if (isFinite(finish) && finish < b) for (const x of [-3.6, 0, 3.6]) kit('buffer', x, finish + 22, 1);
    for (const p of Object.values(pools)) { p.visible = p.count > 0; p.instanceMatrix.needsUpdate = true; if (p.instanceColor) p.instanceColor.needsUpdate = true; }
    decals.instanceMatrix.needsUpdate = true; cells.needsUpdate = true;
    for (const m of streets) m.visible = m.userData.to > a - 10 && m.userData.from < b;
    land.position.z = -(Math.round(camS / 12) * 12 + 170);
  }

  /* sun shadow: fixed box in light space, moved by whole texels */
  let half = 40; const R = new THREE.Matrix4().lookAt(SUN, new THREE.Vector3(), Y), Ri = R.clone().invert();
  function moveSun(camS) {
    const texel = 2 * half / sun.shadow.mapSize.x; V.set(-2, 2, -(camS + half * 0.66)).applyMatrix4(Ri); V.x = Math.round(V.x / texel) * texel; V.y = Math.round(V.y / texel) * texel; V.applyMatrix4(R);
    sun.target.position.copy(V); sun.position.copy(V).addScaledVector(SUN, 110); sun.target.updateMatrixWorld();
  }
  function setQuality(q) {
    const [size, h, rg, nr, lo, hi] = { low: [1024, 32, 200, 50, 12, -99], mid: [2048, 40, 260, 62, 14, -99], high: [2048, 44, 300, 105, 48, 14] }[q] || [2048, 40, 260, 62, 14, -99];
    loTrack = lo; hiTrack = hi;
    half = h; range = rg; nearR = nr; sun.shadow.mapSize.set(size, size); sun.shadow.map?.dispose(); sun.shadow.map = null; Object.assign(sun.shadow.camera, { left: -h, right: h, top: h, bottom: -h, near: 5, far: 210 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = size > 1500 ? 0.045 : 0.09; built = -1e9;
  }
  setQuality(quality);
  return {
    sun, setQuality,
    // a good place for the title screen: roof of the first wagon, city and sky behind
    menuSpot: { s: 8, x: 0, y: 3.8, camera: { x: 2.3, y: 4.75, z: -3.6 }, look: { x: -0.35, y: 5.0, z: -8 }, fov: { portrait: 58, landscape: 44 } },
    update(camS, dt, t, game) {
      plan(game); if (Math.abs(camS - built) > 11) fill(camS);
      sky.position.set(0, 0, -camS); moveSun(camS);
      const b = Math.sin(t * 6.6); U.uTime.value.set(t, b > 0 ? 1 : 0.03, b > 0 ? 0.03 : 1, 0); U.uSunV.value.copy(SUN);
    },
  };
}
