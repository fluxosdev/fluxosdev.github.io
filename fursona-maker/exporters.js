// Writes the finished solids to 3D files. Everything here starts from the same list of solids.
import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { USDZExporter } from 'three/addons/exporters/USDZExporter.js';
import { zipSync, strToU8 } from 'three/addons/libs/fflate.module.js';
import { SLOTS } from './data.js';

const label = s => SLOTS[s]?.[0] || s, slug = s => (s || 'fursona').normalize('NFKD').replace(/[^\w -]+/g, '').trim().replace(/\s+/g, '-') || 'fursona';
export const fileBase = S => slug(S.name);
const rgb = (S, slot) => { const h = S['c_' + slot] || '#888888'; return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); };
const esc = s => String(s).replace(/[<>&"']/g, c => `&#${c.charCodeAt(0)};`);

// flat-shaded styles get their own corners so other programs keep the facets
function geometry(s, group) {
  const g = new T.BufferGeometry(), idx = group ? s.tri.subarray(group.start, group.start + group.count) : s.tri, map = new Int32Array(s.pos.length / 3).fill(-1), ids = [], out = new Uint32Array(idx.length);
  if (s.flat) { for (let i = 0; i < idx.length; i++) { ids.push(idx[i]); out[i] = i; } } else for (let i = 0; i < idx.length; i++) { const v = idx[i]; if (map[v] < 0) { map[v] = ids.length; ids.push(v); } out[i] = map[v]; }
  const pick = (a, k, C) => { const r = new C(ids.length * k); ids.forEach((v, i) => { for (let c = 0; c < k; c++) r[i * k + c] = a[v * k + c]; }); return new T.BufferAttribute(r, k); };
  g.setAttribute('position', pick(s.pos, 3, Float32Array)); g.setAttribute('normal', pick(s.nor, 3, Float32Array)); g.setAttribute('skinIndex', pick(s.si, 4, Uint16Array)); g.setAttribute('skinWeight', pick(s.sw, 4, Float32Array));
  g.setIndex(new T.BufferAttribute(out, 1)); if (s.flat) { const p = g.index; g.index = null; g.computeVertexNormals(); g.setIndex(p); }
  return g;
}
const BASIC = { gloss: .25, metal: .3, glow: .9, glass: .05 };
function stdMat(S, slot) {
  const k = SLOTS[slot]?.[2], m = new T.MeshStandardMaterial({ color: S['c_' + slot] || '#888', roughness: BASIC[k] ?? .85, metalness: k === 'metal' ? .8 : 0, name: label(slot) });
  if (k === 'glow') { m.emissive.set(S['c_' + slot]); m.emissiveIntensity = .7; } if (k === 'glass') { m.transparent = true; m.opacity = .35; } return m;
}
export const boneTree = (R) => { // plain Bone objects, no rotation at rest
  const by = {}, list = R.bones.map(b => { const o = new T.Bone(); o.name = b.n; by[b.n] = o; o.userData = {}; return o; }), at = Object.fromEntries(R.bones.map(b => [b.n, b.p]));
  R.bones.forEach((b, i) => { const q = b.parent ? at[b.parent] : [0, 0, 0]; list[i].position.set(b.p[0] - q[0], b.p[1] - q[1], b.p[2] - q[2]); if (b.parent) by[b.parent].add(list[i]); }); return { list, by };
};
function rigged(S, { solids, R }, blink) {
  const root = new T.Scene(), { list, by } = boneTree(R); root.name = S.name || 'Fursona'; root.add(by.hips); root.updateMatrixWorld(true); const sk = new T.Skeleton(list), mats = {}, eyes = [];
  for (const s of solids) for (const g of s.groups) {
    const geo = geometry(s, g);
    if (blink && s.eye) { const c = by[s.eye === 1 ? 'eyeL' : 'eyeR'].getWorldPosition(new T.Vector3()), p = geo.attributes.position, d = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) d[i * 3 + 1] = (c.y - p.getY(i)) * .92; geo.morphAttributes.position = [new T.BufferAttribute(d, 3)]; geo.morphTargetsRelative = true; }
    const m = new T.SkinnedMesh(geo, mats[g.slot] ??= stdMat(S, g.slot)); m.name = s.groups.length > 1 ? `${s.name} - ${label(g.slot)}` : s.name; if (blink && s.eye) { m.updateMorphTargets(); eyes.push([m, s.eye]); } root.add(m); m.bind(sk, new T.Matrix4());
  }
  return { root, by, eyes };
}

export async function glb(S, built, binary = true) { const r = rigged(S, built).root; const d = await new GLTFExporter().parseAsync(r, { binary, onlyVisible: false }); return binary ? new Uint8Array(d) : strToU8(JSON.stringify(d)); }

const REQ = ['hips', 'spine', 'chest', 'neck', 'head', ...['left', 'right'].flatMap(s => ['UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot'].map(n => s + n))];
export async function vrm(S, built) { // VRM 1.0: humanoid bones, blink expressions, springy tail and ears
  const { root, by, eyes } = rigged(S, built, true), ex = new GLTFExporter();
  ex.register(w => ({ afterParse() {
    const id = o => w.nodeMap.get(o), bind = e => eyes.filter(x => e.includes(x[1])).map(([m]) => ({ node: id(m), index: 0, weight: 1 })), ext = w.json.extensions ??= {};
    ext.VRMC_vrm = { specVersion: '1.0', meta: { name: S.name || 'Fursona', version: '1', authors: [S.name || 'Fursona'], licenseUrl: 'https://vrm.dev/licenses/1.0/', avatarPermission: 'onlyAuthor', commercialUsage: 'personalNonProfit', creditNotation: 'required', modification: 'prohibited' },
      humanoid: { humanBones: Object.fromEntries(REQ.map(n => [n, { node: id(by[n]) }])) }, expressions: { preset: { blink: { morphTargetBinds: bind([1, 2]) }, blinkLeft: { morphTargetBinds: bind([1]) }, blinkRight: { morphTargetBinds: bind([2]) } } } };
    if (by.tail1) ext.VRMC_springBone = { specVersion: '1.0', springs: [{ name: 'Tail', joints: [1, 2, 3, 4].map(i => ({ node: id(by['tail' + i]), hitRadius: .03, stiffness: .9, gravityPower: .05, gravityDir: [0, -1, 0], dragForce: .45 })) }] };
    for (const k in ext) w.extensionsUsed[k] = true;
  } }));
  return new Uint8Array(await ex.parseAsync(root, { binary: true, onlyVisible: false }));
}

export async function usdz(S, { solids }) { const g = new T.Scene(), mats = {}; for (const s of solids) for (const q of s.groups) { const geo = geometry(s, q); geo.deleteAttribute('skinIndex'); geo.deleteAttribute('skinWeight'); g.add(new T.Mesh(geo, mats[q.slot] ??= stdMat(S, q.slot))); } g.updateMatrixWorld(true); return new Uint8Array(await new USDZExporter().parseAsync(g)); }

export function obj(S, { solids }) {
  const f = v => +v.toFixed(5), o = [`# ${S.name || 'Fursona'}`, 'mtllib ' + fileBase(S) + '.mtl'], used = new Set(); let base = 1;
  for (const s of solids) {
    o.push('o ' + s.name.replace(/\s+/g, '_')); const n = s.pos.length / 3; for (let i = 0; i < n; i++) o.push(`v ${f(s.pos[i * 3])} ${f(s.pos[i * 3 + 1])} ${f(s.pos[i * 3 + 2])}`);
    if (!s.flat) for (let i = 0; i < n; i++) o.push(`vn ${f(s.nor[i * 3])} ${f(s.nor[i * 3 + 1])} ${f(s.nor[i * 3 + 2])}`); else o.push('s off');
    for (const g of s.groups) { used.add(g.slot); o.push('usemtl ' + g.slot); for (let i = g.start; i < g.start + g.count; i += 3) o.push('f ' + [0, 1, 2].map(k => { const v = s.tri[i + k]; return s.flat ? v + base : `${v + base}//${v + base - (s.nb ?? 0)}`; }).join(' ')); }
    base += n;
  }
  const mtl = [...used].map(k => { const c = rgb(S, k).map(v => ((v / 255) ** 2.2).toFixed(4)).join(' '), d = SLOTS[k]?.[2]; return `newmtl ${k}\n# ${label(k)}\nKd ${c}\nKs ${d === 'gloss' || d === 'metal' ? '0.5 0.5 0.5' : '0.02 0.02 0.02'}\nNs ${d === 'gloss' ? 200 : 20}\nd ${d === 'glass' ? .35 : 1}\nillum 2`; }).join('\n\n');
  return { obj: strToU8(o.join('\n')), mtl: strToU8(mtl) };
}

// print formats: millimetres, z up, feet on the plate
const printXf = ({ solids }, mm) => { let lo = 1e9, hi = -1e9; for (const s of solids) for (let i = 1; i < s.pos.length; i += 3) { lo = Math.min(lo, s.pos[i]); hi = Math.max(hi, s.pos[i]); } const k = mm / (hi - lo); return (p, i) => [p[i] * k, -p[i + 2] * k, (p[i + 1] - lo) * k]; };
export function stl(S, built, mm) {
  const X = printXf(built, mm), list = built.solids, n = list.reduce((a, s) => a + s.tri.length / 3, 0), b = new ArrayBuffer(84 + n * 50), d = new DataView(b); d.setUint32(80, n, true); let o = 84;
  for (const s of list) for (let i = 0; i < s.tri.length; i += 3) { const [a, c, e] = [0, 1, 2].map(k => X(s.pos, s.tri[i + k] * 3)), u = c.map((v, k) => v - a[k]), w = e.map((v, k) => v - a[k]), m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...m) || 1; for (const v of [m.map(v => v / l), a, c, e]) for (const q of v) { d.setFloat32(o, q, true); o += 4; } o += 2; }
  return new Uint8Array(b);
}
export function threemf(S, built, mm) {
  const X = printXf(built, mm), slots = [...new Set(built.solids.flatMap(s => s.groups.map(g => g.slot)))], hex = k => (S['c_' + k] || '#888888').toUpperCase(), out = [`<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">${esc(S.name || 'Fursona')}</metadata><resources><basematerials id="1">${slots.map(k => `<base name="${esc(label(k))}" displaycolor="${hex(k)}FF"/>`).join('')}</basematerials>`], N = built.solids.length;
  built.solids.forEach((s, q) => {
    out.push(`<object id="${q + 2}" type="model" name="${esc(s.name)}" pid="1" pindex="${slots.indexOf(s.groups[0].slot)}"><mesh><vertices>`); for (let i = 0; i < s.pos.length; i += 3) { const p = X(s.pos, i); out.push(`<vertex x="${p[0].toFixed(4)}" y="${p[1].toFixed(4)}" z="${p[2].toFixed(4)}"/>`); }
    out.push('</vertices><triangles>'); for (const g of s.groups) { const m = slots.indexOf(g.slot); for (let i = g.start; i < g.start + g.count; i += 3) out.push(`<triangle v1="${s.tri[i]}" v2="${s.tri[i + 1]}" v3="${s.tri[i + 2]}" pid="1" p1="${m}"/>`); } out.push('</triangles></mesh></object>');
  });
  out.push(`<object id="${N + 2}" type="model" name="${esc(S.name || 'Fursona')}"><components>${built.solids.map((_, i) => `<component objectid="${i + 2}"/>`).join('')}</components></object></resources><build><item objectid="${N + 2}"/></build></model>`);
  return zipSync({ '[Content_Types].xml': strToU8('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'), '_rels/.rels': strToU8('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'), '3D/3dmodel.model': strToU8(out.join('')) }, { level: 6 });
}
export function ply(S, { solids }) {
  const V = [], F = []; for (const s of solids) for (const g of s.groups) { const geo = geometry(s, g), p = geo.attributes.position, n = geo.attributes.normal, c = rgb(S, g.slot), b = V.length; for (let i = 0; i < p.count; i++) V.push([p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), c]); for (let i = 0; i < geo.index.count; i += 3) F.push([b + geo.index.getX(i), b + geo.index.getX(i + 1), b + geo.index.getX(i + 2)]); }
  const h = strToU8(`ply\nformat binary_little_endian 1.0\nelement vertex ${V.length}\n${['x', 'y', 'z', 'nx', 'ny', 'nz'].map(k => 'property float ' + k).join('\n')}\n${['red', 'green', 'blue'].map(k => 'property uchar ' + k).join('\n')}\nelement face ${F.length}\nproperty list uchar int vertex_indices\nend_header\n`), out = new Uint8Array(h.length + V.length * 27 + F.length * 13), d = new DataView(out.buffer); out.set(h); let o = h.length;
  for (const v of V) { for (let i = 0; i < 6; i++, o += 4) d.setFloat32(o, v[i], true); for (const c of v[6]) d.setUint8(o++, c); } for (const f of F) { d.setUint8(o++, 3); for (const i of f) { d.setInt32(o, i, true); o += 4; } }
  return out;
}
export const zip = files => zipSync(files, { level: 6 });

export const FORMATS = [ // id, label, what it is for, extension saved, builder
  { id: 'glb', label: 'GLB', use: 'Rigged. Blender, Unity, Godot, Sketchfab', zip: 1, make: async (S, b) => ({ [fileBase(S) + '.glb']: await glb(S, b) }) },
  { id: 'vrm', label: 'VRM 1.0', use: 'Avatar with skeleton, blinking and springy tail', zip: 1, tpose: 1, make: async (S, b) => ({ [fileBase(S) + '.vrm']: await vrm(S, b) }) },
  { id: 'gltf', label: 'glTF', use: 'Rigged, readable JSON version of GLB', zip: 1, make: async (S, b) => ({ [fileBase(S) + '.gltf']: await glb(S, b, false) }) },
  { id: 'obj', label: 'OBJ + MTL', use: 'Opens nearly everywhere, colours included', zip: 1, make: async (S, b) => { const r = obj(S, b); return { [fileBase(S) + '.obj']: r.obj, [fileBase(S) + '.mtl']: r.mtl }; } },
  { id: 'usdz', label: 'USDZ', use: 'View in AR on iPhone and iPad', zip: 1, make: async (S, b) => ({ [fileBase(S) + '.usdz']: await usdz(S, b) }) },
  { id: 'ply', label: 'PLY', use: 'Vertex colours, for MeshLab and scanning tools', zip: 1, make: async (S, b) => ({ [fileBase(S) + '.ply']: ply(S, b) }) },
  { id: '3mf', label: '3MF', use: 'Colour 3D printing, one object per piece', print: 1, make: async (S, b, mm) => threemf(S, b, mm) },
  { id: 'stl', label: 'STL', use: 'Single-colour 3D printing', print: 1, make: async (S, b, mm) => stl(S, b, mm) },
];
