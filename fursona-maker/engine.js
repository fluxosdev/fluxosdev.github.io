// Turns state into finished solids: positions, normals, colour groups and skin weights, all in rest pose.
import { BUILDERS, rig, weigher } from './creature.js';
import { polygonise, voxelise, tuck, inv } from './sdf.js';
import { Vector3, Matrix3 } from 'three';

export const MODES = { lowpoly: { big: 3.9, small: 2, flat: 1 }, retro: { big: 2.3, small: 1.7 }, voxel: { voxel: .0275 }, clay: { lump: 1 } };
const cache = {}; // per builder: what it read from the state, the part specs, and meshes by detail level

const specsFor = (name, S) => {
  const c = cache[name];
  if (c && [...c.deps].every(([k, v]) => S[k] === v)) return c;
  const deps = new Map(), spy = new Proxy(S, { get: (t, k) => { if (typeof k === 'string') deps.set(k, t[k]); return t[k]; } });
  return cache[name] = { specs: BUILDERS[name](spy), deps, done: new Map() };
};

function finish(p, S, R, weigh, q, m) {
  let cell = p.cell * q * (p.big ? m.big || 1 : m.small || 1); if (p.bubble) cell = p.cell * q;
  let sdf = tuck(p.sdf, p.tuck || null, Math.max(.012 * (p.M ? 2.5 : 1), cell * .62));
  if (m.lump && p.big) { const g = sdf, k = p.M ? 7 : 20, a = p.M ? .009 : .0032; sdf = (x, y, z) => g(x, y, z) + a * (Math.sin(x * k + 2 * Math.sin(y * k)) + Math.sin(y * k * 1.3 + 2 * Math.sin(z * k)) + Math.sin(z * k * 1.1 + x * 9)); sdf.b = p.sdf.b; }
  const g = polygonise({ ...p, sdf }, cell), n = g.pos.length / 3, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), fl = p.fur ? new Float32Array(n) : null;
  if (fl) { const s = p.M ? 1 / .2 : 1 / .035, w = p.fur * (p.furMax || 1); for (let i = 0; i < n; i++) fl[i] = p.cover ? w * Math.max(0, Math.min(1, p.cover(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]) * s)) : w; }
  if (p.M) { const v = new Vector3(), N = new Matrix3().getNormalMatrix(p.M); for (let i = 0; i < n; i++) { v.fromArray(g.pos, i * 3).applyMatrix4(p.M).toArray(g.pos, i * 3); v.fromArray(g.nor, i * 3).applyMatrix3(N).normalize().toArray(g.nor, i * 3); } }
  for (let i = 0; i < n; i++) { const [a, b] = weigh(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2], p.bone); si.set(a, i * 4); sw.set(b, i * 4); }
  return { name: p.name, ...g, si, sw, fl, bone: p.bone, flat: !!m.flat, eye: p.bone === 'eyeL' ? 1 : p.bone === 'eyeR' ? 2 : 0 };
}

const pivots = (R, specs) => { for (const p of specs) if (p.pivot && p.M) { const b = R.bones.find(b => b.n === p.bone); if (b) b.p = new Vector3(...p.pivot).applyMatrix4(p.M).toArray(); } };

// generator: yields after each piece so the page stays responsive; returns { solids, R }
export function* sculpt(S, q = 1) {
  const m = MODES[S.look] || {}, R = rig(S), weigh = weigher(R), solids = [], tag = (m.voxel ? 'v' : S.look in MODES ? S.look : '') + q;
  if (m.voxel) {
    const all = Object.keys(BUILDERS).flatMap(n => specsFor(n, S).specs).filter(p => !p.bubble && !/Whisk|Mouth|Drawstring|Laces/.test(p.name) || p.name === 'Mouth'); pivots(R, all); yield;
    const cell = m.voxel * (q > 1.2 ? 1.35 : q < .9 ? .8 : 1), g = voxelise(all.map(p => ({ ...p, layers: p.layers, thin: p.eye || /eye|brow|Mouth/.test(p.name) ? .1 : p.thin })), cell, weigh);
    solids.push({ name: 'Blocks', ...g, fl: null, bone: 'auto', flat: true, eye: 0 }); return { solids, R };
  }
  for (const n of Object.keys(BUILDERS)) {
    const c = specsFor(n, S); pivots(R, c.specs); let list = c.done.get(tag);
    if (!list) { list = []; for (const p of c.specs) { const s = finish(p, S, R, weigh, q, m); if (s.tri.length) list.push(s); yield; } if (c.done.size > 3) c.done.clear(); c.done.set(tag, list); }
    solids.push(...list);
  }
  return { solids, R };
}
export const sculptNow = (S, q) => { const g = sculpt(S, q); let r; do r = g.next(); while (!r.done); return r.value; };
