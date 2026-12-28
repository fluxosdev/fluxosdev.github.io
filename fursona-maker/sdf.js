// Signed-distance sculpting kit. Every body part, garment and accessory is a function
// (x,y,z) => distance (negative inside) that carries its bounding box in .b = [x0,y0,z0,x1,y1,z1].
import { Matrix4, Euler, Quaternion, Vector3 } from 'three';

const { sqrt, min, max, abs, ceil } = Math;
const B = (f, b) => (f.b = b, f);
const joinB = (bs) => bs.reduce((a, b) => [min(a[0], b[0]), min(a[1], b[1]), min(a[2], b[2]), max(a[3], b[3]), max(a[4], b[4]), max(a[5], b[5])]);
const growB = (b, r) => [b[0] - r, b[1] - r, b[2] - r, b[3] + r, b[4] + r, b[5] + r];

export const ell = (cx, cy, cz, rx, ry = rx, rz = rx) => B((x, y, z) => {
  const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = sqrt(a * a + b * b + c * c);
  if (k < 1e-4) return -min(rx, ry, rz);
  const d = a / rx, e = b / ry, g = c / rz;
  return k * (k - 1) / sqrt(d * d + e * e + g * g);
}, [cx - rx, cy - ry, cz - rz, cx + rx, cy + ry, cz + rz]);

// capsule from a to b whose radius runs from r1 to r2
export const cone = (a, b, r1, r2 = r1) => {
  const [ax, ay, az] = a, dx = b[0] - ax, dy = b[1] - ay, dz = b[2] - az, L = dx * dx + dy * dy + dz * dz || 1e-9;
  return B((x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az, t = max(0, min(1, (px * dx + py * dy + pz * dz) / L));
    const u = px - dx * t, v = py - dy * t, w = pz - dz * t;
    return sqrt(u * u + v * v + w * w) - r1 - (r2 - r1) * t;
  }, joinB([growB([...a, ...a], r1), growB([...b, ...b], r2)]));
};

// chain of capsules; .t(x,y,z) gives 0..1 along the chain
export const tube = (pts, rs) => {
  const segs = [], n = pts.length - 1; let len = 0; const at = [0];
  for (let i = 0; i < n; i++) { len += Math.hypot(...pts[i].map((v, k) => v - pts[i + 1][k])); at.push(len); }
  const r = Array.isArray(rs) ? rs : pts.map(() => rs);
  for (let i = 0; i < n; i++) segs.push(cone(pts[i], pts[i + 1], r[i], r[i + 1]));
  const f = B((x, y, z) => { let d = 1e9; for (let i = 0; i < n; i++) { const e = segs[i](x, y, z); if (e < d) d = e; } return d; }, joinB(segs.map(s => s.b)));
  f.t = (x, y, z) => {
    let best = 1e9, t = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      const q = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz || 1e-9)));
      const e = Math.hypot(x - a[0] - dx * q, y - a[1] - dy * q, z - a[2] - dz * q);
      if (e < best) { best = e; t = (at[i] + (at[i + 1] - at[i]) * q) / len; }
    }
    return t;
  };
  f.at = (t) => { const s = t * len; let i = 0; while (i < n - 1 && at[i + 1] < s) i++; const q = (s - at[i]) / (at[i + 1] - at[i] || 1); return pts[i].map((v, k) => v + (pts[i + 1][k] - v) * q); };
  return f;
};
export const smooth = (pts, n = 12) => { // Catmull-Rom through pts (any dimension)
  const out = [], m = pts.length - 1, g = i => pts[max(0, min(m, i))];
  for (let j = 0; j <= n; j++) {
    const s = j / n * m, i = min(m - 1, s | 0), t = s - i, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
    out.push(b.map((v, k) => .5 * (2 * v + (c[k] - a[k]) * t + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * t * t + (3 * v - a[k] - 3 * c[k] + d[k]) * t * t * t)));
  }
  return out;
};

export const box = (cx, cy, cz, hx, hy, hz, r = .01) => B((x, y, z) => {
  const a = abs(x - cx) - hx + r, b = abs(y - cy) - hy + r, c = abs(z - cz) - hz + r;
  const u = max(a, 0), v = max(b, 0), w = max(c, 0);
  return sqrt(u * u + v * v + w * w) + min(max(a, b, c), 0) - r;
}, [cx - hx, cy - hy, cz - hz, cx + hx, cy + hy, cz + hz]);
// upright cylinder, radius r1 at the foot and r2 at the top
export const cyl = (cx, y0, cz, y1, r1, r2 = r1, r = .01) => B((x, y, z) => {
  const t = max(0, min(1, (y - y0) / (y1 - y0))), a = sqrt((x - cx) ** 2 + (z - cz) ** 2) - (r1 + (r2 - r1) * t) + r, b = abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + r;
  const u = max(a, 0), v = max(b, 0);
  return (sqrt(u * u + v * v) + min(max(a, b), 0) - r) * .85;
}, [cx - max(r1, r2), y0, cz - max(r1, r2), cx + max(r1, r2), y1, cz + max(r1, r2)]);
// ring lying flat (axis y), elliptical
export const ring = (cx, cy, cz, Rx, Rz, r, ry = r) => B((x, y, z) => {
  const u = (x - cx) / Rx, w = (z - cz) / Rz, k = sqrt(u * u + w * w) || 1e-6, m = sqrt((u / Rx) ** 2 + (w / Rz) ** 2) || 1e-6;
  const a = k * (k - 1) / m, b = (y - cy) * r / ry;
  return sqrt(a * a + b * b) - r;
}, [cx - Rx - r, cy - ry, cz - Rz - r, cx + Rx + r, cy + ry, cz + Rz + r]);
// flat plate: a 2D shape (u,v)=>distance extruded to half-thickness h
export const plate = (f2, b2, h, r = h * .8) => B((x, y, z) => { const a = f2(x, y) + r, b = abs(z) - h + r, u = max(a, 0), v = max(b, 0); return sqrt(u * u + v * v) + min(max(a, b), 0) - r; }, [b2[0], b2[1], -h, b2[2], b2[3], h]);
export const poly = (v) => { // signed distance to a 2D polygon
  const n = v.length;
  return (x, y) => {
    let d = 1e9, s = 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ex = v[j][0] - v[i][0], ey = v[j][1] - v[i][1], wx = x - v[i][0], wy = y - v[i][1];
      const t = max(0, min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey))), bx = wx - ex * t, by = wy - ey * t;
      d = min(d, bx * bx + by * by);
      const c1 = y >= v[i][1], c2 = y < v[j][1], c3 = ex * wy > ey * wx;
      if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    }
    return s * sqrt(d);
  };
};

export const smin = (a, b, k) => { const h = k - abs(a - b); return h > 0 ? min(a, b) - h * h / (4 * k) : min(a, b); };
export const U = (k, ...fs) => {
  fs = fs.flat().filter(Boolean);
  if (fs.length === 1) return fs[0];
  const n = fs.length;
  return B(k ? (x, y, z) => { let d = fs[0](x, y, z); for (let i = 1; i < n; i++) d = smin(d, fs[i](x, y, z), k); return d; }
    : (x, y, z) => { let d = fs[0](x, y, z); for (let i = 1; i < n; i++) { const e = fs[i](x, y, z); if (e < d) d = e; } return d; }, joinB(fs.map(f => f.b)));
};
export const sub = (a, b, k = 0) => B(k ? (x, y, z) => -smin(-a(x, y, z), b(x, y, z), k) : (x, y, z) => max(a(x, y, z), -b(x, y, z)), a.b);
export const cut = (a, g, b) => B((x, y, z) => max(a(x, y, z), g(x, y, z)), b ? a.b.map((v, i) => i < 3 ? max(v, b[i] ?? -99) : min(v, b[i] ?? 99)) : a.b);
// same as cut, with a rounded edge
export const trim = (a, g, k) => B((x, y, z) => -smin(-a(x, y, z), -g(x, y, z), k), a.b);
export const off = (a, r) => B((x, y, z) => a(x, y, z) - r, growB(a.b, r));
export const mir = (f) => { const m = max(abs(f.b[0]), abs(f.b[3])); return B((x, y, z) => f(abs(x), y, z), [-m, f.b[1], f.b[2], m, f.b[4], f.b[5]]); };
export const flipX = (f) => B((x, y, z) => f(-x, y, z), [-f.b[3], f.b[1], f.b[2], -f.b[0], f.b[4], f.b[5]]);
// place a shape: position p, euler r (radians), scale s; or a ready Matrix4
export const mat = (p = [0, 0, 0], r = [0, 0, 0], s = 1) => new Matrix4().compose(new Vector3(...p), new Quaternion().setFromEuler(new Euler(...r)), Array.isArray(s) ? new Vector3(...s) : new Vector3(s, s, s));
export const inv = (M) => { const e = M.clone().invert().elements; return (x, y, z) => [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; };
export const xf = (f, p, r, s) => {
  const M = p?.isMatrix4 ? p : mat(p, r, s), e = M.clone().invert().elements, m = M.elements;
  const k = min(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10]));
  const [a, b, c, d, g, h, i, j, l, o, q, t] = [e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]];
  const v = new Vector3(), bb = [9e9, 9e9, 9e9, -9e9, -9e9, -9e9];
  for (let n = 0; n < 8; n++) { v.set(f.b[n & 1 ? 3 : 0], f.b[n & 2 ? 4 : 1], f.b[n & 4 ? 5 : 2]).applyMatrix4(M); [v.x, v.y, v.z].forEach((w, n) => { bb[n] = min(bb[n], w); bb[n + 3] = max(bb[n + 3], w); }); }
  return B((x, y, z) => k * f(a * x + b * y + c * z + d, g * x + h * y + i * z + j, l * x + o * y + q * z + t), bb);
};
// under a garment, pull the layer below inwards so it can never poke through
export const tuck = (f, cover, amt) => cover ? B((x, y, z) => { const d = f(x, y, z); if (d > .12 || d < -.12) return d; const c = cover(x, y, z); return c < 0 ? d + min(amt, -c) : d; }, f.b) : f;

export const rayIn = (f, o, d, far = 6) => { let t = 0; for (let i = 0; i < 90 && t < far; i++) { const e = f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (e < .0015) break; t += e * .8; } return o.map((v, i) => v + d[i] * t); };
export const rayOut = (f, o, d) => { let t = 0; for (let i = 0; i < 90; i++) { const e = -f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (e < .0015) break; t += e * .8; } return o.map((v, i) => v + d[i] * t); };
export const grad = (f, x, y, z, e = .01) => { const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = Math.hypot(...g) || 1; return g.map(v => v / l); };

// ---- noise used by coat patterns
const hash = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const noise = (x, y, z) => {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = t => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), L = (a, b, t) => a + (b - a) * t;
  return L(L(L(hash(i, j, k), hash(i + 1, j, k), u), L(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), L(L(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), L(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w);
};
export const cells = (x, y, z, jit = .7) => { // distance to nearest jittered point, and that cell's random number
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let d = 9, r = 0;
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
    const p = i + a, q = j + b, s = k + c, e = Math.hypot(x - p - .5 - jit * (hash(p, q, s) - .5), y - q - .5 - jit * (hash(q, s, p) - .5), z - s - .5 - jit * (hash(s, p, q) - .5));
    if (e < d) { d = e; r = hash(p + 7, q, s); }
  }
  return [d, r];
};

// ---- meshing: naive surface nets, then triangles are cut along marking borders
export function polygonise(part, cell) {
  const f = part.sdf, b = f.b, pad = cell * 1.7;
  let n; for (;;) { n = [0, 1, 2].map(i => ceil((b[i + 3] - b[i] + 2 * pad) / cell) + 1); if (n[0] * n[1] * n[2] < 2.6e6) break; cell *= 1.15; if (!(cell < 9)) throw Error('unbounded part ' + part.name); }
  const [nx, ny, nz] = n, ox = b[0] - pad, oy = b[1] - pad, oz = b[2] - pad, G = new Float32Array(nx * ny * nz), sx = 1, sy = nx, sz = nx * ny, Q = 5, far = cell * 5.9;
  for (let k = 0; k < nz; k += Q) for (let j = 0; j < ny; j += Q) for (let i = 0; i < nx; i += Q) {
    const d = f(ox + (i + 2) * cell, oy + (j + 2) * cell, oz + (k + 2) * cell), skip = abs(d) > far, K = min(k + Q, nz), J = min(j + Q, ny), I = min(i + Q, nx);
    for (let c = k; c < K; c++) for (let e = j; e < J; e++) for (let a = i, p = c * sz + e * sy + i; a < I; a++, p++) G[p] = skip ? d : f(ox + a * cell, oy + e * cell, oz + c * cell);
  }
  const pos = [], nor = [], tri = [], id = new Int32Array(nx * ny * nz).fill(-1), e = cell * .35, lim = cell * .6;
  const CO = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz], ED = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0, p = k * sz + j * sy; i < nx - 1; i++, p++) {
    let m = 0; for (let c = 0; c < 8; c++) if ((v[c] = G[p + CO[c]]) < 0) m |= 1 << c;
    if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, q = 0;
    for (const [a, c] of ED) if ((v[a] < 0) !== (v[c] < 0)) { const t = v[a] / (v[a] - v[c]); x += (a & 1) + ((c & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((c >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((c >> 2) - (a >> 2)) * t; q++; }
    x = ox + (i + x / q) * cell; y = oy + (j + y / q) * cell; z = oz + (k + z / q) * cell;
    let gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e), l = sqrt(gx * gx + gy * gy + gz * gz) || 1;
    const s = max(-lim, min(lim, f(x, y, z) / max(.4, l / (2 * e)))); gx /= l; gy /= l; gz /= l;
    id[p] = pos.length / 3; pos.push(x - gx * s, y - gy * s, z - gz * s); nor.push(gx, gy, gz);
  }
  const quad = (a, b, c, d, w) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    const D = (p, q) => (pos[p * 3] - pos[q * 3]) ** 2 + (pos[p * 3 + 1] - pos[q * 3 + 1]) ** 2 + (pos[p * 3 + 2] - pos[q * 3 + 2]) ** 2;
    if (w) [b, d] = [d, b];
    if (D(a, c) < D(b, d)) tri.push(a, b, c, a, c, d); else tri.push(a, b, d, b, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1, p = k * sz + j * sy + 1; i < nx - 1; i++, p++) {
    const a = G[p] < 0;
    if (a !== G[p + sx] < 0) quad(id[p - sy - sz], id[p - sz], id[p], id[p - sy], !a);
    if (a !== G[p + sy] < 0) quad(id[p - sx - sz], id[p - sx], id[p], id[p - sz], !a);
    if (a !== G[p + sz] < 0) quad(id[p - sx - sy], id[p - sy], id[p], id[p - sx], !a);
  }
  let slots = new Array(tri.length / 3).fill(part.slot), T = tri;
  for (const L of part.layers || []) [T, slots] = split(pos, nor, T, slots, L);
  return pack(pos, nor, T, slots);
}

function split(pos, nor, T, S, L) {
  const n = pos.length / 3, v = new Float64Array(n), out = [], os = [], cache = new Map();
  for (let i = 0; i < n; i++) v[i] = L.f(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
  const mid = (a, b) => {
    if (a > b) [a, b] = [b, a];
    const k = a * 4194304 + b; let m = cache.get(k);
    if (m === undefined) {
      const t = max(.03, min(.97, v[a] / (v[a] - v[b]))); m = pos.length / 3; cache.set(k, m);
      const q = [0, 1, 2].map(c => nor[a * 3 + c] + (nor[b * 3 + c] - nor[a * 3 + c]) * t), l = Math.hypot(...q) || 1;
      for (let c = 0; c < 3; c++) { pos.push(pos[a * 3 + c] + (pos[b * 3 + c] - pos[a * 3 + c]) * t); nor.push(q[c] / l); }
    }
    return m;
  };
  for (let i = 0; i < S.length; i++) {
    let a = T[i * 3], b = T[i * 3 + 1], c = T[i * 3 + 2]; const s = S[i], to = L.on && !L.on.includes(s) ? s : L.slot; // protected colours are still cut, so neighbours stay joined
    const m = (v[a] > 0) + (v[b] > 0) + (v[c] > 0);
    if (m === 0 || m === 3) { out.push(a, b, c); os.push(m ? to : s); continue; }
    const lone = m === 1; while ((v[a] > 0) !== lone) [a, b, c] = [b, c, a]; // a is the odd one out
    const p = mid(a, b), q = mid(a, c), A = lone ? to : s, Z = lone ? s : to;
    out.push(a, p, q, p, b, c, p, c, q); os.push(A, Z, Z);
  }
  return [out, os];
}

function pack(pos, nor, T, S, extra) {
  const names = [...new Set(S)], by = Object.fromEntries(names.map(n => [n, []]));
  for (let i = 0; i < S.length; i++) by[S[i]].push(T[i * 3], T[i * 3 + 1], T[i * 3 + 2]);
  const tri = new Uint32Array(T.length), groups = []; let o = 0;
  for (const s of names) { tri.set(by[s], o); groups.push({ slot: s, start: o, count: by[s].length }); o += by[s].length; }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), tri, groups, ...extra };
}

// ---- block style: every part is stamped into one shared grid of cubes
export function voxelise(parts, cell, weigh) {
  const M = new Map(), O = 512, key = (i, j, k) => ((i + O) * 1024 + j + O) * 1024 + k + O;
  for (const p of parts) {
    const f = p.M ? xf(p.sdf, p.M) : p.sdf, b = f.b, lo = [0, 1, 2].map(i => Math.floor(b[i] / cell) - 1), hi = [3, 4, 5].map(i => ceil(b[i] / cell) + 1), thr = cell * (p.thin ?? .12), L = p.M && inv(p.M);
    for (let k = lo[2]; k <= hi[2]; k++) for (let j = lo[1]; j <= hi[1]; j++) for (let i = lo[0]; i <= hi[0]; i++) {
      const x = (i + .5) * cell, y = (j + .5) * cell, z = (k + .5) * cell, d = f(x, y, z);
      if (d > thr) continue;
      let s = p.slot;
      if (d > -2.2 * cell && p.layers) {
        const g = grad(f, x, y, z, cell * .3); let q = [x - g[0] * d, y - g[1] * d, z - g[2] * d]; if (L) q = L(...q);
        for (const l of p.layers) if ((!l.on || l.on.includes(s)) && l.f(q[0], q[1], q[2], g[0], g[1], g[2]) > 0) s = l.slot;
      }
      M.set(key(i, j, k), [i, j, k, s, p.bone]);
    }
  }
  const pos = [], nor = [], T = [], S = [], si = [], sw = [];
  const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (const [i, j, k, s, bone] of M.values()) {
    let w;
    for (const [a, b, c] of F) {
      if (M.has(key(i + a, j + b, k + c))) continue;
      w ??= weigh((i + .5) * cell, (j + .5) * cell, (k + .5) * cell, bone);
      const u = a ? [0, 1, 0] : [1, 0, 0], q = [b * u[2] - c * u[1], c * u[0] - a * u[2], a * u[1] - b * u[0]], n = pos.length / 3;
      for (const [e, g] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        pos.push((i + .5 + (a + u[0] * e + q[0] * g) / 2) * cell, (j + .5 + (b + u[1] * e + q[1] * g) / 2) * cell, (k + .5 + (c + u[2] * e + q[2] * g) / 2) * cell);
        nor.push(a, b, c); si.push(...w[0]); sw.push(...w[1]);
      }
      T.push(n, n + 1, n + 2, n, n + 2, n + 3); S.push(s, s);
    }
  }
  return pack(pos, nor, T, S, { si: new Uint16Array(si), sw: new Float32Array(sw) });
}
