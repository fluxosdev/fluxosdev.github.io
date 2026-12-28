// The editor: stage, panel, history, saving and export buttons.
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SLOTS, OPT, SLIDERS, BODY, DEF, SPECIES, PRESETS, speciesPatch, bodyPatch } from './data.js';
import { sculpt, sculptNow } from './engine.js';
import { material, outline, furLayer } from './looks.js';
import { FORMATS, fileBase, boneTree, zip } from './exporters.js';

const $ = id => document.getElementById(id), h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); for (const [k, v] of Object.entries(props)) if (k.includes('-')) e.setAttribute(k, v); e.append(...kids.flat().filter(k => k != null)); return e; };
const KEY = 'fursona-maker-v1', still = matchMedia('(prefers-reduced-motion:reduce)').matches, phone = matchMedia('(pointer:coarse)').matches;

// ---------------------------------------------------------------- state
const valid = o => { // keep only keys we know, with values of the right type
  const s = { ...DEF }; if (!o || typeof o !== 'object') return s;
  const lim = Object.fromEntries(Object.values(SLIDERS).flat().map(([k, , a, b]) => [k, [a, b]]));
  for (const k in DEF) { const v = o[k]; if (v === undefined) continue; if (k.startsWith('c_') || k === 'stage') { if (/^#[0-9a-f]{6}$/i.test(v)) s[k] = v; } else if (lim[k]) { if (isFinite(v) && v !== null) s[k] = Math.max(lim[k][0], Math.min(lim[k][1], +v)); } else if (k === 'extras') { if (Array.isArray(v)) s[k] = v.filter(x => OPT.extras.some(e => e[0] === x)); } else if (k === 'name') s[k] = String(v).slice(0, 40); else if (typeof DEF[k] === 'boolean') s[k] = !!v; else if (k === 'species' ? SPECIES[v] : k === 'bodyType' ? BODY[v] : OPT[k]?.some(e => e[0] === v)) s[k] = v; }
  return s;
};
let S = PRESETS[0].make(), past = [], future = [], tab = 'start', built = null, used = new Set();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ S, tab })); } catch {} };
const commit = () => { past.push(last); if (past.length > 80) past.shift(); future = []; last = { ...S }; save(); buttons(); };
let last = S;
const buttons = () => { $('undo').disabled = !past.length; $('redo').disabled = !future.length; };
function set(patch, { live = false, keep = false } = {}) {
  S = { ...S, ...patch }; if (!live) commit();
  const shape = Object.keys(patch).some(k => !k.startsWith('c_') && !['name', 'stage', 'idle', 'furLen', 'lineW'].includes(k));
  if (shape) rebuild(live); else paint(); if (!keep) panel(); chrome();
}
const jump = (from, to) => { if (!from.length) return; to.push(S); S = last = from.pop(); save(); buttons(); chrome(); rebuild(); panel(); };
const chrome = () => { if (document.activeElement !== $('name')) $('name').value = S.name; $('stage').style.setProperty('--stage', S.stage); $('stage').classList.toggle('px', S.look === 'retro'); };

// ---------------------------------------------------------------- stage
const scene = new T.Scene(), cam = new T.PerspectiveCamera(27, 1, .1, 60), gl = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
gl.setClearColor(0, 0); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; $('stage').prepend(gl.domElement); gl.domElement.tabIndex = 0;
const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
const sky = new T.HemisphereLight('#ffffff', '#c9b2c4', 1.1), sun = new T.DirectionalLight('#fffaf0', 2.4), rim = new T.DirectionalLight('#dff4ff', .9); sun.position.set(2.2, 4.2, 4); rim.position.set(-3, 2.5, -3.5);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -1.7, right: 1.7, top: 2.6, bottom: -1.2, near: 1, far: 12 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; scene.add(sky, sun, rim);
const floor = new T.Mesh(new T.CircleGeometry(4, 48), new T.ShadowMaterial({ opacity: .22 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const orbit = new OrbitControls(cam, gl.domElement); Object.assign(orbit, { enableDamping: true, dampingFactor: .09, minDistance: 1, maxDistance: 11, enablePan: true, autoRotateSpeed: 2.4, maxPolarAngle: 1.9 });
let figure = new T.Group(), bones = null, mats = {}, line = null, fur = [], top = 1.9; scene.add(figure);
const furLen = { value: .035 }, SHELLS = phone ? 9 : 15;

const isFluff = () => S.look === 'fluff';
function show(b) { // swap the figure for freshly sculpted solids
  built = b; figure.traverse(o => o.geometry?.dispose()); scene.remove(figure); figure = new T.Group();
  const { list, by } = boneTree(b.R); figure.add(by.hips); figure.updateMatrixWorld(true); const sk = new T.Skeleton(list); bones = { by, rest: Object.fromEntries(list.map(o => [o.name, o.position.clone()])) };
  for (const m of Object.values(mats)) m.dispose(); mats = {}; used = new Set(); fur = []; line = ['toon', 'sketch'].includes(S.look) ? outline(.0062 * S.lineW, S.look === 'toon' ? '#24141f' : '#0c0a12') : null;
  const flatShadow = S.look === 'toon' || S.look === 'sketch'; top = 0;
  for (const s of b.solids) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(s.pos, 3)); g.setAttribute('normal', new T.BufferAttribute(s.nor, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(s.si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(s.sw, 4)); g.setIndex(new T.BufferAttribute(s.tri, 1));
    const ms = s.groups.map((q, i) => { used.add(q.slot); g.addGroup(q.start, q.count, i); return mats[q.slot] ??= material(q.slot, S.look, S['c_' + q.slot]); });
    const add = (geo, m) => { const o = new T.SkinnedMesh(geo, m); o.frustumCulled = false; o.bind(sk, new T.Matrix4()); figure.add(o); return o; };
    const o = add(g, ms), glass = s.groups.some(q => /^(lens|glass)$/.test(q.slot)); o.castShadow = !glass; o.receiveShadow = !flatShadow && !glass; o.name = s.name;
    if (line && !glass && !/^(Mouth|Whiskers|Claws|Tongue|Teeth)$/.test(s.name)) { const l = add(g, line); l.name = 'ink'; }
    if (isFluff() && s.fl) {
      const q = new T.BufferGeometry(); for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); q.setAttribute('fl', new T.BufferAttribute(s.fl, 1)); const c = new T.BufferAttribute(new Float32Array(s.pos.length), 3); q.setAttribute('color', c); fur.push([s, c]);
      for (let i = 1; i <= SHELLS; i++) { const e = add(q, SHELL[i]); e.name = 'fur'; e.receiveShadow = true; }
    }
    for (let i = 1; i < s.pos.length; i += 30) if (s.pos[i] > top) top = s.pos[i];
  }
  scene.add(figure); paint();
}
const SHELL = {}; for (let i = 1; i <= SHELLS; i++) SHELL[i] = furLayer(i / SHELLS, furLen);
function paint() {
  const c = new T.Color(); for (const k in mats) { const f = material(k, S.look, S['c_' + k]); mats[k].color.copy(f.color); if (f.sheenColor) mats[k].sheenColor.copy(f.sheenColor); f.dispose(); }
  for (const [s, a] of fur) { const v = a.array; for (const g of s.groups) { c.set(S['c_' + g.slot]); for (let i = g.start; i < g.start + g.count; i++) c.toArray(v, s.tri[i] * 3); } a.needsUpdate = true; }
  furLen.value = .038 * S.furLen; if (line) line.userData.w.value = .0062 * S.lineW; const L = S.look;
  gl.toneMapping = ['vinyl', 'gold', 'plush', 'fluff', 'clay'].includes(L) ? T.NeutralToneMapping : T.NoToneMapping; scene.environmentIntensity = L === 'gold' ? 1.1 : .7;
  const flat = L === 'toon' || L === 'sketch'; const low = ['lowpoly', 'voxel', 'retro'].includes(L); sky.intensity = flat ? 1.15 : L === 'gold' ? .5 : low ? .95 : 1.15; sun.intensity = flat ? 2.35 : low ? 1.9 : 2.15; rim.intensity = flat ? 0 : low ? .5 : 1; size();
}
let job = null, soon = 0;
function rebuild(live) { // rough shape at once, then refine a piece at a time
  job = null; clearTimeout(soon);
  try { if (live || !built) show(sculptNow(S, 1.75)); } catch (e) { console.error(e); say('That combination could not be built. Undo to go back.'); return; }
  if (window.fmStill) { show(sculptNow(S, 1)); return; }
  soon = setTimeout(() => { job = sculpt(S, 1); $('busy').hidden = false; }, live ? 260 : 0);
}
function work() {
  if (!job) return; const t = performance.now(); let r;
  try { do r = job.next(); while (!r.done && performance.now() - t < 22); } catch (e) { console.error(e); job = null; $('busy').hidden = true; say('That combination could not be built. Undo to go back.'); return; }
  if (r.done) { job = null; $('busy').hidden = true; const was = [...used].sort().join(); show(r.value); if ([...used].sort().join() !== was || !panel.done) panel(); }
}
const VIEW = { start: [.36, .1, 1], front: [0, .1, 1], side: [1, .08, .12], back: [0, .1, -1], face: [.18, .04, 1] }; let fly = null;
function view(k, now) {
  const face = k === 'face', H = built?.R.headC, w = $('stage').clientWidth / Math.max(1, $('stage').clientHeight), tgt = face ? new T.Vector3(H[0], H[1] + built.R.H * .15, .05) : new T.Vector3(0, top * ($('stage').clientHeight < 460 ? .44 : .49), 0), wide = S.wings !== 'none' ? 1.5 * S.wingSize : 1.35, need = face ? built.R.H * 3.5 : Math.max(top * ($('stage').clientHeight < 460 ? 1.28 : 1.15), wide / w * 1.05);
  const dist = need / 2 / Math.tan(cam.fov * Math.PI / 360) * (face ? 1.1 : 1), d = new T.Vector3(...VIEW[k]).normalize().multiplyScalar(dist).add(tgt);
  if (now || still) { cam.position.copy(d); orbit.target.copy(tgt); orbit.update(); fly = null; } else fly = { p: cam.position.clone(), t: orbit.target.clone(), d, tgt, s: performance.now() };
}
function size() { const e = $('stage'), w = e.clientWidth, H = e.clientHeight; if (!w || !H) return; gl.setPixelRatio(S.look === 'retro' ? Math.min(1, 190 / Math.min(w, H)) : Math.min(phone ? 1.75 : 2, devicePixelRatio)); gl.setSize(w, H, false); cam.aspect = w / H; cam.updateProjectionMatrix(); }
const ro = new ResizeObserver(size); ro.observe($('stage'));

function pose(t) { // idle life: breathing, tail, ears, blinks
  if (!bones) return; const b = bones.by, on = S.idle && !still && !window.fmStill && S.look !== 'voxel' ? 1 : 0, s = Math.sin; const r = (n, x, y, z) => b[n]?.rotation.set(x * on, y * on, z * on);
  b.chest.scale.setScalar(1 + .009 * on * s(t * 1.9)); r('head', .025 * s(t * .95), .05 * s(t * .5), .03 * s(t * .7)); r('spine', 0, 0, .012 * s(t * .95));
  for (let i = 1; i < 5; i++) r('tail' + i, .02 * s(t * 1.3 + i), (.1 + .035 * i) * s(t * 2.3 - i * .55), 0);
  const tw = (o) => { const p = (t + o) % 5.3; return p < .35 ? s(p / .35 * Math.PI) : 0; }; r('earL', 0, 0, -.16 * tw(0)); r('earR', 0, 0, .16 * tw(2.1));
  r('wingL', 0, .13 * s(t * 1.6), 0); r('wingR', 0, -.13 * s(t * 1.6), 0); r('leftUpperArm', 0, 0, .018 * s(t * 1.9)); r('rightUpperArm', 0, 0, -.018 * s(t * 1.9)); if (S.pose === 'wave') r('leftLowerArm', 0, 0, .2 * s(t * 5) * Math.max(0, s(t * .8)) ** .5);
  const bl = t % 4.1, k = on && bl < .16 ? Math.max(.08, Math.abs(bl - .08) / .08) : 1; b.eyeL.scale.y = b.eyeR.scale.y = k;
}
const clock = new T.Clock(); let T0 = 0;
function frame() {
  T0 += Math.min(.05, clock.getDelta()); if (document.hidden) return; work(); pose(T0);
  if (fly) { const q = Math.min(1, (performance.now() - fly.s) / 480), e = 1 - (1 - q) ** 3; cam.position.lerpVectors(fly.p, fly.d, e); orbit.target.lerpVectors(fly.t, fly.tgt, e); if (q === 1) fly = null; }
  orbit.update(); gl.render(scene, cam);
}

// ---------------------------------------------------------------- panel
const PAL = { Fox: 'e8823a fff1dc 4a2433 b9552a', Storm: '5d6b82 e7ecf2 2a3142 3f4b61', Candy: 'ff9ec4 fff3f8 7fd6e8 ff6fa5', Moss: '7d9a5a f2ecc9 3f5231 5e7843', Midnight: '2a2740 58507a 28d7c4 ff4d8d', Honey: 'f2b84b fff6dc 7a4524 d9912b', Mint: '9fe3cf ffffff 2f8f83 5cc4ae', Berry: '7a2f52 f7c6cf 2f1326 b04a74', Bone: 'f3ece0 ffffff b49a86 d9c8b6', Coal: '2b2830 6e6a78 e5484d 45404e', Sky: '6db7f0 ffffff f6d14a 3f8fd6', Lava: '3a2426 f6a03c ff5a2e 6a2f2a', Lilac: 'c6b1ec fdf6ff 6b4fa8 a287d8', Rust: 'a34a2c f3dcc0 2e4a52 7c3520' };
const TABS = {
  start: ['Species', [['h', 'Species'], ['grid', 'species'], ['h', 'Ready-made characters'], ['presets'], ['h', 'Surprise me'], ['shuffle']]],
  body: ['Body', [['h', 'Build'], ['grid', 'bodyType'], ['h', 'Proportions'], ['sliders', 'build'], ['h', 'Arms and legs'], ['grid', 'legs'], ['sliders', 'limbs'], ['h', 'Feet'], ['grid', 'feet'], ['colors', ['pads', 'claw']], ['h', 'Pose'], ['grid', 'pose'], ['sliders', 'turn']]],
  coat: ['Coat', [['h', 'Colours'], ['colors', ['base', 'second', 'accent', 'pattern', 'earIn', 'blush', 'beak']], ['h', 'Palettes'], ['palettes'], ['h', 'Pattern'], ['grid', 'pattern'], ['sliders', 'coat'], ['h', 'Face markings'], ['grid', 'face'], ['h', 'Eye markings'], ['grid', 'eyeMark'], ['h', 'Body markings'], ['grid', 'tummy'], ['toggles', [['gloves', 'Arm gloves'], ['socks', 'Leg socks'], ['earTip', 'Ear tips'], ['blaze', 'Blaze'], ['blush', 'Blush'], ['freckles', 'Freckles']]], ['h', 'Tail markings'], ['grid', 'tailMark'], ['h', 'Fluff'], ['sliders', 'chestFluff']]],
  face: ['Face', [['h', 'Ears'], ['grid', 'ears'], ['sliders', 'ears'], ['h', 'Muzzle'], ['grid', 'muzzle'], ['sliders', 'muzzle'], ['h', 'Nose'], ['grid', 'nose'], ['h', 'Mouth'], ['grid', 'mouth'], ['toggles', [['whiskers', 'Whiskers']]], ['colors', ['nose', 'mouth', 'tongue', 'teeth', 'beak', 'earIn']]]],
  eyes: ['Eyes', [['h', 'Mood'], ['grid', 'mood'], ['h', 'Eye shape'], ['grid', 'eyeShape'], ['h', 'Pupils'], ['grid', 'pupilShape'], ['sliders', 'eyes'], ['toggles', [['brows', 'Brows'], ['lashes', 'Lashes']]], ['colors', ['irisL', 'irisR', 'sclera', 'pupil', 'liner', 'shine', 'brow']]]],
  parts: ['Tail and horns', [['h', 'Tail'], ['grid', 'tail'], ['sliders', 'tail'], ['h', 'Horns'], ['grid', 'horns'], ['h', 'Wings'], ['grid', 'wings'], ['sliders', 'parts'], ['h', 'Back and mane'], ['grid', 'back'], ['colors', ['horn', 'wing', 'wing2', 'hair', 'hair2']]]],
  hair: ['Hair', [['h', 'Hairstyle'], ['grid', 'hair'], ['sliders', 'hair'], ['colors', ['hair', 'hair2', 'hat3']]]],
  hat: ['Headgear', [['h', 'Headgear'], ['grid', 'hat'], ['colors', ['hat1', 'hat2', 'hat3', 'glass', 'glow']], ['h', 'Eyewear'], ['grid', 'eyewear'], ['colors', ['eyewear', 'lens', 'lens2', 'metal']]]],
  wear: ['Clothes', [['h', 'Tops'], ['grid', 'top'], ['h', 'Print'], ['grid', 'print'], ['colors', ['top1', 'top2', 'print']], ['h', 'Bottoms'], ['grid', 'bottom'], ['colors', ['bot1', 'bot2']], ['h', 'Footwear'], ['grid', 'shoes'], ['colors', ['shoe1', 'shoe2']]]],
  outer: ['Outerwear', [['h', 'Coats, jackets and capes'], ['grid', 'outer'], ['toggles', [['openCoat', 'Worn open']]], ['colors', ['out1', 'out2', 'out3', 'metal']]]],
  extra: ['Accessories', [['h', 'Neckwear'], ['grid', 'neckwear'], ['colors', ['neck1', 'neck2']], ['h', 'Add as many as you like'], ['multi', 'extras'], ['colors', ['acc1', 'acc2', 'metal']], ['h', 'In hand'], ['grid', 'held'], ['colors', ['held1', 'held2']]]],
  look: ['Art style', [['h', 'Art style'], ['grid', 'look'], ['look'], ['h', 'Backdrop'], ['stage'], ['toggles', [['idle', 'Idle movement']]]]],
  out: ['Export', [['export']]],
};
let sheet = null, detail = '1', mm = 120, busyOut = false;
const pressed = (e, on) => (e.setAttribute('aria-pressed', !!on), e);
const cell = (key, val) => { const p = sheet?.at[key + ':' + val]; if (p === undefined) return null; const i = h('i', { 'aria-hidden': 'true' }); i.style.backgroundPosition = `-${p % sheet.cols * 72}px -${(p / sheet.cols | 0) * 72}px`; i.style.backgroundSize = `${sheet.cols * 72}px auto`; return i; };
const choose = (k, v) => k === 'species' ? speciesPatch(v) : k === 'bodyType' ? bodyPatch(v) : k === 'print' && v !== 'none' && S.top === 'none' ? { print: v, top: 'tee' } : { [k]: v };
const DRAW = {
  h: (t) => h('h2', { textContent: t }),
  grid: k => { const list = k === 'species' ? Object.entries(SPECIES).map(([a, b]) => [a, b.label]) : k === 'bodyType' ? Object.entries(BODY).map(([a, b]) => [a, b[0]]) : OPT[k], pic = sheet && list.some(([v]) => sheet.at[k + ':' + v] !== undefined); return h('div', { className: pic ? 'g' : 'g t', role: 'group', 'aria-label': k }, list.map(([v, l]) => pressed(h('button', { onclick: () => set(choose(k, v)) }, pic && v !== 'none' ? cell(k, v) : null, l), S[k] === v))); },
  sliders: g => h('div', {}, SLIDERS[g].map(([k, l, a, b, d]) => { const out = h('output', {}), pct = v => out.textContent = d === 0 ? Math.round(v * 100) : Math.round(v * 100) + '%', i = h('input', { type: 'range', id: 'r-' + k, min: a, max: b, step: .01, value: S[k], oninput: () => { pct(+i.value); set({ [k]: +i.value }, { live: true, keep: true }); }, onchange: commit, ondblclick: () => set({ [k]: d }) }); pct(S[k]); return h('label', { className: 's', title: 'Double-click to reset' }, l, i, out); })),
  colors: list => { const u = list.filter(k => used.has(k)); return u.length ? h('div', { className: 'c', style: 'margin-top:10px' }, u.map(k => { const s = h('small', { textContent: S['c_' + k] }), i = h('input', { type: 'color', id: 'c-' + k, value: S['c_' + k], oninput: () => { s.textContent = i.value; set({ ['c_' + k]: i.value }, { live: true, keep: true }); }, onchange: commit }); return h('label', {}, i, h('span', {}, SLOTS[k][0], s)); })) : null; },
  toggles: list => h('div', { className: 'k', style: 'margin-top:9px' }, list.map(([k, l]) => pressed(h('button', { textContent: l, onclick: () => set({ [k]: !S[k] }) }), S[k]))),
  multi: k => { const pic = !!sheet; return h('div', { className: pic ? 'g' : 'g t' }, OPT[k].map(([v, l]) => pressed(h('button', { onclick: () => set({ [k]: S[k].includes(v) ? S[k].filter(x => x !== v) : [...S[k], v] }) }, cell(k, v), l), S[k].includes(v)))); },
  palettes: () => h('div', { className: 'pal' }, Object.entries(PAL).map(([n, c]) => { const q = c.split(' ').map(x => '#' + x); return h('button', { title: n, 'aria-label': n + ' palette', onclick: () => set({ c_base: q[0], c_second: q[1], c_accent: q[2], c_pattern: q[3], c_brow: q[2], c_hair: q[2], c_hair2: q[3] }) }, q.map(x => h('span', { style: 'background:' + x }))); })),
  presets: () => h('div', { className: sheet ? 'g' : 'g t' }, PRESETS.map(p => h('button', { onclick: () => { set(p.make()); view('start'); } }, cell('preset', p.label), p.label))),
  shuffle: () => h('div', { className: 'k' }, [['Everything', () => set(random('all'))], ['Hybrid parts', () => set(random('parts'))], ['Colours', () => set(random('colour'))], ['Outfit', () => set(random('outfit'))], ['Undress', () => set({ top: 'none', bottom: 'none', outer: 'none', shoes: 'none', hat: 'none', eyewear: 'none', neckwear: 'none', held: 'none', extras: [] })]].map(([t, f]) => h('button', { textContent: t, onclick: f }))),
  look: () => S.look === 'fluff' ? DRAW.sliders('fur') : ['toon', 'sketch'].includes(S.look) ? DRAW.sliders('line') : null,
  stage: () => { const i = h('input', { type: 'color', id: 'c-stage', value: S.stage, oninput: () => set({ stage: i.value }, { live: true, keep: true }), onchange: commit }); return h('div', { className: 'k', style: 'align-items:center' }, i, ['#2fb3a8', '#f2b950', '#f08a4b', '#f7a6b4', '#7cc6f2', '#a7dbe8', '#f1ede6', '#3a2a44'].map(c => h('button', { style: `background:${c};width:44px;padding:0;border-color:var(--line)`, 'aria-label': 'Backdrop ' + c, onclick: () => set({ stage: c }) }))); },
  export: () => [
    h('h2', { textContent: '3D model' }), h('p', { textContent: 'Files come out in the pose and art style shapes you see. GLB, glTF and VRM include a skeleton; VRM switches to a T-pose by itself. Ink lines, pen strokes and fluffy fur are drawn live on screen, so the model underneath comes out smooth.' }),
    h('div', { className: 'r', style: 'margin:0 0 10px' }, h('label', {}, 'Detail', h('select', { id: 'o-detail', onchange: e => detail = e.target.value }, [['1.5', 'Light'], ['1', 'Standard'], ['.72', 'High']].map(([v, l]) => h('option', { value: v, textContent: l, selected: v === detail }))))),
    h('div', { className: 'f' }, FORMATS.filter(f => !f.print).map(fmt)), h('p', { style: 'margin-top:9px', textContent: 'These save as a .zip holding the model, because pages here can only save certain file types. Unzip it before importing.' }),
    h('h2', { textContent: '3D printing' }), h('div', { className: 'r', style: 'margin:0 0 10px' }, h('label', {}, 'Height in mm', h('input', { id: 'o-mm', type: 'number', min: 30, max: 1000, value: mm, oninput: e => { const v = +e.target.value; if (v >= 20 && v <= 2000) mm = v; } }))),
    h('div', { className: 'f' }, FORMATS.filter(f => f.print).map(fmt)), h('p', { style: 'margin-top:9px', textContent: 'The pieces overlap like stacked clay, which slicers join on their own. Whiskers, wings and glasses arms get thin below about 150 mm.' }),
    h('h2', { textContent: 'Pictures' }), h('div', { className: 'f' }, [['Reference sheet', 'Front, side and back with colour codes', () => refSheet()], ['PNG', 'This view, no background, 2048 px', () => shot()], ['Turntable', 'One full turn as a WebM video', () => turntable()]].map(([a, b, f]) => h('button', { disabled: busyOut, onclick: () => out(f) }, h('b', { textContent: a }), h('span', { textContent: b })))),
    h('h2', { textContent: 'Keep working later' }), h('p', { textContent: 'Your character is remembered in this browser. Save a file to move it somewhere else or share it.' }),
    h('div', { className: 'k' }, h('button', { textContent: 'Save character file', onclick: () => out(() => give(fileBase(S) + '.fursona.json', JSON.stringify(S, null, 1))) }), h('button', { textContent: 'Open character file', onclick: () => $('file').click() }))],
};
const fmt = f => h('button', { disabled: busyOut, onclick: () => out(() => model(f)) }, h('b', { textContent: f.label }), h('span', { textContent: f.use }));
let shown = '';
function panel() {
  const p = $('panel'), y = shown === tab ? p.scrollTop : 0, id = document.activeElement?.id, idx = p.contains(document.activeElement) ? [...p.querySelectorAll('button,input,select')].indexOf(document.activeElement) : -1; shown = tab;
  p.replaceChildren(...TABS[tab][1].flatMap(([k, a]) => DRAW[k](a)).filter(Boolean)); p.scrollTop = y; if (idx >= 0) (id && $(id) || p.querySelectorAll('button,input,select')[idx])?.focus({ preventScroll: true }); panel.done = true;
}
function tabs() { $('tabs').replaceChildren(...Object.entries(TABS).map(([k, [l]]) => h('button', { textContent: l, role: 'tab', 'aria-selected': String(k === tab), onclick: () => go(k) }))); }
function go(k) { tab = k; tabs(); panel(); save(); const b = $('tabs').querySelector('[aria-selected=true]'); if (b) $('tabs').scrollTo({ left: b.offsetLeft - $('tabs').offsetLeft - 60, behavior: still ? 'auto' : 'smooth' }); if (built) { if (['face', 'eyes', 'hair', 'hat'].includes(k)) view('face'); else if (view.at && k !== 'out') view('start'); view.at = ['face', 'eyes', 'hair', 'hat'].includes(k); } }

const pick = a => a[Math.random() * a.length | 0], opt = k => pick(OPT[k])[0], hsl = (H, s, l) => '#' + new T.Color().setHSL(((H % 1) + 1) % 1, s, l).getHexString(), some = (p, k) => Math.random() < p ? opt(k) : 'none';
function random(kind) {
  let o = {}; const H = Math.random(), scheme = pick([.08, .33, .5, .42, .92]), R = Math.random;
  if (kind === 'all') { o = { ...DEF, ...speciesPatch(pick(Object.keys(SPECIES))), name: pick(['Bramble', 'Sorrel', 'Pixel', 'Rook', 'Mochi', 'Thistle', 'Cinder', 'Waffles', 'Indigo', 'Fable', 'Nimbus', 'Clover', 'Ziggy', 'Saffron', 'Ember', 'Quill']), look: S.look, pose: pick(['relaxed', 'wave', 'hips', 'cheer', 'rawr', 'shrug', 'walk', 'point', 'think']), stage: hsl(H + .5, .55, .66), mood: R() < .6 ? 'open' : opt('mood'), hair: some(.4, 'hair') }; o = { ...o, ...bodyPatch(pick(Object.keys(BODY)), false) }; if (R() < .5) Object.assign(o, coatOf()); }
  function coatOf() { const light = R() < .4, b = hsl(H, .35 + R() * .5, light ? .72 : .3 + R() * .28); return { c_base: b, c_second: hsl(H + .04, .5, .92), c_accent: hsl(H + scheme, .6, light ? .4 : .22 + R() * .3), c_pattern: hsl(H + scheme * .5, .55, light ? .55 : .24), c_hair: hsl(H + scheme, .7, .45), c_hair2: hsl(H + scheme + .12, .8, .62), c_brow: hsl(H + scheme, .5, .25), c_irisL: hsl(H + .5, .75, .5), c_irisR: hsl(R() < .2 ? H + .15 : H + .5, .75, .5), c_wing: hsl(H + scheme, .6, .55), c_wing2: hsl(H, .5, .3), c_earIn: hsl(H - .03, .6, .8) }; }
  if (kind === 'colour') o = coatOf();
  if (kind === 'parts') for (const k of ['ears', 'muzzle', 'tail', 'horns', 'wings', 'back', 'pattern', 'face', 'eyeMark', 'tailMark', 'feet', 'legs']) o[k] = ['horns', 'wings', 'back'].includes(k) ? some(.4, k) : opt(k);
  if (o.muzzle && !['beak', 'hooked'].includes(o.muzzle) && o.nose === undefined) o.nose = opt('nose');
  if (kind === 'outfit' || kind === 'all') { const a = R(), b = a + scheme, C = () => hsl(pick([a, b, a + .5]), .35 + R() * .4, pick([.25, .45, .6, .85])); Object.assign(o, { top: some(.85, 'top'), print: some(.4, 'print'), bottom: some(.85, 'bottom'), outer: some(.5, 'outer'), shoes: some(.45, 'shoes'), hat: some(.55, 'hat'), eyewear: some(.2, 'eyewear'), neckwear: some(.4, 'neckwear'), held: some(.25, 'held'), openCoat: R() < .8, extras: OPT.extras.map(x => x[0]).filter(() => R() < .12) }); if (o.top === 'none') o.print = 'none'; if (o.hat === 'bubble') o.eyewear = 'none'; for (const k of ['top1', 'bot1', 'out1', 'hat1', 'shoe1', 'neck1', 'held1', 'hat3', 'print', 'acc1']) o['c_' + k] = C(); for (const k of ['top2', 'bot2', 'out2', 'out3', 'hat2', 'shoe2', 'neck2', 'acc2']) o['c_' + k] = hsl(b, .5, pick([.2, .9, .7])); }
  return o;
}

// ---------------------------------------------------------------- saving files
let hush; const say = (m, ms = 5200) => { const e = $('say'); e.textContent = m; e.hidden = false; clearTimeout(hush); hush = setTimeout(() => e.hidden = true, ms); };
const dl = window.claude?.use ? window.claude.use('downloads') : null;
async function give(filename, data) {
  if (window.fmGrab) return window.fmGrab(filename, data);
  if (window.claude?.use) {
    const d = await Promise.race([dl, new Promise(r => setTimeout(r, 8000, null))]); if (!d) throw { nice: 'This view cannot save files. Open the page on claude.ai while signed in, then try again.' };
    try { await d.save({ filename, data }); say('Saved ' + filename); } catch (e) { throw { nice: { declined: 'Save cancelled.', rate_limited: 'A save is already waiting for your answer.', host_unavailable: 'This app cannot save files. Open the page in a browser on a computer.', extension_not_enabled: 'That file type is switched off here. Try another format.' }[e?.code] || 'The file could not be saved here. Try again, or try another format.' }; } return;
  }
  const u = URL.createObjectURL(new Blob([data])); h('a', { href: u, download: filename }).click(); setTimeout(() => URL.revokeObjectURL(u), 9000); say('Saved ' + filename);
}
async function out(fn) {
  if (busyOut) return; busyOut = true; panel(); say('Preparing your file', 60000); await new Promise(r => setTimeout(r, 60));
  try { await fn(); } catch (e) { if (!e?.nice) console.error(e); say(e?.nice || 'Something went wrong while making that file. Try a lower detail level.'); } busyOut = false; panel();
}
async function model(f) {
  const s = f.tpose ? { ...S, pose: 'tpose', headTurn: 0, headTilt: 0, headNod: 0 } : S, g = sculpt(s, +detail); let r; do { r = g.next(); await 0; } while (!r.done);
  const d = await f.make(S, r.value, mm); if (f.zip) await give(`${fileBase(S)}-${f.id}.zip`, zip(d)); else await give(`${fileBase(S)}.${f.id}`, d);
}
function span(dir) { // how much room the figure takes when seen from dir
  const n = new T.Vector3(...dir).normalize(), r = new T.Vector3(n.z, 0, -n.x).normalize(), u = new T.Vector3().crossVectors(n, r), v = new T.Vector3(), lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const s of built.solids) for (let i = 0; i < s.pos.length; i += 21) { v.fromArray(s.pos, i); [r, u, n].forEach((a, k) => { const d = v.dot(a); lo[k] = Math.min(lo[k], d); hi[k] = Math.max(hi[k], d); }); }
  const m = [0, 1, 2].map(k => (lo[k] + hi[k]) / 2); return { w: hi[0] - lo[0], h: hi[1] - lo[1], d: (hi[2] - lo[2]) * .3, c: new T.Vector3().addScaledVector(r, m[0]).addScaledVector(u, m[1]).addScaledVector(n, m[2]) };
}
function render(w, H, dir, dpr = 1, fit = 0, mid = null) { // draw one still off to the side, then hand back a canvas
  const p = cam.position.clone(), t = orbit.target.clone(), c = h('canvas', { width: w, height: H }); gl.setPixelRatio(S.look === 'retro' ? .2 : dpr); gl.setSize(w, H, false); cam.aspect = w / H; cam.updateProjectionMatrix();
  if (dir) { const f = span(dir); if (mid) f.c = mid; const need = fit || Math.max(f.h, f.w / (w / H)) * 1.07; cam.position.set(...dir).normalize().multiplyScalar(need / 2 / Math.tan(cam.fov * Math.PI / 360) + f.d).add(f.c); cam.lookAt(f.c); }
  gl.render(scene, cam); const x = c.getContext('2d'); x.imageSmoothingEnabled = S.look !== 'retro'; x.drawImage(gl.domElement, 0, 0, w, H); cam.position.copy(p); orbit.target.copy(t); size(); orbit.update(); return c;
}
const blob = (c) => new Promise(r => c.toBlob(r, 'image/png'));
async function shot() { const e = $('stage'), a = e.clientWidth / e.clientHeight; floor.visible = false; const c = render(a > 1 ? 2048 : 2048 * a | 0, a > 1 ? 2048 / a | 0 : 2048); floor.visible = true; await give(fileBase(S) + '.png', await blob(c)); }
async function refSheet() {
  await document.fonts?.ready; const W = 2400, H = 1500, c = h('canvas', { width: W, height: H }), x = c.getContext('2d'); x.fillStyle = S.stage; x.fillRect(0, 0, W, H); const lum = new T.Color(S.stage).getHSL({}).l, ink = lum > .24 ? '#241420' : '#ffffff';
  x.fillStyle = '#ffffff2e'; for (const i of [0, 1, 2]) { x.beginPath(); x.arc(330 + i * 600, 730, 300, 0, 7); x.fill(); } const was = S.idle; S.idle = false; pose(0); floor.visible = false; const dirs = [[.12, .06, 1], [1, .06, .1], [-.1, .06, -1]], fit = 1.06 * Math.max(...dirs.map(d => { const f = span(d); return Math.max(f.h, f.w * 1.68); }));
  dirs.forEach((d, i) => x.drawImage(render(1200, 2016, d, 1, fit), 30 + i * 600, 235, 600, 1008)); floor.visible = true; S.idle = was;
  x.fillStyle = ink; x.font = '800 104px Grandstander, sans-serif'; x.fillText(S.name || 'Unnamed', 70, 140, 1250); x.font = '600 38px Figtree, sans-serif'; x.fillText(`${SPECIES[S.species].label}, ${BODY[S.bodyType][0].toLowerCase()} build`, 74, 200); ['Front', 'Side', 'Back'].forEach((t, i) => { x.textAlign = 'center'; x.fillText(t, 330 + i * 600, 1310); }); x.textAlign = 'left';
  x.fillStyle = '#ffffff'; x.fillRect(1850, 0, 550, H); const order = Object.keys(SLOTS).filter(k => used.has(k) && !['shine', 'liner', 'sclera'].includes(k)).slice(0, 26), cols = order.length > 13 ? 2 : 1, step = Math.min(104, 1330 / Math.ceil(order.length / cols));
  x.fillStyle = '#241420'; x.font = '800 46px Grandstander, sans-serif'; x.fillText('Colours', 1890, 90); order.forEach((k, i) => { const X = 1890 + (i / Math.ceil(order.length / cols) | 0) * 250, Y = 124 + (i % Math.ceil(order.length / cols)) * step; x.fillStyle = S['c_' + k]; x.beginPath(); x.roundRect(X, Y, 66, step - 16, 14); x.fill(); x.lineWidth = 2; x.strokeStyle = '#0003'; x.stroke(); x.fillStyle = '#241420'; x.font = '600 23px Figtree, sans-serif'; x.fillText(SLOTS[k][0], X + 80, Y + step / 2 - 10, cols > 1 ? 160 : 400); x.font = '500 22px Figtree, sans-serif'; x.fillStyle = '#6d5a75'; x.fillText(S['c_' + k].toUpperCase(), X + 80, Y + step / 2 + 18); });
  await give(fileBase(S) + '-reference-sheet.png', await blob(c));
}
async function turntable() {
  const type = ['video/webm;codecs=vp9', 'video/webm'].find(t => window.MediaRecorder?.isTypeSupported(t)); if (!type) throw { nice: 'This browser cannot record WebM video. Chrome, Edge or Firefox can.' };
  const c = h('canvas', { width: 1080, height: 1080 }), x = c.getContext('2d'), rec = new MediaRecorder(c.captureStream(30), { mimeType: type, videoBitsPerSecond: 9e6 }), bits = []; rec.ondataavailable = e => bits.push(e.data); const done = new Promise(r => rec.onstop = r); say('Recording one turn', 60000); rec.start(); const mid = new T.Vector3(0, top / 2, 0), fit = Math.max(...[[0, .1, 1], [1, .1, 0]].map(d => { const f = span(d); return Math.max(f.h, f.w * 1.25); })) * 1.08, t0 = performance.now(), D = 6000; gl.setAnimationLoop(null);
  try { await new Promise((ok, no) => { const f = () => { try { const t = performance.now() - t0, a = t / D * Math.PI * 2; pose(t / 1000); x.fillStyle = S.stage; x.fillRect(0, 0, 1080, 1080); x.fillStyle = '#ffffff33'; x.beginPath(); x.arc(540, 520, 440, 0, 7); x.fill(); x.drawImage(render(1080, 1080, [Math.sin(a), .1, Math.cos(a)], 1, fit, mid), 0, 0); t < D ? requestAnimationFrame(f) : ok(); } catch (e) { no(e); } }; f(); }); } finally { rec.stop(); gl.setAnimationLoop(frame); }
  await done; await give(fileBase(S) + '-turntable.webm', new Blob(bits, { type: 'video/webm' }));
}

// ---------------------------------------------------------------- start
$('undo').onclick = () => jump(past, future); $('redo').onclick = () => jump(future, past); $('shuffle').onclick = () => { set(random('all')); view('start'); }; $('toExport').onclick = () => go('out');
$('name').oninput = e => { S = { ...S, name: e.target.value }; }; $('name').onchange = commit; $('spin').onclick = e => { orbit.autoRotate = !orbit.autoRotate; pressed(e.currentTarget, orbit.autoRotate); }; for (const b of document.querySelectorAll('[data-v]')) b.onclick = () => { orbit.autoRotate = false; pressed($('spin'), false); view(b.dataset.v); };
$('file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const o = JSON.parse(await f.text()); if (!o || !o.species) throw 0; set(valid(o)); view('front'); say('Opened ' + f.name); } catch { say('That is not a character file from this page.'); } };
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !/^(text|number|)$/.test(e.target.type ?? 'x') || (e.ctrlKey || e.metaKey) && e.target.id !== 'name') { const k = e.key.toLowerCase(); if (k === 'z') { e.preventDefault(); e.shiftKey ? jump(future, past) : jump(past, future); } if (k === 'y') { e.preventDefault(); jump(future, past); } } });
async function start(kept) {
  $('bar').style.width = '55%'; try { const o = kept?.S ? kept : JSON.parse(localStorage.getItem(KEY)); if (o?.S) { S = valid(o.S); if (TABS[o.tab]) tab = o.tab; } } catch {}
  last = S; try { sheet = await (await fetch('thumbs.json')).json(); } catch {} chrome(); tabs(); buttons(); await new Promise(r => setTimeout(r, 30)); size(); rebuild(true); if (!built) throw Error('no model'); view('start', true); panel(); $('load').remove(); window.fmReady = true; clock.getDelta(); if (!window.fmStill) gl.setAnimationLoop(frame);
}
window.claude?.hot?.snapshot(() => ({ S, tab })); window.fm = { T, set, span, view, valid, get S() { return S; }, get built() { return built; }, gl, scene, cam, floor, orbit, render, sculptNow, FORMATS, zip, model, refSheet, shot, random, go, draw: () => { pose(0); orbit.update(); gl.render(scene, cam); }, put: o => { S = o; built = 1; chrome(); show(sculptNow(S, window.fmQ || 1)); } };
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
