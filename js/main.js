import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { addFur } from './fur.js';

// ---------------------------------------------------------------------------------------------------------------
// Download settings: point these at the hosted installer before publishing.
const DOWNLOAD = { url: 'downloads/bono-setup.exe', file: 'bono Setup 0.1.0.exe', version: '0.1.0' };
// Where the molehill's hole sits in assets/surface.webp, as fractions of the image (measured in Blender).
const HOLE = { x: 0.74, y: 0.41 };
// ---------------------------------------------------------------------------------------------------------------

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];

for (const a of $$('[data-download]')) a.href = DOWNLOAD.url;
for (const el of $$('[data-version]')) el.textContent = 'v' + DOWNLOAD.version;
for (const el of $$('[data-file]')) el.textContent = DOWNLOAD.file;

// ---- decoration: wavy strata edges and clay pebbles (seeded, so they look the same every visit) -------------------
function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }
const SOIL = ['#9a7457', '#a9825f', '#7d5a43', '#b8936c', '#6b4c3a', '#c7a47c'];
$$('.layer, .chamber').forEach((layer, i) => {
  const r = rng(97 + i * 31), bg = getComputedStyle(layer).backgroundColor;
  if (i > 0) {                                     // the first layer meets the grass render instead
    const pts = [];
    for (let k = 0; k <= 12; k++) pts.push([k * (100 / 12), 18 + r() * 22]);
    let d = `M0 48 L0 ${pts[0][1]}`;
    for (let k = 1; k < pts.length; k++) { const [x0, y0] = pts[k - 1], [x1, y1] = pts[k]; d += ` C${x0 + 3} ${y0} ${x1 - 3} ${y1} ${x1} ${y1}`; }
    d += ' L100 48 Z';
    layer.insertAdjacentHTML('afterbegin', `<svg class="stratum-edge" viewBox="0 0 100 48" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="${bg}"/></svg>`);
  }
  const n = layer.classList.contains('chamber') ? 10 : 16;
  for (let k = 0; k < n; k++) {
    const p = document.createElement('i'), s = 8 + r() ** 2 * 34;
    p.className = 'pebble';
    p.style.cssText = `left:${r() * 100}%;top:${4 + r() * 90}%;width:${s}px;height:${s * (0.7 + r() * 0.25)}px;--c:${SOIL[(r() * SOIL.length) | 0]};opacity:${0.35 + r() * 0.45};transform:rotate(${r() * 180}deg)`;
    layer.prepend(p);
  }
});

// Clay rocks rendered in Blender (Poly Haven shapes), scattered through the soil if they are present.
fetch('assets/rocks/rocks.json').then(r => (r.ok ? r.json() : [])).then(list => {
  const layers = $$('.layer'), r = rng(4242);
  layers.forEach((layer, i) => {
    for (let k = 0; k < 2 && list.length; k++) {
      const rock = list[(i * 2 + k) % list.length], img = new Image(), w = 70 + r() * 90;
      img.src = `assets/rocks/${rock}`; img.alt = ''; img.className = 'rock'; img.decoding = 'async';
      const side = k ? 1 + r() * 4 : 88 + r() * 6;     // along the edges, clear of the tunnel and cards
      const edge = k ? `left:${side}%` : `right:${100 - side}%`;   // anchor to the right edge so it never spills past the viewport
      img.style.cssText = `width:${w}px;max-width:30vw;${edge};top:${10 + r() * 75}%;opacity:.95;transform:rotate(${(r() - 0.5) * 30}deg)`;
      layer.prepend(img);
    }
  });
}).catch(() => {});

// ---- the tunnel Bono digs, built from the layout -------------------------------------------------------------
const hero = $('.hero'), ground = $('.ground-art'), under = $('.underground'), tunnel = $('.tunnel'), clip = $('.tunnel-clip');
const front = $('.tunnel-front'), frontCut = $('.front-cut', front), frontPaths = $$('path', front);
const paths = $$('path', tunnel), nav = $('.nav'), hint = $('.dig-hint');
let track = null;                                  // {samples:[{l,x,y}], total, start:{x,y}}

function holePoint() {
  // object-fit: cover on the ground render: find where the hole lands on screen.
  const box = ground.getBoundingClientRect(), iw = 2400, ih = 420;
  const s = Math.max(box.width / iw, box.height / ih), ox = (box.width - iw * s) * 0.74, oy = 0;
  return { x: box.left + ox + HOLE.x * iw * s, y: box.top + window.scrollY + oy + HOLE.y * ih * s };
}

function buildTrack() {
  const ub = under.getBoundingClientRect(), W = ub.width, top = ub.top + window.scrollY, narrow = W < 900;   // the tunnel's own box
  const h = holePoint(), pts = [{ x: h.x, y: h.y - top }, { x: h.x, y: h.y - top + 200 }];
  let alt = 0;
  for (const sec of $$('[data-bono]', under)) {
    const box = sec.getBoundingClientRect(), y0 = box.top + window.scrollY - top, side = sec.dataset.bono;
    const card = $('.card, .steps-wrap, .chamber-inner', sec)?.getBoundingClientRect();
    if (side === 'end') { pts.push({ x: W / 2, y: (card ? card.top + window.scrollY - top : y0) + 70 }); continue; }
    if (side === 'center' || narrow) {
      const below = card ? card.bottom + window.scrollY - top + (narrow ? 80 : 110) : y0 + box.height * 0.8;
      pts.push({ x: side === 'center' ? W / 2 : W * (alt++ % 2 ? 0.3 : 0.7), y: below });
      continue;
    }
    const x = side === 'right' ? (card.right + W) / 2 : card.left / 2;
    pts.push({ x, y: y0 + box.height * 0.5 });
  }
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], k = (b.y - a.y) * 0.55;
    d += ` C${a.x} ${a.y + k} ${b.x} ${b.y - k} ${b.x} ${b.y}`;
  }
  tunnel.setAttribute('viewBox', `0 0 ${W} ${under.offsetHeight}`);
  tunnel.style.height = under.offsetHeight + 'px';
  const tw = size * 1.0;                                 // just wide enough for Bono's body
  // The tunnel is revealed by growing a clipping box over a static SVG, so it is never repainted while you
  // scroll. The box starts above the underground because the tunnel begins at the molehill in the hero.
  const pad = Math.ceil(Math.max(0, -pts[0].y) + tw);
  clip.style.top = -pad + 'px'; tunnel.style.top = pad + 'px'; clip.style.height = '0px';
  for (const [k, v] of [['--tw', tw], ['--tw-rim', tw * 1.22], ['--tw-floor', tw * 0.62]]) front.style.setProperty(k, v + 'px');
  front.style.visibility = 'hidden';
  tunnel.style.setProperty('--tw', tw + 'px'); tunnel.style.setProperty('--tw-rim', tw * 1.22 + 'px'); tunnel.style.setProperty('--tw-floor', tw * 0.62 + 'px');
  paths.forEach(p => p.setAttribute('d', d));
  const total = paths[0].getTotalLength(), samples = [];
  for (let i = 0; i <= 900; i++) { const l = (total * i) / 900, p = paths[0].getPointAtLength(l); samples.push({ l, x: p.x, y: p.y }); }
  const ch = $('.chamber')?.getBoundingClientRect();     // the burrow at the bottom is open: he's not clipped there
  track = { samples, total, top, tw, pad, W, shown: '', hole: pts[0].y + top, burrow: ch ? ch.top + window.scrollY + 40 : Infinity };
}

// The tunnel is dug up to `l` along its path and ends there in a round arch. Two cheap pieces do it:
// the whole tunnel, drawn once, is shown above a horizontal cut a little behind the front (a growing
// overflow box, so it is never repainted), and the stretch from that cut to the front is redrawn as a short
// path whose round line cap is the arch. Only that small stretch is repainted as Bono digs.
function digFront(l) {
  if (l < 0) {
    if (track.shown !== 'none') { clip.style.height = '0px'; front.style.visibility = 'hidden'; track.shown = 'none'; }
    return;
  }
  const { tw, pad } = track, f = pointAt(l);
  // nothing of the tunnel ahead of the front reaches above this line (its widest stroke is 0.61 tw)
  const cut = Math.floor(f.y - tw * 0.7);
  const key = `${cut},${f.x.toFixed(1)},${f.y.toFixed(1)}`;
  if (key === track.shown) return;
  track.shown = key;
  clip.style.height = Math.max(0, pad + cut) + 'px';
  const from = lengthAtY(cut - tw * 0.75), pts = [];
  for (let k = from; k < l; k += 6) pts.push(pointAt(k));
  pts.push(f);
  if (pts.length < 2) pts.unshift(pointAt(Math.max(0, l - 1)));
  const d = 'M' + pts.map(p => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L');
  for (const p of frontPaths) p.setAttribute('d', d);
  frontCut.setAttribute('y', cut);
  // the svg is just a box around this stretch, moved along with it, so only it gets repainted
  const r = tw * 0.62 + 12;
  let x0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  x0 = Math.floor(x0 - r); x1 = Math.ceil(x1 + r); y1 = Math.ceil(y1 + r);
  front.setAttribute('viewBox', `${x0} ${cut} ${x1 - x0} ${y1 - cut}`);
  front.style.width = x1 - x0 + 'px'; front.style.height = y1 - cut + 'px';
  front.style.transform = `translate(${x0}px, ${cut}px)`;
  front.style.visibility = 'visible';
}

// Length along the tunnel whose depth matches y (the tunnel always heads downward).
function lengthAtY(y) {
  const s = track.samples;
  if (y <= s[0].y) return 0;
  for (let i = 1; i < s.length; i++) if (s[i].y >= y) { const a = s[i - 1], b = s[i], t = (y - a.y) / (b.y - a.y || 1); return a.l + (b.l - a.l) * t; }
  return track.total;
}
function pointAt(l) {
  const s = track.samples, f = Math.max(0, Math.min(1, l / track.total)) * (s.length - 1), i = Math.min(s.length - 2, Math.floor(f)), t = f - i;
  return { x: s[i].x + (s[i + 1].x - s[i].x) * t, y: s[i].y + (s[i + 1].y - s[i].y) * t };
}

// ---- three.js: Bono --------------------------------------------------------------------------------------------
const canvas = $('#bono');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, stencil: true });
const holeClip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);  // hides his lower half while he peeks out of the molehill
const CLIP_ON = [holeClip], CLIP_OFF = [];
renderer.setClearColor(0, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene(), FOV = 26;
const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 20000);
const hemi = new THREE.HemisphereLight(0xfff1dc, 0x7a5a48, 1.6), sun = new THREE.DirectionalLight(0xffeed2, 2.2), rim = new THREE.DirectionalLight(0xffd7a8, 0.9);
sun.position.set(-0.5, 1, 0.8); rim.position.set(0.8, 0.3, -0.6);
scene.add(hemi, sun, rim);

const pitch = new THREE.Group(), yaw = new THREE.Group();
pitch.add(yaw); scene.add(pitch);
let parts = null, model = null, size = 1;

new GLTFLoader().load('assets/bono-mole.glb', gltf => {
  model = gltf.scene;
  model.traverse(o => { if (o.isMesh && o.material?.name === 'BonoFur') { o.material.sheen = 0.6; o.material.sheenRoughness = 0.55; o.material.sheenColor?.set(0xc9a58a); } });
  addFur(model, { shells: 12, length: 0.03, density: 85 });
  model.traverse(o => { if (o.isMesh) [].concat(o.material).forEach(inTunnel); });
  yaw.add(model);
  const get = n => model.getObjectByName(n);
  parts = { body: get('BonoBody'), head: get('BonoHead'), snout: get('BonoSnout'), nose: get('BonoNose'), pawL: get('BonoPawL'), pawR: get('BonoPawR'), footL: get('BonoFootL'), footR: get('BonoFootR') };
  parts.rest = Object.fromEntries(Object.entries(parts).map(([k, o]) => [k, { p: o.position.clone(), r: o.rotation.clone(), s: o.scale.clone() }]));
  const palmOf = arm => { let m = null; parts[arm].traverse(o => { if (!m && o.isMesh && o.name.startsWith('Palm')) m = o; }); return m || parts[arm]; };
  parts.palms = { pawL: palmOf('pawL'), pawR: palmOf('pawR') };
  resize();
});

// ---- the tunnel mask: Bono is only drawn inside the dug tunnel ----------------------------------------------------
// A stencil shape of the tunnel around him (dug part only, round at the digging face) is drawn first; everything of
// his that falls outside it, such as a paw reaching into the wall or past the face, stays hidden in the soil.
function inTunnel(m) {
  m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.EqualStencilFunc;
  m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.KeepStencilOp;
}
const MASK_TRIS = 1200, maskPos = new Float32Array(MASK_TRIS * 9), maskGeo = new THREE.BufferGeometry();
maskGeo.setAttribute('position', new THREE.BufferAttribute(maskPos, 3).setUsage(THREE.DynamicDrawUsage));
const mask = new THREE.Mesh(maskGeo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
  stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }));
mask.renderOrder = -10; mask.frustumCulled = false; scene.add(mask);

// Page coordinates (y down) -> scene coordinates around Bono (y up).
function buildMask(front, reach) {
  let n = 0;
  const tri = (ax, ay, bx, by, cx, cy) => {
    if (n >= MASK_TRIS) return;
    maskPos.set([ax - bonoAt.x, -ay - bonoAt.y, 0, bx - bonoAt.x, -by - bonoAt.y, 0, cx - bonoAt.x, -cy - bonoAt.y, 0], n++ * 9);
  };
  const quad = (x0, y0, x1, y1) => { tri(x0, y0, x1, y0, x1, y1); tri(x0, y0, x1, y1, x0, y1); };
  const top = track.top, hw = track.tw * 0.56, cx = bonoAt.x, cy = -bonoAt.y;
  // open air above the molehill, and the open burrow at the bottom
  if (track.hole > cy - reach) quad(cx - reach, cy - reach, cx + reach, track.hole);
  if (track.burrow < cy + reach) quad(cx - reach, Math.max(track.burrow, cy - reach), cx + reach, cy + reach);
  // the dug tunnel near him, as a strip along the path
  if (front > 0) {
    const from = Math.max(0, me.l - reach), step = 8;
    let prev = null;
    for (let l = from; ; l = Math.min(front, l + step)) {
      const p = pointAt(l), q = pointAt(Math.min(track.total, l + 2)), o = pointAt(Math.max(0, l - 2));
      let tx = q.x - o.x, ty = q.y - o.y; const k = Math.hypot(tx, ty) || 1; tx /= k; ty /= k;
      const cur = { lx: p.x - ty * hw, ly: p.y + tx * hw + top, rx: p.x + ty * hw, ry: p.y - tx * hw + top, x: p.x, y: p.y + top, tx, ty };
      if (prev) { tri(prev.lx, prev.ly, prev.rx, prev.ry, cur.rx, cur.ry); tri(prev.lx, prev.ly, cur.rx, cur.ry, cur.lx, cur.ly); }
      prev = cur;
      if (l >= front) break;
    }
    // the round digging face
    const a0 = Math.atan2(prev.ty, prev.tx) - Math.PI / 2;
    for (let i = 0; i < 12; i++) {
      const a = a0 + (Math.PI * i) / 12, b = a0 + (Math.PI * (i + 1)) / 12;
      tri(prev.x, prev.y, prev.x + Math.cos(a) * hw, prev.y + Math.sin(a) * hw, prev.x + Math.cos(b) * hw, prev.y + Math.sin(b) * hw);
    }
  }
  maskGeo.setDrawRange(0, n * 3);
  maskGeo.attributes.position.needsUpdate = true;
}

// dirt kicked up while digging
const DIRT = [0x8a6249, 0x6e4a35, 0xa9825f, 0x5e4030, 0xc7a47c];
const dirtGeo = new THREE.IcosahedronGeometry(1, 1), crumbs = [];
for (let i = 0; i < 70; i++) {
  const m = new THREE.Mesh(dirtGeo, new THREE.MeshStandardMaterial({ color: DIRT[i % DIRT.length], roughness: 0.95 }));
  inTunnel(m.material);
  m.visible = false; scene.add(m); crumbs.push({ m, life: 0, v: new THREE.Vector3(), at: new THREE.Vector3(), s: 1 });
}
let crumbIdx = 0;
const bonoAt = new THREE.Vector3();                         // Bono's page position, y up
function kick(x, y, dirx, diry, power) {
  const c = crumbs[crumbIdx++ % crumbs.length];
  c.life = 0.7 + Math.random() * 0.5; c.s = (2.5 + Math.random() * 4.5) * (size / 120);
  c.at.set(x + (Math.random() - 0.5) * 20, y + (Math.random() - 0.5) * 20, 40 + Math.random() * 40);
  c.m.position.subVectors(c.at, bonoAt);
  const spread = (Math.random() - 0.5) * 2.2;
  c.v.set((-dirx + -diry * spread) * power * (0.5 + Math.random()), (-diry + dirx * spread) * power * (0.5 + Math.random()) + 60, (Math.random() - 0.3) * 120);
  c.m.visible = true;
}

let W = 1, H = 1, C = 1;                                    // viewport, and the canvas's side in CSS pixels
function resize() {
  W = innerWidth; H = innerHeight;
  size = Math.max(120, Math.min(210, W * 0.13));             // Bono's height on screen, in pixels
  C = Math.round(size * 2.4);                                   // room for Bono plus the dirt he throws
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.setSize(C, C);
  camera.aspect = 1;
  camera.position.set(0, 0, (C / 2) / Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
  camera.near = camera.position.z * 0.3; camera.far = camera.position.z * 3;
  camera.updateProjectionMatrix();
  if (model) model.scale.setScalar(size / 1.3);              // the model is 1.3 units tall
  buildTrack();
}
addEventListener('resize', () => { clearTimeout(resize.t); resize.t = setTimeout(resize, 120); });
new ResizeObserver(() => { clearTimeout(resize.t); resize.t = setTimeout(resize, 120); }).observe(document.body);

// pointer: Bono's head follows you
const pointer = { x: 0.5 * innerWidth, y: 0.3 * innerHeight };
addEventListener('pointermove', e => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const me = { l: 0, vel: 0, dir: 1, facing: 1, pitch: 0, yaw: -Math.PI / 2, idle: 1, phase: 0, walk: 0, dig: 0, stroke: 0, travel: new THREE.Vector2(0, -1) };
let last = performance.now(), t = 0;
// ?debug exposes Bono's state; set __bono.force = 0..1 to hold a point of the digging stroke.
if (new URLSearchParams(location.search).has('debug')) { window.__bono = Object.assign(me, { force: null }); window.__scene = scene; }

// Critically damped spring toward `target` (Game Programming Gems 4, 1.10): smooth start and stop, no overshoot.
function smoothDamp(target, time, dt) {
  const w = 2 / time, x = w * dt, k = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = me.l - target, temp = (me.vel + w * change) * dt;
  me.vel = (me.vel - w * temp) * k;
  me.l = target + (change + temp) * k;
}

function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05); last = now; t += dt;
  if (track) {
    // where Bono should be: just below the middle of the screen, along the tunnel
    const target = lengthAtY(window.scrollY + H * 0.56 - track.top);
    if (reduced) { me.l = target; me.vel = 0; }
    else smoothDamp(target, 0.2, dt);                           // a spring, so his speed never jumps between frames
    // hysteresis: it takes a real push to start digging, and he only stops once he has nearly come to rest
    const moving = Math.abs(me.vel) > (me.idle > 0 ? 30 : 10);
    if (Math.abs(me.vel) > 10) me.dir = Math.sign(me.vel);
    me.idle = moving ? 0 : me.idle + dt;
    me.walk += ((moving ? Math.min(1, Math.abs(me.vel) / 380) : 0) - me.walk) * Math.min(1, dt * 6);
    me.dig += ((moving && !reduced ? Math.min(1, Math.abs(me.vel) / 120) : 0) - me.dig) * Math.min(1, dt * 5);

    const p = pointAt(me.l);
    // tunnel dug down to just past his nose
    digFront(me.l > 2 ? Math.min(track.total, me.l + size * 0.42) : -1);

    const px = p.x, py = p.y + track.top;                     // Bono in page coordinates
    const sx = px, sy = py - window.scrollY;                  // ... and on screen
    const above = Math.max(0, 1 - me.l / 90);                // still standing on the grass?
    // heading taken over a span about his own length, so the turn is smooth rather than stepping per path sample
    const span = Math.max(12, size * 0.3), a = pointAt(me.l - span), b = pointAt(me.l + span);
    let dx = b.x - a.x, dy = b.y - a.y;
    if (me.dir < 0) { dx = -dx; dy = -dy; }                    // digging back up when scrolling up
    if (Math.abs(dx) > span * 0.2) me.facing = dx > 0 ? 1 : -1;
    // While digging he dives head first along the tunnel, belly to the screen and his face turned a little toward
    // where he is going. Resting in the tunnel he stays lined up with it and turns his face to you; only on the
    // grass and in the open burrow at the bottom does he stand upright.
    const resting = me.idle > 0.6 || above > 0.98;
    const upright = above > 0.98 || (resting && py > track.burrow);
    const wantYaw = -Math.PI / 2 + (resting ? 0.45 : me.facing * 0.5);
    const wantPitch = upright ? 0 : Math.atan2(-dx, -dy);
    const ease = reduced ? 1 : 1 - Math.exp(-dt * 5);
    me.yaw += wrap(wantYaw - me.yaw) * ease;
    me.pitch += wrap(wantPitch - me.pitch) * ease;

    const lift = size * 0.06 * above;                         // at the molehill only his top half shows
    canvas.style.transform = `translate3d(${(px - C / 2).toFixed(1)}px,${(py - lift - C / 2).toFixed(1)}px,0)`;
    bonoAt.set(px, -(py - lift), 0);
    buildMask(Math.min(track.total, me.l + size * 0.42), C);
    // each pull of the claws hauls him forward a little, and his body sways side to side with the strokes
    { const n = Math.hypot(dx, dy) || 1, tx = dx / n, ty = -dy / n, d = me.dig * (1 - above);
      const surge = size * 0.045 * d * Math.sin(me.stroke * Math.PI * 4), sway = size * 0.02 * d * Math.sin(me.stroke * Math.PI * 2);
      pitch.position.set(tx * surge - ty * sway, ty * surge + tx * sway, 0); }
    pitch.rotation.z = me.pitch;
    yaw.rotation.y = me.yaw;
    if (model) model.position.y = -size * 0.5;                // pivot at his middle
    // peeking out of the hole: cut him off at the rim until the tunnel opens beneath him
    const clipNow = me.l < 3 ? CLIP_ON : CLIP_OFF;
    if (renderer.clippingPlanes !== clipNow) renderer.clippingPlanes = clipNow;
    holeClip.constant = lift + size * 0.02;

    // light dims a little as he goes deeper
    const depth = Math.min(1, me.l / track.total);
    sun.intensity = 2.4 - depth * 0.8; hemi.intensity = 1.6 - depth * 0.4;

    { const n = Math.hypot(dx, dy) || 1; me.travel.set(dx / n, -dy / n); }      // heading on screen, y up
    if (parts) animate(dt, sx, sy, above < 0.5);
    for (const c of crumbs) {
      if (!c.m.visible) continue;
      c.life -= dt;
      if (c.life <= 0) { c.m.visible = false; continue; }
      c.v.y -= 900 * dt; c.at.addScaledVector(c.v, dt);
      c.m.position.subVectors(c.at, bonoAt);
      c.m.scale.setScalar(c.s * Math.min(1, c.life * 2.5));
    }
    const dark = window.scrollY > hero.offsetHeight - 80;
    if (dark !== nav.classList.contains('dark')) nav.classList.toggle('dark', dark);
    const op = Math.max(0, 0.9 - window.scrollY / 200).toFixed(2);
    if (hint.style.opacity !== op) hint.style.opacity = op;
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// One digging stroke of an arm, as [raise, splay] angles over the stroke's phase (0..1): the claws reach past
// his head, bite into the soil, sweep wide and back (the scoop), then the arm tucks in and comes round again.
const STROKE = [[0, 0.5, 0.45], [0.18, 1.5, 0.55], [0.32, 2.6, 0.38], [0.44, 2.55, 0.7], [0.7, 1.45, 1.3], [0.86, 0.7, 0.85], [1, 0.5, 0.45]];
function strokeAt(p) {
  p -= Math.floor(p);
  for (let i = 1; i < STROKE.length; i++) {
    const [p1, r1, s1] = STROKE[i];
    if (p <= p1) {
      const [p0, r0, s0] = STROKE[i - 1]; let k = (p - p0) / (p1 - p0); k = k * k * (3 - 2 * k);
      return [r0 + (r1 - r0) * k, s0 + (s1 - s0) * k];
    }
  }
  return [STROKE[0][1], STROKE[0][2]];
}
const qRaise = new THREE.Quaternion(), qSplay = new THREE.Quaternion(), AX = new THREE.Vector3(1, 0, 0), AZ = new THREE.Vector3(0, 0, 1);
const handAt = new THREE.Vector3();
function pose(arm, raise, splay, d) {
  // raise: swings the arm forward and up past his head; splay: out to his side (the left arm is on -z)
  qRaise.setFromAxisAngle(AZ, raise * d);
  qSplay.setFromAxisAngle(AX, splay * d * (arm === 'pawL' ? -1 : 1));
  parts[arm].quaternion.copy(qSplay).multiply(qRaise);
}

// Digging: the arms take turns scooping the soil aside, the body twists with each stroke and the feet kick.
// At rest he breathes, sniffs and looks at your pointer.
function animate(dt, sx, sy, underground) {
  const forced = me.force != null, R = parts.rest, w = me.walk, d = forced ? 1 : me.dig;
  me.phase += dt * (2 + 13 * w);
  if (forced) me.stroke = me.force;
  else me.stroke += dt * (0.9 + Math.min(1.8, Math.abs(me.vel) / 260)) * (d > 0.02 ? 1 : 0);
  const s = Math.sin(me.phase), c = Math.cos(me.phase);
  const set = (k, rz = 0, ry = 0, dy = 0) => { const o = parts[k]; o.rotation.set(R[k].r.x, R[k].r.y + ry, R[k].r.z + rz); o.position.y = R[k].p.y + dy; };
  const pL = me.stroke, pR = me.stroke + 0.5;
  const [rL, sL] = strokeAt(pL), [rR, sR] = strokeAt(pR);
  pose('pawL', rL, sL, d); pose('pawR', rR, sR, d);
  const twist = Math.sin(pL * Math.PI * 2);
  set('footL', -0.5 * twist * d); set('footR', 0.5 * twist * d);
  parts.body.rotation.set(R.body.r.x + 0.1 * twist * d, R.body.r.y + 0.22 * twist * d, R.body.r.z);
  // dirt flies off the claws during the scoop, thrown back past his body
  if (underground && d > 0.3) {
    for (const [arm, p] of [['pawL', pL], ['pawR', pR]]) {
      const ph = p - Math.floor(p);
      if (ph < 0.42 || ph > 0.78 || Math.random() > 0.55 * d) continue;
      const palm = parts.palms[arm];
      palm.updateWorldMatrix(true, false); palm.getWorldPosition(handAt);
      kick(bonoAt.x + handAt.x, bonoAt.y + handAt.y, me.travel.x, me.travel.y, 140 + Math.abs(me.vel) * 0.3);
    }
  }
  const breathe = 1 + 0.03 * Math.sin(t * 2.2) * (1 - w);
  parts.body.scale.set(R.body.s.x, R.body.s.y * breathe, R.body.s.z);
  // look toward the pointer when resting
  const lx = Math.max(-1, Math.min(1, (pointer.x - sx) / (W * 0.4))), ly = Math.max(-1, Math.min(1, (sy - pointer.y) / (H * 0.4)));
  const rest = 1 - w, facingCam = Math.abs(wrap(me.yaw + Math.PI / 2)) < 0.8 ? 1 : 0;
  set('head', rest * facingCam * ly * 0.12, rest * facingCam * -lx * 0.5 - 0.12 * twist * d);
  const sniff = Math.max(0, Math.sin(t * 1.3)) ** 6;
  set('snout', 0.12 * sniff * Math.sin(t * 28) + 0.06 * w * c);
  parts.nose.scale.setScalar(R.nose.s.x * (1 + 0.14 * sniff * (0.5 + 0.5 * Math.sin(t * 30))));
}

(document.fonts?.ready || Promise.resolve()).then(() => {
  if (ground.complete) resize(); else ground.addEventListener('load', resize, { once: true });
  ground.addEventListener('error', resize, { once: true });
  requestAnimationFrame(frame);
});
