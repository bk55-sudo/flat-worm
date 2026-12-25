// 3D model of the flat. Units are metres.
// x: from the brick wall (0) to the wall with the terrace door (10.03)
// z: from the window wall (0) to the entrance door (6.42)
// y: up from the lower level floor
const G = {
  W: 10.03, D: 6.42,      // inner outline from the floor plan
  F: 2.95,                // upper level floor
  C: 2.85,                // ceiling under the upper level
  RX: 3.57, RY: 6.3, S: 0.395, // ridge: position, height, slope (matches all measurements)
  T: 0.62                 // terrace level
};
G.roof = x => G.RY - G.S * Math.abs(x - G.RX);

// Nodes the camera walks between
const NODES = {
  entry: [4.5, 5.6, 0], hall: [6.1, 5.45, 0], bath: [7.5, 5.45, 0], foot: [3.1, 5.5, 0], living: [3.1, 3.2, 0],
  gap: [4.35, 4.3, 0], gapN: [4.35, 2.75, 0], dine: [6.3, 2.7, 0], kitchen: [8.1, 2.2, 0], dineEnd: [8.35, 1.5, 0],
  step0: [8.75, .5, 0], step1: [9.7, .5, G.T], ter: [11.1, .5, G.T], terMid: [11.45, 1.9, G.T], terEnd: [11, 2.8, G.T], strip: [10.9, -1, G.T], strip2: [5, -1, G.T],
  s0: [2.75, 5.95, 0], s1: [1.1, 5.95, 1.0], s2: [.45, 5.6, 1.35], s3: [.45, 5.1, 1.6], s4: [1.1, 4.9, 1.92], s5: [3.1, 4.9, G.F],
  loft: [4.9, 5.1, G.F], loftEnd: [5.7, 5.2, G.F], bed: [3.1, 3.4, G.F], rail: [3.35, 1.7, G.F]
};
const EDGES = 'entry-hall hall-bath entry-foot foot-living entry-gap gap-gapN gapN-dine gapN-living dine-kitchen kitchen-dineEnd kitchen-step0 dineEnd-step0 step0-step1 step1-ter ter-terMid terMid-terEnd ter-strip strip-strip2 foot-s0 s0-s1 s1-s2 s2-s3 s3-s4 s4-s5 s5-loft loft-loftEnd s5-bed bed-rail'.split(' ').map(e => e.split('-'));

// Stops: node, look-at point [x,y,z], label, photo
const STOPS = [
  { id: 'entry', n: 'entry', look: [.5, 1.3, 2.9], t: 'Вход', img: 'hall1' },
  { id: 'hall', n: 'foot', at: [3.9, 5.55], look: [6.7, 1.35, 5.2], t: 'Прихожая', img: 'hall2' },
  { id: 'living', n: 'gapN', at: [4.35, 2.6], look: [0, 1.15, 2.5], t: 'Гостиная', img: 'living1' },
  { id: 'window', n: 'living', at: [3.2, 4.1], look: [.9, 1.2, 0], t: 'Окно в гостиной', img: 'living3' },
  { id: 'hero', n: 'dineEnd', look: [3.6, 2.35, 1.85], t: 'Второй свет', img: 'hero' },
  { id: 'dining', n: 'gapN', at: [4.35, 1.75], look: [10, 1.75, 1.8], t: 'Столовая и кухня', img: 'dining2' },
  { id: 'kitchen', n: 'kitchen', at: [7.72, 2.36], look: [10, 1.25, 2.15], t: 'Кухня', img: 'kitchen' },
  { id: 'bath', n: 'bath', at: [7.15, 5.5], look: [9.5, 1.62, 4.5], t: 'Ванная', img: 'bath3' },
  { id: 'bed', n: 's5', at: [3.5, 4.3], look: [.5, G.F + 1.25, 1.2], t: 'Спальня', img: 'bed1' },
  { id: 'loft', n: 'bed', at: [2.9, 1.6], look: [5.9, G.F + 1.3, 5.3], t: 'Второй уровень', img: 'loft1' },
  { id: 'rail', n: 'rail', at: [3.4, 1.7], look: [8.6, 1.6, 1.9], t: 'Вид сверху', img: 'down1' },
  { id: 'terrace', n: 'ter', at: [11, 2.6], look: [13.6, 1.75, -1.6], t: 'Терраса', img: 'ter_sun1' }
];

function makeModel(box, ui) {
  const T3 = THREE, K = Kit(T3), { W, D, F, C, RX, T, roof } = G, PI = Math.PI;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, small = innerWidth < 700;
  const HQ = matchMedia('(dynamic-range: high)'), hdrCan = HQ.matches && !!navigator.gpu && !(small && matchMedia('(pointer: coarse)').matches);
  const R = new T3.WebGLRenderer({ antialias: true, alpha: hdrCan, powerPreference: 'high-performance' }); // a float canvas needs alpha
  R.setPixelRatio(Math.min(devicePixelRatio, small ? 1.6 : 2));
  // tone mapping runs in the materials (TONE below): the renderer applies its own only when drawing straight to the screen, and frames go through post-processing
  R.shadowMap.enabled = true; R.shadowMap.type = T3.PCFShadowMap; R.shadowMap.autoUpdate = false;
  const cv = R.domElement; cv.tabIndex = 0; cv.setAttribute('aria-label', '3D-модель квартиры: тяните, чтобы осмотреться, стрелки — чтобы идти'); box.prepend(cv);
  const scene = new T3.Scene(), cam = new T3.PerspectiveCamera(68, 1, .05, 700);
  const roofG = new T3.Group(), frontG = new T3.Group(), loftG = new T3.Group(), low = new T3.Group(), city = new T3.Group(), GR = { roofG, frontG, loftG, low };
  scene.add(roofG, frontG, loftG, low, city);
  let dirty = 3, decor = true, DECO = false;

  // ---------- textures: from photos of the flat (TEX, BRICK) and drawn ones ----------
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const wait = [], setT = (t, w, h, mir) => { t.wrapS = t.wrapT = mir ? T3.MirroredRepeatWrapping : T3.RepeatWrapping; t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 8; if (w) t.repeat.set(1 / w, 1 / h); return t; };
  const mean = (src) => { const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); g.drawImage(src, 0, 0, 16, 16); const d = g.getImageData(0, 0, 16, 16).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += (d[i + k] / 255) ** 2.2 / 256; return s; };
  const photo = (url, w, h, mir) => { const t = setT(new T3.Texture(), w, h, mir), i = new Image(); wait.push(new Promise(ok => { i.onload = () => { t.image = i; t.needsUpdate = true; t.mean = mean(i); ok(); }; i.onerror = ok; })); i.src = url; return t; };
  const canvasTex = (w, h, draw, rx, ry) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = setT(new T3.CanvasTexture(c), rx, ry); t.mean = mean(c); return t; };
  const noise = (g, w, h, a, n = w * h / 6, s = 1.5) => { for (let i = 0; i < n; i++) { g.fillStyle = rnd() > .5 ? `rgba(255,255,255,${rnd() * a})` : `rgba(0,0,0,${rnd() * a})`; g.fillRect(rnd() * w, rnd() * h, s, s); } };
  const brickT = photo(BRICK, 2.5, 1.17), woodT = photo(TEX.floor, 2.72, 1.44), rugT = photo(TEX.rug), oakT = photo(TEX.oak), oakR = photo(TEX.oak, .9, 2, 1), tealT = photo(TEX.teal, .62, .56), tileT = photo(TEX.tile, .6, .6), tileB = photo(TEX.tile, .6, 1.2), marbleT = photo(TEX.marble, 1.25, .52), topT = photo(TEX.top, 1.7, .64), plasT = photo(TEX.plaster, 1.9, 1.9, 1), skyT = photo(TEX.sky);
  plasT.mod = 1.5; const weaveT = canvasTex(256, 256, (g, w) => { g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, w, w); for (let y = 0; y < w; y += 4) for (let x = 0; x < w; x += 4) { const q = 168 + rnd() * 60 - ((x + y) / 4 % 2) * 26; g.fillStyle = `rgb(${q},${q},${q})`; g.fillRect(x, y, 3.4, 3.4); } }, .22, .22);
  const velT = canvasTex(256, 256, (g, w) => { g.fillStyle = '#d4d4d4'; g.fillRect(0, 0, w, w); noise(g, w, w, .10, 9000, 2); for (let i = 0; i < 24; i++) { const x = rnd() * w, y = rnd() * w, q = g.createRadialGradient(x, y, 0, x, y, 60); q.addColorStop(0, `rgba(${rnd() > .5 ? '255,255,255' : '90,90,90'},.10)`); q.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); } }, .5, .5);
  const pineT = canvasTex(256, 1024, (g, w, h) => { g.fillStyle = '#d19a58'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const x = rnd() * w, a = rnd() * 9; g.strokeStyle = `rgba(${rnd() > .4 ? '140,78,30' : '240,196,130'},${.08 + rnd() * .22})`; g.lineWidth = 1 + rnd() * 3; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + a, h * .3, x - a, h * .7, x, h); g.stroke(); } for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(110,56,22,.5)'; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 5, 9, 0, 0, 7); g.fill(); } }, .25, 1);
  const terT = canvasTex(1024, 1024, (g, w) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = `hsl(28,${10 + rnd() * 3}%,${58 + rnd() * 4}%)`; g.fillRect(i * 512, j * 512, 512, 512); } for (let i = 0; i < 70; i++) { const x = rnd() * w, y = rnd() * w, r = 40 + rnd() * 130, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rnd() > .5 ? '205,190,172' : '110,96,84'},${.12 + rnd() * .14})`); q.addColorStop(1, 'rgba(140,125,110,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); } noise(g, w, w, .07, 60000, 2); g.fillStyle = '#6f665e'; for (const k of [0, 512]) { g.fillRect(0, k, w, 6); g.fillRect(k, 0, 6, w); } }, 1.2, 1.2);
  const cladT = canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#8f8168'; g.fillRect(0, 0, w, h); for (let r = 0; r < 8; r++) { const o = rnd() * 200; for (let x = -o; x < w; x += 256) { const l = 60 + rnd() * 17, s = `hsl(${37 + rnd() * 5},${17 + rnd() * 12}%,${l}%)`; g.fillStyle = s; g.fillRect(x, r * 64 + 3, 255, 60); if (x < 0) g.fillRect(x + w, r * 64 + 3, 255, 60); } } noise(g, w, h, .10, 50000, 2); }, 2.4, .9);
  const quiltT = canvasTex(256, 256, (g, w) => { g.fillStyle = '#f3efe4'; g.fillRect(0, 0, w, w); g.lineWidth = 5; for (let i = -1; i < 3; i++) for (let j = -1; j < 3; j++) { const x = i * 128 + (j % 2) * 64, y = j * 128; [44, 28, 12].forEach((r, k) => { g.strokeStyle = k % 2 ? '#fffdf6' : '#e3ded1'; g.beginPath(); g.ellipse(x + 32, y + 32, r, r * 1.25, .5, 0, 7); g.stroke(); }); } noise(g, w, w, .05, 6000); }, .34, .34);
  const kmatT = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#d8d4cc'; g.fillRect(0, 0, w, h); for (let x = 10; x < w - 10; x += 26) { const k = x / 26 % 3 | 0; g.fillStyle = '#34373c'; if (k == 0) g.fillRect(x, 0, 14, h); if (k == 1) for (let y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 9, y + 8); g.lineTo(x, y + 16); g.lineTo(x + 5, y + 16); g.lineTo(x + 14, y + 8); g.lineTo(x + 5, y); g.fill(); } if (k == 2) { g.fillRect(x, 0, 3, h); g.fillRect(x + 9, 0, 3, h); } } });
  const bmatT = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#e6e0d2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a8c88'; g.lineWidth = 5; for (let x = 0; x < w; x += 46) for (let y = 0; y < h; y += 46) { g.save(); g.translate(x + 23, y + 23); g.rotate(PI / 4); g.strokeRect(-14, -14, 28, 28); g.fillStyle = '#8a8c88'; g.fillRect(-5, -5, 10, 10); g.restore(); } g.fillStyle = '#8a8c88'; g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h); });
  const gratT = canvasTex(128, 128, (g, w) => { g.clearRect(0, 0, w, w); g.fillStyle = '#8a8e91'; for (let i = 0; i < 4; i++) { g.fillRect(i * 32, 0, 9, w); g.fillRect(0, i * 32, w, 7); } }, .13, .13);
  const throwT = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#7d2531'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(236,214,200,.75)'; g.lineWidth = 3; for (let r = 0; r < 4; r++) { g.beginPath(); for (let x = 0; x < w; x += 3) g.lineTo(x + Math.sin(x * .16) * 9, 36 + r * 62 + Math.sin(x * .13 + r) * 15 * Math.abs(Math.sin(x * .021 + r))); g.stroke(); } noise(g, w, h, .1, 12000); });
  const blindT = canvasTex(16, 128, (g, w, h) => { for (let y = 0; y < h; y += 16) { g.fillStyle = '#9ba3ab'; g.fillRect(0, y, w, 16); g.fillStyle = '#6f7880'; g.fillRect(0, y + 12, w, 4); } }, .1, .2);

  weaveT.mod = .92 / weaveT.mean[1]; velT.mod = .92 / velT.mean[1]; // the fabric pattern must not darken the colour
  // ---------- materials ----------
  const col = h => new T3.Color(h), mats = [], uB = { value: 1 }, SUN = { walk: 3.2 * PI, doll: 1.5 * PI };
  const boxes = { in: [new T3.Vector3(0, 0, 0), new T3.Vector3(W, 5.6, D), new T3.Vector3(5.6, 1.7, 2.5)], bath: [new T3.Vector3(6.9, 0, 3.75), new T3.Vector3(W, 3, D), new T3.Vector3(8.3, 1.7, 5.3)], up: [new T3.Vector3(0, F, 0), new T3.Vector3(W, 6, D), new T3.Vector3(3, F + 1.6, 3.2)], out: [new T3.Vector3(-400, -25, -400), new T3.Vector3(400, 400, 400), new T3.Vector3(12.2, 2.4, 1.4)] };
  // a library update that renames a line must fail loudly, not silently change the picture
  const swap = (s, a, b) => { if (!s.includes(a)) throw Error('shader line not found: ' + a); return s.replace(a, b); };
  const envChunk = swap(T3.ShaderChunk.envmap_physical_pars_fragment, 'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );', '$&\nvec3 bq = max((bxA-vW)/reflectVec,(bxB-vW)/reflectVec); reflectVec = vW + reflectVec*max(min(min(bq.x,bq.y),bq.z),.01) - bxC;');
  // relief height is in metres, so the surface derivatives must keep their length (the library normalizes them);
  // the height comes from a colour photo, so it is read as the eye sees it, otherwise dark tiles become flat
  const bumpChunk = swap(swap(T3.ShaderChunk.bumpmap_pars_fragment, 'normalize( dFdx( surf_pos.xyz ) )', 'dFdx( surf_pos.xyz )'), 'normalize( dFdy( surf_pos.xyz ) )', 'dFdy( surf_pos.xyz )').replace(/bumpScale \* (texture2D\([^;]*?\)\.x)/g, 'bumpScale * pow( $1, 1. / 2.2 )');
  // ACES curve from the library with our own exposure; uPr = 1 switches it off while reflections are captured
  const uEx = { value: 1 }, uPr = { value: 0 }, TONE = T3.ShaderChunk.tonemapping_pars_fragment.replaceAll('toneMappingExposure', 'uEx') + '\nuniform float uPr;', toneMap = f => swap(f, '#include <tonemapping_fragment>', 'if (uPr < .5) gl_FragColor.rgb = ACESFilmicToneMapping(gl_FragColor.rgb);');
  // light map for flat surfaces (lu ≥ 0) and per-vertex light for the rest; uD — main light direction, which makes the relief visible
  const uLM = { value: null }, V3 = (...a) => new T3.Vector3(...a).normalize(), dom = { in: { value: V3(0, .4, -1) }, up: { value: V3(-.25, .8, -.55) }, bath: { value: V3(-.1, 1, 0) }, out: { value: V3(-.35, .8, -.5) } };
  const foldFn = `
    float h3(vec3 p){ p = fract(p*vec3(.1031,.11369,.13787)); p += dot(p, p.yxz+19.19); return fract((p.x+p.y)*p.z); }
    float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
    float fh(vec3 p){ if (uF.z > .5) { float a = 1.-abs(vn(p*vec3(1.,.55,1.)+vec3(3.1))*2.-1.); return a*a*.8 + vn(p*.45)*.9; } return vn(p)*.6 + vn(p*2.3+7.)*.4; }
    vec3 fold(vec3 n, vec3 p){ float w = length(fwidth(p))*uF.y; vec3 q = p*uF.y; float e = .12, h = fh(q); vec3 g = vec3(fh(q+vec3(e,0,0)),fh(q+vec3(0,e,0)),fh(q+vec3(0,0,e))) - h; g *= uF.x/e/(1.+w*w*6.); return normalize(n - (g - n*dot(g,n))); }`;
  const patch = (m, e) => { m.envIn = e; m.customProgramCacheKey = () => 'v2' + !!m.cloth + !!m.fold; m.onBeforeCompile = s => { const b = boxes[e]; Object.assign(s.uniforms, { bxA: { value: b[0] }, bxB: { value: b[1] }, bxC: { value: b[2] }, uB, uLM, uPr, uEx, uD: dom[e], uF: { value: new T3.Vector3(...(m.fold || [0, 1, 0])) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aL; attribute vec2 lu; varying vec3 vL, vW; varying vec2 vU2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = aL*aL*4.; vU2 = lu; vW = (modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL, vW; varying vec2 vU2; uniform vec3 bxA,bxB,bxC,uD,uF; uniform float uB; uniform sampler2D uLM;\n' + TONE + (m.fold ? foldFn : '')).replace('#include <envmap_physical_pars_fragment>', envChunk).replace('#include <bumpmap_pars_fragment>', bumpChunk)
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nvec3 LL = texture2D(uLM, vU2).rgb; LL = vU2.x < 0. ? vL : LL*LL*4.; float rel = clamp(1. + 1.25*dot(transformDirectionByInverseViewMatrix(normal, viewMatrix) - transformDirectionByInverseViewMatrix(nonPerturbedNormal, viewMatrix), uD), .35, 1.7);\nirradiance = LL*uB*2.*PI*rel; radiance *= clamp(dot(LL,vec3(.5))*3.+.08,0.,1.)*uB;');
    s.fragmentShader = toneMap(s.fragmentShader);
    if (m.fold) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix*vec4(fold(transformDirectionByInverseViewMatrix(normal, viewMatrix), vW), 0.)).xyz);');
    if (m.cloth) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', 'vec3 wn = transformDirectionByInverseViewMatrix(normal, viewMatrix); diffuseColor.a *= mix(1., .5, abs(wn.z)); normal = normalize((viewMatrix*vec4(normalize(vec3(wn.x*.35,0.,-1.)),0.)).xyz);').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>'); }; return m; };
  const M = (h, o = {}) => { const { two, env = 'in', rough = .8, metal = 0, bump, step, glow, swap, skip, pass, cloth, fold, lm, ...r } = o; const m = new T3.MeshStandardMaterial({ color: col(h).multiplyScalar(r.map && r.map.mod || 1), roughness: rough, metalness: metal, side: two ? T3.DoubleSide : T3.FrontSide, ...r }); if (bump) { m.bumpMap = r.map; m.bumpScale = bump; } m.shadowSide = T3.DoubleSide; m.id2 = mats.length; m.o = { two: !!two, step: step || 0, swap: !!swap, skip: !!skip, pass: pass || 0, glow, lm, env }; mats.push(m); m.cloth = cloth; m.fold = small && fold && !fold[2] ? null : fold; return patch(m, env); };
  const gl = (c, o) => { const m = new T3.MeshBasicMaterial({ color: col(c), ...o }); if (m.toneMapped) m.onBeforeCompile = s => { Object.assign(s.uniforms, { uEx, uPr }); s.fragmentShader = toneMap(s.fragmentShader.replace('#include <common>', '#include <common>\n' + TONE)); }; m.o = { skip: true, step: 9 }; m.id2 = mats.length; mats.push(m); return m; };
  const white = M('#e9e7e3', { map: plasT, rough: .9, fold: [.022, 9, 0] }), paint = M('#f2f2f0', { rough: .35, step: .35 }), plaster = M('#d0d0cf', { map: plasT, rough: .8, fold: [.03, 6, 0] }), ceil = M('#efeeea', { map: plasT, rough: .95, fold: [.02, 13, 0] }), brick = M('#ffffff', { map: brickT, rough: .88, bump: .007 }),
    wood = M('#ffffff', { map: woodT, rough: .34, swap: 1, bump: .0006 }), clad = M('#ffffff', { map: cladT, rough: .85, env: 'out', step: .45, bump: .01 }), marble = M('#ffffff', { map: marbleT, rough: .08 }), top = M('#ffffff', { map: topT, rough: .22 }),
    tile = M('#ffffff', { map: tileT, rough: .5, env: 'bath' }), tileW = M('#ffffff', { map: tileB, rough: .55, env: 'bath' }), terr = M('#ffffff', { map: terT, rough: .42, env: 'out', step: .3, bump: .002 }), teal = M('#ffffff', { map: tealT, rough: .12, env: 'bath', bump: .006, fold: [.03, 7, 0] }),
    honey = M('#e8cfa8', { map: pineT, rough: .45, step: .35 }), steel = M('#85898c', { rough: .5 }), chrome = M('#c9cccf', { rough: .18, metal: 1 }), bchrome = M('#d4d7da', { rough: .12, metal: 1, env: 'bath' }), dark = M('#2e3236', { rough: .55 }), odark = M('#2b2f33', { rough: .5, env: 'out', step: .45 }), black = M('#17181a', { rough: .45 }), grate = M('#ffffff', { map: gratT, rough: .5, two: 1, alphaTest: .5, pass: .5 }),
    sofaM = M('#7f8084', { map: weaveT, rough: .95, bump: .0012, fold: [.08, 6, 1] }), pipe = M('#d7d6d2', { rough: .9 }), oakTop = M('#e8e2da', { map: oakT, rough: .5, step: .1 }), oak = M('#b98d5c', { map: oakR, rough: .55 }), chairM = M('#b9b9bb', { map: velT, rough: .8, two: 1, fold: [.07, 9, 1] }), seam = M('#8c8c8f', { rough: .9 }), cover = M('#ffffff', { map: quiltT, rough: .9, bump: .006, fold: [.08, 6, 1] }), linen = M('#f1efe9', { rough: .9, fold: [.04, 9, 1] }),
    cab = M('#706d6d', { rough: .55 }), graph = M('#45484c', { rough: .5 }), fridge = M('#34363a', { rough: .33, metal: .35 }), blackG = M('#0b0c0d', { rough: .06 }), ovenG = M('#1c1512', { rough: .05 }), appl = M('#f3f3f1', { rough: .25 }), cream = M('#ebe4d2', { rough: .4 }),
    lampM = M('#f3ecdb', { rough: .55, two: 1, emissive: col('#4a412e') }), redV = M('#a31420', { rough: .7 }), gold = M('#c79a3c', { rough: .25, metal: 1, env: 'up' }), rugM = M('#ffffff', { map: rugT, rough: 1, step: .1 }), kmat = M('#ffffff', { map: kmatT, rough: 1 }), bmat = M('#ffffff', { map: bmatT, rough: 1, env: 'bath' }), thr = M('#ffffff', { map: throwT, rough: 1, two: 1, fold: [.12, 9, 1] }), rubber = M('#26282b', { rough: .95 }),
    porc = M('#f6f6f5', { rough: .1, env: 'bath' }), bwhite = M('#f1f1ef', { rough: .5, env: 'bath', fold: [.012, 5, 0] }), mirror = M('#c3ccd1', { rough: .55, metal: 1, env: 'bath' }), mirrorUp = M('#e8edf0', { rough: .55, metal: 1, env: 'up' }), mirrorIn = M('#e8edf0', { rough: .55, metal: 1 }), blind = M('#ffffff', { map: blindT, rough: .7 }), doorM = M('#c4c7c9', { map: plasT, rough: .6 }), redG = M('#b01524', { rough: .1, transparent: true, opacity: .75, skip: 1 }),
    glass = M('#dfeef4', { rough: .02, transparent: true, opacity: .10, depthWrite: false, two: 1, skip: 1 }), smoke = M('#3c5054', { rough: .5, transparent: true, opacity: .42, depthWrite: false, two: 1, skip: 1, env: 'bath' }),
    sheer = M('#ffffff', { rough: 1, transparent: true, opacity: .8, depthWrite: false, two: 1, pass: .55, cloth: 1 }), glow = gl('#fff6e6'), cyan = gl('#6fdcff'), bulb = gl('#ffd9a0');

  // ---------- helpers ----------
  const solids = [], lamps = [], lampsE = []; // lampsE — lamp intensity in the evening
  const add = (g, geo, m, x = 0, y = 0, z = 0, sh = true) => { const o = new T3.Mesh(geo, m); o.position.set(x, y, z); o.ud = { deco: DECO, cast: sh && !m.transparent }; g.add(o); return o; };
  const UB = new T3.BoxGeometry(1, 1, 1);
  const hit = (...a) => solids.push([...a.slice(0, 6), DECO]);
  const wuv = o => { o.ud.w = o.material.o.swap ? 2 : 1; return o; };
  const B = (g, m, x0, x1, y0, y1, z0, z1, h) => { const o = wuv(add(g, UB, m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); o.scale.set(x1 - x0, y1 - y0, z1 - z0); if (h) hit(x0, x1, y0, y1, z0, z1); return o; };
  // rounded box
  const S = (g, m, x0, x1, y0, y1, z0, z1, r = .012, puff = 0, seg = .14) => add(g, K.rb(x1 - x0, y1 - y0, z1 - z0, r, puff, seg, r > .012 ? 2 : 1), m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const cyl = (g, m, r, h, x, y, z, r2 = r, n = 20) => add(g, new T3.CylinderGeometry(r, r2, h, n), m, x, y, z);
  const aim2 = (o, a, b) => { const A = new T3.Vector3(...a), Bv = new T3.Vector3(...b); o.position.copy(A).lerp(Bv, .5); o.quaternion.setFromUnitVectors(new T3.Vector3(0, 1, 0), Bv.sub(A).normalize()); return o; }, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const bar = (g, m, a, b, r = .015) => aim2(add(g, new T3.BoxGeometry(r * 2, dist(a, b), r * 2), m), a, b);
  const rod = (g, m, a, b, r = .01, r2 = r, n = 10) => aim2(add(g, new T3.CylinderGeometry(r2, r, dist(a, b), n), m), a, b);
  const tube = (g, m, pts, r, rs = 6, seg) => add(g, K.tube(pts, r, rs, seg), m);
  const sph = (g, m, r, x, y, z, sy = 1) => { const o = add(g, new T3.SphereGeometry(r, 16, 12), m, x, y, z); o.scale.y = sy; return o; };
  const lathe = (g, m, p, x, y, z, n) => add(g, K.lathe(p, n), m, x, y, z);
  const decal = (g, m, x0, x1, y, z0, z1, th = .008, turn) => { // flat object with its own picture: rug, mat
    const f = turn ? (u, v) => [x0 + (x1 - x0) * v, 0, z0 + (z1 - z0) * u] : (u, v) => [x0 + (x1 - x0) * u, 0, z1 + (z0 - z1) * v], o = add(g, K.surf(Math.ceil((turn ? z1 - z0 : x1 - x0) / .12), Math.ceil((turn ? x1 - x0 : z1 - z0) / .12), f), m, 0, y + th, 0, false); return o; };
  const poly = (pts, holes = []) => { const s = new T3.Shape(pts.map(p => new T3.Vector2(...p))); holes.forEach(([a, b, c, d]) => s.holes.push(new T3.Path([[a, c], [a, d], [b, d], [b, c]].map(p => new T3.Vector2(...p))))); return s; };
  const wallZ = (g, m, pts, z, d, holes) => wuv(add(g, new T3.ExtrudeGeometry(poly(pts, holes), { depth: d, bevelEnabled: false }), m, 0, 0, z));
  const wallX = (g, m, pts, x, d, holes) => { const o = wuv(add(g, new T3.ExtrudeGeometry(poly(pts.map(([z, y]) => [-z, y]), (holes || []).map(([a, b, c, e]) => [-b, -a, c, e])), { depth: d, bevelEnabled: false }), m, x, 0, 0)); o.rotation.y = PI / 2; return o; };
  const slab = (g, m, pts, yf, th, holes) => { const q = new T3.ExtrudeGeometry(poly(pts, holes), { depth: th, bevelEnabled: false }), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getY(i), h = p.getZ(i); p.setXYZ(i, x, yf(x) + h, z); } for (let i = 0; i < p.count; i += 3) { const a = [p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)]; p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, ...a); } q.computeVertexNormals(); return wuv(add(g, q, m)); };
  const gable = (a, b) => [[a, 0], [b, 0], [b, roof(b)], ...(a < RX && b > RX ? [[RX, G.RY]] : []), [a, roof(a)]];
  const spiral = (x, y, z, r, t, d, a0 = 0) => Array.from({ length: 16 }, (_, i) => { const k = i / 15, a = a0 + d * k * t * 2 * PI, q = r * (1 - k * .8); return [x, y + Math.sin(a) * q, z + Math.cos(a) * q]; });

  // ---------- shell ----------
  slab(low, wood, [[0, 0], [W, 0], [W, D], [0, D]], () => -.2, .2);
  B(low, clad, -.4, W + .4, -.75, -.2, -.4, D + .2);
  const win = [[1, 2.55, .04, 2.25], [4.05, 5.4, .85, 2.2], [7.4, 8.75, .85, 2.2], [1.05, 2.55, F + .95, F + 1.5], [4.15, 5.6, F + .95, F + 1.5]];
  wallZ(frontG, white, gable(0, W), -.2, .2, win); wallZ(frontG, clad, gable(-.4, W + .4), -.4, .2, win);
  wallZ(low, white, gable(0, W), D, .2);
  wallX(low, brick, [[0, 0], [D, 0], [D, roof(0)], [0, roof(0)]], -.2, .2); hit(-1, 0, 0, 7, -1, D);
  const td = [[.06, .9, T, 2.95]];
  wallX(low, plaster, [[0, 0], [D, 0], [D, roof(W)], [0, roof(W)]], W, .2, td); wallX(low, clad, [[-.4, -.2], [D + .2, -.2], [D + .2, roof(W + .2)], [-.4, roof(W + .2)]], W + .2, .2, td);
  hit(-1, 1, 0, 7, -.4, 0); hit(1, W, 0, 7, -.4, 0); hit(W, W + .4, 0, 7, -.4, .06); hit(W, W + .4, 0, 7, .9, D); hit(0, W, 0, 7, D, D + .3);
  const sky = [.45, 1.6, 1.95, 2.85];
  slab(roofG, ceil, [[-.4, -.4], [RX, -.4], [RX, D + .2], [-.4, D + .2]], roof, .22, [sky]); slab(roofG, ceil, [[RX, -.4], [W + .4, -.4], [W + .4, D + .2], [RX, D + .2]], roof, .22);
  slab(roofG, odark, [[-.6, -.6], [RX, -.6], [RX, D + .3], [-.6, D + .3]], x => roof(x) + .23, .05, [sky]); slab(roofG, odark, [[RX, -.6], [W + .6, -.6], [W + .6, D + .3], [RX, D + .3]], x => roof(x) + .23, .05);
  slab(roofG, glass, [[.45, 1.95], [1.6, 1.95], [1.6, 2.85], [.45, 2.85]], x => roof(x) + .2, .01);
  slab(roofG, paint, [[.4, 1.9], [1.65, 1.9], [1.65, 2.9], [.4, 2.9]], x => roof(x) + .17, .04, [[.53, 1.52, 2.03, 2.77]]);
  // windows: frame, sashes, handles, sills
  const frame = (g, x0, x1, y0, y1, z, mid) => {
    const t = .055, fr = (a, b, c, d, q, w) => { S(g, paint, a, b, c, c + w, q, q + .075, .008); S(g, paint, a, b, d - w, d, q, q + .075, .008); S(g, paint, a, a + w, c + w, d - w, q, q + .075, .008); S(g, paint, b - w, b, c + w, d - w, q, q + .075, .008); }; fr(x0, x1, y0, y1, z, t);
    const m = (x0 + x1) / 2, list = mid ? [[x0 + .04, m + .01], [m - .01, x1 - .04]] : [[x0 + .04, x1 - .04]]; list.forEach(([a, b]) => fr(a, b, y0 + .04, y1 - .04, z + .025, .07)); B(g, glass, x0, x1, y0, y1, z + .04, z + .05);
    if (y1 - y0 > 1) { const hy = (y0 + y1) / 2 - .05; S(g, paint, m + .03, m + .055, hy, hy + .06, z + .1, z + .115, .004); S(g, paint, m + .032, m + .053, hy - .1, hy + .03, z + .13, z + .145, .006); }
  };
  win.forEach((w, i) => { frame(frontG, ...w, -.2, 1); if (i) S(frontG, paint, w[0] - .05, w[1] + .05, w[2] - .03, w[2], -.12, .15, .008); });
  S(frontG, paint, 1.06, 2.49, .95, 1.02, -.18, -.12, .008);
  for (let x = .95; x < 2.65; x += .11) B(frontG, odark, x, x + .02, .05, 1.1, -.52, -.5); B(frontG, odark, .9, 2.65, 1.08, 1.13, -.54, -.48);
  // sheer curtains with soft folds
  const curtain = (x0, x1, y1, k) => { const L = x1 - x0, n = Math.round(L / .007); add(frontG, K.surf(n, 12, (u, v) => { const x = x0 + L * u, a = .012 + .016 * v, q = v * v * .05 * Math.sin(k + u * 4); return [x + q * .6 + .012 * Math.sin(u * 37 + k), y1 - (y1 - .015) * v, .16 + a * Math.sin(u * L * 88 + k + .5 * Math.sin(u * 9 + v * 2 + k)) + q * .5 + .01 * v]; }), sheer, 0, 0, 0, false); };
  [[.75, 1.45], [2.1, 2.8], [3.75, 4.4], [5.05, 5.7], [7.1, 7.75], [8.35, 8.85]].forEach((c, i) => curtain(...c, 2.5, i * 1.7));
  [[.7, 2.85], [3.7, 5.75], [7.05, 8.9]].forEach(([a, b]) => { rod(frontG, paint, [a, 2.52, .16], [b, 2.52, .16], .013);[a, b].forEach(x => sph(frontG, paint, .024, x, 2.52, .16));[a + .15, b - .15].forEach(x => rod(frontG, paint, [x, 2.52, 0], [x, 2.52, .16], .008)); });
  const rad = (x0, x1, y) => { S(frontG, paint, x0, x1, y, y + .5, .05, .13, .01); for (let x = x0 + .035; x < x1 - .02; x += .034) B(frontG, paint, x, x + .018, y + .025, y + .475, .126, .137); B(frontG, paint, x0 - .002, x1 + .002, y + .495, y + .505, .045, .135); rod(frontG, paint, [x1 + .03, y + .06, .09], [x1 + .03, -.0 + (y > 2 ? F : 0), .09], .009); S(frontG, appl, x1 + .005, x1 + .06, y + .40, y + .45, .07, .12, .012); };
  rad(.1, .64, .15); rad(2.95, 3.6, .15); rad(5.9, 6.85, .15); rad(1.2, 2.35, F + .15);
  const sock = (g, x, y, z, n = 1, ax) => { for (let i = 0; i < n; i++) { const q = i * .075; if (ax) { S(g, appl, x - .01, x, y - .037, y + .037, z + q, z + q + .073, .006); const c = cyl(g, ax == 2 ? black : appl, .02, .004, x - .011, y, z + q + .036); c.rotation.z = PI / 2; } else { S(g, appl, x + q, x + q + .073, y - .037, y + .037, z, z + .01, .006); } } };

  // ---------- inner walls ----------
  wallZ(low, plaster, gable(6.9, W), 3.62, .13); hit(6.9, W, 0, 7, 3.6, 3.76);
  wallZ(low, brick, gable(4.75, 7), 3.3, .6); hit(4.75, 7, 0, 7, 3.3, 3.9);
  wallX(low, white, [[3.9, 0], [D, 0], [D, roof(6.82)], [3.9, roof(6.82)]], 6.74, .16, [[5.1, 5.88, .01, 2.05]]); hit(6.74, 6.9, 0, 2.8, 3.9, 5.1); hit(6.74, 6.9, 0, 2.8, 5.88, D); hit(6.7, 6.9, 2.9, 7, 3.9, D);
  B(low, white, 3.75, 3.93, 0, C, 3.3, 4.55); hit(3.75, 3.93, 0, C, 3.3, 4.55);
  const loftP = [[0, 0], [3.75, 0], [3.75, 3.3], [4.75, 3.3], [4.75, 3.9], [6.74, 3.9], [6.74, D], [2.7, D], [2.7, 4.4], [0, 4.4]];
  slab(loftG, ceil, loftP, () => C, .07); slab(loftG, wood, loftP, () => F - .03, .03);
  B(loftG, white, 3.7, 3.78, C - .12, F, 0, 3.3); B(loftG, white, 3.7, 4.75, C - .12, F, 3.25, 3.33);
  const rail = (ax, az, bx, bz) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / .125), dx = (bx - ax) / L, dz = (bz - az) / L, f = (x, z, y0, y1, r) => S(loftG, honey, x - r, x + r, y0, y1, z - r, z + r, .006, 0, .3);
    const N = Math.max(1, Math.round(L / 1.2)); for (let i = 0; i <= n; i++) if (i % Math.round(n / N)) f(ax + dx * L * i / n, az + dz * L * i / n, F + .06, F + .82, .014);
    for (let i = 0; i <= N; i++) f(ax + dx * L * i / N, az + dz * L * i / N, F - .2, F + 1, .035);
    [[F + .05, .03], [F + .8, .025], [F + 1, .04]].forEach(([y, r]) => aim2(add(loftG, K.rb(r * 2, L + r, r * 2, .008, 0, .2), honey), [ax, y, az], [bx, y, bz]));
    hit(Math.min(ax, bx) - .03, Math.max(ax, bx) + .03, F, F + 1, Math.min(az, bz) - .03, Math.max(az, bz) + .03);
  };
  rail(3.74, .05, 3.74, 3.28); rail(3.74, 3.28, 4.72, 3.28); rail(.05, 4.36, 2.7, 4.36); rail(2.74, 5.5, 2.74, 6.38);

  // ---------- stairs: steel frame and grated treads ----------
  const r = F / 17, step_ = (x0, x1, y, z0, z1) => { B(low, grate, x0 + .02, x1 - .02, y - .006, y - .002, z0, z1); B(low, steel, x0, x0 + .02, y - .04, y, z0, z1); B(low, steel, x1 - .02, x1, y - .04, y, z0, z1); };
  for (let i = 0; i < 6; i++) { const x = 2.6 - i * 1.6 / 6; step_(x - .28, x, r * (i + 1), 5.52, 6.34); }
  for (let i = 0; i < 5; i++) {
    const a0 = PI * i / 5, a1 = PI * (i + 1) / 5, e = a => { const s = -Math.sin(a), c = Math.cos(a), k = Math.min(s ? .94 / Math.abs(s) : 9, c ? .94 / Math.abs(c) : 9); return [1 + s * k, 5.42 + c * k]; };
    const pts = [[1, 5.42], e(a0)]; for (const q of [PI / 4, PI * 3 / 4]) if (q > a0 && q < a1) pts.push(e(q)); pts.push(e(a1));
    slab(low, grate, pts, () => r * (7 + i) - .006, .004); pts.forEach((p, k) => { const q = pts[(k + 1) % pts.length]; bar(low, steel, [p[0], r * (7 + i) - .02, p[1]], [q[0], r * (7 + i) - .02, q[1]], .012); });
  }
  for (let i = 0; i < 6; i++) { const x = 1 + i * 1.7 / 6; step_(x, x + .3, r * (12 + i) - (i == 5 ? .02 : 0), 4.46, 5.34); }
  const str = (a, b, h) => { const o = aim2(add(low, K.rb(h, dist(a, b), .012, .002, 0, .4), steel), a, b); return o; };
  [5.5, 6.36].forEach(z => bar(low, steel, [2.65, .05, z], [1, 6.3 * r, z], .04)); [4.44, 5.36].forEach(z => bar(low, steel, [.95, 10.6 * r, z], [2.7, F - .12, z], .045));
  B(low, steel, .95, 1.05, 0, 11 * r, 5.38, 5.48); bar(low, steel, [.06, 8.4 * r, 4.5], [1, 8.4 * r, 5.4], .03);
  rod(low, steel, [2.6, 1.05, 5.5], [1.02, 6 * r + .95, 5.5], .02); rod(low, steel, [1.02, 11 * r + .95, 5.36], [2.7, F + .98, 5.36], .02); rod(low, steel, [1.02, 11 * r + .95, 4.44], [2.7, F + .98, 4.44], .02);
  for (let i = 0; i <= 10; i++) { const k = i / 10; bar(low, steel, [2.6 - 1.58 * k, 6 * r * k + .05, 5.5], [2.6 - 1.58 * k, 6 * r * k + 1.02, 5.5], .009);[5.36, 4.44].forEach(z => bar(low, steel, [1.02 + 1.66 * k, 11 * r + 6 * r * k, z], [1.02 + 1.66 * k, 11 * r + 6 * r * k + .95, z], .009)); }
  hit(0, 2.7, 0, 1.6, 4.4, 5.4);

  // ---------- doors, closets ----------
  B(low, black, 4, 5, 0, 2.15, D - .03, D); S(low, doorM, 4.07, 4.93, .03, 2.08, D - .07, D - .02, .01);[1, 1.14].forEach((y, i) => { const c = cyl(low, chrome, .026, .012, 4.17, y + .02, D - .075); c.rotation.x = PI / 2; if (!i) rod(low, chrome, [4.17, y + .02, D - .11], [4.3, y + .02, D - .11], .009), rod(low, chrome, [4.17, y + .02, D - .08], [4.17, y + .02, D - .11], .009); }); const gz = cyl(low, chrome, .012, .01, 4.5, 1.5, D - .075); gz.rotation.x = PI / 2; S(low, rubber, 4.1, 4.9, .001, .014, 5.75, 6.25, .005);
  S(low, appl, 3.72, 3.86, 1.42, 1.6, D - .025, D - .001, .008); S(low, blackG, 3.74, 3.84, 1.49, 1.58, D - .028, D - .024, .002);
  // white panelled bathroom door, opens inwards
  S(low, paint, 6.9, 7.64, .01, 2.03, 5.862, 5.9, .004);[[.25, .9], [.98, 1.22], [1.3, 1.86]].forEach(([a, b]) => [[6.98, 7.24], [7.3, 7.56]].forEach(([p, q]) => { S(low, paint, p, q, a, b, 5.852, 5.863, .006); S(low, paint, p + .03, q - .03, a + .03, b - .03, 5.846, 5.856, .006); })); rod(low, chrome, [7.58, 1, 5.82], [7.47, 1, 5.82], .009); rod(low, chrome, [7.58, 1, 5.82], [7.58, 1, 5.865], .009);
  [[5.02, 5.1, 0, 2.1], [5.88, 5.96, 0, 2.1], [5.02, 5.96, 2.05, 2.13]].forEach(([a, b, c, d]) => S(low, paint, 6.715, 6.742, c, d, a, b, .006));
  // clothes: soft hanging shapes
  const clothT = ['#2b2d33', '#6f7277', '#8e1f2b', '#d9d3c6', '#39465a', '#a08a6e', '#1c1d20', '#b7b3ad'].map(c => M(c, { map: velT, rough: .95, fold: [.2, 8, 1] }));
  const hang = (g, x, y, z, w, h, i, ax) => { const o = add(g, K.surf(14, 8, (u, v) => { const a = u * 2 * PI, sh = v < .12 ? .12 + v * 6 : 1 - .06 * Math.sin(v * 9 + i), t = .024 * (1 + .25 * Math.sin(a * 3 + i + v * 3)) * (v < .12 ? .7 : 1), p = Math.cos(a) * w / 2 * Math.min(1, sh), q = Math.sin(a) * t; return ax ? [p, -v * h, q] : [q, -v * h, p]; }, .8, h, 1), clothT[i % 8], x, y, z); o.material.side = T3.DoubleSide; return o; };
  clothT.forEach(m => m.o.two = true);
  const pile = (g, x0, x1, y, z0, z1, n, k) => { for (let i = 0; i < n; i++) S(g, clothT[(i * 3 + k) % 8], x0 + rnd() * .012, x1 - rnd() * .012, y + i * .032, y + i * .032 + .034, z0 + rnd() * .012, z1 - rnd() * .02, .014); };
  { // hall: open closet in a niche
    const [x0, x1, z0, z1, h] = [4.78, 6.7, 3.92, 4.5, 2.7], m = (x0 + x1) / 2; B(low, black, x0, x0 + .03, 0, h, z0, z1); B(low, black, x1 - .03, x1, 0, h, z0, z1); B(low, black, x0, x1, h - .05, h, z0, z1); B(low, paint, x0, x1, 0, h, z0, z0 + .02); B(low, paint, m - .01, m + .01, 0, h, z0, z1 - .03);[.1, .5, .9, 1.9, 2.3].forEach(q => B(low, paint, x0 + .03, m, q, q + .02, z0, z1 - .03));[.1, 1.9, 2.3].forEach(q => B(low, paint, m, x1 - .03, q, q + .02, z0, z1 - .03));
    rod(low, chrome, [m, 1.82, 4.2], [x1, 1.82, 4.2], .012); for (let i = 0; i < 8; i++) hang(low, m + .1 + i * .1, 1.79, 4.2, .42, .8 + rnd() * .35, i * 3 + 1);
    pile(low, 4.9, 5.3, .92, 4.0, 4.35, 5, 0); pile(low, 5.35, 5.7, .92, 4.0, 4.35, 3, 3);[[4.9, .52], [5.3, .52], [4.95, .12], [5.35, .12]].forEach(([x, y]) => [0, .13].forEach(d => { S(low, blackG, x + d, x + d + .1, y, y + .03, 4.1, 4.4, .012); S(low, rubber, x + d, x + d + .1, y + .03, y + .1, 4.1, 4.26, .03); })); S(low, linen, 5.9, 6.4, 1.92, 2.14, 4.0, 4.4, .02); S(low, clothT[4], 4.95, 5.5, 1.92, 2.16, 4.0, 4.4, .05, .02); hit(4.75, 6.74, 0, 2.7, 3.9, 4.52);
  }
  { // upper level: closet by the wall
    const [x0, x1, z0, z1, y, h] = [6.16, 6.74, 3.92, D - .02, F, 2.02], t = .05, w = (z1 - z0) / 3; B(loftG, black, x0, x1, y + h - t, y + h, z0, z1); B(loftG, black, x0, x1, y, y + t, z0, z1); B(loftG, black, x0, x1, y, y + h, z0, z0 + t); B(loftG, black, x0, x1, y, y + h, z1 - t, z1); B(loftG, paint, x1 - .02, x1, y, y + h, z0, z1);[1, 2].forEach(i => B(loftG, paint, x0 + .03, x1, y + t, y + h - t, z0 + w * i - .01, z0 + w * i + .01));[.35, .7, 1.05, 1.4, 1.75].forEach(q => { B(loftG, paint, x0 + .03, x1, y + q, y + q + .02, z0, z0 + w); pile(loftG, x0 + .1, x1 - .08, y + q + .02, z0 + .1, z0 + .42, 3 + (q * 7 | 0) % 3, q * 10 | 0); if (q != .7) pile(loftG, x0 + .1, x1 - .08, y + q + .02, z0 + .46, z0 + .76, 2 + (q * 5 | 0) % 3, q * 13 | 0); }); B(loftG, paint, x0 + .03, x1, y + 1.75, y + 1.77, z0 + w, z1); rod(loftG, chrome, [6.45, y + 1.68, z0 + w], [6.45, y + 1.68, z1], .012);
    for (let i = 0; i < 13; i++) hang(loftG, 6.45, y + 1.65, z0 + w + .1 + i * .115, .42, .75 + rnd() * .4, i * 5 + 2, 1); S(loftG, clothT[2], 6.25, 6.68, y + 1.77, y + 1.95, 5.0, 5.5, .06, .02); hit(6.1, 6.74, F, 7, 3.9, D);
  }
  cyl(low, appl, .05, .06, 5.7, C - .03, 5.3); cyl(low, glow, .04, .004, 5.7, C - .062, 5.3); lamps.push([5.7, C - .1, 5.3, .42, .36, .28, 0]); lamps.push([3.3, C - .1, 5.7, .42, .36, .29, 0]);

  // ---------- living room: Mio Tesoro "Düsseldorf" corner sofa 337×144×85 ----------
  const pipeY = (pts) => tube(low, pipe, pts, .0045, 5);
  S(low, sofaM, .05, .3, .07, .62, .55, 3.52, .03); [[.35, .55], [3.52, 3.72]].forEach(([a, b], i) => { S(low, sofaM, .05, i ? 1.02 : 1.02, .06, .6, a, b, .02, [.008, .01, .008]); [a + .01, b - .01].forEach(z => pipeY([[.07, .603, z], [1.0, .603, z], [1.022, .58, z], [1.022, .1, z]])); });
  [[.56, 1.53, 1.04], [1.545, 2.515, 1.04], [2.53, 3.51, 1.5]].forEach(([a, b, x], i) => {
    S(low, sofaM, .28, x - .01, .07, .30, a, b, .018); const q = S(low, sofaM, .28, x, .285, .455, a + .004, b - .004, .035, [.008, .022, .004]); pipeY([[.3, .448, a + .015], [x - .02, .448, a + .015], [x - .002, .43, a + .03], [x - .002, .43, b - .03], [x - .02, .448, b - .015], [.3, .448, b - .015]]);
    const c = add(low, K.pil(b - a + .03, .56, .27, .34, 26, i * 2.1, .035), sofaM); c.rotation.order = 'YXZ'; c.position.set(.425, .69, (a + b) / 2); c.rotation.set(-.19 - i * .015, PI / 2 + (i - 1) * .02, 0);
  });
  [[.12, .42], [.95, .42], [.95, 3.65], [.12, 3.65], [1.42, 2.6], [1.42, 3.4]].forEach(([x, z]) => cyl(low, black, .022, .07, x, .035, z));
  add(low, K.surf(26, 14, (u, v) => { const x = .62 + u * 1.12, z = 2.68 + v * .62, w = .004 * Math.sin(u * 17 + v * 5) + .004 * Math.sin(v * 19); return x < 1.49 ? [x, .489 + w - .012 * ((x - .9) / .6) ** 2, z] : [1.514 + w, .481 - (x - 1.49) * 1.05, z + w]; }), thr); hit(0, 1.08, 0, .9, .33, 3.74); hit(1.08, 1.52, 0, .5, 2.5, 3.54);
  decal(low, rugM, 1.3, 3.35, 0, .6, 3.68, .011, 0);
  { // black chandelier with three arms
    const x = 2.2, z = 2.1; cyl(low, black, .055, .03, x, C - .015, z); rod(low, black, [x, C, z], [x, C - .42, z], .009); cyl(low, black, .016, .05, x, C - .26, z);
    const shade = (p, a, tl) => { const g = new T3.Group(); g.position.set(...p); g.rotation.set(0, a, 0); low.add(g); const q = (m, k) => add(g, K.surf(20, 8, (u, v) => { const t = u * 2 * PI, w = v * PI / 2, c = Math.cos(t), s = Math.sin(t), R0 = Math.sin(w) * k; return [R0 * (c > 0 ? .15 : .09) * c, Math.cos(w) * .085 * k - (c > 0 ? c * R0 * tl : 0), R0 * .082 * s]; }, 1, 1, 1), m); const o = q(blackS, 1), i = q(whiteS, .97); sph(g, glow, .028, 0, .015, 0); cyl(g, black, .014, .04, 0, .1, 0); };
    const blackS = M('#17181a', { rough: .4, two: 1 }), whiteS = M('#f4f3ee', { rough: .5, two: 1 });
    [[.95, .38, C - .20, 0], [-.72, -.52, C - .26, 1], [.12, .85, C - .52, 2]].forEach(([a, b, y, k]) => { const e = [x + a, y, z + b]; tube(low, black, k == 2 ? [[x, C - .40, z], [x + a * .4, C - .40, z + b * .4], [x + a * .55, C - .33, z + b * .6], e] : [[x, C - .26, z], [x + a * .5, (C - .26 + y) / 2, z + b * .5], e], .007); lampsE.push([e[0], y - .15, e[2], .95, .69, .42, 0]); shade([e[0], y - .11, e[2]], -Math.atan2(b, a), .02); });
  }
  sock(low, 3.3, .3, D - .011, 2);

  // ---------- dining: Soma Paprika table 200×90, Mio Tesoro "Franco" chairs ----------
  { const [x0, x1, z0, z1] = [5.35, 7.35, 1.15, 2.05]; add(low, K.surf(20, 9, (u, v) => [x0 + (x1 - x0) * v, .751, z0 + (z1 - z0) * u]), oakTop); B(low, oak, x0, x1, .734, .7505, z0, z1); [[x0 + .03, z0 + .03], [x1 - .03, z0 + .03], [x0 + .03, z1 - .03], [x1 - .03, z1 - .03]].forEach(([x, z]) => B(low, black, x - .025, x + .025, 0, .734, z - .025, z + .025)); [z0 + .03, z1 - .03].forEach(z => B(low, black, x0 + .05, x1 - .05, .694, .734, z - .0125, z + .0125)); [x0 + .03, x1 - .03].forEach(x => B(low, black, x - .0125, x + .0125, .694, .734, z0 + .05, z1 - .05)); hit(5.3, 7.4, 0, .8, 1.1, 2.1); }
  const spow = (s, e) => Math.sign(s) * Math.abs(s) ** e;
  const backG = K.surf(22, 18, (u, v) => { const q = u * 2 - 1, a = q * 1.22, e = (1 - Math.abs(q) ** 7) ** .5, th = v * 2 * PI, d = .021 * spow(Math.cos(th), .6) * e, tp = .84 - .30 * Math.abs(q) ** 2.6, bt = .43 + .02 * q * q, k = (1 + spow(Math.sin(th), .55)) / 2, y = (bt + tp) / 2 + (k - .5) * (tp - bt) * (.25 + .75 * e), R0 = .255 + d + .05 * k * (1 - Math.abs(q)), ln = .10 * k * (1 - q * q * .8); return [Math.sin(a) * R0 * .98, y, -.02 + Math.cos(a) * R0 * .9 + ln]; }, .8, .9, 0, 1);
  const seatG = K.rb(.47, .085, .45, .04, [.006, .014, .006], .07);
  const chair = (x, z, a) => {
    const g = new T3.Group(); g.position.set(x, 0, z); g.rotation.y = a; low.add(g); add(g, seatG, chairM, 0, .425, -.01); add(g, backG, chairM);
    [-.5, 0, .5].forEach(q => { const A = q * 1.22 * .62; add(g, K.tube([.47, .56, .66, .76, .82 - .1 * q * q].map(y => { const k = (y - .43) / .41, R0 = .255 - .0215 + .05 * k * (1 - Math.abs(A / 1.22)); return [Math.sin(A) * R0 * .98, y, -.02 + Math.cos(A) * R0 * .9 + .10 * k]; }), .0022, 4), seam); });
    [.58, .71].forEach(y => add(g, K.tube([-.8, -.45, 0, .45, .8].map(A => { const k = (y - .43) / .41, R0 = .255 - .0215 + .05 * k * (1 - Math.abs(A / 1.22)); return [Math.sin(A) * R0 * .98, y, -.02 + Math.cos(A) * R0 * .9 + .10 * k * (1 - (A / 1.22) ** 2 * .8)]; }), .0022, 4), seam));
    B(g, black, -.17, .17, .37, .385, -.16, .16); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([p, q]) => rod(g, black, [p * .235, 0, q * .225], [p * .15, .385, q * .14], .008, .015, 8));
  };
  [5.85, 6.85].forEach((x, i) => { chair(x, 2.2, .06 - i * .1); chair(x + .04, 1.0, PI + .05); }); chair(7.58, 1.6, PI / 2 + .05); chair(5.12, 1.58, -PI / 2);
  lathe(low, M('#d9c7a5', { map: weaveT, rough: 1 }), [[0, .005], [.12, .005], [.135, .03], [.138, .07], [.13, .1], [.12, .1], [.125, .07], [.12, .02], [0, .015]], 6.2, .752, 1.6); S(low, linen, 6.12, 6.28, .77, .86, 1.54, 1.66, .04, .01);
  [[6.1, 2.45], [8.3, 2.65]].forEach(([x, y]) => { lathe(low, lampM, [[.018, .42], [.05, .418], [.072, .39], [.085, .33], [.10, .27], [.14, .20], [.19, .13], [.228, .06], [.24, 0], [.232, 0], [.18, .13], [.09, .27], [.06, .38]], x, y, 1.65, 32); lampsE.push([x, y - .02, 1.65, 2, 1.42, .84, 0]); rod(low, paint, [x, y + .4, 1.65], [x, roof(x), 1.65], .003); sph(low, lampM, .045, x, y + .16, 1.65); cyl(low, paint, .05, .05, x, roof(x) - .03, 1.65); });

  // ---------- kitchen ----------
  const pull = (a, b, y, z, ax) => { const P = (u, d) => ax ? [z - d, y, u] : [u, y, z - d]; tube(low, chrome, [P(a, 0), P(a + .008, .022), P((a + b) / 2, .03), P(b - .008, .022), P(b, 0)], .0055, 6, 14); };
  B(low, graph, 7.85, 9.48, 0, .1, 3.08, 3.62); B(low, graph, 9.5, W, 0, .1, 1.3, 3.62); B(low, cab, 9.452, W, .1, .86, 1.3, 1.46); B(low, cab, 9.452, W, .1, .86, 2.06, 3.62); B(low, cab, 7.85, 9.452, .1, .86, 3.022, 3.62);
  const face = (a, b, y0, y1, ax) => ax ? S(low, cab, 9.432, 9.452, y0, y1, a + .002, b - .002, .003) : S(low, cab, a + .002, b - .002, y0, y1, 3.002, 3.022, .003);
  face(1.3, 1.455, .1, .855, 1); pull(1.33, 1.43, .8, 9.432, 1); [[.1, .475], [.48, .855]].forEach(([p, q]) => { face(2.065, 2.75, p, q, 1); pull(2.2, 2.62, q - .1, 9.432, 1); }); face(2.755, 2.995, .1, .855, 1);
  [[.1, .35], [.355, .605], [.61, .855]].forEach(([p, q]) => { face(7.86, 8.42, p, q); pull(7.98, 8.3, q - .07, 3.002); }); [[8.425, 8.83], [8.835, 9.12], [9.125, 9.43]].forEach(([a, b], i) => { face(a, b, .1, .855); pull(a + .05, a + .19, .8, 3.002); });
  // open corner shelf by the steps
  [.1, .37, .62].forEach(y => B(low, paint, 9.55, W - .02, y, y + .016, 1.02, 1.3)); B(low, paint, W - .02, W, .1, .86, 1.02, 1.3); B(low, paint, 9.55, W, .1, .86, 1.284, 1.3); [0, .09, .18].forEach(d => { lathe(low, glass, [[.028, 0], [.004, .006], [.004, .09], [.034, .13], [.03, .19]], 9.68 + d, .636, 1.15, 14); }); lathe(low, M('#b9a45a', { rough: .15 }), [[0, 0], [.04, 0], [.045, .05], [.035, .17], [.04, .18]], 9.75, .386, 1.15, 16); S(low, clothT[4], 9.85, 9.95, .386, .56, 1.1, 1.2, .01);
  S(low, top, 9.41, W, .86, .9, 1.0, 1.455, .006); S(low, top, 9.41, W, .86, .9, 2.06, 3.62, .006); S(low, top, 7.85, 9.42, .86, .9, 2.98, 3.62, .006); B(low, top, 9.99, W, .86, .9, 1.45, 2.06);
  wallX(low, marble, [[1.0, .9], [3.62, .9], [3.62, 1.5], [1.0, 1.5]], W - .012, .012); wallZ(low, marble, [[7.75, .9], [W, .9], [W, 1.5], [7.75, 1.5]], 3.608, .012);
  // cooker
  S(low, chrome, 9.43, 9.99, .02, .88, 1.46, 2.055, .004); B(low, black, 9.45, 9.98, 0, .09, 1.47, 2.045); S(low, blackG, 9.415, 9.99, .895, .91, 1.458, 2.057, .003); S(low, ovenG, 9.408, 9.43, .26, .7, 1.475, 2.04, .004); S(low, black, 9.404, 9.43, .7, .725, 1.475, 2.04, .003); rod(low, chrome, [9.375, .713, 1.52], [9.375, .713, 1.995], .01); [1.53, 1.985].forEach(z => rod(low, chrome, [9.375, .713, z], [9.41, .713, z], .007)); S(low, chrome, 9.41, 9.432, .735, .85, 1.465, 2.05, .003); [1.52, 1.585, 1.65, 1.865, 1.93, 1.995].forEach(z => { const c = cyl(low, black, .019, .025, 9.4, .795, z); c.rotation.z = PI / 2; }); { const c = cyl(low, appl, .028, .012, 9.406, .795, 1.757, .028, 24); c.rotation.z = PI / 2; }
  { const x = 9.72, z = 1.62, y = .912; lathe(low, cream, [[0, 0], [.082, 0], [.088, .015], [.08, .08], [.06, .125], [.045, .135], [.045, .142], [.02, .15], [0, .152]], x, y, z, 28); sph(low, black, .013, x, y + .16, z); tube(low, cream, [[x, y + .06, z - .07], [x, y + .09, z - .11], [x, y + .125, z - .135]], .012); tube(low, chrome, [[x, y + .10, z - .065], [x, y + .2, z - .055], [x, y + .225, z], [x, y + .2, z + .055], [x, y + .10, z + .065]], .004); rod(low, oak, [x, y + .222, z - .04], [x, y + .222, z + .04], .011); }
  // sink, tap, appliances
  { const gr = M('#c3bfb8', { map: plasT, rough: .6 }), x0 = 8.5, x1 = 9.02; S(low, gr, x0, x1, .9, .908, 3.08, 3.54, .004); S(low, blackG, x0 + .05, x1 - .05, .9085, .9095, 3.13, 3.43, .0004); S(low, M('#8d8a84', { rough: .6 }), x0 + .08, x1 - .08, .9095, .911, 3.16, 3.40, .0004); tube(low, appl, [[8.76, .9, 3.5], [8.76, 1.13, 3.5], [8.76, 1.2, 3.46], [8.76, 1.215, 3.4], [8.76, 1.19, 3.33], [8.76, 1.12, 3.31]], .013, 8); cyl(low, appl, .024, .05, 8.76, .93, 3.5); rod(low, appl, [8.76, .95, 3.5], [8.83, .97, 3.48], .007); }
  { const g = new T3.Group(); g.position.set(9.68, .9, 3.28); g.rotation.y = -.62; low.add(g); S(g, appl, -.23, .23, .01, .27, -.15, .17, .012); S(g, blackG, -.21, .1, .035, .245, -.156, -.148, .004); S(g, appl, .12, .215, .035, .245, -.154, -.148, .004); cyl(g, appl, .016, .012, .167, .08, -.158).rotation.x = PI / 2; S(g, black, -.18, .0, .272, .50, -.1, .1, .02); S(g, chrome, -.17, -.01, .3, .32, -.103, -.098, .002); lathe(g, linen, [[.015, 0], [.055, 0], [.055, .23], [.015, .23]], .12, .272, 0); }
  S(low, redG, 9.2, 9.31, .9, 1.1, 3.3, 3.42, .02); S(low, linen, 9.195, 9.315, 1.1, 1.125, 3.295, 3.425, .008); S(low, appl, 9.08, 9.13, .91, .99, 3.45, 3.5, .01);
  sock(low, W - .012, 1.12, 1.1, 2, 1); sock(low, W - .012, 1.16, 2.35, 2, 1); sock(low, W - .0, 1.95, 2.0, 1, 1); sock(low, W - .0, 1.65, 1.35, 1, 1);
  // Beko fridge 54×60×201
  S(low, fridge, 7.14, 7.68, .04, .70, 2.96, 3.02, .012); S(low, fridge, 7.14, 7.68, .715, 2.01, 2.96, 3.02, .012); S(low, graph, 7.145, 7.675, .03, 2.0, 3.02, 3.6, .006); B(low, chrome, 7.15, 7.67, .70, .712, 2.972, 3.0); S(low, blackG, 7.33, 7.49, 1.72, 1.79, 2.956, 2.962, .002); S(low, chrome, 7.38, 7.44, 1.86, 1.872, 2.957, 2.962, .001); hit(7.05, W, 0, 2, 2.93, 3.62); hit(9.4, W, 0, 1, 1.0, 3.62);
  decal(low, kmat, 8.66, 9.28, 0, 1.25, 2.3, .008, 1); for (let i = 0; i < 22; i++) [1.25, 2.3].forEach((z, k) => bar(low, linen, [8.675 + i * .0285, .006, z], [8.675 + i * .0285 + rnd() * .012, .004, z + (k ? .05 : -.05)], .003));
  // steps to the terrace
  for (let i = 0; i < 4; i++) { const x0 = 9.05 + i * .22, x1 = i == 3 ? W : 9.27 + i * .22, y = T * (i + 1) / 4; S(low, honey, x0 - .02, x1, y - .03, y, .02, .92, .006); B(low, honey, x0, x1, i ? 0 : 0, y - .03, .02, .92); } hit(9.05, W, 0, T + .9, .92, .98); S(low, honey, 9.07, 9.13, 0, 1.0, .92, .98, .008); S(low, honey, 9.82, 9.88, T, 1.5, .92, .98, .008); aim2(add(low, K.rb(.07, 1.0, .05, .014, 0, .2), honey), [9.04, .98, .95], [9.92, 1.53, .95]);
  [[.06, .13], [.83, .9]].forEach(([a, b]) => S(low, paint, W + .08, W + .16, T, 2.95, a, b, .008)); S(low, paint, W + .08, W + .16, 2.88, 2.95, .06, .9, .008); S(low, blind, W + .05, W + .1, 2.55, 2.9, .12, .84, .004); rod(low, paint, [W + .06, T + 1, .84], [W + .06, T + 1.12, .84], .009);
  S(low, blackG, 9.3, 9.4, T * .5, T * .5 + .07, .3, .56, .025); // shoes on the steps

  // ---------- bathroom ----------
  const BC = 3, spotM = gl('#fffdf8', { toneMapped: false }); slab(low, tile, [[6.9, 3.75], [W, 3.75], [W, D], [6.9, D]], () => 0, .008);
  wallZ(low, bwhite, gable(6.9, W), D - .006, .006); wallX(low, bwhite, [[5.07, 0], [D, 0], [D, roof(W)], [5.07, roof(W)]], W - .006, .006); wallX(low, bwhite, [[3.75, 0], [5.1, 0], [5.1, roof(6.9)], [3.75, roof(6.9)]], 6.9, .006); wallZ(low, bwhite, [[7.9, 2.15], [W, 2.15], [W, roof(W)], [7.9, roof(7.9)]], 3.75, .006);
  B(low, tileW, 6.906, 7.95, 0, 1.25, 3.76, 4.25); B(low, tileW, 6.9, 7.96, 1.25, 1.262, 3.75, 4.26); B(low, bwhite, 6.906, 7.95, 1.262, roof(7.95), 3.75, 4.22); hit(6.9, 7.95, 0, 7, 3.75, 4.25);
  { const x = 7.45, z = 4.25; add(low, K.surf(28, 14, (u, v) => { const a = u * 2 * PI, k = v, c = Math.cos(a), s = Math.sin(a), w = (.10 + .08 * k ** .5) * spow(s, .75), L = (.12 + .145 * k ** .7), q = z + .0 + L + L * spow(c, .7); return [x + w, .10 + .30 * k, Math.max(z, q)]; }, 1, 1, 1), porc); S(low, porc, x - .18, x + .18, .398, .415, z + .005, z + .53, .008); S(low, porc, x - .182, x + .182, .418, .44, z + .02, z + .535, .011, [0, .006, 0]); S(low, bchrome, 7.33, 7.57, .97, 1.14, z, z + .012, .006);[[7.42, .05], [7.49, .035]].forEach(([q, r0]) => { const c = cyl(low, chrome, r0, .006, q, 1.055, z + .014, r0, 28); c.rotation.x = PI / 2; }); hit(7.25, 7.65, 0, .5, 4.2, 4.8); }
  wallZ(low, teal, [[7.95, 0], [W, 0], [W, 2.15], [7.95, 2.15]], 3.756, .012);
  S(low, bwhite, 7.98, 8.78, .14, .8, 3.77, 4.22, .003); [[7.982, 8.378], [8.382, 8.778]].forEach(([a, b]) => S(low, bwhite, a, b, .142, .795, 4.222, 4.24, .003)); S(low, bwhite, 7.96, 8.8, .8, .83, 3.77, 4.26, .005); [8.03, 8.72].forEach(x => B(low, bchrome, x - .015, x + .015, 0, .14, 4.15, 4.18));
  lathe(low, porc, [[0, .005], [.1, .005], [.15, .03], [.195, .08], [.212, .13], [.205, .135], [.185, .09], [.13, .035], [0, .025]], 8.36, .83, 4.03, 36).scale.set(1.12, 1, .92); cyl(low, bchrome, .02, .004, 8.36, .858, 4.03);
  S(low, bchrome, 8.34, 8.38, .83, 1.12, 3.79, 3.83, .006); S(low, bchrome, 8.342, 8.378, 1.09, 1.11, 3.8, 3.97, .005); S(low, bchrome, 8.345, 8.375, 1.122, 1.13, 3.78, 3.86, .003);
  const rmir = (x, m0, m1) => { const a = cyl(low, m0, .345, .012, x, 1.62, 3.786, .345, 48); a.rotation.x = PI / 2; const b = cyl(low, m1, .33, .02, x, 1.62, 3.808, .33, 48); b.rotation.x = PI / 2; }; rmir(8.36, cyan, mirror); for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI; lamps.push([8.36 + Math.cos(a) * .37, 1.62 + Math.sin(a) * .37, 3.815, .004, .026, .038, 0]); }
  // shower: tiles, sliding smoked glass, rain head
  wallX(low, tileW, [[3.76, 0], [4.95, 0], [4.95, 2.15], [3.76, 2.15]], W - .016, .012); B(low, tile, 8.85, W, 0, .1, 3.76, 4.95); B(low, tileW, 8.95, W, 0, 2.15, 4.95, 5.07); B(low, bwhite, 8.96, W, 0, 2.148, 5.07, 5.074); hit(8.82, W, 0, 2.2, 3.76, 5.07);
  B(low, smoke, 8.87, 8.878, .1, 2.05, 3.78, 4.42); B(low, smoke, 8.845, 8.853, .1, 2.05, 4.34, 4.95); S(low, bchrome, 8.83, 8.845, 2.02, 2.05, 3.77, 4.97, .002); [3.95, 4.3, 4.5, 4.85].forEach(z => { const c = cyl(low, bchrome, .025, .03, 8.85, 2.06, z, .025, 24); c.rotation.z = PI / 2; }); { const c = cyl(low, bchrome, .03, .05, 8.85, 1.05, 4.42, .03, 24); c.rotation.z = PI / 2; } B(low, bchrome, 8.845, 8.885, .1, .115, 3.77, 4.95);
  rod(low, bchrome, [9.95, 1, 4.35], [9.95, 2.15, 4.35], .011); tube(low, bchrome, [[9.95, 2.1, 4.35], [9.95, 2.2, 4.35], [9.85, 2.22, 4.35], [9.65, 2.2, 4.35]], .011); cyl(low, bchrome, .125, .012, 9.62, 2.17, 4.35, .125, 32); S(low, bchrome, 9.9, 9.98, 1.0, 1.04, 4.22, 4.48, .01); tube(low, bchrome, [[9.93, 1, 4.28], [9.88, .75, 4.22], [9.86, .95, 4.14], [9.92, 1.5, 4.2]], .007); cyl(low, bchrome, .04, .02, 9.9, 1.55, 4.2).rotation.z = 1;
  // Beko washing machine
  S(low, porc, 9.43, W - .03, .02, .85, 5.3, 5.9, .012); { const c = add(low, new T3.TorusGeometry(.17, .028, 12, 36), bwhite, 9.425, .43, 5.6); c.rotation.y = PI / 2; const d = sph(low, blackG, .148, 9.44, .43, 5.6); d.scale.set(.25, 1, 1); } S(low, blackG, 9.424, 9.432, .745, .80, 5.52, 5.68, .003); { const c = cyl(low, bchrome, .03, .03, 9.42, .772, 5.45, .03, 24); c.rotation.z = PI / 2; } S(low, bwhite, 9.424, 9.431, .735, .81, 5.7, 5.88, .003); hit(9.4, W, 0, .9, 5.25, 5.95); S(low, linen, 9.55, 9.9, .85, 1.05, 5.4, 5.75, .03);
  decal(low, bmat, 8.0, 8.8, .008, 4.4, 4.95, .006); [[7.55, 5.3], [8.35, 4.7], [8.3, 5.7], [9.5, 4.4], [9.4, 5.6]].forEach(([x, z]) => { const y = BC; cyl(roofG, bwhite, .045, .1, x, y - .05, z); cyl(roofG, spotM, .036, .004, x, y - .102, z); lamps.push([x, y - .14, z, .17, .16, .15, 0]); });
  // stretch ceiling at 3 m with a hatch; a hidden lamp above it keeps the wall tops from going black in the whole-house view
  slab(roofG, M('#f2f2f1', { rough: .98, env: 'bath' }), [[6.9, 3.75], [W, 3.75], [W, D], [6.9, D]], () => BC, .02); { const [a, b, c, d] = [7.62, 8.12, 4.8, 5.42], g = M('#c9c9c7', { rough: .6, env: 'bath' }); B(roofG, g, a, b, BC - .004, BC, c, c + .012); B(roofG, g, a, b, BC - .004, BC, d - .012, d); B(roofG, g, a, a + .012, BC - .004, BC, c, d); B(roofG, g, b - .012, b, BC - .004, BC, c, d); }
  [[7.7, 5.1], [9.1, 5.1]].forEach(([x, z]) => lamps.push([x, 3.45, z, .22, .22, .21, 0]));

  // soft fill light: the phone camera lifts shadows in the photos the same way
  [[4.9, 4.9, 5.1, .30], [6.4, 4.5, 1.8, .42], [8.4, 4.1, 1.9, .30], [2.6, 4.6, 3.4, .22], [2.4, 2.4, 2.6, .16]].forEach(([x, y, z, k]) => lamps.push([x, y, z, k, k * .98, k * .95, 0]));
  // ---------- bedroom and upper level ----------
  const y = F, zc = 1.575;
  S(loftG, linen, .14, 2.12, y + .30, y + .44, .78, 2.37, .04); S(loftG, cover, .55, 2.17, y + .22, y + .60, .735, 2.415, .07, [0, .025, 0], .1); S(loftG, linen, .13, .62, y + .42, y + .57, .77, 2.38, .05); bar(loftG, black, [.1, y + .28, .76], [2.2, y + .28, .76], .014); bar(loftG, black, [.1, y + .28, 2.39], [2.2, y + .28, 2.39], .014);
  const pilM = M('#f3f1ec', { map: velT, rough: .9, fold: [.09, 7, 1] });[1.17, 1.98].forEach((z, i) => { const p = add(loftG, K.pil(.70, .50, .19, .40, 24, i * 1.7 + .5, .05), pilM); p.rotation.order = 'YXZ'; p.position.set(.42, y + .67, z); p.rotation.set(-PI / 2 + .24, PI / 2 + (i - .5) * .1, 0); });
  [[.09, 1.16, 1], [2.22, .86, 0]].forEach(([x, h, hd]) => { // wrought headboards
    const z0 = .75, z1 = 2.4, ar = k => y + h - .12 + .26 * Math.sin(k * PI) ** 1.4; [z0, z1].forEach(z => { cyl(loftG, black, .019, h, x, y + h / 2, z); sph(loftG, black, .03, x, y + h + .02, z); }); tube(loftG, black, Array.from({ length: 17 }, (_, i) => [x, ar(i / 16), z0 + (z1 - z0) * i / 16]), .013); bar(loftG, black, [x, y + .36, z0], [x, y + .36, z1], .011); const m = y + h - .22; tube(loftG, black, Array.from({ length: 13 }, (_, i) => [x, m - .02 + .10 * Math.sin(i / 12 * PI), z0 + (z1 - z0) * i / 12]), .010);
    for (let i = 1; i < 10; i++) { const k = i / 10, z = z0 + (z1 - z0) * k; if (!hd && i % 3 == 0) continue; rod(loftG, black, [x, y + .36, z], [x, m - .02 + .10 * Math.sin(k * PI), z], .006); } if (!hd) [.18, .5, .82].forEach(k => { const z = z0 + (z1 - z0) * k; tube(loftG, black, Array.from({ length: 17 }, (_, i) => { const a = i / 16 * 2 * PI; return [x, y + .5 + .13 * Math.sin(a), z + .15 * Math.cos(a)]; }), .006); });
    [-1, 1].forEach(s => { tube(loftG, black, spiral(x, m + .15, zc + s * .13, .075, 1.3, s, s > 0 ? PI : 0), .006, 5, 34); tube(loftG, black, spiral(x, m + .10, zc + s * .42, .055, 1.2, -s, PI / 2), .005, 5, 30); tube(loftG, black, [[x, m + .08, zc], [x, m + .06, zc + s * .22], [x, m + .13, zc + s * .34], [x, m + .02, zc + s * .6]], .006); });
  });
  hit(0, 2.25, y, y + .7, .7, 2.45);
  { const [x0, x1, z0, z1, h] = [.04, .40, 2.62, 3.02, .43]; B(loftG, oak, x0, x1, y + h - .018, y + h, z0, z1); B(loftG, oak, x0, x1, y + .12, y + .138, z0, z1); B(loftG, oak, x0, x1, y + .138, y + h - .018, z0, z0 + .018); B(loftG, oak, x0, x1, y + .138, y + h - .018, z1 - .018, z1); B(loftG, oak, x0, x0 + .01, y + .12, y + h, z0, z1); S(loftG, graph, x1 - .02, x1 + .002, y + .26, y + h - .022, z0 + .02, z1 - .02, .003); B(loftG, oak, x0, x1 - .02, y + .25, y + .26, z0, z1); [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([p, q]) => rod(loftG, black, [p ? x1 : x0 + .03, y, q ? z1 + .01 : z0 - .01], [p ? x1 - .05 : x0 + .05, y + .12, q ? z1 - .05 : z0 + .05], .011, .02, 8)); rod(loftG, black, [x1 + .015, y + .3, 2.82], [x1 + .015, y + .37, 2.82], .006); S(loftG, redV, .1, .3, y + .139, y + .165, 2.7, 2.92, .004); S(loftG, clothT[4], .11, .29, y + .166, y + .186, 2.71, 2.9, .004); hit(0, .5, y, y + .6, 2.6, 3.1); }
  // vanity table and red bench: present in photos but shown only when decor is on
  DECO = true;
  S(loftG, paint, 3.9, 5.1, y + .755, y + .785, 5.95, 6.4, .004); B(loftG, paint, 3.94, 5.06, y + .64, y + .755, 5.985, 6.4); [[3.95, 4.49], [4.51, 5.05]].forEach(([a, b]) => S(loftG, paint, a, b, y + .645, y + .75, 5.97, 5.986, .003)); [3.93, 5.07].forEach(x => [5.985, 6.38].forEach(z => B(loftG, paint, x - .022, x + .022, y, y + .755, z - .02, z + .02)));
  S(loftG, redV, 4, 5.05, y + .03, y + .45, 5.35, 5.8, .025, [.004, .012, .004]); hit(3.9, 5.1, y, y + .8, 5.35, D);
  lathe(loftG, gold, [[0, 0], [.06, 0], [.085, .03], [.095, .08], [.075, .14], [.03, .18], [.012, .2], [.012, .24]], 4.12, y + .785, 6.2); lathe(loftG, black, [[.1, 0], [.1, .16], [.097, .16], [.097, 0]], 4.12, y + 1.02, 6.2, 28); S(loftG, black, 4.42, 4.82, y + .79, y + 1.12, 6.3, 6.325, .004).rotation.x = .12; { const m = S(loftG, mirrorUp, 4.435, 4.805, y + .805, y + 1.105, 6.292, 6.299, .002); m.rotation.x = .12; } S(loftG, M('#e79bb0', { rough: .4 }), 4.92, 5.0, y + .785, y + .92, 6.2, 6.28, .03); [[4.3, .06], [4.36, .09], [4.33, .05]].forEach(([x, h], i) => cyl(loftG, [gold, glass, linen][i] == glass ? porc : [gold, porc, linen][i], .016, h, x, y + .785 + h / 2, 6.08 + i * .04));
  DECO = false;

  // ---------- terrace ----------
  const tp = [[3.5, -1.63], [13.6, -1.63], [13.6, 4.3], [W + .4, 4.3], [W + .4, -.4], [3.5, -.4]]; slab(low, terr, tp, () => T - .2, .2); slab(low, odark, tp.map(([x, z]) => [x + (x > 13 ? .25 : x < 4 ? -.2 : 0), z + (z < -1 ? -.25 : z > 4 ? .25 : 0)]), () => -.1, .45);
  const tr = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / .12); for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; B(low, odark, x - .012, x + .012, T + .06, T + 1.15, z - .018, z + .018); } [T + .08, T + 1.15].forEach(q => bar(low, odark, [ax, q, az], [bx, q, bz], .022)); hit(Math.min(ax, bx) - .03, Math.max(ax, bx) + .03, T, T + 1.2, Math.min(az, bz) - .03, Math.max(az, bz) + .03); };
  tr(3.5, -1.6, 13.57, -1.6); tr(13.57, -1.6, 13.57, 4.27); tr(13.57, 4.27, W + .42, 4.27); tr(3.53, -1.6, 3.53, -.4); { const c = cyl(low, M('#e8e8e6', { rough: .5, env: 'out' }), .09, .06, W + .43, T + 2.35, 1.5, .09, 24); c.rotation.z = PI / 2; }

  // ---------- decor for visualisation: these items are not in the flat ----------
  DECO = true;
  {
    const leafM = ['#3f6b3a', '#54803f', '#2f5733', '#7c9a5c'].map(c => M(c, { rough: .45, two: 1 })), soilM = M('#3a2c22', { rough: 1 }), potW = M('#e9e6df', { map: plasT, rough: .7 }), potT = M('#b5694a', { map: plasT, rough: .8 }), potB = M('#3a3d40', { map: plasT, rough: .7 }), basket = M('#c2a071', { map: weaveT, rough: 1, bump: .004 }), stemM = M('#6b5a3c', { rough: .8 });
    const cush = { t: M('#b0603f', { map: weaveT, rough: 1, fold: [.13, 9, 1] }), n: M('#33475f', { map: weaveT, rough: 1, fold: [.13, 9, 1] }), c: M('#e9e1d0', { map: weaveT, rough: 1, fold: [.13, 9, 1] }), g: M('#77805f', { map: weaveT, rough: 1, fold: [.13, 9, 1] }) }, book = ['#8a3b32', '#2f4a5c', '#d8cbb2', '#5d6b52', '#c08a3e', '#24272b'].map(c => M(c, { rough: .7 })), page = M('#f3eee2', { rough: .9 });
    const leaf = (g, m, p, yaw, pitch, L, w, bend = .6) => { const cy = Math.cos(yaw), sy = Math.sin(yaw); add(g, K.surf(6, 2, (u, v) => { const a = pitch - bend * u, r1 = L * u, d = r1 * Math.cos(pitch - bend * u / 2), h = r1 * Math.sin(pitch - bend * u / 2), q = (v - .5) * w * Math.sin(Math.PI * Math.min(1, .06 + u * .97)) ** .8, k = Math.abs(v - .5) * w * .35 * Math.sin(Math.PI * u); return [p[0] + cy * d - sy * q, p[1] + h + k, p[2] + sy * d + cy * q]; }), m); };
    const pot = (g, m, x, y, z, r, h) => { lathe(g, m, [[0, 0], [r * .74, 0], [r * .8, .01], [r, h], [r * .93, h], [r * .9, h * .9], [0, h * .9]], x, y, z, 28); };
    const ficus = (g, x, y, z, h, pm, r1 = .17, ph = .32, n = 60) => { pot(g, pm, x, y, z, r1, ph); for (let s = 0; s < 3; s++) { const a = s * 2.1 + x, top = h * (.8 + .2 * rnd()), tx = x + Math.cos(a) * .16 * h, tz = z + Math.sin(a) * .16 * h; const P = k => [x + (tx - x) * k ** 1.3, y + ph * .9 + (top - ph) * k, z + (tz - z) * k ** 1.3]; tube(g, stemM, [P(0), P(.4), P(.75), P(1)], .009); for (let i = 0; i < n / 3; i++) { const k = .28 + .72 * i / (n / 3), q = P(k); leaf(g, leafM[(i + s) % 4], q, i * 2.4 + s, .7 - rnd() * .7, .17 + rnd() * .10, .09 + rnd() * .04, .9); } } };
    const palm = (g, x, y, z, h, pm, r1 = .18, ph = .34) => { pot(g, pm, x, y, z, r1, ph); for (let i = 0; i < 17; i++) { const a = i * 2.4, t = .75 + (i % 4) * .18, L = h * (.5 + rnd() * .28); leaf(g, leafM[i % 3], [x + Math.cos(a) * .03, y + ph * .9, z + Math.sin(a) * .03], a, t + .5, L * 1.25, .085 + rnd() * .03, .75 + rnd() * .4); } };
    const herb = (g, x, y, z, s, pm) => { pot(g, pm, x, y, z, .05 * s, .09 * s); for (let i = 0; i < 20; i++) leaf(g, leafM[i % 4], [x + (rnd() - .5) * .05 * s, y + .08 * s + rnd() * .05 * s, z + (rnd() - .5) * .05 * s], i * 2.4, 1.1 - rnd() * .8, (.07 + rnd() * .05) * s, .035 * s); };
    const pillow = (g, m, x, y, z, s, rx, ry, rz) => { const p = add(g, K.pil(s * 1.04, s * 1.04, .17, .42, 20, x * 9 + z * 5), m, x, y, z); p.rotation.set(rx, ry, rz, 'YXZ'); };
    const art = (w, h, f) => { const t = canvasTex(Math.round(w * 400), Math.round(h * 400), f); t.repeat.set(1, 1); return M('#ffffff', { map: t, rough: .9 }); };
    const frameP = (g, m, w, h, x, y, z, ry, fr = black, mat = .05) => { const q = new T3.Group(); q.position.set(x, y, z); q.rotation.y = ry; g.add(q); [[-w / 2, w / 2, h / 2 - .018, h / 2], [-w / 2, w / 2, -h / 2, -h / 2 + .018], [-w / 2, -w / 2 + .018, -h / 2, h / 2], [w / 2 - .018, w / 2, -h / 2, h / 2]].forEach(([a, b, c, d]) => B(q, fr, a, b, c, d, 0, .03)); B(q, page, -w / 2 + .01, w / 2 - .01, -h / 2 + .01, h / 2 - .01, .002, .01); add(q, new T3.PlaneGeometry(w - mat * 2, h - mat * 2), m, 0, 0, .013, false); };
    const blob = (pal, n) => (g, w, h) => { g.fillStyle = pal[0]; g.fillRect(0, 0, w, h); for (let i = 1; i < n; i++) { g.fillStyle = pal[i % pal.length]; g.beginPath(); const x = rnd() * w, y0 = h * (i / n) + rnd() * h * .2; g.moveTo(0, y0); g.bezierCurveTo(w * .3, y0 - h * .25 * rnd(), w * .6, y0 + h * .25 * rnd(), w, y0 - h * .1); g.lineTo(w, h); g.lineTo(0, h); g.fill(); } g.fillStyle = pal[pal.length - 1]; g.beginPath(); g.arc(w * .68, h * .24, w * .11, 0, 7); g.fill(); noise(g, w, h, .06, w * h / 12); };
    const botan = (g, w, h) => { g.fillStyle = '#f4efe3'; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = '#4c6346'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(w / 2, h * .92); g.quadraticCurveTo(w * .46, h * .5, w * .54, h * .12); g.stroke(); for (let i = 0; i < 9; i++) { const y0 = h * (.2 + i * .07), s = i % 2 ? 1 : -1; g.beginPath(); g.ellipse(w / 2 + s * w * .16, y0, w * .15, h * .026, -s * .55, 0, 7); g.fill(); } };
    const stack = (g, x, y, z, n, a, k = 0) => { let h = 0; for (let i = 0; i < n; i++) { const t = .018 + rnd() * .018, w = .19 + rnd() * .05, q = new T3.Group(); q.position.set(x, y + h, z); q.rotation.y = a + (rnd() - .5) * .4; g.add(q); B(q, book[(i + k) % 6], -w / 2, w / 2, 0, .003, -.07, .07); B(q, book[(i + k) % 6], -w / 2, w / 2, t - .003, t, -.07, .07); B(q, book[(i + k) % 6], -w / 2, -w / 2 + .003, 0, t, -.07, .07); B(q, page, -w / 2 + .003, w / 2 - .005, .003, t - .003, -.066, .066); h += t; } return h; };
    const candle = (g, x, y, z, h) => { cyl(g, linen, .032, h, x, y + h / 2, z); rod(g, black, [x, y + h, z], [x, y + h + .012, z], .0015); };

    // living room
    const tx = 2.25, tz = 1.75; add(low, K.surf(1, 1, (u, v) => [0, 0, 0]), black).visible = false; cyl(low, oak, .40, .028, tx, .386, tz, .40, 48); for (let i = 0; i < 3; i++) { const a = i * 2.094 + .4; rod(low, black, [tx + Math.cos(a) * .34, .012, tz + Math.sin(a) * .34], [tx + Math.cos(a) * .2, .374, tz + Math.sin(a) * .2], .011); } hit(tx - .38, tx + .38, 0, .42, tz - .38, tz + .38);
    stack(low, tx - .13, .4, tz + .1, 3, .5); lathe(low, potT, [[0, 0], [.05, 0], [.075, .05], [.07, .11], [.03, .16], [.028, .19], [.036, .2]], tx + .14, .4, tz - .1, 26); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = [tx + .14, .59, tz - .1], e = [q[0] + Math.cos(a) * (.05 + .02 * i), .82 + rnd() * .16, q[2] + Math.sin(a) * (.05 + .02 * i)]; tube(low, stemM, [q, [q[0] + (e[0] - q[0]) * .3, .7, q[2] + (e[2] - q[2]) * .3], e], .002, 4, 6); for (let k = 0; k < 5; k++) sph(low, k % 2 ? cush.c : linen, .011, e[0] + (rnd() - .5) * .05, e[1] - k * .022, e[2] + (rnd() - .5) * .05); } candle(low, tx + .05, .4, tz + .22, .07);
    pillow(low, cush.t, .60, .66, .78, .44, 0, PI / 2 - .12, -.0); pillow(low, cush.c, .70, .63, 1.06, .38, -.25, PI / 2 + .12, 0); pillow(low, cush.n, .62, .66, 3.24, .44, 0, PI / 2 + .15, 0); pillow(low, cush.g, .70, .63, 2.93, .38, -.25, PI / 2 - .1, 0);
    ficus(low, 3.28, 0, .52, 1.65, basket, .19, .34, 66); hit(3.08, 3.5, 0, 1.5, .3, .74);
    { const x = .42, z = 4.02; cyl(low, black, .14, .02, x, .01, z, .14, 32); rod(low, black, [x, .02, z], [x, 1.5, z], .01); lathe(low, lampM, [[.2, 0], [.15, .24], [.145, .24], [.195, 0]], x, 1.38, z, 32); sph(low, bulb, .04, x, 1.48, z); lamps.push([x, 1.45, z, .30, .21, .12, 1]); }
    const a1 = art(.6, .8, blob(['#efe6d6', '#c97f58', '#33475f', '#d9b48a', '#8a3b32'], 5)), a2 = art(.45, .6, botan), a3 = art(.45, .6, blob(['#f1ebdf', '#77805f', '#b0603f', '#e2cfae'], 4)); frameP(low, a1, .7, .95, .012, 1.72, 1.95, PI / 2); frameP(low, a2, .5, .66, .012, 1.62, 1.2, PI / 2); frameP(low, a3, .5, .66, .012, 1.62, 2.7, PI / 2);

    // dining
    frameP(low, art(1.3, .9, blob(['#ece5d8', '#9fb0ae', '#33475f', '#d9c3a0', '#c97f58', '#e9b36a'], 7)), 1.4, 1.0, 5.85, 1.75, 3.298, PI, oak, .03);
    decal(low, M('#ffffff', { map: canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#e4dccb'; g.fillRect(0, 0, w, h); g.fillStyle = '#8b9aa6'; [4, 10, 52, 58].forEach(y => g.fillRect(0, y, w, 2)); noise(g, w, h, .1, 3000); }), rough: 1 }), 5.2, 7.5, .7515, 1.44, 1.76, .002);
    const plate = (x, z) => { lathe(low, porc2, [[0, .004], [.085, .004], [.13, .018], [.132, .021], [.086, .009], [0, .008]], x, .752, z, 32); lathe(low, cush2, [[0, .01], [.06, .01], [.09, .02], [.092, .023], [.06, .014], [0, .013]], x, .754, z, 28); S(low, cush.n, x - .22, x - .15, .753, .76, z - .09, z + .09, .003); rod(low, chrome, [x + .16, .756, z - .09], [x + .16, .756, z + .09], .003); lathe(low, glass, [[.03, 0], [.004, .005], [.004, .085], [.036, .12], [.032, .19]], x + .2, .752, z + (z > 1.6 ? -.14 : .14), 18); }, porc2 = M('#f7f6f2', { rough: .15 }), cush2 = M('#b9c4c2', { rough: .2 });
    [5.85, 6.85].forEach(x => { plate(x, 1.9); plate(x, 1.3); }); lathe(low, potW, [[0, 0], [.055, 0], [.08, .06], [.075, .14], [.04, .2], [.038, .23], [.045, .235]], 6.5, .754, 1.6, 28); for (let i = 0; i < 12; i++) { const a = i * 2.4, s = .10 + rnd() * .13, e = [6.5 + Math.cos(a) * s, 1.12 + rnd() * .24, 1.6 + Math.sin(a) * s]; tube(low, stemM, [[6.5, .97, 1.6], [6.5 + Math.cos(a) * s * .3, 1.06, 1.6 + Math.sin(a) * s * .3], e], .0022, 4, 6); for (let k = 0; k < 4; k++) leaf(low, leafM[3 - k % 2 * 2], [e[0] - Math.cos(a) * k * .02, e[1] - k * .045, e[2] - Math.sin(a) * k * .02], a + (k % 2 ? 1.2 : -1.2), .4, .075, .04); }
    lathe(low, oak, [[0, .01], [.08, .012], [.14, .05], [.145, .06], [.08, .022], [0, .02]], 7.02 - .0, .752, 1.6, 28); [['#c8452f', 0, 0], ['#d98a2b', .07, .02], ['#8fa13c', -.05, .05], ['#d98a2b', .0, -.065]].forEach(([c, a, b]) => sph(low, M(c, { rough: .45 }), .036, 7.02 + a, .81, 1.6 + b));
    palm(low, 5.72, 0, .42, 1.25, potB, .17, .32); hit(5.55, 5.9, 0, 1, .2, .62);

    // kitchen: boards, herbs, shelf
    { const x = 9.96; [[1.2, .24, .36, oak], [1.33, .18, .28, honey]].forEach(([z, w, h, m], i) => { const p = add(low, K.rb(.018, h, w, .008, 0, .2), m, x - .02 - i * .022, .9 + h / 2, z); p.rotation.z = -.10; }); herb(low, 9.86, .9, 2.22, 1.15, potW); herb(low, 9.88, .9, 2.42, 1, potT); lathe(low, potW, [[0, 0], [.05, 0], [.055, .13], [.05, .13], [.046, .02]], 9.87, .9, 2.62, 24); for (let i = 0; i < 5; i++) rod(low, i % 2 ? oak : chrome, [9.87, .93, 2.62], [9.87 + (rnd() - .5) * .09, 1.16 + rnd() * .05, 2.62 + (rnd() - .5) * .09], .005);
      S(low, oak, 9.84, W, 1.80, 1.828, 2.05, 3.3, .004); [2.25, 3.1].forEach(z => { B(low, black, 9.86, W, 1.785, 1.8, z, z + .02); B(low, black, W - .015, W, 1.68, 1.8, z, z + .02); }); [[2.18, .05, .13], [2.32, .05, .17], [2.46, .05, .11]].forEach(([z, q, h], i) => { cyl(low, [M('#d9b778', { rough: .3 }), M('#8d5a35', { rough: .3 }), M('#e7dcc4', { rough: .3 })][i], q * .92, h, 9.93, 1.828 + h / 2, z); cyl(low, oak, q * .95, .016, 9.93, 1.836 + h, z); }); stack(low, 9.93, 1.828, 2.78, 3, PI / 2, 3); for (let i = 0; i < 3; i++) lathe(low, cush2, [[0, 0], [.032, .0], [.04, .075], [.036, .075], [.03, .01]], 9.93, 1.828, 3.02 + i * .095, 18); const hp = [9.93, 1.828, 2.62]; herb(low, ...hp, 1.1, potB); }
    add(low, K.surf(8, 10, (u, v) => [9.372 + (v < .5 ? -.014 : .014) + .003 * Math.sin(u * 14), v < .5 ? .72 - (.5 - v) * .76 : .72 - (v - .5) * .6, 1.62 + u * .26]), cush.n).material.side = T3.DoubleSide; cush.n.o.two = true;

    // bathroom
    herb(low, 7.75, 1.262, 4.05, 1.5, potW); candle(low, 7.2, 1.262, 4.08, .08); candle(low, 7.1, 1.262, 4.02, .12); lathe(low, M('#7a5230', { rough: .15, env: 'bath' }), [[0, 0], [.03, 0], [.032, .1], [.012, .12], [.012, .14]], 8.08, .83, 4.08, 20); cyl(low, black, .012, .03, 8.08, .985, 4.08); tube(low, black, [[8.08, 1, 4.08], [8.08, 1.0, 4.12]], .005); S(low, linen, 8.6, 8.76, .83, .86, 3.95, 4.15, .012); S(low, M('#c9d3d2', { map: weaveT, rough: 1 }), 8.61, 8.75, .86, .888, 3.96, 4.14, .012);
    rod(low, bchrome, [W - .06, 1.35, 5.12], [W - .06, 1.35, 5.26 - .01], .006);

    // hall: full-length mirror, bench, hooks
    { const z = D - .02; S(low, paint, 5.35, 5.95, .25, 2.05, z - .03, z, .01); S(low, mirrorIn, 5.385, 5.915, .285, 2.015, z - .034, z - .029, .002); S(low, honey, 6.05, 6.68, 1.62, 1.7, z - .02, z, .006); [6.14, 6.28, 6.42, 6.56].forEach(x => rod(low, black, [x, 1.66, z - .02], [x, 1.69, z - .08], .008)); S(low, oak, 6.06, 6.7, .40, .435, 6.06, 6.38, .006); [[6.09, 6.09], [6.67, 6.09], [6.09, 6.35], [6.67, 6.35]].forEach(([x, q]) => rod(low, black, [x, 0, q], [x, .4, q], .011)); S(low, cush.g, 6.3, 6.62, .435, .485, 6.1, 6.34, .02); S(low, cush.c, 6.32, 6.6, .486, .53, 6.11, 6.33, .02); hit(6.04, 6.72, 0, .5, 6.02, D); decal(low, M('#ffffff', { map: canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#56626b'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d9cfbd'; g.lineWidth = 3; g.strokeRect(8, 8, w - 16, h - 16); for (let x = 28; x < w - 20; x += 34) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 15, 34); g.lineTo(x + 30, 64); g.lineTo(x + 15, 94); g.closePath(); g.stroke(); } noise(g, w, h, .1, 6000); }), rough: 1 }), 4.75, 6.45, 0, 5.05, 5.75, .007); }

    // bedroom and upper level
    pillow(loftG, cush.t, .72, F + .74, 1.36, .40, -.3, PI / 2 + .08, 0); pillow(loftG, cush.n, .73, F + .74, 1.84, .40, -.3, PI / 2 - .1, 0); add(loftG, K.surf(10, 26, (u, v) => { const z = .70 + v * 1.75, x = 1.45 + u * .55, e = Math.min(z - .735, 2.415 - z), w = .004 * Math.sin(u * 13 + v * 9); return [x, e > 0 ? F + .634 + w - .02 * Math.max(0, 1 - e / .09) : F + .61 + e * 6, z < .735 ? .722 + w : z > 2.415 ? 2.43 + w : z]; }), M('#b98d75', { map: weaveT, rough: 1, two: 1 }));
    { const p = [.2, F + .43, 2.82]; lathe(loftG, potW, [[0, 0], [.045, 0], [.07, .05], [.05, .12], [.012, .15], [.012, .17]], ...p, 24); lathe(loftG, lampM, [[.11, 0], [.075, .15], [.072, .15], [.107, 0]], p[0], p[1] + .15, p[2], 28); sph(loftG, bulb, .03, p[0], p[1] + .21, p[2]); lamps.push([p[0], p[1] + .2, p[2], .16, .11, .065, 1]); }
    decal(loftG, M('#ffffff', { map: canvasTex(256, 256, (g, w) => { g.fillStyle = '#ebe4d6'; g.fillRect(0, 0, w, w); g.strokeStyle = '#a99a86'; g.lineWidth = 3; for (let i = -4; i < 8; i++) { g.beginPath(); g.moveTo(i * 48, 0); g.lineTo(i * 48 + 256, 256); g.moveTo(i * 48 + 256, 0); g.lineTo(i * 48, 256); g.stroke(); } noise(g, w, w, .12, 14000, 2); }), rough: 1 }), .9, 2.55, F, 2.62, 3.95, .012);
    ficus(loftG, .42, F, 3.95, 1.35, basket, .17, .3, 54); hit(.2, .64, F, F + 1.2, 3.74, 4.2); ficus(loftG, 5.55, F, 4.22, 1.5, potW, .17, .33, 54); hit(5.36, 5.74, F, F + 1.2, 4.02, 4.42);
    lathe(loftG, potT, [[0, 0], [.035, 0], [.045, .06], [.02, .12], [.026, .13]], 4.95 - .07, F + .785, 6.12, 20); for (let i = 0; i < 7; i++) { const a = i * 2.4; tube(loftG, stemM, [[4.88, F + .9, 6.12], [4.88 + Math.cos(a) * .05, F + 1.1, 6.12 + Math.sin(a) * .04]], .0018, 4, 4); sph(loftG, i % 2 ? M('#d98f86', { rough: .9 }) : linen, .022, 4.88 + Math.cos(a) * .05, F + 1.1 + rnd() * .04, 6.12 + Math.sin(a) * .04); }
    S(loftG, linen, 4.1, 4.5, F + .46, F + .49, 5.4, 5.76, .012); frameP(loftG, a2, .5, .66, 5.45, F + 1.45, D - .002, PI); frameP(loftG, a3, .5, .66, 3.4, F + 1.45, D - .002, PI);

    // terrace: sofa, armchairs, table, planters, string lights
    const rope = M('#4a4f54', { map: weaveT, rough: .9, env: 'out' }), teak = M('#d6b68c', { map: pineT, rough: .6, env: 'out' }), outC = M('#e6e0d3', { map: weaveT, rough: 1, env: 'out', fold: [.07, 6, 1] }), planter = M('#6b6f73', { map: plasT, rough: .8, env: 'out' }), y0 = T;
    const seat = (x, z, a, L) => { const g = new T3.Group(); g.position.set(x, y0, z); g.rotation.y = a; low.add(g); const w = L / 2; S(g, teak, -w, w, .22, .27, -.38, .36, .008); [[-w + .04, -.34], [w - .04, -.34], [-w + .04, .32], [w - .04, .32]].forEach(([p, q]) => S(g, teak, p - .025, p + .025, 0, q > 0 ? .7 : .58, q - .025, q + .025, .005)); [-w + .04, w - .04].forEach(p => S(g, teak, p - .035, p + .035, .575, .605, -.38, .37, .006)); for (let i = 0; i < 5; i++) B(g, rope, -w + .06, w - .06, .34 + i * .07, .375 + i * .07, .32, .335); const n = Math.round(L / .72); for (let i = 0; i < n; i++) { const p = -w + .07 + (L - .14) * i / n, q = -w + .07 + (L - .14) * (i + 1) / n; S(g, outC, p + .005, q - .005, .27, .42, -.36, .26, .05, [0, .02, .01]); const b = S(g, outC, p + .01, q - .01, -.2, .2, -.065, .065, .05, [0, 0, .03]); b.position.set((p + q) / 2, .6, .22); b.rotation.x = .18; } return g; };
    seat(12.95, 1.0, PI / 2, 1.95); seat(11.75, 3.55, 0, .78); seat(12.75, 3.55, -.15, .78); hit(12.5, 13.5, T, T + .8, 0, 2); hit(11.3, 13.25, T, T + .8, 3.1, 4.1);
    { const x = 12.1, z = 2.15; S(low, teak, x - .33, x + .33, T + .33, T + .365, z - .33, z + .33, .008); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([p, q]) => S(low, odark, x + p * .28 - .015, x + p * .28 + .015, T, T + .33, z + q * .28 - .015, z + q * .28 + .015, .003)); hit(x - .35, x + .35, T, T + .42, z - .35, z + .35); candle(low, x - .12, T + .365, z + .1, .09); herb(low, x + .1, T + .365, z - .08, 1.4, potT); }
    pillow(low, cush.t, 13.1, T + .62, .42, .40, 0, -PI / 2 + .1, 0); pillow(low, cush.n, 13.1, T + .62, 1.6, .40, 0, -PI / 2 - .1, 0);
    const box2 = (x0, x1, z0, z1, h, n) => { S(low, planter, x0, x1, T, T + .42, z0, z1, .01); B(low, soilM, x0 + .03, x1 - .03, T + .40, T + .425, z0 + .03, z1 - .03); for (let i = 0; i < n; i++) { const x = x0 + .06 + (x1 - x0 - .12) * rnd(), z = z0 + .06 + (z1 - z0 - .12) * rnd(), a = rnd() * 6.3; leaf(low, leafM[i % 4], [x, T + .42, z], a, 1.45 - rnd() * .3, h * (.6 + rnd() * .5), .022, .35 + rnd() * .5); } hit(x0, x1, T, T + .9, z0, z1); };
    box2(11.6, 12.8, -1.5, -1.17, .75, 130); box2(13.1, 13.45, 2.35, 3.0, .7, 80); box2(10.55, 10.9, 3.75, 4.15, .8, 60); ficus(low, 13.2, T, -1.22, 1.5, potB, .2, .38, 60); hit(12.95, 13.45, T, T + 1.2, -1.5, -.95);
    decal(low, M('#ffffff', { map: canvasTex(256, 256, (g, w) => { g.fillStyle = '#c9bfae'; g.fillRect(0, 0, w, w); g.fillStyle = '#7b8a90'; for (let i = 0; i < w; i += 32) g.fillRect(0, i, w, 10); noise(g, w, w, .1, 12000); }), rough: 1, env: 'out' }), 10.95, 13.05, T, .35, 3.1, .01, 1);
    { const P = [[10.5, 4.22], [13.5, 4.2], [13.5, -1.52], [10.5, -1.52]], H = T + 2.5; P.forEach(([x, z]) => rod(low, odark, [x, T, z], [x, H + .05, z], .016)); P.forEach((p, i) => { const q = P[(i + 1) % 4], N = 9, pt = k => [p[0] + (q[0] - p[0]) * k, H - .34 * 4 * k * (1 - k) * .8, p[1] + (q[1] - p[1]) * k]; tube(low, black, Array.from({ length: 11 }, (_, k) => pt(k / 10)), .004, 4, 24); for (let k = 1; k < N; k++) { const e = pt(k / N); cyl(low, black, .011, .035, e[0], e[1] - .02, e[2]); sph(low, bulb, .024, e[0], e[1] - .058, e[2], 1.2); } }); }
    palm(low, 10.75, T, 1.32, 1.1, potW, .18, .36); hit(10.55, 10.95, T, T + .9, 1.1, 1.52);
  }
  DECO = false;

  // ---------- city: the view is a panorama from the terrace video, the sky is from a terrace photo; the neighbouring section is close by ----------
  const cM = (h, o = {}) => M(h, { env: 'out', step: 99, skip: 1, rough: .95, ...o });
  { // neighbouring building section, as in the terrace photos
    const wt = cM('#ffffff', { map: canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#dfe1e0'; g.fillRect(0, 0, w, h); g.fillStyle = '#b3b6b6'; for (let j = 0; j < 4; j++) { g.fillRect(0, j * 32, w, 2); for (let i = 0; i < 4; i++) g.fillRect(i * 64, j * 32, 2, 32); } }, 2.4, 1.2) }), rf = cM('#3b4045'), gb = T + 5.2;
    B(city, rf, 13.95, 25, -2, .2, -5, 12); add(city, new T3.ExtrudeGeometry(poly([[-6.5, -20], [6.5, -20], [6.5, T + 2.6], [0, gb], [-6.5, T + 2.6]]), { depth: 12, bevelEnabled: false }), wt, 25, 0, 2.5, false).rotation.y = PI / 2; wt.keep = .2; rf.keep = .9; [[-1, 1], [1, -1]].forEach(([s]) => { const o = B(city, rf, -6.2, 6.2, -.1, .1, -3.75, 3.75); o.position.set(31, (T + 2.6 + gb) / 2 + .12, 2.5 + s * 3.35); o.rotation.x = s * Math.atan2(gb - T - 2.6, 6.5); });
    B(city, rf, 19, 22, .2, 2.1, 3.2, 5.4); B(city, rf, 18.8, 22.2, 2.1, 2.25, 3, 5.6); B(city, rf, 25.5, 27, 2, T + 6.6, 3.6, 5); B(city, rf, 25.2, 27.3, T + 6.6, T + 6.75, 3.3, 5.3);
  }
  scene.fog = new T3.Fog(new T3.Color(.765, .824, .886), 90, 620); const skyM = new T3.MeshBasicMaterial({ map: skyT, side: T3.BackSide, fog: false, toneMapped: false }), dome = new T3.Mesh(new T3.SphereGeometry(540, 64, 40, 0, 2 * PI, 0, PI * .75), skyM); skyT.generateMipmaps = false; skyT.minFilter = T3.LinearFilter; skyT.repeat.x = -1; skyT.offset.x = 1.0653; city.add(dome);
  const sun = new T3.DirectionalLight(new T3.Color(1, .925, .824), SUN.walk); sun.position.set(0, 11, -11); sun.target.position.set(5.5, 0, 2.6); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(small ? 2048 : 4096, small ? 2048 : 4096); Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 1, far: 40 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .015; sun.shadow.radius = 2;

  // ---------- assembly: split, merge by material, apply baked light ----------
  lampsE.push(...lamps.map(l => l.map((v, i) => i > 2 && i < 6 ? v * (l[6] ? 3.2 : 2.4) : v)), [2.6, roof(2.6) - .12, 5.2, .95, .70, .44, 0]);
  { const P = [[10.5, 4.22], [13.5, 4.2], [13.5, -1.52], [10.5, -1.52]], H = T + 2.5; P.forEach((p, i) => { const q = P[(i + 1) % 4]; for (const k of [.14, .38, .62, .86]) lampsE.push([p[0] + (q[0] - p[0]) * k, H - 1.088 * k * (1 - k) - .08, p[1] + (q[1] - p[1]) * k, .24, .165, .09, 1]); }); }
  // curtain points that fell inside a fold stay black: use the average fabric light
  const unspeck = ({ array: a }) => { const s = [0, 0, 0]; let n = 0; for (let i = 0; i < a.length; i += 3) if (a[i] + a[i + 1] + a[i + 2] > 60) { n++; for (let k = 0; k < 3; k++) s[k] += a[i + k]; } if (n) for (let i = 0; i < a.length; i += 3) for (let k = 0; k < 3; k++) if (a[i + k] < .55 * s[k] / n) a[i + k] = .85 * s[k] / n; };
  // flat surfaces get a light map (atlas), the rest gets per-vertex light
  const LMW = 2048, DENS = { in: .024, up: .024, bath: .024, out: .036 }, charts = []; let LMH = 0;
  const split = (o, m) => { const w = o.ud.w, st = m.o.step || .13, whole = () => ({ v: [], idx: [], f: K.tess(o.geometry, o.matrixWorld, st, w, w && cuts) });
    if (m.o.skip || m.transparent || m.cloth || m.o.lm === 0) return whole();
    const P = o.geometry.attributes.position, I = o.geometry.index, n = (I ? I.count : P.count) / 3, q = [0, 1, 2].map(() => new T3.Vector3()), e1 = new T3.Vector3(), e2 = new T3.Vector3(), gs = [], own = new Int16Array(n).fill(-1);
    if (n > 6000) return whole(); for (let t = 0; t < n; t++) { q.forEach((v, k) => v.fromBufferAttribute(P, I ? I.getX(t * 3 + k) : t * 3 + k).applyMatrix4(o.matrixWorld)); e1.subVectors(q[1], q[0]); e2.subVectors(q[2], q[0]); e1.cross(e2); const A = e1.length() / 2; if (A < 1e-7) continue; const N = e1.clone().normalize(), d = N.dot(q[0]); let g = gs.findIndex(g => g.N.dot(N) > .99995 && Math.abs(g.d - d) < .0015); if (g < 0) { if (gs.length > 60) return whole(); g = gs.length; gs.push({ N, d, A: 0, pts: [] }); } gs[g].A += A; gs[g].pts.push(...q.map(v => v.clone())); own[t] = g; }
    const dens = m === odark ? .09 : m === clad ? .05 : m.o.lm || DENS[m.o.env]; let any = false; for (const g of gs) { if (g.A < .1) continue; const a = Math.abs(g.N.x) < .9 ? new T3.Vector3(1, 0, 0) : new T3.Vector3(0, 0, 1); g.t = a.addScaledVector(g.N, -a.dot(g.N)).normalize(); g.b = new T3.Vector3().crossVectors(g.N, g.t); const u = g.pts.map(p => p.dot(g.t)), v = g.pts.map(p => p.dot(g.b)); g.u0 = Math.min(...u); g.v0 = Math.min(...v); const du = Math.max(...u) - g.u0, dv = Math.max(...v) - g.v0; if (Math.min(du, dv) < .07) continue; g.w = Math.ceil(du / dens) + 4; g.h = Math.ceil(dv / dens) + 4; if (g.w > LMW) continue; g.dens = dens; g.on = any = true; charts.push(g); }
    if (!any) return whole(); const mask = new Uint8Array(n), rest = new Uint8Array(n); for (let t = 0; t < n; t++) (own[t] >= 0 && gs[own[t]].on ? mask : rest)[t] = 1;
    const c = K.tess(o.geometry, o.matrixWorld, 1e4, w, 0, mask), vg = c.v.map(p => { let k = -1, e = 1e9; gs.forEach((g, i) => { if (!g.on) return; const z = Math.abs(g.N.x * p[0] + g.N.y * p[1] + g.N.z * p[2] - g.d) + 1 - (g.N.x * p[3] + g.N.y * p[4] + g.N.z * p[5]); if (z < e) { e = z; k = i; } }); return gs[k]; });
    return { ...c, vg, f: rest.some(Boolean) ? K.tess(o.geometry, o.matrixWorld, st, w, w && cuts, rest) : { v: [], idx: [] } }; };
  const pack = () => { const l = charts.map((g, i) => [g, i]).sort((a, b) => b[0].h - a[0].h || b[0].w - a[0].w || a[1] - b[1]); let x = 0, y = 0, h = 0; for (const [g] of l) { if (x + g.w > LMW) { x = 0; y += h; h = 0; } g.x = x; g.y = y; x += g.w; h = Math.max(h, g.h); } LMH = Math.ceil((y + h) / 64) * 64; };
  const list = [], buckets = new Map(), un = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a; };
  const bk = typeof BAKE == 'undefined' ? null : { n: BAKE.n, a: un(BAKE.a), b: un(BAKE.b) };
  let miss = 0; const spans = [], cuts = [[0, 3.73, 3.75, 3.93, 3.95, 4.75, 6.72, 6.74, 6.9, 6.92, 7, W], [2.83, C, F, F + .02, 3, 3.02], [0, 3.28, 3.3, 3.6, 3.62, 3.75, 3.77, 3.9, 3.92, D]]; // the grid is cut exactly at partitions so light does not leak
  { scene.updateMatrixWorld(true); let ia = 0, ib = 0, mi = 0;
    const todo = []; for (const [gn, g] of Object.entries({ ...GR, city })) { const ms = []; g.traverse(o => o.isMesh && o.ud && o.visible && ms.push(o)); todo.push([gn, g, ms.map(o => [o, gn == 'city' ? { v: [], idx: [], f: K.tess(o.geometry, o.matrixWorld, o.material.o.step || .15, o.ud.w, o.ud.w && cuts) } : split(o, o.material)])]); }
    pack(); for (const [gn, g, ms] of todo) {
      for (const [o, sp] of ms) { const m = o.material, nc = sp.v.length, t = { v: [...sp.v.map((p, i) => { const c = sp.vg[i]; return [...p, c.x + 2 + ((p[0] * c.t.x + p[1] * c.t.y + p[2] * c.t.z) - c.u0) / c.dens, c.y + 2 + ((p[0] * c.b.x + p[1] * c.b.y + p[2] * c.b.z) - c.v0) / c.dens]; }), ...sp.f.v.map(p => [...p, -1, -1])], idx: [...sp.idx, ...sp.f.idx.map(i => i + nc)] }, key = gn + '|' + m.id2 + '|' + +o.ud.deco + +o.ud.cast, isC = gn == 'city'; let b = buckets.get(key); if (!b) buckets.set(key, b = { g, m, deco: o.ud.deco, cast: o.ud.cast, p: [], n: [], u: [], l: [], i: [], A: [], B: [], city: isC });
        const base = b.p.length / 3, n = t.v.length; for (const v of t.v) { b.p.push(v[0], v[1], v[2]); b.n.push(v[3], v[4], v[5]); b.u.push(v[6], v[7]); v[8] < 0 ? b.l.push(-1, -1) : b.l.push(v[8] / LMW, v[9] / LMH); } for (const i of t.idx) b.i.push(base + i);
        spans.push([b, n, isC, !!o.ud.deco, ia, ib, bk && bk.n[mi] === n]); if (isC) { for (let k = 0; k < n * 3; k++) { b.A.push(112); b.B.push(112); } continue; }
        const N = bk ? bk.n[mi] : n, ok = bk && N === n; if (bk && !ok) miss++;
        const put = (dst, src, at) => { for (let k = 0; k < n * 3; k++) dst.push(ok ? src[at + k] : 76); }; if (o.ud.deco) { put(b.A, bk && bk.b, ib); put(b.B, bk && bk.b, ib); } else { put(b.A, bk && bk.a, ia); put(b.B, bk && bk.b, ib); ia += N * 3; } ib += N * 3; mi++; list.push({ t, m, deco: o.ud.deco });
      } }
    for (const g of [...Object.values(GR), city]) for (const c of [...g.children]) if (c !== dome) g.remove(c);
    for (const b of buckets.values()) { const q = new T3.BufferGeometry(), n = b.p.length / 3; q.setAttribute('position', new T3.Float32BufferAttribute(b.p, 3)); q.setAttribute('normal', new T3.Int8BufferAttribute(b.n.map(x => Math.round(x * 127)), 3, true)); q.setAttribute('uv', new T3.Float32BufferAttribute(b.u, 2)); q.setAttribute('lu', new T3.Float32BufferAttribute(b.l, 2)); q.setIndex(new T3.BufferAttribute(n > 65535 ? new Uint32Array(b.i) : new Uint16Array(b.i), 1)); b.n3 = n * 3; if (b.m.cloth) [b.A, b.B].forEach(a => unspeck({ array: a })); b.A = new T3.BufferAttribute(new Uint8Array(b.A), 3, true); b.B = new T3.BufferAttribute(new Uint8Array(b.B), 3, true); b.p = b.n = b.u = b.l = b.i = 0; const o = b.o = new T3.Mesh(q, b.m); o.castShadow = b.cast && !b.city; o.receiveShadow = !b.city; b.g.add(o); }
    if (miss) console.warn('Запечённый свет не подошёл к деталям:', miss); }
  const lmTex = url => { const t = new T3.Texture(); t.generateMipmaps = false; t.minFilter = T3.LinearFilter; t.flipY = false; if (url) wait.push(new Promise(ok => { const i = new Image(); i.onload = () => { t.image = i; t.needsUpdate = true; ok(); }; i.onerror = ok; i.src = url; })); return t; };
  const lmOk = bk && BAKE.lh === LMH && BAKE.nc === charts.length; if (bk && !lmOk) console.warn('Light map mismatch:', LMH, charts.length); const lms = { d: [lmTex(bk && BAKE.la), lmTex(bk && BAKE.lb)], n: null };
  const shadows = () => { R.shadowMap.needsUpdate = true; };
  let night = false, night_ = null; const setDecor = on => { decor = on; for (const b of buckets.values()) { if (b.deco) b.o.visible = on; b.o.geometry.setAttribute('aL', night ? on ? b.Be : b.Ae : on ? b.B : b.A); } uLM.value = (night && lms.n || lms.d)[+on]; shadows(); dirty = 3; }; setDecor(true);
  // reflections: capture the room with a cube camera from four points
  // Every new material variant makes the GPU compile a program, 0.1–0.2 s with a frozen page. So one variant covers everything:
  // a black "reflection" of the same size is set before the capture, and tone mapping is switched off during it by the uPr number rather than a recompile
  const pm = new T3.PMREMGenerator(R), PS = small ? 256 : 512; { const s0 = new T3.Scene(); s0.background = new T3.Color(0); const e = pm.fromScene(s0, 0, .1, 100, { size: PS }).texture; mats.forEach(m => { if (m.envIn) m.envMap = e; }); }
  const uH = { value: 0 }; let duskM = null; const probes = () => {
    const h_ = uH.value; uH.value = 0;
    const gs = [roofG, frontG, loftG, city], vis_ = gs.map(g => g.visible); gs.forEach(g => g.visible = true); skyM.color.setScalar(1.7); if (duskM) duskM.color.setScalar(1.7);
    uPr.value = 1; shadows();
    for (const [k, [, , c]] of Object.entries(boxes)) { const e = pm.fromScene(scene, 0, .05, 700, { size: PS, position: c }).texture; mats.forEach(m => { if (m.envIn == k) m.envNext = e; }); }
    mats.forEach(m => { if (m.envNext) m.envMap = m.envNext; }); uPr.value = 0; uH.value = h_; skyM.color.setScalar(1); if (duskM) duskM.color.setScalar(1); gs.forEach((g, i) => g.visible = vis_[i]); shadows(); dirty = 3;
  };
  // compile programs one at a time and yield to the page in between, so it scrolls and responds
  let shown = false; const warm = async () => {
    const rt = new T3.WebGLRenderTarget(8, 8, { type: T3.HalfFloatType, format: T3.RGBAFormat }), c = new T3.PerspectiveCamera(), gs = [roofG, frontG, loftG, low, city], ls = [], by = new Map(); c.layers.set(5); scene.traverse(o => { if (o.isLight) ls.push(o); else if (o.isMesh && o.material && !by.has(o.material)) by.set(o.material, o); });
    let t = performance.now(); for (const o of by.values()) {
      const v = gs.map(g => g.visible), ov = o.visible, fc = o.frustumCulled; gs.forEach(g => g.visible = true); o.visible = true; o.frustumCulled = false; ls.forEach(l => l.layers.enable(5)); o.layers.enable(5);
      try { R.setRenderTarget(rt); R.render(scene, c); } finally { R.setRenderTarget(null); o.layers.disable(5); o.visible = ov; o.frustumCulled = fc; gs.forEach((g, i) => g.visible = v[i]); }
      if (performance.now() - t > 30) { await new Promise(ok => setTimeout(ok)); t = performance.now(); } }
    rt.dispose(); shadows(); };
  // draw the first frame before the visitor scrolls to the model, so all meshes and images reach the GPU
  const first = () => { size(); if (box.clientWidth) draw(); if (post) post.draw(0, true); shadows(); acc = 0; };
  // ---------- evening: its own baked light, sunset view from the terrace video and lamps on; loaded on first use ----------
  const lampE = [[glow, 1.9], [bulb, 2.6], [cyan, 1.5]].map(([m, k]) => [m, m.color.clone(), m.color.clone().multiplyScalar(k)]), emD = lampM.emissive.clone(), emE = new T3.Color(1.25, .86, .5), envs = {};
  const loadDusk = () => night_ || (night_ = new Promise((ok, no) => { if (window.DUSK) return ok(); const s = document.createElement('script'); s.src = window.DUSK_URL || 'dusk.js'; s.onload = ok; s.onerror = no; document.head.append(s); }).then(() => new Promise((ok, no) => {
    const a = un(DUSK.a), b = DUSK.bytes ? DUSK.bytes() : un(DUSK.b), at = new Map(); for (const q of buckets.values()) { q.Ae = new T3.BufferAttribute(new Uint8Array(q.n3).fill(112), 3, true); q.Be = new T3.BufferAttribute(new Uint8Array(q.n3).fill(112), 3, true); at.set(q, 0); }
    for (const [q, n, isC, deco, ia, ib, good] of spans) { const o = at.get(q); at.set(q, o + n * 3); if (isC || !good) continue; q.Be.array.set(b.subarray(ib, ib + n * 3), o); q.Ae.array.set(deco ? b.subarray(ib, ib + n * 3) : a.subarray(ia, ia + n * 3), o); }
    for (const q of buckets.values()) if (q.m.cloth) [q.Ae, q.Be].forEach(unspeck); const w0 = wait.length; lms.n = [lmTex(DUSK.la), lmTex(DUSK.lb)]; const lw = Promise.all(wait.slice(w0));
    const i = new Image(); i.onload = () => { const t = new T3.Texture(i); t.colorSpace = T3.SRGBColorSpace; t.wrapS = T3.RepeatWrapping; t.generateMipmaps = false; t.minFilter = T3.LinearFilter; t.repeat.x = -1; t.offset.x = 1.0653; t.needsUpdate = true; duskM = new T3.MeshBasicMaterial({ map: t, side: T3.BackSide, fog: false, toneMapped: false }); duskM.onBeforeCompile = s => { s.uniforms.uH = uH; s.fragmentShader = 'uniform float uH;\n' + s.fragmentShader.replace('#include <colorspace_fragment>', 'gl_FragColor.rgb *= 1.+uH*smoothstep(.62, 1., max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)));\n#include <colorspace_fragment>'); }; const d = new T3.Mesh(new T3.SphereGeometry(540, 64, 40, 0, 2 * PI, 0, PI * .75), duskM); d.isDusk = true; d.visible = false; city.add(d); lw.then(ok); }; i.onerror = no; i.src = DUSK.sky;
  })).catch(e => { night_ = null; throw e; }));
  const domD = Object.fromEntries(Object.entries(dom).map(([k, v]) => [k, v.value.clone()])); const setNight = on => { night = on; for (const k in dom) dom[k].value.copy(on ? V3(0, 1, -.15) : domD[k]); for (const o of city.children) o.visible = o.isDusk ? on : !on || !!(o.material && o.material.keep); for (const m of mats) if (m.keep) { m.day = m.day || m.color.clone(); m.color.copy(m.day).multiplyScalar(on ? m.keep : 1); }
    sun.intensity = on ? 0 : SUN[mode]; lampE.forEach(([m, d, e]) => m.color.copy(on ? e : d)); lampM.emissive.copy(on ? emE : emD); setDecor(decor);
    const k = on ? 'e' : 'd', q = on ? 'd' : 'e'; envs[q] = new Map(mats.map(m => [m, m.envMap])); if (envs[k]) envs[k].forEach((e, m) => { m.envMap = e; }); else probes(); dirty = 3; };
  let wantN = false; const dusk = on => { wantN = on; return (on ? loadDusk() : Promise.resolve()).then(() => ready).then(() => { if (on == wantN && on != night) setNight(on); }); };
  const ready = Promise.all(wait).then(warm).then(() => { if (!window.EVENING_ONLY) probes(); }).then(() => new Promise(ok => setTimeout(ok))).then(first).finally(() => { shown = true; dirty = 3; });
  // scene dump for the path tracer (only needed when preparing the model)
  const dump = e => { const L = e ? lampsE : lamps;
    const ch = [], u32 = (...a) => ch.push(new Uint32Array(a)), f32 = a => ch.push(new Float32Array(a)); u32(0x32304d4c, list.length, L.length, LMW, LMH);
    for (const { t, m, deco } of list) { const c = m.color, k = m.map && m.map.mean || [1, 1, 1]; u32(t.v.length, t.idx.length, +deco, +!!m.o.two, +!!m.o.skip); f32([c.r * k[0], c.g * k[1], c.b * k[2], m.o.pass || 0]); const a = new Float32Array(t.v.length * 8); t.v.forEach((v, i) => { a.set(v.slice(0, 6), i * 8); a[i * 8 + 6] = v[8]; a[i * 8 + 7] = v[9]; }); ch.push(a, new Uint32Array(t.idx)); } L.forEach(l => f32(l)); return new Blob(ch);
  };
  // ---------- frame processing: accumulation, window glow, colour ----------
  let post = (() => {
    if (small && (navigator.deviceMemory || 4) < 4) return null;
    const gl2 = R.getContext(); if (!(gl2.getExtension('EXT_color_buffer_float') || gl2.getExtension('EXT_color_buffer_half_float'))) return null;
    const o = { type: T3.HalfFloatType, format: T3.RGBAFormat, minFilter: T3.LinearFilter, magFilter: T3.LinearFilter }, qs = new T3.Scene(), qc = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T3.Mesh(new T3.PlaneGeometry(2, 2)); quad.frustumCulled = false; qs.add(quad);
    const vs = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', mk = (fs, u, x = {}) => new T3.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 v;' + fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...x });
    const add2 = mk('uniform sampler2D t; uniform float k; void main(){ vec3 c = texture2D(t, v).rgb; gl_FragColor = vec4(min(c, vec3(4.)), k); }', { t: { value: null }, k: { value: 1 } }, { transparent: true, blending: T3.CustomBlending, blendSrc: T3.SrcAlphaFactor, blendDst: T3.OneMinusSrcAlphaFactor });
    const box4 = 'vec3 c = (texture2D(t, v+p*vec2(-1,-1)).rgb+texture2D(t, v+p*vec2(1,-1)).rgb+texture2D(t, v+p*vec2(-1,1)).rgb+texture2D(t, v+p*vec2(1,1)).rgb)*.25;';
    const down = mk('uniform sampler2D t; uniform vec2 p; uniform float th; void main(){ ' + box4 + ' if (th > 0.) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(th, 1., l); } gl_FragColor = vec4(c, 1.); }', { t: { value: null }, p: { value: new T3.Vector2() }, th: { value: 0 } });
    const upM = mk('uniform sampler2D t; uniform vec2 p; void main(){ ' + box4 + ' gl_FragColor = vec4(c, 1.); }', { t: { value: null }, p: { value: new T3.Vector2() } }, { transparent: true, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneFactor });
    const fin = mk(`uniform sampler2D t, b, r; uniform vec2 rp; uniform float k, g, a, hd, rk, dim; float n(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec3 c = texture2D(t, v).rgb; c += texture2D(b, v).rgb*k*(1.-clamp(c, 0., 1.)*.6); float M = hd > 0. ? clamp(max(c.r, max(c.g, c.b)), 1., hd) : 1.; c = clamp(c/M, 0., 1.);
        if (rk > 0.) { float s0 = 0.; for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) s0 += texture2D(r, v+(vec2(float(x), float(y))-1.5)*2.*rp).r; s0 *= .0625; s0 = 1.5*(1.-exp(-s0/1.5)); /* soft ceiling, so the room stays visible under the roof window */ c *= dim; c = 1.-(1.-c)*exp(-s0*vec3(1.,.80,.52)); if (hd > 0.) M = max(M, 1.+.16*s0); }
        vec3 s = mix(c*12.92, 1.055*pow(max(c, vec3(1e-5)), vec3(1./2.4))-.055, step(.0031308, c));
        vec3 q = mix(s, s*s*(3.-2.*s), .12); q = pow(q, vec3(.93)); q *= vec3(1.004, 1., .992); float l = dot(q, vec3(.3,.59,.11)); q = l+(q-l)*1.07; vec2 d = (v-.5)*vec2(min(a,1.6),1.); q *= 1.-.10*smoothstep(.15, 1.05, dot(d,d)*1.6);
        s = mix(s, q, g)*pow(M, 1./2.4); s += (n(gl_FragCoord.xy)-.5)/255.; gl_FragColor = vec4(s, 1.); }`, { t: { value: null }, b: { value: null }, k: { value: 0 }, g: { value: 1 }, a: { value: 1.5 }, hd: { value: 0 }, r: { value: null }, rp: { value: new T3.Vector2() }, rk: { value: 0 }, dim: { value: .8 } });
    // sun shafts: along each pixel's ray count how much air inside the flat the sun reaches through the windows (same shadow map as on the floor)
    const RAY = { on: true, k: { value: 1.25 }, top: { value: 1.8 }, dim: fin.uniforms.dim, steps: small ? 16 : 28 };;
    const ray = mk(`uniform sampler2D dep; uniform highp sampler2DShadow sm; uniform mat4 inv, sh; uniform vec3 eye, sd; uniform float f, k, top; const vec3 lo = vec3(0.), hi = vec3(${W}, ${G.RY}, ${D});
      float h3(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
      float ns(vec3 p){ vec3 i = floor(p), q = fract(p); q = q*q*(3.-2.*q); vec2 e = vec2(0., 1.); return mix(mix(mix(h3(i), h3(i+e.yxx), q.x), mix(h3(i+e.xyx), h3(i+e.yyx), q.x), q.y), mix(mix(h3(i+e.xxy), h3(i+e.yxy), q.x), mix(h3(i+e.xyy), h3(i+e.yyy), q.x), q.y), q.z); }
      void main(){ vec4 q = inv*vec4(vec3(v, texture2D(dep, v).r)*2.-1., 1.); vec3 d = q.xyz/q.w-eye; float L = length(d); d /= L; vec3 a = (lo-eye)/d, b = (hi-eye)/d, n = min(a, b), m = max(a, b); float t0 = max(0., max(n.x, max(n.y, n.z))), t1 = min(L, min(m.x, min(m.y, m.z))); float sum = 0.;
        if (t1 > t0) { float st = (t1-t0)/float(${RAY.steps}), j = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))+f*.61803399);
          for (int i = 0; i < ${RAY.steps}; i++) { vec3 p = eye+d*(t0+st*(float(i)+j)); if (p.y > ${G.RY}-${G.S}*abs(p.x-${RX})) continue; vec4 c = sh*vec4(p, 1.); c.xyz /= c.w; float y0 = p.y+sd.y*p.z/max(.01, -sd.z), x0 = p.x+sd.x*p.z/max(.01, -sd.z); // where this ray crossed the window wall; above the roof line means it came through the roof window
            sum += texture(sm, vec3(c.xy, c.z-.0006))*(.55+.9*ns(p*1.7))*(y0 > ${G.RY}-${G.S}*abs(x0-${RX}) ? top : 1.); } sum *= st; }
        float g = dot(d, sd), ph = .55+.9*pow(max(0., .5+.5*g), 3.); gl_FragColor = vec4(vec3(sum*k*ph), 1.); }`, { dep: { value: null }, sm: { value: null }, inv: { value: new T3.Matrix4() }, sh: { value: null }, eye: { value: null }, sd: { value: new T3.Vector3() }, f: { value: 0 }, k: RAY.k, top: RAY.top });
    let W0 = 0, H0 = 0, ms, ac, rn, ra, bl = []; const sz = new T3.Vector2();
    const go = (m, rt) => { quad.material = m; R.setRenderTarget(rt); R.render(qs, qc); };
    const size = () => { R.getDrawingBufferSize(sz); const [w, h] = [sz.x, sz.y]; if (w != W0 || h != H0) { [ms, ac, rn, ra, ...bl].forEach(t => t && t.dispose()); W0 = w; H0 = h; ms = new T3.WebGLRenderTarget(w, h, { ...o, samples: 4 }); ms.depthTexture = new T3.DepthTexture(w, h, T3.UnsignedIntType); [rn, ra] = [0, 1].map(() => new T3.WebGLRenderTarget(w >> 1, h >> 1, { ...o, depthBuffer: false })); ac = new T3.WebGLRenderTarget(w, h, { ...o, depthBuffer: false }); bl = []; for (let i = 0, x = w >> 1, y = h >> 1; i < 6 && x > 8 && y > 8; i++, x >>= 1, y >>= 1) bl.push(new T3.WebGLRenderTarget(x, y, { ...o, depthBuffer: false })); } return [w, h]; };
    return { size, RAY, hd: fin.uniforms.hd, draw(n, walk) {
      const [w, h] = size(), ac0 = R.autoClear, up = R.shadowMap.needsUpdate; R.setRenderTarget(ms); R.render(scene, cam); R.autoClear = false;
      add2.uniforms.t.value = ms.texture; add2.uniforms.k.value = 1 / (n + 1); go(add2, ac);
      const rays = RAY.on && walk && sun.intensity > 0 && sun.shadow.map && sun.shadow.map.depthTexture; fin.uniforms.rk.value = rays ? 1 : 0;
      if (rays) { const u = ray.uniforms; u.dep.value = ms.depthTexture; u.sm.value = sun.shadow.map.depthTexture; u.inv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); u.sh.value = sun.shadow.matrix; u.eye.value = cam.position; u.sd.value.copy(sun.position).sub(sun.target.position).normalize(); u.f.value = n; go(ray, rn); add2.uniforms.t.value = rn.texture; go(add2, ra); fin.uniforms.r.value = ra.texture; fin.uniforms.rp.value.set(1 / w, 1 / h); }
      let src = ac; if (walk) { bl.forEach((t, i) => { down.uniforms.t.value = src.texture; down.uniforms.p.value.set(.5 / t.width, .5 / t.height); down.uniforms.th.value = i ? 0 : .8; go(down, t); src = t; }); for (let i = bl.length - 1; i > 0; i--) { upM.uniforms.t.value = bl[i].texture; upM.uniforms.p.value.set(.7 / bl[i].width, .7 / bl[i].height); go(upM, bl[i - 1]); } }
      fin.uniforms.t.value = ac.texture; fin.uniforms.b.value = bl[0].texture; fin.uniforms.k.value = walk ? .055 : 0; fin.uniforms.g.value = walk ? 1 : 0; fin.uniforms.a.value = w / h; go(fin, null); R.autoClear = ac0;
    } };
  })();

  // ---------- walkable areas ----------
  const inP = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) != (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  const stairH = (x, z) => z > 5.42 && x > 1 ? Math.max(0, (2.6 - x) / 1.6 * 6 * r) : x > 1 ? 11 * r + (x - 1) / 1.7 * 6 * r : (6 + 5 * Math.atan2(1 - x, z - 5.42) / Math.PI) * r;
  const floorAt = (x, z, h) => {
    if (x < 2.7 && x > 0 && z > 4.4 && z < D) { const s = stairH(x, z); return Math.abs(s - h) < .5 ? s : null; }
    if (h > 2.4) return inP(x, z, loftP) ? F : null;
    if (x > 9 && x < W + .41 && z > 0 && z < .95) return T * Math.min(1, (x - 9) / .8);
    if (x >= W || z < 0) return h > .3 && inP(x, z, tp) ? T : null;
    return x > 0 && z < D && h < .8 ? 0 : null;
  };
  const blocked = (x, z, h, q = .2) => solids.some(s => (decor || !s[6]) && s[2] < h + 1.6 && s[3] > h + .3 && x > s[0] - q && x < s[1] + q && z > s[4] - q && z < s[5] + q);
  const free = (x, z, h) => { const f = floorAt(x, z, h); return f === null || Math.abs(f - h) > .45 || blocked(x, z, f) ? null : f; };
  const clear = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / .07); let h = a[2]; for (let i = 1; i <= n; i++) { h = free(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, h); if (h === null) return false; } return Math.abs(h - b[2]) < .3; };
  const route = (a, b) => {
    if (clear(a, b)) return [b];
    const near = p => { const l = Object.entries(NODES).map(([k, v]) => [k, Math.hypot(v[0] - p[0], v[1] - p[1]) + Math.abs(v[2] - p[2]) * 4]).sort((x, y) => x[1] - y[1]); return (l.find(([k]) => clear(p, NODES[k])) || l[0])[0]; };
    const s = near(a), e = near(b), Q = [s], prev = { [s]: null }; while (Q.length) { const u = Q.shift(); if (u == e) break; EDGES.forEach(([i, j]) => [[i, j], [j, i]].forEach(([m, n]) => { if (m == u && !(n in prev)) { prev[n] = u; Q.push(n); } })); }
    const path = []; for (let u = e; u; u = prev[u]) path.unshift(NODES[u]); path.push(b);
    while (path.length > 1 && clear(a, path[1])) path.shift(); return path;
  };

  // ---------- camera and controls ----------
  const me = { x: 4.5, z: 5.6, h: 0, yaw: 0, pitch: 0 }, doll = { a: -.47, e: .36, d: 17, lvl: 'all' };
  let mode = 'doll', path = null, want = null, expo = 1, last = 0, stop = null, vis = true, speed = 2.4; const keys = {};
  const EYE = 1.62, ang = d => Math.atan2(Math.sin(d), Math.cos(d));
  const aim = (p, look) => { const dx = look[0] - p[0], dz = look[2] - p[1], dy = look[1] - (p[2] + EYE); return [Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))]; };
  // the dollhouse background must match the page colour after tone mapping
  const bgCol = () => new T3.Color(getComputedStyle(box).backgroundColor);
  const ground = { d: new T3.Color('#77777a'), n: new T3.Color('#4a2f24') }; // below the lower edge of the panorama
  function setMode(m, lvl) {
    mode = m; if (lvl) doll.lvl = lvl; const d = m == 'doll';
    roofG.visible = frontG.visible = !d; loftG.visible = !d || doll.lvl != 'low'; city.visible = !d; scene.background = d ? bgCol() : null; uB.value = d ? 1.25 : 1; sun.intensity = night ? 0 : SUN[m]; expo = 0;
    if (d) { path = null; stop = null; } shadows(); dirty = 3; ui.mode(m, doll.lvl, stop);
  }
  function walkTo(p, look, s) { if (mode != 'walk') setMode('walk'); path = route([me.x, me.z, me.h], p); let L = 0, q = [me.x, me.z]; path.forEach(n => { L += Math.hypot(n[0] - q[0], n[1] - q[1]); q = n; }); speed = Math.max(2.2, L / 5); want = look ? aim(p, look) : null; stop = s || null; if (calm) { [me.x, me.z, me.h] = p; path = null; if (want) { [me.yaw, me.pitch] = want; want = null; } } ui.mode('walk', doll.lvl, stop); dirty = 3; }
  function go(id, jump) { const s = STOPS.find(q => q.id == id), n = NODES[s.n], p = s.at ? [...s.at, n[2]] : n; if (mode == 'doll' || jump) { [me.x, me.z, me.h] = p;[me.yaw, me.pitch] = aim(p, s.look); setMode('walk'); path = want = null; stop = s; ui.mode('walk', doll.lvl, s); dirty = 3; } else walkTo(p, s.look, s); }

  // the stop whose photo shows what the camera sees now: same room, close by, looking roughly the same way
  const zone = (x, z, h) => x > W + .1 || z < -.1 ? 'out' : h > 2 ? 'up' : x > 6.8 && z > 3.7 ? 'bath' : 'in';
  const nearStop = () => { let r = null, m = 1e9; for (const s of STOPS) { const n = NODES[s.n], p = s.at ? [...s.at, n[2]] : n, d = Math.hypot(p[0] - me.x, p[1] - me.z); if (d > 2 || zone(...p) != zone(me.x, me.z, me.h)) continue; const c = Math.cos(aim(p, s.look)[0] - me.yaw), k = d + (1 - c) * 1.5; if (c > .25 && k < m) { m = k; r = [s, d < .5]; } } return r || [null, false]; };
  // inviting swing of the dollhouse: turns there and back as if dragged, ui.swing gets the shift of the imaginary finger in px
  let sway = null; const SWAY = 4200, swing = t => { if (!sway) return; if (sway.t === undefined) sway.t = t; const k = (t - sway.t) / SWAY, o = sway; if (k >= 1 || mode != 'doll') { sway = null; doll.a = mode == 'doll' ? o.a : doll.a; dirty = 2; return ui.swing(null); } const f = Math.sin(2 * PI * k) * Math.sin(PI * k); doll.a = o.a - f * .42; dirty = 2; ui.swing(f * 70, k); };

  let drag = null; const pts = new Map(); let pinch = 0;
  cv.addEventListener('pointerdown', e => { if (sway) { sway = null; ui.swing(null); } cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size == 1) drag = { x: e.clientX, y: e.clientY, m: 0 }; else if (pts.size == 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); drag.m = 99; } });
  cv.addEventListener('pointermove', e => {
    if (!drag || !pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size == 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (mode == 'doll') doll.d = Math.min(30, Math.max(8, doll.d * pinch / d)); pinch = d; dirty = 2; return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.m += Math.abs(dx) + Math.abs(dy);
    if (drag.m < 5) return; if (mode == 'doll') { doll.a = Math.min(1.35, Math.max(-1.35, doll.a - dx * .006)); doll.e = Math.min(1.5, Math.max(.2, doll.e + dy * .005)); } else { want = null; const k = cam.fov / 68 * .0042; me.yaw += dx * k; me.pitch = Math.min(1.2, Math.max(-1.2, me.pitch + dy * k)); } dirty = 2;
  });
  const ray = new T3.Raycaster(), up = e => { pts.delete(e.pointerId); if (drag && drag.m < 6 && e.type == 'pointerup') tap(e); if (!pts.size) drag = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  function tap(e) {
    const b = cv.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - b.left) / b.width * 2 - 1, y: 1 - (e.clientY - b.top) / b.height * 2 }, cam);
    const vg = [low, loftG, frontG, roofG].filter(g => g.visible), h = ray.intersectObjects(vg, true).filter(o => !o.object.material.transparent)[0]; if (!h) return;
    const p = h.point, lvl = p.y > F - .3 ? F : p.x > W || p.z < 0 ? T : 0; let f = floorAt(p.x, p.z, lvl); if (f === null) return;
    let t = null; for (let q = 0; q < 1.4 && !t; q += .1) for (let a = 0; a < 6.28 && !t; a += .5) { const x = p.x + Math.cos(a) * q, z = p.z + Math.sin(a) * q, g = floorAt(x, z, f); if (g !== null && !blocked(x, z, g)) t = [x, z, g]; }
    if (!t) return; if (mode == 'doll') { [me.x, me.z, me.h] = t; me.pitch = 0; me.yaw = aim(t, [RX + 1, 0, 2.5])[0]; setMode('walk'); } else walkTo(t);
  }
  const KM = { ArrowUp: 'f', KeyW: 'f', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'l', ArrowRight: 'r', KeyA: 'q', KeyD: 'e' };
  cv.addEventListener('keydown', e => { const k = KM[e.code]; if (k && mode == 'walk') { keys[k] = 1; path = want = null; e.preventDefault(); dirty = 2; } }); addEventListener('keyup', e => { delete keys[KM[e.code]]; }); cv.addEventListener('blur', () => { for (const k in keys) delete keys[k]; });

  // frame: the image accumulates over ACC passes with sub-pixel jitter and a sun disc, giving smooth edges and soft shadows while the camera is still
  let lt = -1e4, slow = 16, bad = 0;
  let acc = 0; const ACC = small ? 8 : 20, sun0 = sun.position.clone(), hal = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = i / b | 0; } return r; };
  // HDR: on displays with brightness headroom the sunset and lamps really glow. three.js renders into a float canvas,
  // and a WebGPU layer displays it (WebGL alone cannot go brighter than white). Without support everything works as before
  let hdr = null; const gl_ = R.getContext(), hdrSet = () => { const on = !!(hdr && post && HQ.matches); if (hdr) hdr.c.style.display = on ? 'block' : 'none'; uH.value = on ? 1.2 : 0; if (post) post.hd.value = on ? 3 : 0; dirty = 3; };
  const hdrOff = () => { if (!hdr) return; const h = hdr; hdr = null; h.c.remove(); hdrSet(); try { h.d.destroy(); } catch (e) { } };
  const hdrOn = async () => {
    if (hdr || !hdrCan || !post || !HQ.matches || !gl_.drawingBufferStorage) return;
    try {
      const ad = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }), d = ad && await ad.requestDevice(); if (!d) return;
      const c = document.createElement('canvas'), x = c.getContext('webgpu'), conf = { device: d, format: 'rgba16float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_DST, toneMapping: { mode: 'extended' }, alphaMode: 'opaque' }; x.configure(conf);
      const got = x.getConfiguration && x.getConfiguration(); if (!got || !got.toneMapping || got.toneMapping.mode != 'extended') return d.destroy();
      c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none'; cv.after(c); hdr = { c, x, d, w: 0, h: 0 }; d.lost.then(hdrOff); d.addEventListener('uncapturederror', hdrOff); hdrSet();
    } catch (e) { hdrOff(); }
  }; HQ.addEventListener('change', () => hdr ? hdrSet() : hdrOn());
  function draw() {
    const on = hdr && hdr.c.style.display == 'block'; if (on && (hdr.w != cv.width || hdr.h != cv.height)) { hdr.c.width = hdr.w = cv.width; hdr.c.height = hdr.h = cv.height; gl_.drawingBufferStorage(gl_.RGBA16F, cv.width, cv.height); }
    render_(); if (!on) return; if (!post) return hdrOff();
    try { hdr.d.queue.copyExternalImageToTexture({ source: cv }, { texture: hdr.x.getCurrentTexture() }, [cv.width, cv.height]); } catch (e) { hdrOff(); }
  }
  function render_() {
    if (!post) return R.render(scene, cam); const n = acc, [w, h] = post.size();
    if (n) { cam.setViewOffset(w, h, hal(n, 2) - .5, hal(n, 3) - .5, w, h); if (!small && sun.intensity) { const a = n * 2.39996, q = .16 * Math.sqrt(n / ACC); sun.position.set(sun0.x + Math.cos(a) * q, sun0.y + Math.sin(a) * q, sun0.z + Math.sin(a) * q); shadows(); } } else if (!sun.position.equals(sun0)) { sun.position.copy(sun0); shadows(); }
    const t = performance.now(); if (t - lt < 400 && !n) { slow = slow * .92 + (t - lt) * .08; if (slow > 48 && ++bad > 40) { post = null; R.setRenderTarget(null); if (mode == 'doll') setMode('doll', doll.lvl); dirty = 3; return R.render(scene, cam); } } lt = n ? -1e4 : t; // weak device: no post-processing from here on
    post.draw(n, mode == 'walk'); acc++; if (n) cam.clearViewOffset(); if (acc >= ACC && !sun.position.equals(sun0)) { sun.position.copy(sun0); shadows(); /* otherwise the next move starts with the shadow of the shifted sun and the edges jump */ }
  }
  function step(dt) {
    if (path) {
      let m = speed * dt; while (path && m > 0) { const t = path[0], d = Math.hypot(t[0] - me.x, t[1] - me.z); if (d <= m) { me.x = t[0]; me.z = t[1]; me.h = t[2]; m -= d; path.shift(); if (!path.length) path = null; } else { me.x += (t[0] - me.x) / d * m; me.z += (t[1] - me.z) / d * m; const f = floorAt(me.x, me.z, me.h); if (f !== null) me.h = f; m = 0; } }
      if (path) { const t = path[0], rem = Math.hypot(t[0] - me.x, t[1] - me.z); if (!drag && !(path.length == 1 && rem < 1.6 && want) && rem > .25) { const y2 = Math.atan2(-(t[0] - me.x), -(t[1] - me.z)); me.yaw += ang(y2 - me.yaw) * Math.min(1, dt * 4); me.pitch += (-.05 - me.pitch) * Math.min(1, dt * 3); } } dirty = 2;
    }
    if (want && (!path || (path.length == 1 && Math.hypot(path[0][0] - me.x, path[0][1] - me.z) < 1.6))) { const k = Math.min(1, dt * 4.5), a = ang(want[0] - me.yaw), b = want[1] - me.pitch; me.yaw += a * k; me.pitch += b * k; if (Math.abs(a) + Math.abs(b) < .004 && !path) want = null; dirty = 2; }
    if (keys.l || keys.r) { me.yaw += ((keys.l || 0) - (keys.r || 0)) * dt * 1.7; dirty = 2; }
    const fw = (keys.f || 0) - (keys.b || 0), sd = (keys.e || 0) - (keys.q || 0); if (fw || sd) { const v = 2.3 * dt, s = Math.sin(me.yaw), c = Math.cos(me.yaw), dx = (-s * fw + c * sd) * v, dz = (-c * fw - s * sd) * v; let f = free(me.x + dx, me.z, me.h); if (f !== null) { me.x += dx; me.h = f; } f = free(me.x, me.z + dz, me.h); if (f !== null) { me.z += dz; me.h = f; } dirty = 2; }
  }
  // the eye adapts to light: darker on the terrace, brighter in the hall
  const exposure = () => { const EX = night ? EN : ED; return mode == 'doll' ? EX.doll : me.x > W + .1 || me.z < -.1 ? EX.out : me.x > 6.8 && me.z > 3.7 ? EX.bath : me.h > 2 ? EX.up : me.z > 4.3 ? EX.hall : EX.in; }, EN = { doll: .62, out: .62, bath: .25, up: .56, hall: .52, in: .5 }, ED = { doll: 1.15, out: .66, bath: .6, up: 1.9, hall: 1.5, in: 1.75 };
  function frame_(t) {
    requestAnimationFrame(frame_); const dt = Math.min(.05, (t - last) / 1000); last = t; if (!vis || !shown) return; swing(t); if (mode == 'walk') step(dt); if (dirty <= 0 && (!post || acc >= ACC || window.PACE)) return; if (dirty > 0) { dirty--; acc = 0; }
    if (mode == 'walk') { scene.background = night ? ground.n : ground.d; cam.position.set(me.x, me.h + EYE, me.z); cam.rotation.set(me.pitch, me.yaw, 0, 'YXZ'); ui.me(me); if (ui.near && !(path && stop)) ui.near(...nearStop()); }
    else { const narrow = Math.max(1, 1.15 / cam.aspect), d = doll.d * narrow, cy = doll.lvl == 'low' ? .6 : 2, cx = 6.3 + Math.max(0, -doll.a) * 1.7; cam.position.set(cx - Math.sin(doll.a) * Math.cos(doll.e) * d, cy + Math.sin(doll.e) * d, 2.2 - Math.cos(doll.a) * Math.cos(doll.e) * d); cam.lookAt(cx, cy, 2.2); }
    const xt = exposure(); if (!expo || calm) expo = xt; else if (Math.abs(xt - expo) > .004) { expo += (xt - expo) * Math.min(1, dt * 3.5); dirty = Math.max(dirty, 1); } uEx.value = expo;
    draw();
  }
  const size = () => { const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.fov = mode == 'doll' ? 42 : w < h ? 76 : 58; cam.updateProjectionMatrix(); dirty = 3; };
  const sm = setMode; setMode = (m, l) => { sm(m, l); size(); };
  new ResizeObserver(size).observe(box); new IntersectionObserver(e => { vis = e[e.length - 1].isIntersecting; dirty = 3; }).observe(box);
  new MutationObserver(() => mode == 'doll' && setMode('doll')).observe(document.documentElement, { attributes: true }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => mode == 'doll' && setMode('doll'));
  setMode('doll', 'all'); requestAnimationFrame(frame_); ready.then(hdrOn);
  return {
    go, ready, decor: on => setDecor(on), dusk, doll: l => setMode('doll', l), zoom: k => { if (mode == 'doll') { doll.d = Math.min(30, Math.max(8, doll.d * k)); dirty = 2; } }, swing: () => { if (mode == 'doll' && !sway && !drag && !calm) sway = { a: doll.a }; }, fine: async (q, gate) => { const img = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().catch(() => { }) : Promise.resolve()).then(() => ok(i)); i.onerror = no; i.src = u; });
      const pics = await Promise.all([[q.lb], [q.tex.floor, woodT], [q.tex.rug, rugT], [q.tex.oak, oakT, oakR], [q.tex.teal, tealT], [q.tex.tile, tileT, tileB], [q.tex.marble, marbleT], [q.tex.top, topT], [q.brick, brickT]].map(async ([u, ...t]) => [await img(u), t.length ? t : [lms.n[1]]]));
      await gate(); const b = q.bytes, at = new Map(); for (const [k, n, isC, , , ib, good] of spans) { const o = at.get(k) || 0; at.set(k, o + n * 3); if (!isC && good) k.Be.array.set(b.subarray(ib, ib + n * 3), o); } for (const k of buckets.values()) { if (k.m.cloth) unspeck(k.Be); if (!k.city) k.Be.needsUpdate = true; } dirty = 3;
      for (const [i, ts] of pics) for (const t of ts) { await gate(); t.image = i; t.needsUpdate = true; dirty = 3; } }, nudge: () => { dirty = Math.max(dirty, 1); }, hold: (k, on) => { if (on) { if (mode != 'walk') return; keys[k] = 1; path = want = null; } else delete keys[k]; dirty = 2; },
    plan: (x, z, up) => { const h = up ? F : x > W || z < 0 ? T : 0, f = floorAt(x, z, h); if (f !== null && !blocked(x, z, f)) { if (mode == 'doll') { [me.x, me.z, me.h] = [x, z, f]; setMode('walk'); } else walkTo([x, z, f]); } },
    test: () => ({ spans, LMW, LMH, clear, get hdr() { return hdr; }, uH, HQ, hdrSet, route, NODES, STOPS, EDGES, me, blocked, floorAt, get busy() { return !!path || !!want; }, info: R.info, shot() { cam.position.set(me.x, me.h + EYE, me.z); cam.rotation.set(me.pitch, me.yaw, 0, 'YXZ'); uEx.value = expo = exposure(); acc = 0; do draw(); while (post && acc < ACC); return cv; }, EN, ED, dump, probes, ready, buckets, miss, solids, uB, sun, R, scene, cam, charts, lm: () => [LMW, LMH], draw, post })
  };
}
