// The world: sky, sun, city, ground, level crossings, terminus. Everything static around the trains.
// Four cities of 2000 m, each from day to night. Scenery = instanced kits (world.glb + one city_*.glb per city),
// all drawn with ONE material that reads a 32-layer texture array. No light per lamp: a small light map follows the camera.
import * as THREE from 'three';
import * as Course from './course.js';
const { CITY, CITIES, cityAt } = Course;
// what the runners ride on, hence the ground: first km of a city tram, second km by city
const hourAt = Course.hourAt || ((s) => { const x = ((s % 3000) + 3000) % 3000; return x < 1200 ? x * 0.75 : x < 1350 ? 900 + (x - 1200) : x < 2700 ? 1050 + ((x - 1350) * 800) / 1350 : 1850 + (x - 2700) * 0.5; });
const stageAt = Course.stageAt || ((s, seed = 0) => { const { kind, u } = cityAt(s, seed), i = Math.max(0, Math.floor(s / 1000)); return { kind: u < 1000 ? 'tram' : kind === 'port' ? 'boat' : kind === 'medina' ? 'bus' : kind === 'neon' ? 'train' : seed % 2 ? 'train' : 'boat', i, u: s - i * 1000 }; });

const DIR = 'assets/world/';
/* ---------- the day of a city: u = metres since its gate ---------- */
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function lightAt(u) {
  const day = 1 - sm(650, 960, u) + sm(1925, 2000, u), night = sm(930, 1090, u) * (1 - sm(1840, 1935, u));
  return { day, dusk: Math.max(0, 1 - day - night), night };
}
const lampsAt = (u) => sm(790, 1040, u) * (1 - sm(1870, 1985, u));      // 0..1: share of the lamps and windows that are lit
// sun: [azimuth, elevation] in degrees, 0 = ahead, 90 = right. The power is 0 when the sun hands over to the moon.
const SKY = [
  { u: 0, sun: [143, 31], col: [1, .775, .53], pow: 9.6, env: 1.15, hemi: 0, hs: [.4, .5, .8], hg: [.3, .24, .2], haze: [.60, .685, .80], top: [.16, .33, .72], hor: [.62, .72, .86], cloud: [1.5, 1.45, 1.4], photo: 1, star: 0, fog: .0035, exp: .9 },
  { u: 650 },
  { u: 780, sun: [128, 17], col: [1, .60, .28], pow: 9.0, env: 1.0, hemi: .15, hs: [.7, .5, .5], hg: [.4, .3, .2], haze: [.80, .50, .30], top: [.15, .25, .58], hor: [1.0, .52, .20], cloud: [1.9, 1.05, .62], photo: .22, star: 0, fog: .0036, exp: .92 },
  { u: 900, sun: [118, 8], col: [1, .40, .18], pow: 5.0, env: .62, hemi: .6, hs: [.66, .46, .66], hg: [.36, .24, .24], haze: [.58, .30, .30], top: [.10, .13, .40], hor: [.95, .36, .20], cloud: [1.25, .48, .42], photo: 0, star: 0, fog: .0036, exp: 1.0 },
  { u: 985, sun: [112, 5], col: [1, .4, .3], pow: 0, env: .30, hemi: .95, hs: [.38, .38, .78], hg: [.28, .22, .28], haze: [.22, .17, .32], top: [.04, .06, .22], hor: [.40, .22, .38], cloud: [.36, .2, .32], photo: 0, star: .3, fog: .0036, exp: 1.08 },
  { u: 986, sun: [-52, 46], col: [.50, .66, 1] },
  { u: 1090, pow: .55, env: .045, hemi: .16, hs: [.30, .42, .90], hg: [.22, .2, .24], haze: [.010, .014, .032], top: [.0015, .003, .011], hor: [.016, .022, .050], cloud: [.012, .014, .028], photo: 0, star: 1, fog: .0040, exp: 1.15 },
  { u: 1840 },
  { u: 1905, sun: [-52, 46], col: [.50, .66, 1], pow: 0, env: .35, hemi: .9, hs: [.5, .5, .8], hg: [.36, .28, .28], haze: [.44, .34, .42], top: [.10, .15, .38], hor: [.90, .50, .42], cloud: [1.0, .56, .50], photo: .08, star: .1, fog: .0036, exp: 1.05 },
  { u: 1906, sun: [150, 12], col: [1, .62, .36] }, { u: 2000 },
];
{ const first = SKY[0]; SKY[SKY.length - 1] = { ...first, u: 2000 }; for (let i = 1; i < SKY.length; i++) SKY[i] = { ...SKY[i - 1], ...SKY[i] }; }
const mixv = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
function skyAt(u, out) {
  let i = 1; while (i < SKY.length - 1 && u > SKY[i].u) i++; const a = SKY[i - 1], b = SKY[i], k = sm(a.u, b.u, u);
  for (const n in a) out[n] = Array.isArray(a[n]) ? mixv(a[n], b[n], k) : a[n] + (b[n] - a[n]) * k; return out;
}
// what each city does to the light: haze by day and by night, sunlight
const MOOD = { port: { day: [1, 1, 1], night: [1, 1, 1], sun: [1, 1, 1] }, medina: { day: [1.22, 1.02, .78], night: [1.1, .98, .95], sun: [1.06, 1, .9] }, neon: { day: [.90, 1, 1.05], night: [1.5, .85, 1.35], sun: [.98, 1, 1.02] }, nord: { day: [1.12, 1.1, 1.06], night: [.9, 1.15, 1.2], sun: [.96, .98, 1.08] } };
const GROUND_Y = -0.34;                                                 // land beside the ballast; street and rail top are y=0
const LAYERS = 'brick buff concrete oldplaster plaster board stonewall corrugated metal roofing planks ashlar paving asphalt gravel grass dirt tiles windows doors shops cobble pwin mwin zellige sand curtain signs signsh siding snow hwin dark white redA redB amber green yellow black steel glass wood'.split(' ');
const L = Object.fromEntries(LAYERS.map((n, i) => [n, i]));
const DEEP = 32, FLAT = L.dark, OWN = { port: 22, medina: 23, neon: 26, nord: 29 };   // texture layers; first layer of each city's own sheet
const TILE = { asphalt: 3, paving: 2, concrete: 4, gravel: 3, grass: 3 };

const hash = (n) => { let t = (n + 0x6d2b79f5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rng = (seed) => { let i = 0; const r = (a = 1, b) => { const v = hash(seed * 7919 + i++ * 104729); return b === undefined ? v * a : a + v * (b - a); }; r.pick = (a) => a[Math.floor(r() * a.length)]; return r; };

/* ---------- textures ---------- */
async function pixels(url, cell, out, first, count) { // copies the cells of a sheet into the layers first..
  const b = await (await fetch(url)).blob(), im = await createImageBitmap(b), c = document.createElement('canvas');
  c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); im.close?.();
  const cols = c.width / cell, n = Math.min(count, cols * c.height / cell);
  for (let i = 0; i < n; i++) out.set(g.getImageData((i % cols) * cell, Math.floor(i / cols) * cell, cell, cell).data, (first + i) * cell * cell * 4);
  c.width = c.height = 0; return n;
}
async function arrayTexture(cell, srgb, aniso, sheets) {
  const data = new Uint8Array(cell * cell * 4 * DEEP); await Promise.all(sheets.map(([url, first, n]) => pixels(url, cell, data, first, n)));
  const t = new THREE.DataArrayTexture(data, cell, cell, DEEP);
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
const VARY = `varying vec2 vUvM; varying vec4 vDat; varying vec3 vWp; varying vec3 vTint; varying float vRnd;`;
/* Light map of the lamps: 128 x 256 texels of 1 m on the ground, repeating along the track; sampled by every material that asks for it */
// plus a warm glow around the runner (uRun: position, strength), stretched ahead
const GLOW = `uniform sampler2D uGlow; uniform vec4 uRun; vec3 lampAt(vec3 p){
  vec3 g = abs(p.x) > 63. ? vec3(0.) : texture2D(uGlow, vec2(p.x / 128. + .5, -p.z / 256.)).rgb; g = g * g * (5. + 2.6 * uRun.w) * smoothstep(14., 3., p.y);
  if (uRun.w > .01) { vec3 d = p - uRun.xyz; d.z *= d.z < 0. ? .42 : 1.1; float k = max(0., 1. - dot(d, d) / 81.); g += vec3(1., .74, .48) * (k * k * .95 * uRun.w); }
  return g; }`;
function lampLit(U, m) { // adds the lamps to a standard material (tracks, trams, cars...)
  if (m.userData.lampLit) return m; m.userData.lampLit = true; const before = m.onBeforeCompile, key = m.customProgramCacheKey.call(m);
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); s.uniforms.uGlow = U.uGlow; s.uniforms.uRun = U.uRun;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGp;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 gq = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        gq = instanceMatrix * gq;
      #endif
      vGp = (modelMatrix * gq).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vGp; ${GLOW}`).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse += diffuseColor.rgb * lampAt(vGp);');
  };
  m.customProgramCacheKey = () => key + 'lamp'; m.needsUpdate = true; return m;
}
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
        vWp = (modelMatrix * wq).xyz; vUvM = uv; vDat = aData; vRnd = 0.;
        #ifdef USE_INSTANCING
          vRnd = fract(sin(dot(instanceMatrix[3].xz, vec2(.129898, .78233))) * 437.585);
        #endif
        #ifdef USE_INSTANCING_COLOR
          vTint = instanceColor;
        #else
          vTint = vec3(1.);
        #endif`).replace('#include <color_vertex>', '');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray uAlb, uNor; uniform sampler2D uNoise; uniform vec4 uTime; uniform vec4 uNight, uTown; ${GLOW}${VARY}
      const vec3 PAL[11] = vec3[11](${PAL.map(glv).join(',')}); const float RGH[11] = float[11](${ROUGH.map((x) => x.toFixed(2)).join(',')});
      vec3 cityN; float cityR, glassy, fcy;
      vec3 bump(vec3 N, vec3 P, vec2 uv, vec3 n){ vec3 q0=dFdx(P),q1=dFdy(P); vec2 s0=dFdx(uv),s1=dFdy(uv); vec3 a=cross(q1,N),b=cross(N,q0); vec3 T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y; float d=max(dot(T,T),dot(B,B)); float k=d==0.?0.:inversesqrt(d); return normalize(T*(n.x*k)+B*(n.y*k)+N*n.z); }`)
      .replace('#include <map_fragment>', `
        int Li = int(vDat.w * 51. + .5); vec2 np = vWp.xz + vWp.y * vec2(.37, .61);
        vec3 nA = texture2D(uNoise, np * .021).rgb, nB = texture2D(uNoise, np * .17).rgb; float ao = vDat.x, met = 0., keep = 1.; glassy = 0.;
        ${ground ? `
        float soil = -vWp.z > uTown.x ? uTown.z : uTown.y; bool lawn = soil == 15.;
        vec2 gu = vWp.xz / 3.; vec4 gv = texture(uAlb, vec3(gu, 14.)); vec3 gg = texture(uAlb, vec3(gu * (lawn ? 1.07 : soil == 12. ? 1.5 : .72) + .3, soil)).rgb, gd = texture(uAlb, vec3(gu * .93 + .6, lawn ? 16. : soil)).rgb;
        float ax = abs(vWp.x), gm = smoothstep(.46, .60, nA.r * .55 + nB.g * .30 + nB.b * .15 + .10 * smoothstep(8., 16., ax) + (.42 - gv.g) * .35 + (lawn ? 0. : .16)) * smoothstep(6.3, 8.6, ax + nB.r * 2.);
        float dm = smoothstep(.45, .62, nA.g) * .75; if (soil == 12.) gm = max(gm, smoothstep(9.4, 9.5, ax));
        gg *= (lawn ? vec3(.66, .74, .60) : soil == 30. ? vec3(1.05) : vec3(.9)) * (.75 + .5 * nB.g); vec3 alb0 = mix(gv.rgb * vec3(.86,.84,.82), gd * vec3(.80,.80,.82), dm); vec3 alb = mix(alb0, gg, gm); vec3 nn = texture(uNor, vec3(gu, 14.)).rgb; alb *= .72 + .5 * nA.b;
        alb = mix(alb, alb * vec3(.62,.50,.42), smoothstep(8.2, 6.2, ax) * .55); vUvN = gu;` : `
        vUvN = vUvM; bool win = Li == 18 || (Li >= 20 && Li < ${FLAT} && Li != 21 && Li != 24 && Li != 25 && Li < 29) || Li == 31, sign = Li == 27 || Li == 28; bool flatc = Li >= ${FLAT}; bool paint = (Li == ${L.white} || Li == ${L.yellow}) && vDat.y > .5;
        if (paint) vUvN = vWp.xz / 3.;
        float lay = flatc ? 13. : float(Li);
        vec3 alb = texture(uAlb, vec3(vUvN, lay)).rgb, nn = texture(uNor, vec3(vUvN, lay)).rgb;
        if (Li == 13 || paint) { // asphalt: old repairs, polished wheel paths, dust at the edges
          float rep = smoothstep(.60, .615, nA.g); alb *= mix(.92 + .55 * nA.r, .74, rep * .8) ; alb += (nB.b - .5) * .03; nn.b -= .12 * nA.b; }
        else if (!win) alb *= (.80 + .42 * nA.r) * (.88 + .24 * nB.g);
        if (flatc) { int k = Li - ${FLAT}; vec3 c = PAL[k]; float w = paint ? smoothstep(.70, .52, nB.r * .55 + nB.b * .30 + nA.g * .25 - .02) : 1.;
          alb = mix(alb, c * (.86 + .28 * nB.g), w); if (!paint) nn = vec3(.5, .5, RGH[k]); else nn.b = .75; met = k == 8 ? .25 : 0.; glassy = k == 9 ? 1. : 0.; }
        if (win && !sign) { glassy = smoothstep(.30, .16, nn.b); }
        if (Li == 7) met = .25;
        if (!paint && !win) alb *= mix(vec3(1.), vTint, vDat.y);
        float dirt = vDat.z * clamp(nB.r * 1.1 + nA.b * .7 - .25, 0., 1.); alb = mix(alb, alb * vec3(.40, .36, .31), clamp(dirt, 0., .85));
        if (Li == 15) alb *= vec3(.95, .98, .9);`}
        ${ground ? '' : `if ((-vWp.z > uTown.x ? uTown.z : uTown.y) == 30. && !(-vWp.z > uTown.w && abs(vWp.x) < 18.5) && !sign && Li != ${L.steel} && Li != 30) { // snow lies on everything that looks up
          float up = (vec4(normalize(vNormal), 0.) * viewMatrix).y, low = step(vWp.y, .3), sn = smoothstep(.5, .75, up) * smoothstep(.30 + low * .22, .46 + low * .2, nA.r * .5 + nB.g * .5) * step(low * 6.4, abs(vWp.x));
          alb = mix(alb, texture(uAlb, vec3(vWp.xz * .24, 30.)).rgb, sn); }`}
        diffuseColor.rgb = alb; cityN = vec3(nn.x * 2. - 1., 1. - nn.y * 2., 0.); cityN.xy *= ${ground ? '1.2' : '1.15'}; cityN.z = sqrt(max(.1, 1. - dot(cityN.xy, cityN.xy))); cityR = nn.b;`)
      .replace('void main() {', 'vec2 vUvN;\nvoid main() {')
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cityR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = met;')
      .replace('#include <normal_fragment_maps>', 'normal = bump(normal, -vViewPosition, vUvN, cityN);')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.specularColor = mix(material.specularColor, vec3(.26, .29, .32), glassy);`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= mix(ao, 1., glassy * .7); reflectedLight.directDiffuse *= .55 + .45 * ao; reflectedLight.indirectDiffuse += diffuseColor.rgb * lampAt(vWp) * (.4 + .6 * ao);`)
      .replace('#include <emissivemap_fragment>', ground ? '' : `
        vec3 em = vec3(0.);
        if (win && uNight.x > .001) {
          vec2 h = fract(vec2(vDat.y * 7.31 + vRnd * 3.7, vDat.y * 3.17 + vRnd * 9.1)); vec2 f = fract(vUvM * 4.);
          if (sign) em = alb * alb * (.5 + 3.2 * uNight.x);
          else if (Li == 20) { float on = smoothstep(h.x * .5, h.x * .5 + .04, uNight.x); em = alb * vec3(1.5, 1.1, .72) * on * (glassy * 2.6 + .35); }
          else { float on = smoothstep(h.x, h.x + .03, uNight.x * (Li == 26 ? .55 : .62)); vec3 c = h.y < .62 ? vec3(1., .50, .15) : h.y < .86 ? vec3(1., .68, .34) : Li == 26 ? vec3(.62, .84, 1.) : vec3(1., .46, .20);
            em = c * on * glassy * (.26 + 1.3 * alb) * (1.35 - .6 * f.y) * (.7 + .7 * fract(h.x * 17.)); }
        } else if (sign) em = alb * alb * .5;
        if (Li == ${L.redA}) em += vec3(5., .25, .12) * uTime.y; if (Li == ${L.redB}) em += vec3(5., .25, .12) * uTime.z;
        if (Li == ${L.green}) em += vec3(.15, 3., 1.2); if (Li == ${L.amber}) em += vec3(3., 1.4, .1); if (Li == ${L.glass}) em += mix(vec3(.17, .21, .25), vec3(1.5, 1.1, .7), uNight.x);
        totalEmissiveRadiance += em;`);
  };
  m.customProgramCacheKey = () => 'city' + !!ground; return m;
}
function leafMaterial(U, map, alphaMap) {
  const m = new THREE.MeshStandardMaterial({ map, alphaMap, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75, metalness: 0 });
  const wind = `float ph = instanceMatrix[3].x + instanceMatrix[3].z; transformed.xz += vec2(sin(uTime.x * 1.7 + ph + position.y * .8), cos(uTime.x * 1.3 + ph + position.x)) * .012 * max(0., position.y);`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aData; uniform vec4 uTime; varying vec2 vLeaf; varying vec3 vGp;').replace('#include <project_vertex>', '#include <project_vertex>\nvGp = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvLeaf = aData.xy; ${wind}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLeaf; uniform vec3 uSunV; uniform vec4 uNight; varying vec3 vGp; ' + GLOW)
      .replace('#include <map_fragment>', `#include <map_fragment>\ndiffuseColor.rgb *= mix(vec3(.60, .68, .60), vec3(.70, .70, .54), vLeaf.y);`)
      .replace('#include <alphamap_fragment>', `vec2 tx = vMapUv * 1024.; float lod = .5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx))) + 1e-5); diffuseColor.a = texture2D(alphaMap, vAlphaMapUv).g * (1. + max(0., lod) * .10); vec3 fN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); diffuseColor.a *= smoothstep(.12, .42, abs(dot(fN, normalize(vViewPosition))));`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= vLeaf.x; reflectedLight.directDiffuse *= .35 + .65 * vLeaf.x; reflectedLight.indirectSpecular *= .35 * vLeaf.x; reflectedLight.directSpecular *= .5 * vLeaf.x;
        reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.62, .74, .22) * (.35 + .65 * vLeaf.x) * (.6 + .65 * max(0., -dot(normal, uSunV))) * uNight.y + diffuseColor.rgb * lampAt(vGp) * .8 * vLeaf.x;`);
  };
  return m;
}

function waterMaterial(U) { // dark moving water: sky reflections by day, lamp streaks by night, floes where the town is snowy
  const m = new THREE.MeshStandardMaterial({ color: 0x1c5560, roughness: 0.13, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGp;').replace('#include <project_vertex>', '#include <project_vertex>\nvGp = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vGp; uniform sampler2D uNoise; uniform vec4 uTime, uTown, uNight; float ice; ${GLOW}
      float wv(vec2 p){ return texture2D(uNoise, p * .16 + uTime.x * vec2(.017, .024)).r + texture2D(uNoise, p * .37 - uTime.x * vec2(.031, .013)).g * .6; }`)
      .replace('#include <map_fragment>', `vec4 tx = texture2D(uNoise, vGp.xz * .045 + uTime.x * .0012); ice = (-vGp.z > uTown.x ? uTown.z : uTown.y) == 30. ? smoothstep(.545, .56, tx.r * .6 + tx.g * .4) : 0.;
        diffuseColor.rgb *= .75 + .6 * tx.b; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80, .86, .90), ice);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .85, ice);')
      .replace('#include <normal_fragment_maps>', `{ float e = .3, h = wv(vGp.xz), k = (1. - ice) * mix(.20, .10, uNight.z) / (1. + vViewPosition.z * .05); vec3 wn = normalize(vec3((h - wv(vGp.xz + vec2(e, 0.))) / e * k, 1., (h - wv(vGp.xz + vec2(0., e))) / e * k)); normal = normalize((viewMatrix * vec4(wn, 0.)).xyz); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 wn = (vec4(normal, 0.) * viewMatrix).xyz; vec3 q = vGp + vec3(wn.x * 9., 0., wn.z * 12. - 4.); reflectedLight.indirectDiffuse += diffuseColor.rgb * lampAt(vGp); reflectedLight.indirectSpecular += lampAt(q) * .16 * (1. - ice); }`);
  };
  m.userData.lampLit = true; return m;
}

/* ---------- small mesh builder for the crossings (same vertex layout as world.glb) ---------- */
class Build {
  p = []; n = []; u = []; d = [];
  quad(a, b, c, e, lay, { tint = 0, dirt = 0, ao = 1, uv } = {}) {
    const A = new THREE.Vector3(...a), U = new THREE.Vector3(...b).sub(A), W = new THREE.Vector3(...c).sub(A), N = U.clone().cross(W).normalize(), z = TILE[lay] || 2;
    const f = (v) => Math.abs(N.y) > 0.5 ? [v[0] / z, v[2] / z] : [(v[0] + v[2]) / z, -v[1] / z];
    [a, b, c, a, c, e].forEach((v) => { this.p.push(...v); this.n.push(N.x, N.y, N.z); this.u.push(...f(v)); this.d.push(ao, tint, dirt, L[lay] * 5 / 255); });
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
Object.assign(HOUSE, { portrow: [21, 15.8], porthouse: [15, 19.2], crane: [16, 42], medrow: [21, 10.6], medarc: [22, 12.2], windtower: [13, 17], ntower: [19, 62], nblock: [21, 26], nslim: [13, 41], nordrow: [21, 10.4], nordhall: [22, 13], nordtown: [18, 18.8] });
// one entry per city: low/mid/high buildings, sheds along the track, skyline, trees, walls, fences, colours; no = kinds left out
const TOWN = {
  port: { low: ['portrow', 'houses', 'portrow'], mid: ['porthouse', 'portrow', 'porthouse', 'portrow', 'haus'], high: ['porthouse', 'apt', 'haus'], shed: ['portrow', 'ware', 'porthouse'], sky: 'crane', skyN: 0.4, trees: TREES, walls: ['wall_stone', 'wall_board'], fences: ['fence', 'wall_brick', 'fence_wood'], art: 1, no: [],
    wall: ['#f2c14e', '#e2725b', '#7fb7be', '#f4e3b2', '#e89aa0', '#8fbf9f', '#f0a868', '#c96f4a', '#9fb8d9', '#f7efe0'], hall: '#2f6f73' },
  medina: { low: ['medrow', 'windtower', 'medrow'], mid: ['medarc', 'medrow', 'medarc', 'windtower'], high: ['medarc', 'windtower', 'medrow'], shed: ['medrow', 'medarc'], sky: 'windtower', skyN: 0.3, trees: ['palm', 'palm', 'palm', 'tree3'], walls: ['medwall'], fences: ['medfence'], art: 0, no: ['wall_board', 'bush_leaf', 'sleepers', 'skip'],
    wall: ['#fbf3e4', '#f6ead2', '#e8c08a', '#f3d9b4', '#fdf8ee', '#d99a62', '#efcfa0'], hall: '#1d6f78' },
  neon: { low: ['nblock', 'nblock', 'nslim'], mid: ['nblock', 'nslim', 'office', 'nblock'], high: ['nslim', 'ntower', 'office', 'ntower'], shed: ['nblock', 'office'], sky: 'ntower', skyN: 0.85, trees: ['tree3'], walls: ['nwall'], fences: ['fence', 'nwall'], art: 1, no: ['grass_leaf', 'weeds_leaf', 'sleepers', 'bush_leaf', 'relay'],
    wall: ['#cfd6da', '#b7c0c8', '#e2e2df', '#aab4c4', '#c9c2cf'], hall: '#3b3f63' },
  nord: { low: ['nordrow', 'nordhall', 'nordrow'], mid: ['nordtown', 'nordrow', 'nordhall', 'nordtown'], high: ['nordtown', 'nordhall', 'nordtown'], shed: ['nordhall', 'nordrow'], sky: 'nordtown', skyN: 0.2, trees: ['fir1', 'fir2', 'fir1'], walls: ['wall_stone'], fences: ['fence_wood'], art: 0, no: ['grass_leaf', 'weeds_leaf', 'bush_leaf', 'skip'],
    wall: ['#b23a2e', '#d9992b', '#2f5d73', '#35664f', '#e8e2d2', '#8e2f28', '#3c4f7a', '#c9702f'], hall: '#7a2a24' },
};
export const NAMES = { port: 'Port-Mirabelle', medina: 'Dar Zaytoun', neon: 'Voltaville', nord: 'Skarholm' };
export const LIVERY = { // tram body colours
  port: ['#1f7a78', '#e8dcc0', '#d9603f', '#3e6fa3', '#e9a23b'], medina: ['#c8552f', '#f0e3c6', '#1c7f86', '#d99a2b', '#7d2f3b'],
  neon: ['#2b2f4a', '#8e44c9', '#12a5a8', '#e6457e', '#d9dde3'], nord: ['#8c2b24', '#2c5561', '#e6dfcf', '#c98a22', '#3d6b4c'],
};
// line-side things that do not belong to a stage
const OUT = { tram: ['trough', 'sleepers', 'rails', 'relay', 'signal', 'board_km'], bus: [], boat: [], train: [] };
class Layout {
  constructor(seed, kind = 'port', stage = 'tram') { this.kind = kind; this.stage = stage; this.seed = seed; this.D = TOWN[kind]; this.items = []; this.decals = []; }
  put(kind, x, y, s, ry = 0, tint = null, sc = 1, sy = sc) { if (this.D.no.includes(kind) || OUT[this.stage].includes(kind)) return; this.items.push({ kind, x, y, s, ry, tint, sc, sy }); }
  // decal on a wall (tilt leans it back) or on the ground (flat)
  decal(cell, x, y, s, w, h, ry, flat = false, tilt = 0) { this.decals.push({ cell, x, y, s, w, h, ry, flat, tilt }); }
  house(r, kind, side, x, y, s, ry) { const own = kind === 'shed' || kind === 'ware' || kind === 'office' ? TINT.shed : kind === 'crane' ? ['#c8553d', '#2f7f86', '#d9a441'] : this.D.wall; this.put(kind, side * x, y, s, ry ?? (side < 0 ? 0 : Math.PI), r.pick(own)); }
  tree(r, x, y, s, k) { if (!k || this.D.trees !== TREES) k = r.pick(this.D.trees); const c = r(0.8, 1.2), t = r(6.28); this.put(k, x, y, s, t, null, c); this.put(k + '_leaf', x, y, s, t, null, c); }
  /* line-side scenery of one side between two streets, metres a..b */
  side(a, b, side, idx) {
    const { low, mid: town, high, shed, walls, fences, art, sky, skyN } = this.D; if (b - a < 8) return; if (this.stage === 'boat') return this.quay(a, b, side, idx); if (this.stage === 'bus') return this.avenue(a, b, side, idx);
    const train = this.stage === 'train';
    const r = rng(this.seed * 31 + idx * 17 + (side > 0 ? 5 : 2)), face = side < 0 ? 0 : Math.PI, sunny = side > 0; let s = a, last = '';
    while (s < b - 6) {
      let zone; do zone = r.pick(train ? ['siding', 'yard', 'siding', 'tight', 'wall'] : sunny ? ['yard', 'green', 'wall', 'halt', 'green', 'yard', 'tight'] : ['yard', 'wall', 'tight', 'halt', 'wall', 'green', 'tight']); while (zone === last); last = zone;
      const n = Math.min(Math.ceil((b - s) / 12), zone === 'halt' ? 4 : 3 + Math.floor(r(3))), e = Math.min(b, s + n * 12), mid = (i) => s + 6 + i * 12, full = Math.floor((e - s) / 12);
      const row = (x, y, kinds, gap = 1.5, from = s, to = e) => { let q = from + r(0, 3); while (true) { const k = r.pick(kinds), w = HOUSE[k][0]; if (q + w > to) { const f = kinds.find((m) => q + HOUSE[m][0] <= to); if (!f) break; this.house(r, f, side, x + r(0, 1.2), y, q + HOUSE[f][0] / 2); break; } this.house(r, k, side, x + r(0, 1.5), y, q + w / 2); q += w + r(gap * 0.4, gap * 2); } };
      for (let i = 0; i < full; i++) if (zone !== 'halt') { this.put('trough', side * 6.95, GROUND_Y, mid(i), face); if ((i + (side > 0 ? 1 : 0)) % 2 === 0) this.put('lamp', side * 8.3, GROUND_Y, mid(i) - 5.6, face); }
      if (zone === 'siding') { // goods wagons waiting on a second track
        for (let i = 0; i < full; i++) {
          this.put('siding', side * 10.3, 0, mid(i)); if (r() < 0.72) this.put('boxcar', side * 10.3, 0, mid(i), 0, r.pick(['#7a4a35', '#4d5f58', '#8a7a55', '#5a6272', '#93503a']));
          this.put('fence', side * 13, GROUND_Y, mid(i), face, r.pick(TINT.metal)); if (i % 2) this.put('lamp', side * 13.6, GROUND_Y, mid(i), face); if (r() < 0.3) this.put('cabinet', side * 8.1, GROUND_Y, mid(i) + 6, face, '#6a6f73');
        }
        this.put('signal', side * 7.7, GROUND_Y, s + 3, 0); row(15.5, GROUND_Y, sunny ? low : town, 3);
      } else if (zone === 'wall') {
        const k = r.pick(walls), h = k === 'wall_board' ? 3.0 : 3.4, x = 8.6;
        for (let i = 0; i < full; i++) {
          this.put(k, side * x, GROUND_Y, mid(i), face);
          if (r() < 0.55 * art && k !== 'nwall') this.decal(r.pick([0, 1, 2, 3]), side * (x - 0.03 - 0.0), GROUND_Y + 1.28, mid(i) + r(-2, 2), r(3.6, 5.4), r(1.7, 2.2), face, false, k === 'wall_board' ? 0.05 : 0.088);
          for (let q = 0; q < 2; q++) this.decal(10, side * (x - 0.05), GROUND_Y + h - 1.05, mid(i) + r(-5, 5), r(1.6, 4), 2.0, face, false, k === 'wall_board' ? 0.05 : 0.088);
          if (r() < 0.6) this.put('weeds_leaf', side * (x - 0.75), GROUND_Y, mid(i), r() < 0.5 ? 0 : Math.PI, null, 0.8);
          if (r() < 0.5) this.put('lamp', side * (x + 3.0), GROUND_Y + h, mid(i), side < 0 ? Math.PI : 0);
          if (r() < 0.55) this.tree(r, side * (x + r(1.5, 2.4)), GROUND_Y + h, mid(i) + r(-4, 4), 'tree3');
        }
        row(sunny ? 20 : 17, GROUND_Y + h, sunny ? low : town, 1.2, s, s + full * 12);
      } else if (zone === 'tight') {
        row(sunny ? 13 : 10.6, GROUND_Y, shed, 3);
        for (let i = 0; i < full; i++) {
          if (r() < 0.5) this.put(r.pick(['sleepers', 'rails', 'cabinet', 'skip']), side * 8.6, GROUND_Y, mid(i) + r(-4, 4), face + r(-0.1, 0.1), r.pick(TINT.skip)); this.put('grass_leaf', side * 8.2, GROUND_Y, mid(i), r(6) > 3 ? 0 : Math.PI);
          if (!sunny && r() < 0.5 * art) this.decal(r.pick([0, 1, 2, 3]), side * 10.2, GROUND_Y + 1.1, mid(i), 4.2, 1.8, face);
        }
      } else if (zone === 'halt') {
        for (let i = 0; i < full; i++) { this.put('platform', side * 6.95, GROUND_Y, mid(i), face, '#4e6a78'); if (i % 2 === 0) this.put('shelter', side * 7.2, GROUND_Y, mid(i) + 5, face, '#4e6a78'); this.put('lamp', side * 11.2, GROUND_Y + 1, mid(i) - 5, face); }
        for (let i = 0; i < full; i++) if (r() < 0.7) this.tree(r, side * r(13, 15), GROUND_Y, mid(i) + r(-4, 4));
        row(sunny ? 21 : 17, GROUND_Y, sunny ? low : town, 4);
      } else {
        const f = r.pick(fences), fx = zone === 'green' ? 9.4 : 10.2, col = r.pick(TINT.metal);
        for (let i = 0; i < full; i++) {
          this.put(f, side * fx, GROUND_Y, mid(i), face, col); this.put('grass_leaf', side * r(8, 8.6), GROUND_Y, mid(i), r() < 0.5 ? 0 : Math.PI); if (r() < 0.7) this.put('weeds_leaf', side * (fx - 0.7), GROUND_Y, mid(i), r() < 0.5 ? 0 : Math.PI);
          if (f === 'wall_brick' && r() < 0.6) this.decal(r.pick([0, 1, 2, 3]), side * (fx - 0.17), GROUND_Y + 1.25, mid(i) + 1.5 * (r() < 0.5 ? -1 : 1), 4.6, 1.9, face);
          if (r() < 0.75) this.tree(r, side * r(fx + 2, fx + 5), GROUND_Y, mid(i) + r(-5, 5)); if (zone === 'green') { this.tree(r, side * r(fx + 5, fx + 10), GROUND_Y, mid(i) + r(-5, 5)); this.put('bush_leaf', side * (fx + 1.3), GROUND_Y, mid(i) + r(-4, 4), face, null, r(0.8, 1.3)); this.put('bush_leaf', side * (fx + 1.6), GROUND_Y, mid(i) + r(-4, 4), 0, null, r(0.8, 1.2)); }
          const t = r(); if (t < 0.22) this.put('relay', side * 8.8, GROUND_Y, mid(i) + 2, face); else if (t < 0.42) this.put('cabinet', side * 8.3, GROUND_Y, mid(i) + 2, face, col); else if (t < 0.55) this.put('sleepers', side * 8.6, GROUND_Y, mid(i) + 2, face); else if (t < 0.65) this.put('rails', side * 8.4, GROUND_Y, mid(i), face);
        }
        row(zone === 'green' ? (sunny ? 25 : 23) : (sunny ? 21 : 16.5), GROUND_Y, sunny ? low : town, 5);
      }
      if (r() < 0.6) this.put('signal', side * 7.6, GROUND_Y, s + 2, 0); if (r() < 0.6) this.put('board_km', side * 7.4, GROUND_Y, s + 8, 0);
      s = e;
    }
    // second row and skyline (own random stream: the first row may still grow when the next street becomes known)
    const r2 = rng(this.seed * 37 + idx * 19 + (side > 0 ? 3 : 1));
    for (let q = a + r2(5, 15); q < b - 10; q += r2(24, 34)) { this.house(r2, r2.pick(high), side, sunny ? r2(46, 56) : r2(38, 50), GROUND_Y, q); if (r2() < skyN) this.house(r2, sky, side, sky === 'crane' ? r2(62, 90) : r2(68, 125), GROUND_Y - r2(0, 14), q + 8); }
    if (idx % 2 && side < 0 && b - a > 90) this.put('foot', 0, GROUND_Y, Math.round((a + (b - a) * r(0.45, 0.6)) / 48) * 48 + 24, 0, '#5c7568', 1, 1.32);
  }
  /* a closed row of houses from a to b at distance x */
  terrace(r, side, x, a, b, kinds, gap) { let q = a + r(0, 2); while (true) { let k = r.pick(kinds); if (q + HOUSE[k][0] > b) k = kinds.find((m) => q + HOUSE[m][0] <= b); if (!k) break; this.house(r, k, side, x + r(0, 0.8), GROUND_Y + 0.3, q + HOUSE[k][0] / 2); q += HOUSE[k][0] + r(gap * 0.3, gap * 1.7); } }
  skyline(a, b, side, idx) { const r = rng(this.seed * 37 + idx * 19 + (side > 0 ? 3 : 1)), { high, sky, skyN } = this.D; for (let q = a + r(5, 15); q < b - 10; q += r(26, 36)) { this.house(r, r.pick(high), side, r(38, 50), GROUND_Y, q); if (r() < skyN) this.house(r, sky, side, sky === 'crane' ? r(62, 90) : r(68, 125), GROUND_Y, q + 8); } }
  /* canal: a street of houses on the left, the open harbour basin on the right (harbour towns only) */
  quay(a, b, side, idx) {
    const r = rng(this.seed * 41 + idx * 23 + (side > 0 ? 5 : 2)), { low, mid } = this.D, face = side < 0 ? 0 : Math.PI, open = side > 0 && (this.kind === 'port' || this.kind === 'nord'), boats = this.D.wall;
    for (let s = a + 6 + (side > 0 ? 12 : 0); s < b - 2; s += 24) { this.put('lamp', side * 9.1, 0.1, s, face); if (r() < 0.5) this.put('crates', side * 8.4, 0.1, s + r(5, 14), r(-0.2, 0.2), r.pick(TINT.skip)); }
    if (!open) {
      this.terrace(r, side, 11.6, a, b, [...mid, ...low], 1.2); this.skyline(a, b, side, idx);
      for (let s = a + 14; s < b - 6; s += 24) if (r() < 0.55) this.tree(r, side * 9.3, 0, s, 'tree3'); return;
    }
    this.basin = [a, b];
    for (let s = a + r(3, 9), i = 0; s < b - 6; s += r(8, 13), i++) { const x = r(11.6, 13); if (r() < 0.45) this.put('smack', x + 0.6, -0.3, s, r() < 0.5 ? 0 : Math.PI, r.pick(boats)); else { this.put('dinghy', x, -0.3, s, r(-0.12, 0.12), r.pick(boats)); if (r() < 0.6) this.put('dinghy', x + 2.4, -0.3, s + 0.6, r(-0.15, 0.15), r.pick(boats)); } if (i % 4 === 2) this.put('pier', 9.7, 0.1, s + 5.2, 0); }
    for (let s = a + r(6, 26); s < b - 12; s += r(74, 104)) if (this.kind === 'port') { this.put('caisson', 27, 0, s); this.put('crane', 27, 0.5, s, r() < 0.5 ? 0 : Math.PI, r.pick(['#c8553d', '#2f7f86', '#d9a441'])); } else for (let i = 0; i < 2; i++) this.put('smack', r(22, 30), -0.3, s + i * 14, r(6.28), r.pick(boats));
    if (idx % 2 === 0) { this.put('lighthouse', 43, 0, (a + b) / 2 + r(-15, 15), Math.PI, '#c23b2e'); this.items[this.items.length - 1].glow = [0, 23.8, 0, 0, 1, 0.85, 0.55, 3.2]; }
    for (let i = 0; i < 3; i++) this.put('smack', r(18, 56), -0.3, r(a + 8, b - 8), r(6.28), r.pick(boats));
    if (b - a > 90) this.boat = { x: 36, a: a + 14, b: b - 14, v: -5 };
    const r2 = rng(this.seed * 43 + idx); this.terrace(r2, side, 66, a, b, [...low, ...mid], 2); for (let s = a + 9; s < b; s += 27) this.put('lamp', 64, 0, s, Math.PI);
  }
  /* avenue: shops, trees in line, bus stops */
  avenue(a, b, side, idx) {
    const r = rng(this.seed * 47 + idx * 29 + (side > 0 ? 5 : 2)), { low, mid } = this.D, face = side < 0 ? 0 : Math.PI;
    for (let s = a + 5 + (side > 0 ? 12 : 0), i = 0; s < b - 2; s += 24, i++) {
      this.put('lamp', side * 6.5, 0.13, s, face); this.tree(r, side * 8.6, 0.05, s + 6, 'tree1'); this.tree(r, side * 8.6, 0.05, s + 18, 'tree3');
      if (i % 3 === 1 && s + 12 < b) this.put('busstop', side * 7.4, 0.13, s + 12, face); else for (let j = 0; j < 4; j++) this.put('bollard', side * 6.1, 0.13, s + 8.5 + j * 2.2);
    }
    this.terrace(r, side, 11.2, a, b, [...mid, ...low], 0.8); this.skyline(a, b, side, idx);
  }
  /* furniture and buildings of one crossing */
  street(c, idx, wet = [false, false]) { // wet: harbour basin before / after, on the right
    const { low, mid, high } = this.D, r = rng(this.seed * 13 + idx * 101 + 7), s0 = c.s, s1 = c.s + c.len, P = 0.13;
    const near = Math.min(...c.roads.map((q) => q.s)) - 1.7, far = Math.max(...c.roads.map((q) => q.s)) + 1.7;
    for (const q of [-1, 1]) {
      const f = q < 0 ? 0 : Math.PI;
      // far side: facades that look at the runner; near side: backs that frame the street
      if (q < 0 || !wet[1]) for (const [s, x0, kinds] of [[s1 + 1.5, 15, [...mid, ...low, high[0]]]]) { let x = x0 + r(0, 2); while (x < REACH) { const k = r.pick(kinds), w = HOUSE[k][0]; this.house(r, k, 1, q * (x + w / 2), GROUND_Y + 0.3, s + r(0, 0.8), -Math.PI / 2); this.items[this.items.length - 1].x = q * (x + w / 2); x += w + r(0.2, 3); } }
      if (q < 0 || !wet[0]) { let x = 34 + r(0, 6); while (x < REACH) { const k = r.pick(mid), w = HOUSE[k][0]; this.house(r, k, 1, x + w / 2, GROUND_Y, s0 - 17, -Math.PI / 2); this.items[this.items.length - 1].x = q * (x + w / 2); x += w + r(0.5, 4); } }
      this.house(r, r.pick(high), q, REACH + 12, GROUND_Y, (s0 + s1) / 2, f);
      // furniture kept thin and away from the sight lines
      this.put('xsign', q * 7.7, P, near - 0.9, -Math.PI / 2 * 0, null); this.put('xsign', q * 7.7, P, far + 0.9, 0);
      this.put('tlight', q * 14.4, P, far + 0.7, q < 0 ? 0 : Math.PI); this.items[this.items.length - 1].glow = [0, 4.5, 3.5, 5, 0.2, 0.9, 0.45, 0.8];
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
export async function createWorld({ scene, renderer, loadGLB, quality = 'mid', city: first = 'port' }) {
  const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const [gltf, alb, nor, noise, skyT, leafC, leafA, leafC2, leafA2, decalT, envBuf, trackG, stagesG] = await Promise.all([
    loadGLB('assets/world.glb'), arrayTexture(512, true, aniso, [[DIR + 'mat_a.webp', 0, 22]]), arrayTexture(256, false, 1, [[DIR + 'mat_n.webp', 0, 22]]),
    texture(DIR + 'noise.webp', { srgb: false, repeat: true }), texture(DIR + 'sky.webp', { mips: false }), texture(DIR + 'leaf_c.webp'), texture(DIR + 'leaf_a.webp', { srgb: false }), texture(DIR + 'leaf2_c.webp'), texture(DIR + 'leaf2_a.webp', { srgb: false }),
    texture(DIR + 'decal.webp', { aniso }), fetch(DIR + 'env.bin').then((r) => r.arrayBuffer()), loadGLB('assets/tramtrack.glb').catch(() => loadGLB('assets/track.glb')).catch(() => null), loadGLB(DIR + 'stages.glb')]);
  const U = { uAlb: { value: alb }, uNor: { value: nor }, uNoise: { value: noise }, uTime: { value: new THREE.Vector4() }, uSunV: { value: new THREE.Vector3() }, uNight: { value: new THREE.Vector4(0, 1, 0, 0) }, uGlow: { value: null }, uRun: { value: new THREE.Vector4(0, 0, 0, 0) }, uTown: { value: new THREE.Vector4(1e9, 15, 15, 0) } }; // uTown: s of the next gate, ground layer before and after it, s of the station roof
  renderer.initTexture(alb); renderer.initTexture(nor);
  const glowD = new Uint8Array(128 * 256 * 4), glowT = new THREE.DataTexture(glowD, 128, 256); glowT.wrapT = THREE.RepeatWrapping; glowT.magFilter = glowT.minFilter = THREE.LinearFilter; glowT.needsUpdate = true; U.uGlow.value = glowT;
  const now = skyAt(0, {}), HAZE = new THREE.Color(...now.haze), SUN = new THREE.Vector3(), SU = { map: { value: skyT }, haze: { value: HAZE }, top: { value: new THREE.Vector3() }, hor: { value: new THREE.Vector3() }, cloud: { value: new THREE.Vector3() }, k: { value: new THREE.Vector4() } };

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
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: SU,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * .99999; }',
    fragmentShader: `varying vec3 d; uniform sampler2D map; uniform vec3 haze, top, hor, cloud; uniform vec4 k; // k: photo, stars, time, city glow
      float h1(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main(){ vec3 v = normalize(d); float el = asin(v.y) / 1.5707963;
      vec2 uv = vec2(atan(v.z, v.x) / 6.2831853 + .5, 1. - max(el, .001)); vec3 t = textureGrad(map, uv, vec2(0.), vec2(0.)).rgb;
      vec3 day = t * 2.4; day = max(vec3(0.), mix(vec3(dot(day, vec3(.3, .5, .2))), day, 1.28));
      float cl = smoothstep(.55, .95, t.r / max(t.b, .001)), lum = clamp(dot(t, vec3(.33)) * 2., 0., 1.2);
      vec3 c = mix(hor, top, smoothstep(0., .62, el)); c = mix(c, cloud * (.45 + .6 * lum), cl * .75);
      if (k.y > .01) {
        vec3 q = v * 190., g = floor(q); float r = h1(g); vec3 o = fract(q) - .5; float tw = .7 + .3 * sin(k.z * (1. + 3. * r) + r * 90.);
        c += vec3(.8, .88, 1.) * step(.9925, r) * smoothstep(.42, .05, length(o)) * tw * k.y * (1. - cl) * smoothstep(.06, .3, el) * 1.5;
        vec3 mo = normalize(vec3(-.17, .30, -.93)); float a = distance(v, mo), sd = h1(floor(v * 160.));
        c += (vec3(1.5, 1.45, 1.3) * smoothstep(.024, .0215, a) * (.82 + .18 * smoothstep(.0, .02, distance(v, mo + vec3(.012, .008, 0.)))) + vec3(.16, .19, .28) * exp(-a * 9.)) * k.y; }
      c = mix(c, day, k.x); c = mix(haze, c, smoothstep(-.005, .055, el)); gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  sky.frustumCulled = false; sky.renderOrder = 5; scene.add(sky);
  const sun = new THREE.DirectionalLight(0xffffff, 9.6), hemi = new THREE.HemisphereLight(0x8899cc, 0x554433, 0); scene.add(hemi); sun.castShadow = true; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; scene.add(sun, sun.target);

  /* kits -> instanced meshes */
  const city = cityMaterial(U, false), groundM = cityMaterial(U, true), leaf = leafMaterial(U, leafC, leafA), leaf2 = leafMaterial(U, leafC2, leafA2);
  for (const m of [city, groundM, leaf, leaf2]) m.userData.lampLit = true; // they sample the lamps already
  const read = (gl) => { const geo = {}; gl.scene.updateMatrixWorld(true); gl.scene.traverse((o) => {
    if (!o.isMesh) return; const g = new THREE.BufferGeometry(), src = o.geometry, F = (n, k) => { const a = src.attributes[n], out = new Float32Array(a.count * k); for (let i = 0; i < a.count; i++) for (let j = 0; j < k; j++) out[i * k + j] = a.getComponent(i, j); return new THREE.BufferAttribute(out, k); };
    g.setAttribute('position', F('position', 3)); g.setAttribute('normal', F('normal', 3)); g.setAttribute('uv', F('uv', 2));
    const c = src.attributes.color, d = new Uint8Array(c.count * 4); for (let i = 0; i < c.count; i++) for (let j = 0; j < 4; j++) d[i * 4 + j] = Math.round(c.getComponent(i, j) * 255); g.setAttribute('aData', new THREE.BufferAttribute(d, 4, true));
    g.setIndex(src.index); g.applyMatrix4(o.matrixWorld); let name = o.name; if (!name || /^(Mesh|Object)/i.test(name)) name = o.parent.name; if (name === 'hallfront') for (let i = 1; i < d.length; i += 4) if (d[i + 2] === L.windows * 5) d[i] = 0; geo[name] = g;
  }); return geo; };
  const pools = {}, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
  const root = new THREE.Group(); root.name = 'world'; scene.add(root);
  function pool(name, geometry, material, cap, shadow) {
    const m = new THREE.InstancedMesh(geometry, material, cap); m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; m.count = 0; m.name = name;
    if (material === city) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); root.add(m); return (pools[name] = m);
  }
  function addPools(geo) {
    for (const [n, g] of Object.entries(geo)) {
      if (/_lod/.test(n)) continue;
      const lf = n.endsWith('_leaf'), far = n.endsWith('_far'), tree = /^(tree|palm|fir)/.test(n), mat = !lf ? city : /^(palm|fir)/.test(n) ? leaf2 : leaf, cap = n.startsWith('gate') ? 2 : HOUSE[n] ? 40 : far ? 80 : tree ? 170 : n === 'lamp' ? 120 : 60;
      pool(n, g, mat, cap, !far && n !== 'tower' && n !== 'crane' && !['grass_leaf', 'trough', 'terrace'].includes(n));
      if (tree) { const p = pool(n + '~', geo[n.replace('_leaf', '_lod_leaf')] || g, mat, cap, false); p.receiveShadow = false; }  // trees beyond the shadow map
    }
  }
  addPools(read(gltf)); const kits = read(stagesG), tiles = {}; for (const n of ['canal', 'avenue', 'rail3', 'rail3_lo', 'gantry']) { tiles[n] = kits[n]; delete kits[n]; } addPools(kits);
  { const g = tiles.canal, q = g.attributes.position, i = g.index.array, o = []; for (let k = 0; k < i.length; k += 3) if (![0, 1, 2].every((j) => Math.abs(q.getX(i[k + j])) < 5.05)) o.push(i[k], i[k + 1], i[k + 2]); g.setIndex(o); } // open water between the boats, quays only outside
  const water = pool('water', new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), waterMaterial(U), 60, false);
  /* cities: own kit and texture layers, loaded when needed */
  const towns = {};
  function preload(kind) {
    return (towns[kind] ||= (async () => {
      const a = OWN[kind], n = (Object.values(OWN).find((x) => x > a) || FLAT) - a, grab = async (t, name, cell) => { await pixels(`${DIR}${kind}_${name}.webp`, cell, t.image.data, a, n); };
      const [gl] = await Promise.all([loadGLB(`${DIR}city_${kind}.glb`), grab(alb, 'a', 512), grab(nor, 'n', 256)]);
      for (const t of [alb, nor]) { for (let i = 0; i < n; i++) t.addLayerUpdate(a + i); t.needsUpdate = true; }
      const geo = read(gl); await new Promise((r) => setTimeout(r, 30)); addPools(geo); built = -1e9;
    })().catch((e) => { delete towns[kind]; throw e; }));
  }
  /* tracks and masts: track.glb if present, else a plain stand-in */
  // glass lets the sun through: the trusses draw their shadows on the platforms
  const depthM = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depthM.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aData; varying float vLay;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLay = aData.w * 51.;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLay;').replace('void main() {', `void main() {\nif (vLay > ${L.glass - 0.5} && vLay < ${L.glass + 0.5}) discard;`); };
  for (const n of ['hall', 'hallfront']) if (pools[n]) pools[n].customDepthMaterial = depthM;
  const strip = (o) => { const out = []; o?.updateWorldMatrix(true, true); const inv = o && new THREE.Matrix4().copy(o.matrixWorld).invert(); o?.traverse((m) => { if (m.isMesh) out.push([m.geometry.clone(), m.material.clone(), new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)]); }); return out; };
  const trackKit = {};
  function addKit(name, parts, cap, shadow) { trackKit[name] = parts.map(([g, m, mat], i) => { if (m !== city && name !== 'wires') lampLit(U, m); const p = pool(`#${name}${i}`, g, m, cap, shadow); p.userData.local = mat; return p; }); }
  const node = (n) => trackG?.scene.getObjectByName(n);
  // far tracks: flat sleepers and rails in the shared material (also the stand-in when track.glb is missing)
  { const b = new Build(); b.flat(-1.8, 1.8, -12, 0, -0.2, 'gravel', { ao: 0.75, dirt: 0.55 }); for (let i = 0; i < 20; i++) { const z = -i * 0.6 - 0.3; b.flat(-1.3, 1.3, z - 0.13, z + 0.13, -0.15, 'concrete', { dirt: 0.5 }); b.quad([-1.3, -0.22, z + 0.13], [1.3, -0.22, z + 0.13], [1.3, -0.15, z + 0.13], [-1.3, -0.15, z + 0.13], 'concrete', { dirt: 0.8 }); }
    for (const q of [-0.7525, 0.7525]) { b.flat(q - 0.034, q + 0.034, -12, 0, 0, 'steel'); for (const e of [-1, 1]) { const x = q + e * 0.034; e > 0 ? b.quad([x, -0.17, 0], [x, -0.17, -12], [x, 0, -12], [x, 0, 0], 'wood') : b.quad([x, -0.17, -12], [x, -0.17, 0], [x, 0, 0], [x, 0, -12], 'wood'); } }
    addKit('trackFar', [[b.geometry(), city, new THREE.Matrix4()]], 90, false); }
  if (node('track')) addKit('track', strip(node('track')), 24, false);
  if (node('track_lo') || node('track')) addKit('trackLo', strip(node('track_lo') || node('track')), 72, false);
  for (const [n, k] of [['track_grass', 'grass'], ['track_grass_lo', 'grassLo']]) if (node(n)) addKit(k, strip(node(n)), 90, false);
  for (const n in tiles) addKit(n, [[tiles[n], city, new THREE.Matrix4()]], n === 'gantry' ? 8 : 30, n === 'gantry' || n === 'canal'); // full width: one instance per 12 m
  trackKit.gantry[0].instanceColor.array.fill(0.36);
  const tram = !!trackKit.grass && !!trackKit.grassLo;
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
  /* halos of lamps, traffic lights and signs: one additive mesh of billboards */
  const HAL = 170, haloG = new THREE.InstancedBufferGeometry(); { const q = new THREE.PlaneGeometry(1, 1); haloG.index = q.index; haloG.setAttribute('position', q.attributes.position); }
  const haloP = new THREE.InstancedBufferAttribute(new Float32Array(HAL * 4), 4), haloC = new THREE.InstancedBufferAttribute(new Float32Array(HAL * 3), 3); haloG.setAttribute('aP', haloP); haloG.setAttribute('aC', haloC); haloG.instanceCount = 0;
  const halo = new THREE.Mesh(haloG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { fog: { value: 0.0034 } },
    vertexShader: 'attribute vec4 aP; attribute vec3 aC; varying vec2 q; varying vec3 c; uniform float fog; void main(){ q = position.xy * 2.; vec4 m = viewMatrix * vec4(aP.xyz, 1.); float f = fog * m.z; c = aC * exp(-f * f) * smoothstep(3., 12., -m.z); m.xy += position.xy * aP.w; m.z += .4; gl_Position = projectionMatrix * m; }',
    fragmentShader: 'varying vec2 q; varying vec3 c; void main(){ float r = length(q), a = max(0., 1. - r); a = a * a * a * .5 + smoothstep(.13, .05, r); gl_FragColor = vec4(c * a, 1.); }' }));
  halo.frustumCulled = false; halo.renderOrder = 8; root.add(halo);
  const decalG = new THREE.PlaneGeometry(1, 1), CAP = 260, cells = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); decalG.setAttribute('aCell', cells);
  const decalM = new THREE.MeshStandardMaterial({ map: decalT, transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  decalM.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCell;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = aCell.xy + vec2(uv.x, 1. - uv.y) * aCell.zw;'); };
  lampLit(U, decalM);
  const decals = new THREE.InstancedMesh(decalG, decalM, CAP); decals.frustumCulled = false; decals.receiveShadow = true; decals.renderOrder = 1; root.add(decals);
  const cellRect = (c) => c < 4 ? [(c % 2) * 0.5, Math.floor(c / 2) * 0.25, 0.5, 0.25] : [((c - 4) % 4) * 0.25, 0.5 + Math.floor((c - 4) / 4) * 0.25, 0.25, 0.25];

  /* the sign of the next city */
  const signC = document.createElement('canvas'); signC.width = 1024; signC.height = 224; const signT = new THREE.CanvasTexture(signC); signT.colorSpace = THREE.SRGBColorSpace; signT.anisotropy = aniso;
  const sign = new THREE.Mesh(new THREE.BoxGeometry(13, 2.85, 0.3), new THREE.MeshStandardMaterial({ map: signT, emissiveMap: signT, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.6 })); sign.visible = false; root.add(sign);
  const INK = { port: ['#12485a', '#f6ead0', 'italic 700 118px Georgia, "Times New Roman", serif'], medina: ['#f8efdc', '#14606c', '700 122px Georgia, "Times New Roman", serif'], neon: ['#0b0c18', '#46f0ea', '800 124px "Avenir Next", "Segoe UI", Arial, sans-serif'], nord: ['#7a231c', '#f7f3ea', '700 126px "Avenir Next", "Segoe UI", Arial, sans-serif'] };
  function paintSign(k) {
    const g = signC.getContext('2d'), [bg, ink, font] = INK[k]; g.shadowBlur = 0; g.fillStyle = bg; g.fillRect(0, 0, 1024, 224); g.strokeStyle = k === 'neon' ? '#ff4fa0' : ink; g.lineWidth = 7; g.strokeRect(16, 16, 992, 192); g.lineWidth = 2; g.strokeRect(28, 28, 968, 168);
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink; if (k === 'neon') { g.shadowColor = ink; g.shadowBlur = 26; } g.fillText(NAMES[k], 512, 118, 930); signT.needsUpdate = true;
  }

  /* course -> scenery */
  let key = '', course = [], gaps = [], built = -1e9, streets = [], known = [], knownSeed = null; const gates = [];
  const cache = new Map();
  const segs = []; let movers = []; const stageOf = (s) => { for (const q of segs) if (s < q[1]) return q[2]; return 'tram'; };
  function plan(game, camS) {
    const seed = (Number(game?.seed) || 7) % 9973, list = game?.crossings || [];
    if (seed !== knownSeed) { known = []; knownSeed = seed; }
    for (const c of list) if (!known.length || c.s > known[known.length - 1].s + 1) { c.nth = known.length ? known[known.length - 1].nth + 1 : 0; known.push(c); }  // the game forgets streets that lie behind
    while (known.length > 2 && known[1].s + known[1].len < camS - 330) known.shift();
    const cs = known, fin = isFinite(game?.finish) ? game.finish : Infinity;
    const k = [seed, fin, cs.length, cs[0]?.s, cs[cs.length - 1]?.s].join(); if (k === key) return; key = k; built = -1e9; course = []; gaps = []; gates.length = 0;
    const hallS = fin - 48, raw = Number(game?.seed) || 0, kindAt = (s) => cityAt(Math.min(s, fin - 1), raw).kind, stage = (s) => stageAt(s, raw).kind; let a = -190, from0 = -192;
    segs.length = 0; movers = []; if (cs.length && cs[0].nth > 0) { from0 = cs[0].s + cs[0].len; a = from0 + 16; } // the start is far behind: begin after the oldest street still known
    for (const c of cs) if (c.s > from0) { segs.push([from0, c.s, stage(from0)]); from0 = c.s + c.len; } segs.push([from0, 1e9, stage(from0)]);
    const wetAt = (s) => stageOf(s) === 'boat' && ['port', 'nord'].includes(kindAt(s));
    const block = (from, to, i) => {
      const n = Math.floor((from + 30) / CITY) + 1, g = n * CITY; // a gate cuts the block in two
      if (g < to + 20 && n > 0) {
        block(from, g - 25, i); let l = new Layout(seed, kindAt(g + 1)); l.put('gate_' + kindAt(g + 1), 0, 0, g - 20, 0, l.D.wall[0]); l.from = g - 20; l.to = g + 20; course.push(l); gates.push(g);
        if (to > g + 30) block(g + 24, to, i + 300 + n); return;
      }
      const id = [seed, from, to, i].join(); let l = cache.get(id);
      if (!l) { l = new Layout(seed, kindAt(Math.max(0, from)), stageOf(from)); const lo = i ? from + 1.5 : from, hi = to; l.side(lo, hi, -1, i); l.side(lo, hi, 1, i); cache.set(id, l); } l.from = from; l.to = to; course.push(l); if (l.boat) movers.push(l.boat);
    };
    let i = 0; const M = 11;                                             // nothing tall in the last metres before a street
    for (const c of cs) { if (c.s > hallS) break; i = c.nth; if (c.s > a) block(a, c.s - M, i); const id = 'x' + [seed, c.s, i].join(); let l = cache.get(id); if (!l) { l = new Layout(seed, kindAt(c.s)); l.street(c, i, [wetAt(c.s - 1), wetAt(c.s + c.len + 1)]); cache.set(id, l); } l.from = c.s - 20; l.to = c.s + c.len + 20; course.push(l); gaps.push([c.s, c.s + c.len]); a = c.s + c.len + 16; i++; }
    block(a, Math.min(hallS - 2, a + 700), i);
    if (isFinite(fin)) { const l = new Layout(seed, kindAt(hallS)), D = l.D, T = D.hall; for (let j = 0; j < 8; j++) l.put('hall', 0, 0, hallS + j * 10, 0, T); l.put('hallfront', 0, 0, hallS, 0, T); l.put('hallend', 0, 0, hallS + 80, 0, T); { const r = rng(seed + 77); // the town around the terminus
        for (const q of [-1, 1]) { for (let u = hallS - 6; u < fin + 90;) { const k = r.pick(q > 0 ? D.low : D.mid), w = HOUSE[k][0]; l.house(r, k, q, q > 0 ? 31 : 28, GROUND_Y, u + w / 2); u += w + r(1, 5); }
          for (let u = hallS - 20; u < fin + 120; u += 27) { l.house(r, r.pick([...D.high, D.sky]), q, r(58, 95), GROUND_Y, u); if (r() < 0.6) l.tree(r, q * 24, GROUND_Y, u); }
          for (let u = -2; u < 3; u++) l.house(r, r.pick(D.high), 1, q * (14 + Math.abs(u) * 26) * 1, GROUND_Y, fin + 75, -Math.PI / 2); } }
      l.from = hallS; l.to = fin + 60; course.push(l); gaps.push([fin + 27, 1e9]); }
    // rails: straight pieces between the streets, tiles slightly stretched so that they end exactly at the kerb
    rails.length = 0; let s = segs[0][0]; for (const [g0, g1] of [...gaps, [Math.min(s + 9000, isFinite(fin) ? fin + 27 : 1e9), 1e9]]) { const n = Math.max(1, Math.round((g0 - s) / 12)), d = (g0 - s) / n; if (g0 > s) { const k = stageOf(s + 1); for (let j = 0; j < Math.min(n, 500); j++) rails.push([s + j * d, d / 12, k]); } s = g1; if (s > 1e8) break; }
    // one mesh per street, kept from plan to plan
    const want = new Map(cs.filter((c) => c.s <= hallS).slice(-8).map((c) => [[seed, c.s, c.len, c.roads.map((q) => [q.s, q.dir])].join(), c]));
    streets = streets.filter((m) => { if (want.delete(m.name)) return true; root.remove(m); m.geometry.dispose(); return false; });
    for (const [id, c] of want) { const m = new THREE.Mesh(crossingGeometry(c), city); m.name = id; m.receiveShadow = true; m.userData = { from: c.s, to: c.s + c.len }; m.visible = false; root.add(m); streets.push(m); }
    finish = fin; if (cache.size > 60) for (const kk of [...cache.keys()].slice(0, 20)) cache.delete(kk);
  }
  let seedNow = 0; const rails = []; let finish = Infinity, range = 280, nearR = 92, hiTrack = -99, loTrack = 30;
  const setTo = (p, x, y, s, ry, sx, sy, tint) => { if (p.count >= p.instanceMatrix.count) return; Q.setFromAxisAngle(Y, ry); M4.compose(V.set(x, y, -s), Q, S.set(sx, sy, sx)); p.setMatrixAt(p.count, M4); if (tint !== undefined && p.instanceColor) p.instanceColor.setXYZ(p.count, ...(tint ? C.set(tint).toArray() : [1, 1, 1])); p.count++; };
  function fill(camS) { // refresh all instances for the stretch in view
    built = camS; const rawSeed = seedNow, back = camS < 30 ? 80 : 28, a = camS - back, b = camS + range; for (const p of Object.values(pools)) if (p !== birds) p.count = 0; decals.count = 0;
    for (const l of course) {
      if (l.to < a - 30 || l.from > b) continue;
      for (const o of l.items) {
        const d = o.s - camS, big = HOUSE[o.kind]; if (o.s < a - (big ? 14 : 0) || o.s > b) continue; if (!big && d > 150 && !/^(tree|palm|fir|gate|lighthouse|boxcar|smack|hall|foot|wall|fence|med|nwall|platform)/.test(o.kind)) continue; if (/_leaf$/.test(o.kind) && !/^(tree|palm|fir)/.test(o.kind) && (d > 70 || range < 230)) continue;
        let k = o.kind; if (big && pools[k + '_far'] && (d > nearR || d < -24 || Math.abs(o.x) > 44)) k += '_far'; else if (/^(tree|palm|fir)/.test(k) && (d > 80 || d < -20 || Math.abs(o.x) > 40)) k += '~';
        if (pools[k]) setTo(pools[k], o.x, o.y, o.s, o.ry, o.sc, o.sy, o.tint);
      }
      for (const o of l.decals) if (o.s > camS - 26 && o.s < camS + 100 && decals.count < CAP) {
        Q.setFromAxisAngle(Y, o.flat ? o.ry : o.ry + Math.PI / 2); if (o.flat) Q.multiply(new THREE.Quaternion().setFromAxisAngle(V.set(1, 0, 0), -Math.PI / 2)); else if (o.tilt) Q.multiply(new THREE.Quaternion().setFromAxisAngle(V.set(1, 0, 0), -o.tilt));
        M4.compose(V.set(o.x + (o.flat ? 0 : -Math.sign(o.x) * 0.02), o.y, -o.s), Q, S.set(o.w, o.h, 1)); decals.setMatrixAt(decals.count, M4); cells.setXYZW(decals.count++, ...cellRect(o.cell));
      }
    }
    // horizon: a hazy row of blocks that always stays at the end of the view
    const r = rng(3), D = TOWN[cityAt(b, rawSeed).kind]; for (let x = -190; x < 190; x += 24) if (Math.abs(x) > 20) { let k = r.pick([...D.high, D.high[0], D.sky]); if (pools[k + '_far']) k += '_far'; if (pools[k]) setTo(pools[k], x, GROUND_Y - r(0, 6), camS + range + r(15, 60), -Math.PI / 2, 1, r(0.8, 1.15), r.pick(D.wall)); }
    // water: canals under the boats, basin beside them
    const wet = (x0, x1, s0, s1) => { s0 = Math.max(s0, a - 10); s1 = Math.min(s1, b + 60); if (s1 <= s0) return; M4.compose(V.set((x0 + x1) / 2, -0.3, -(s0 + s1) / 2), Q.identity(), S.set(x1 - x0, 1, s1 - s0)); if (water.count < 60) water.setMatrixAt(water.count++, M4); };
    for (const [s0, s1, k] of segs) if (k === 'boat') wet(-5.4, 5.4, s0, Math.min(s1, finish + 27));
    for (const l of course) if (l.basin) wet(9.7, 62, stageOf(l.from - 17) === 'boat' && !gaps.some((g) => Math.abs(g[1] - l.from + 16) < 1) ? l.from : l.from - 16, gaps.some((g) => Math.abs(g[0] - l.to - 11) < 1) ? l.to + 11 : l.to);
    puffs(camS);
    const kit = (name, x, s, sz) => { for (const p of trackKit[name] || []) { if (p.count >= p.instanceMatrix.count) continue; M4.makeScale(1, 1, sz).setPosition(x, 0, -s).multiply(p.userData.local); p.setMatrixAt(p.count++, M4); } };
    for (const [s, k, st] of rails) { const d = s - camS; if (d > -24 && d < 210) { if (st !== 'tram') { kit(st === 'boat' ? 'canal' : st === 'bus' ? 'avenue' : d < (range > 250 ? 32 : 20) ? 'rail3' : 'rail3_lo', 0, s, k); continue; } // tram track: light enough to be used everywhere, with lawn between the rails in the harbour town
      const lawn = tram && cityAt(s + 6, rawSeed).kind === 'port' && s % 420 > 130, name = tram ? (d < 26 ? (lawn ? 'grass' : 'track') : lawn ? 'grassLo' : 'trackLo') : d < hiTrack && trackKit.track ? 'track' : d < loTrack && trackKit.trackLo ? 'trackLo' : 'trackFar';
      for (const x of [-3.6, 0, 3.6]) kit(name, x, s, k); } }
    for (let q = Math.ceil((a - 60) / 60) * 60; q < b - 60; q += 60) { let s = q; for (const [g0, g1] of gaps) if (s > g0 - 1 && s < g1 + 1) s = s - g0 < g1 - s ? g0 - 1 : g1 + 1; if (s < finish - 78) kit(stageOf(s) === 'train' ? 'gantry' : 'mast', 0, s, 1); }
    for (let s = Math.ceil((camS - 24) / 12) * 12; s < camS + 160; s += 12) if (s < finish - 60) kit('wires', 0, s, 1);
    if (isFinite(finish) && finish < b && /tram|train/.test(stageOf(finish))) for (const x of [-3.6, 0, 3.6]) kit('buffer', x, finish + 22, 1);
    for (const p of Object.values(pools)) { p.visible = p.count > 0; p.instanceMatrix.needsUpdate = true; if (p.instanceColor) p.instanceColor.needsUpdate = true; }
    decals.instanceMatrix.needsUpdate = true; cells.needsUpdate = true;
    { // gate, its sign, the ground on both sides
      const g = (Math.floor((camS - 40) / CITY) + 1) * CITY, here = cityAt(g - 1, rawSeed).kind, next = cityAt(g + 1, rawSeed).kind, soil = { port: 15, medina: L.sand, neon: L.paving, nord: L.snow }, on = gates.includes(g);
      U.uTown.value.set(on || g === 0 ? g : 1e9, soil[here], soil[g === 0 ? here : next], finish < 1e8 ? finish - 48 : 1e9); sign.visible = on && g - camS < range;
      if (sign.visible) { sign.position.set(0, next === 'nord' ? 13.75 : 14.1, -(g - 20) + 0.75); if (sign.name !== next) { sign.name = next; paintSign(next); } }
      for (const k of new Set([cityAt(camS, rawSeed).kind, cityAt(b + 340, rawSeed).kind])) preload(k).catch(() => 0);
    }
    for (const m of streets) m.visible = m.userData.to > a - 10 && m.userData.from < b;
    land.position.z = -(Math.round(camS / 12) * 12 + 170);
  }

  /* lamps: light map on the ground + halos. Lamps come on one after the other as `share` grows */
  let lit = -1, litS = -1e9; const LAMP = { lamp: [2.6, 7.6, 0, 10, 1, .62, .30, 1], busstop: [.4, 2.4, 0, 4.5, .9, .8, .6, 0], shelter: [-2, 3.4, 0, 4, 1, .8, .55, 0],
    portrow: [3, 0, 0, 9, .9, .55, .28, 0], porthouse: [3, 0, 0, 8, .9, .6, .32, 0], medarc: [2, 0, 0, 9, 1, .55, .22, 0], medrow: [3, 0, 0, 7, .9, .5, .2, 0], nordrow: [3, 0, 0, 7, .9, .55, .25, 0], nordtown: [3, 0, 0, 8, .9, .6, .3, 0],
    nblock: [4, 0, 0, 13, .9, .25, .75, 0], nslim: [4, 0, 0, 11, .2, .75, .9, 0], nwall: [2, 0, 2.5, 5, .8, .3, .7, 0], ntower: [4, 0, 0, 11, .4, .6, 1, 0] };
  function splash(x, s, rad, r, g, b) { // adds a soft round pool of light
    const i0 = Math.max(0, Math.floor(x + 64 - rad)), i1 = Math.min(127, Math.ceil(x + 64 + rad));
    for (let j = Math.floor(s - rad); j <= s + rad; j++) for (let i = i0; i <= i1; i++) {
      const d = ((i + 0.5 - 64 - x) ** 2 + (j + 0.5 - s) ** 2) / (rad * rad); if (d >= 1) continue; const w = (1 - d) * (1 - d) * 150, o = ((((j % 256) + 256) % 256) * 128 + i) * 4;
      glowD[o] = Math.min(255, glowD[o] + r * w); glowD[o + 1] = Math.min(255, glowD[o + 1] + g * w); glowD[o + 2] = Math.min(255, glowD[o + 2] + b * w);
    }
  }
  /* smoke from chimneys: soft billboards that rise in the vertex shader */
  const PUFF = 60, puffG = new THREE.InstancedBufferGeometry(); { const q = new THREE.PlaneGeometry(1, 1); puffG.index = q.index; puffG.setAttribute('position', q.attributes.position); }
  const puffP = new THREE.InstancedBufferAttribute(new Float32Array(PUFF * 4), 4); puffG.setAttribute('aP', puffP); puffG.instanceCount = 0;
  const puffM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { t: U.uTime, haze: { value: HAZE }, lum: { value: 1 } },
    vertexShader: 'attribute vec4 aP; uniform vec4 t; varying vec2 q; varying float a; void main(){ q = position.xy * 2.; float k = fract(t.x * .11 + aP.w); vec3 p = aP.xyz + vec3(k * k * 5., k * 7., k * 1.5); vec4 m = viewMatrix * vec4(p, 1.); m.xy += position.xy * (.7 + 3.4 * k); a = smoothstep(0., .12, k) * (1. - k) * .34; gl_Position = projectionMatrix * m; }',
    fragmentShader: 'varying vec2 q; varying float a; uniform vec3 haze; uniform float lum; void main(){ float r = max(0., 1. - dot(q, q)); gl_FragColor = vec4(mix(haze, vec3(.75) * lum, .5), r * r * a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const puff = new THREE.Mesh(puffG, puffM); puff.frustumCulled = false; puff.renderOrder = 7; root.add(puff);
  const CHIM = { portrow: [-4, 13.6, 3], houses: [-3.7, 11, 3.4], nordrow: [-4.5, 11.6, 8.3], nordtown: [-6, 20.4, -5], porthouse: [-7, 20.2, 3] };
  function puffs(camS) {
    let n = 0; for (const l of course) if (l.to > camS && l.from < camS + 130) for (const o of l.items) { const c = CHIM[o.kind]; if (!c || o.s < camS + 5 || o.s > camS + 130 || Math.abs(o.x) > 40 || n > PUFF - 5 || hash(Math.round(o.x * 3 + o.s * 5)) > 0.4) continue;
      const co = Math.cos(o.ry), si = Math.sin(o.ry); for (let j = 0; j < 5; j++) puffP.setXYZW(n++, o.x + c[0] * co + c[2] * si, o.y + c[1], -o.s - c[0] * si + c[2] * co, j / 5 + hash(o.s | 0)); }
    puffG.instanceCount = n; puffP.needsUpdate = true;
  }
  /* birds: crows low over the roofs at night, gulls by day in the harbour. One instanced mesh, wings beat in the vertex shader */
  const BIRDS = 26, birdG = new THREE.BufferGeometry(); {
    const v = [], w = [], t = (a, b, c) => { for (const q of [a, b, c]) { v.push(...q); w.push(Math.abs(q[0]) < 0.06 ? 0 : Math.abs(q[0])); } }, nose = [0, 0.02, -0.27], tail = [0, 0.02, 0.34];
    for (const q of [-1, 1]) { t(nose, [q * 0.055, 0, 0], [0, 0.07, 0]); t([0, 0.07, 0], [q * 0.055, 0, 0], tail); t(nose, [0, -0.06, 0], [q * 0.055, 0, 0]); t([q * 0.055, 0, 0], [0, -0.06, 0], tail); t(tail, [q * 0.09, 0.02, 0.44], [0, 0.02, 0.2]);
      const A = [q * 0.03, 0.03, -0.12], B = [q * 0.03, 0.03, 0.13], C1 = [q * 0.32, 0.05, -0.16], D = [q * 0.30, 0.05, 0.12], E = [q * 0.64, 0.04, 0.0], F = [q * 0.58, 0.04, 0.15]; t(A, C1, D); t(A, D, B); t(C1, E, F); t(C1, F, D); }
    birdG.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); birdG.setAttribute('aW', new THREE.Float32BufferAttribute(w, 1)); birdG.computeVertexNormals();
  }
  const birdPh = new THREE.InstancedBufferAttribute(new Float32Array(BIRDS).map((_, i) => hash(i + 5)), 1); birdG.setAttribute('aPh', birdPh);
  const birdM = lampLit(U, (() => { const m = new THREE.MeshStandardMaterial({ roughness: 0.55, side: THREE.DoubleSide, emissive: 0x2a2d36 }); m.onBeforeCompile = (s) => { s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aW, aPh; uniform vec4 uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat be = sin(uTime.x * (13. + aPh * 5.) + aPh * 40.) * (.55 + .45 * sin(uTime.x * 1.3 + aPh * 20.)); transformed.y += aW * be * .95; transformed.x *= 1. - .25 * abs(be) * step(.01, aW);'); }; m.customProgramCacheKey = () => 'bird'; return m; })());
  const birds = pool('birds', birdG, birdM, BIRDS, true); birds.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(BIRDS * 3).fill(1), 3);
  const flocks = []; let camV = 16, lastS = 0, clock = 0, wait = 6, gullWait = 2;
  function crows(kind = 'crow') { // sends a flock across the track, a little ahead of the camera
    const side = Math.random() < 0.5 ? -1 : 1, n = kind === 'crow' ? 9 + Math.floor(Math.random() * 5) : 5, T = kind === 'crow' ? 2.0 : 6, e = { kind, side, t: 0, T, x: side * 26, y: kind === 'crow' ? 4.9 : 11, s: lastS + camV * T + (kind === 'crow' ? 8 : 45), n };
    e.b = Array.from({ length: n }, (_, i) => [(Math.random() - 0.5) * 9, (Math.random() - 0.4) * 2.4, (Math.random() - 0.5) * 11, 0.85 + Math.random() * 0.4]); if (flocks.length < 2) flocks.push(e); api.onflock?.(e); return e;
  }
  function fly(camS, dt, sea) {
    if (dt > 0) camV += (Math.min(40, Math.max(0, (camS - lastS) / dt)) - camV) * Math.min(1, dt * 2); lastS = camS; clock += dt;
    if (light.night + light.dusk * 0.7 > 0.5 && (wait -= dt) < 0) { wait = 7 + Math.random() * 10; crows(); }
    if (light.day > 0.6 && sea && (gullWait -= dt) < 0) { gullWait = 9 + Math.random() * 6; crows('gull'); }
    let n = 0; for (let i = flocks.length - 1; i >= 0; i--) {
      const f = flocks[i]; f.t += dt; const k = f.t / f.T; if (k > 2.4) { flocks.splice(i, 1); continue; }
      const gull = f.kind === 'gull', x = f.x * (1 - k), y = f.y + (k - 1) ** 2 * 4, head = f.side * Math.PI / 2; // nose is -z
      for (const [bx, by, bs, sz] of f.b) { if (n >= BIRDS) break; Q.setFromAxisAngle(Y, head + Math.sin(clock * 0.8 + bx) * 0.25); const z = sz * (gull ? 1.5 : 2.2); M4.compose(V.set(x + bx, y + by + Math.sin(clock * 2 + bs) * 0.3, -(f.s + bs + Math.sin(k * 2 + bx) * 2)), Q, S.set(z, z, z)); birds.setMatrixAt(n, M4); gull ? birds.instanceColor.setXYZ(n++, 0.8, 0.82, 0.84) : birds.instanceColor.setXYZ(n++, 0.13, 0.14, 0.2); }
    }
    birds.count = n; birds.visible = n > 0; if (n) birds.instanceMatrix.needsUpdate = birds.instanceColor.needsUpdate = true;
  }
  /* harbour ferries: the only scenery that moves along */
  function sail(camS, t) {
    const p = pools.ferry; p.count = 0; for (const m of movers) { const L = m.b - m.a; if (m.b < camS - 40 || m.a > camS + range) continue; const u = (((t * m.v + m.a * 3) % L) + L) % L, e = Math.min(1, u / 8, (L - u) / 8); setTo(p, m.x, -0.3 - (1 - e) * 9 + Math.sin(t * 0.9) * 0.06, m.a + u, Math.PI, 1, 1, '#c8553d'); }
    p.visible = p.count > 0; if (p.count) p.instanceMatrix.needsUpdate = p.instanceColor.needsUpdate = true;
  }
  function lamps(camS, share) {
    if (share <= 0) { if (lit > 0) { glowD.fill(0); glowT.needsUpdate = true; haloG.instanceCount = 0; } lit = 0; litS = camS; return; }
    lit = share; litS = camS; glowD.fill(0); let n = 0; const back = camS - 26, to = camS + 200;
    for (const l of course) {
      if (l.to < back || l.from > to) continue;
      for (const o of l.items) {
        if (o.s < back || o.s > to) continue; const d = LAMP[o.kind]; if (!d && !o.glow) continue;
        const h = hash(Math.round(o.x * 7 + o.s * 13)); if (h > share) continue;
        const [dx, dy, dz, rad, r, g, b, hal] = o.glow || d, c = Math.cos(o.ry), q = Math.sin(o.ry), x = o.x + dx * c + dz * q, s = o.s - (dz * c - dx * q);
        if (rad) splash(x, s, rad, r, g, b);
        if (hal && n < HAL && o.s - camS < 170) { haloP.setXYZW(n, x, o.y + dy, -s, 4.2 * hal); haloC.setXYZ(n++, r, g, b); }
      }
    }
    haloG.instanceCount = n; haloP.needsUpdate = haloC.needsUpdate = true; glowT.needsUpdate = true;
  }

  /* sun or moon shadow: box in light space, moved by whole texels */
  let half = 40; const R = new THREE.Matrix4(), Ri = new THREE.Matrix4(), O = new THREE.Vector3(), lastSun = [NaN, NaN];
  function moveSun(camS) {
    if (lastSun[0] !== now.sun[0] || lastSun[1] !== now.sun[1]) { const [a, e] = now.sun.map((x) => x * Math.PI / 180); lastSun[0] = now.sun[0]; lastSun[1] = now.sun[1]; SUN.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); R.lookAt(SUN, O, Y); Ri.copy(R).invert(); }
    const texel = 2 * half / sun.shadow.mapSize.x; V.set(-2, 2, -(camS + half * 0.66)).applyMatrix4(Ri); V.x = Math.round(V.x / texel) * texel; V.y = Math.round(V.y / texel) * texel; V.applyMatrix4(R);
    sun.target.position.copy(V); sun.position.copy(V).addScaledVector(SUN, 110); sun.target.updateMatrixWorld();
  }
  /* everything that depends on the hour */
  const light = { day: 1, dusk: 0, night: 0 }, api = { exposure: 0.9, night: 0, runner: new THREE.Vector3(NaN, 0, 0), hour: null, onflock: null };
  function daylight(camS, t, seed) {
    const c = cityAt(Math.min(camS, finish - 0.01), seed), next = MOOD[cityAt(camS + 60, seed).kind], w = sm(CITY - 60, CITY, c.u), M = MOOD[c.kind], md = (k) => mixv(M[k], next[k], w);
    c.u = api.hour ?? hourAt(camS); // the day has its own rhythm, so that every stage is seen in every light
    skyAt(c.u, now); Object.assign(light, lightAt(c.u)); const nt = Math.min(1, light.night + light.dusk * 0.5), tint = mixv(md('day'), md('night'), nt), sunT = md('sun'), mul = (a) => a.map((x, i) => x * tint[i]);
    HAZE.setRGB(...mul(now.haze)); scene.background.copy(HAZE); scene.fog.color.copy(HAZE); scene.fog.density = now.fog;
    SU.hor.value.set(...mul(now.hor)); SU.top.value.set(...now.top); SU.cloud.value.set(...mul(now.cloud)); SU.k.value.set(now.photo, now.star, t, 0);
    sun.color.setRGB(...now.col.map((x, i) => x * sunT[i])); sun.intensity = now.pow; scene.environmentIntensity = now.env;
    hemi.intensity = now.hemi; hemi.color.setRGB(...mixv(now.hs, mul(now.hs), 0.5)); hemi.groundColor.setRGB(...mul(now.hg));
    const share = lampsAt(c.u); U.uNight.value.set(share, 1 - nt * 0.8, light.night, 0); api.exposure = now.exp; api.night = light.night; puffM.uniforms.lum.value = 1 - 0.93 * nt; U.uRun.value.w = light.night; sign.material.emissiveIntensity = 0.15 + 0.85 * nt;
    if (Math.abs(share - lit) > 0.03 || (share > 0 && Math.abs(camS - litS) > 11) || (share <= 0 && lit > 0)) lamps(camS, share);
  }
  function setQuality(q) {
    const [size, h, rg, nr, lo, hi] = { low: [1024, 32, 200, 50, 12, -99], mid: [2048, 40, 260, 62, 14, -99], high: [2048, 44, 300, 105, 48, 14] }[q] || [2048, 40, 260, 62, 14, -99];
    loTrack = lo; hiTrack = hi;
    half = h; range = rg; nearR = nr; sun.shadow.mapSize.set(size, size); sun.shadow.map?.dispose(); sun.shadow.map = null; Object.assign(sun.shadow.camera, { left: -h, right: h, top: h, bottom: -h, near: 5, far: 210 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = size > 1500 ? 0.045 : 0.09; built = -1e9;
  }
  setQuality(quality); await preload(first);
  return Object.assign(api, {
    sun, setQuality, light, preload, crows, lampLit: (m) => lampLit(U, m),
    // a good place for the title screen: roof of the first wagon, city and sky behind
    menuSpot: { s: 8, x: 0, y: 3.8, camera: { x: 2.3, y: 4.75, z: -3.6 }, look: { x: -0.35, y: 5.0, z: -8 }, fov: { portrait: 58, landscape: 44 } },
    update(camS, dt, t, game) {
      seedNow = Number(game?.seed) || 0; plan(game, camS); if (Math.abs(camS - built) > 11) { fill(camS); litS = -1e9; }
      daylight(camS, t, seedNow); fly(camS, dt, cityAt(camS, seedNow).kind === 'port' || stageOf(camS + 20) === 'boat'); sail(camS, t);
      const f = game?.focus, own = api.runner, w = U.uRun.value; if (own.x === own.x) w.set(own.x, own.y + 1, own.z, w.w); else if (f) w.set(f.x || 0, (f.y || 0) + 1, -(f.s || camS), w.w); else w.set(0, 4.8, -camS, w.w); sky.position.set(0, 0, -camS); moveSun(camS);
      const b = Math.sin(t * 6.6); U.uTime.value.set(t, b > 0 ? 1 : 0.03, b > 0 ? 0.03 : 1, 0); U.uSunV.value.copy(SUN);
    },
  });
}
