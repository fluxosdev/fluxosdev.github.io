// Anatomy: turns the state S into sculpted parts. Body space is roughly metres, y up, facing +z.
// Head parts are sculpted in "head units", where the skull is about 1 across its half-width.
import { ell, cone, tube, smooth, box, cyl, ring, plate, poly, U, sub, cut, off, mir, flipX, mat, inv, xf, tuck, rayIn, rayOut, grad, noise, cells } from './sdf.js';
import { wardrobe, headwear, trinkets } from './wardrobe.js';

const { sin, cos, abs, min, max, PI, sqrt } = Math;
const nrm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const add = (a, b, s = 1) => a.map((v, i) => v + b[i] * s);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const DOWN = [[.66, -.75, .02], [.36, -.9, .26]];
const POSE = { // [left upper arm, left forearm], [right ...] with x pointing away from the body; leg swing
  relaxed: [DOWN, DOWN], apose: [[[.68, -.73, 0], [.68, -.73, 0]]], tpose: [[[1, 0, 0], [1, 0, 0]]],
  wave: [[[.88, .1, .1], [.32, .94, .12]], DOWN], hips: [[[.86, -.5, -.12], [-.72, -.62, .3]]], cheer: [[[.93, .3, .1], [.62, .78, .12]]],
  rawr: [[[.5, -.72, .46], [.02, .62, .78]]], shrug: [[[.62, -.78, .02], [.82, .3, .5]]],
  walk: [[[.5, -.76, .42], [.05, -.45, .89]], [[.52, -.74, -.42], [.26, -.93, .3]], .42], point: [[[.84, -.08, .54], [.62, .3, .72]], [[.86, -.5, -.12], [-.72, -.62, .3]]],
  think: [[[.4, -.84, .36], [-.62, .62, .5]], [[.32, -.9, .28], [-.86, -.02, .52]]],
};

export function rig(S) {
  const H = .34 * S.head, footH = .068 * S.foot, legL = .55 * S.legLen, torL = .54 * S.torso, hipY = footH + legL, neckY = hipY + torL;
  const cw = .165 * (.55 * S.shoulders + .45 * S.chest), cd = .135 * S.chest, pw = .165 * S.hips, pd = .135 * (.5 + .5 * S.hips), bw = .155 * S.belly, bd = .14 * S.belly;
  const P = POSE[S.pose] || POSE.relaxed, arms = [], legs = [], aR = [.068 * S.armW, .056 * S.armW, .052 * S.armW], lR = [.1 * S.legW, .074 * S.legW, .06 * S.legW];
  for (const s of [1, -1]) {
    const [u, f] = (s < 0 && P[1] && P[1].length === 2 ? P[1] : P[0]).map(v => nrm([v[0] * s, v[1], v[2]]));
    const sh = [s * (cw * .95 + .008), neckY - .085 * min(1, S.torso), 0], el = add(sh, u, .235 * S.arms), wr = add(el, f, .2 * S.arms), tip = add(wr, f, .1 * S.hands);
    arms.push({ s, sh, el, wr, tip, u, f });
    const x = s * (.082 * S.hips + .012 * S.legW), a = (P[2] || 0) * s, turn = p => [p[0], hipY + (p[1] - hipY) * cos(a) - p[2] * sin(a), p[2] * cos(a) + (p[1] - hipY) * -sin(a) * -1];
    const hip = [x, hipY, 0];
    const J = S.legs === 'digi' ? [[x * 1.12, hipY - legL * .42, .085], [x * 1.1, footH + legL * .27, -.105], [x * 1.1, footH * .75, -.01]] : [[x * 1.06, hipY - legL * .5, .015], [x * 1.08, footH * .9, -.015]];
    legs.push({ s, hip, digi: S.legs === 'digi', J: J.map(turn) });
  }
  const headC = [0, neckY + .05 * S.neck + H * .84, .025], HM = mat(headC, [S.headNod, S.headTurn, S.headTilt], H);
  const tb = [0, hipY + .035, -pd * .72], tp = tailPath(S, tb);
  // skeleton: every joint points along the world axes at rest, which keeps VRM and Blender happy
  const bones = [], bone = (n, parent, p, cap) => bones.push({ n, parent, p, cap });
  bone('hips', null, [0, hipY, 0], [[-pw * .4, hipY, 0], [pw * .4, hipY, 0], pw * .7]);
  bone('spine', 'hips', [0, hipY + torL * .22, 0], [[0, hipY + torL * .25, 0], [0, hipY + torL * .45, 0], bw * .9]);
  bone('chest', 'spine', [0, hipY + torL * .5, 0], [[-cw * .4, hipY + torL * .72, 0], [cw * .4, hipY + torL * .72, 0], cw * .7]);
  bone('neck', 'chest', [0, neckY - .03, 0], [[0, neckY, 0], [0, neckY + .06, 0], .08]);
  bone('head', 'neck', [0, neckY + .05 * S.neck + .02, 0]);
  for (const a of arms) { const L = a.s > 0 ? 'left' : 'right'; bone(L + 'UpperArm', 'chest', a.sh, [add(a.sh, a.u, .03), a.el, aR[0]]); bone(L + 'LowerArm', L + 'UpperArm', a.el, [a.el, a.wr, aR[1]]); bone(L + 'Hand', L + 'LowerArm', a.wr, [a.wr, add(a.tip, a.f, .04), .06 * S.hands]); }
  for (const l of legs) { const L = l.s > 0 ? 'left' : 'right', [k, a, t] = l.J; bone(L + 'UpperLeg', 'hips', l.hip, [add(l.hip, [0, -.05, 0]), k, lR[0] * .9]); bone(L + 'LowerLeg', L + 'UpperLeg', k, [k, a, lR[1]]); bone(L + 'Foot', L + 'LowerLeg', a, [a, add(t || a, [0, -.01, .12]), .06 * S.foot]); }
  bone('eyeL', 'head', headC); bone('eyeR', 'head', headC); bone('earL', 'head', headC); bone('earR', 'head', headC); bone('wingL', 'chest', [.05, neckY - .17 * S.torso, -cd * .7]); bone('wingR', 'chest', [-.05, neckY - .17 * S.torso, -cd * .7]);
  if (tp) [0, .25, .5, .75].forEach((t, i) => bone('tail' + (i + 1), i ? 'tail' + i : 'hips', tp.path.at(t), [tp.path.at(t), tp.path.at(t + .25), .06]));
  return { S, H, HM, headC, footH, legL, torL, hipY, neckY, cw, cd, pw, pd, bw, bd, arms, legs, aR, lR, tail: tp, bones };
}

// which bones move a point: closest limbs win, with a soft blend at the joints
export function weigher(R) {
  const id = Object.fromEntries(R.bones.map((b, i) => [b.n, i])), caps = R.bones.map((b, i) => b.cap && !b.n.startsWith('tail') && [cone(b.cap[0], b.cap[1], b.cap[2]), i]).filter(Boolean);
  const tails = R.bones.map((b, i) => b.n.startsWith('tail') && [cone(b.cap[0], b.cap[1], .001), i]).filter(Boolean);
  return (x, y, z, bone) => {
    if (bone && bone !== 'auto' && bone !== 'tail') return [[id[bone] ?? 0, 0, 0, 0], [1, 0, 0, 0]];
    const tail = bone === 'tail', d = (tail ? tails : caps).map(([f, i]) => [f(x, y, z), i]).sort((a, b) => a[0] - b[0]).slice(0, 4), m = d[0][0], k = tail ? .05 : .016;
    let w = d.map(e => Math.exp(-(e[0] - m) / k)); const t = w.reduce((a, b) => a + b, 0); w = w.map(v => v / t);
    while (w.length < 4) { w.push(0); d.push([0, 0]); }
    return [d.map(e => e[1]), w];
  };
}

// ---------------------------------------------------------------- body
export function bodyPieces(S, R) {
  const { hipY, neckY, torL, cw, cd, pw, pd, bw, bd } = R;
  const torso = U(.1, ell(0, hipY + .012, -.005, pw, .125 + .02 * S.hips, pd), ell(0, hipY + torL * .38, .012 * S.belly, bw, torL * .33 + .04, bd), ell(0, hipY + torL * .72, 0, cw, torL * .3 + .02, cd), cone([0, neckY - .06, -.005], [0, neckY + .05 * S.neck + .1, 0], .085, .075));
  const arms = R.arms.map(a => {
    const h = S.hands, w = abs(a.f[2]) > .85 ? nrm([a.s, 0, 0]) : nrm(add([0, 0, 1], a.f, -a.f[2])); let n = cross(w, a.f); if (dot(n, abs(a.f[0]) > .9 ? [0, -1, 0] : [-a.s, -.4, 0]) < 0) n = n.map(v => -v); // w spreads the fingers, n faces out of the palm
    const palm = add(a.wr, a.f, .045 * h), P = (u, v, q = 0) => add(add(add(a.wr, a.f, u * h), w, v * h), n, q * h);
    const hand = U(.022 * h, ell(...palm, .06 * h, .06 * h, .058 * h), ...[-.036, .001, .037].map((v, i) => cone(P(.07, v * .95), P(.122 + (i === 1) * .008, v * 1.18, .004), .031 * h, .028 * h)), cone(P(.02, .042), P(.062, .082, .008), .03 * h, .025 * h));
    return { ...a, w, n, P, hand, palm, up: cone(a.sh, a.el, R.aR[0], R.aR[1]), fo: cone(a.el, a.wr, R.aR[1], R.aR[2]), line: tube([a.sh, a.el, a.wr, a.tip], .05) };
  });
  const legs = R.legs.map(l => {
    const f = S.foot, [k, a, t] = l.J, e = t || a, x = e[0], z = e[2], g = e[1] - R.footH * (t ? .75 : .9), q = .068 * f;
    const shank = [cone(l.hip, k, R.lR[0], R.lR[1]), cone(k, a, R.lR[1], R.lR[2] * (t ? .82 : 1))]; if (t) shank.push(cone(a, t, R.lR[2] * .85, R.lR[2] * .95));
    const paw = cut(U(.03 * f, ell(x, g + q * .82, z + .05 * f, .078 * f, q * .92, .115 * f), ...[-.047, 0, .047].map(d => ell(x + d * f, g + q * .55, z + (.135 - abs(d) * .3) * f, .034 * f, q * .62, .05 * f))), (px, y) => g - y);
    return { ...l, shank, paw, foot: { x, z, g, f, q }, line: tube([l.hip, k, a, ...(t ? [t] : [])], .05), end: e };
  });
  return { torso, arms, legs };
}
const limbOf = (B, x, y, z) => { // 0 torso, 1 arm, 2 leg, with distance along the limb
  let d = B.torso(x, y, z), r = [0, 0];
  for (const a of B.arms) { const e = min(a.up(x, y, z), a.fo(x, y, z), a.hand(x, y, z)); if (e < d) { d = e; r = [1, a.line.t(x, y, z)]; } }
  for (const l of B.legs) { const e = min(...l.shank.map(f => f(x, y, z)), l.paw(x, y, z)); if (e < d) { d = e; r = [2, y < l.foot.g + l.foot.q * 1.7 ? 1.1 : l.line.t(x, y, z)]; } }
  return r;
};

// coat pattern: positive where the pattern colour shows. lon runs along the limb or tail.
function coat(S, k) {
  const s = 1 / S.patScale, c = (S.patAmount - 1);
  if (k === 'stripes') return (x, y, z, nx, ny, nz, lon) => sin(lon * 46 * s + 1.6 * noise(x * 7, y * 7, z * 7)) - .25 + c * .8 - max(0, nz) * .9;
  if (k === 'spots') return (x, y, z) => { const [d, r] = cells(x * 11 * s, y * 11 * s, z * 11 * s); return (.24 + .14 * r + c * .2) - d; };
  if (k === 'flecks') return (x, y, z, nx, ny, nz) => { const [d, r] = cells(x * 15 * s, y * 15 * s, z * 15 * s, .8); return (r > .75 - c * .4 ? .3 : -1) - d - max(0, nz - .3) * .3; };
  if (k === 'dapples') return (x, y, z) => { const [d, r] = cells(x * 8 * s, y * 8 * s, z * 8 * s); return .06 - abs(d - .36 - .1 * r) + c * .05; };
  if (k === 'rosettes') return (x, y, z) => { const [d, r] = cells(x * 8.5 * s, y * 8.5 * s, z * 8.5 * s); return min(.075 - abs(d - .3 - .06 * r), noise(x * 26, y * 26, z * 26) - .3) + c * .04; };
  if (k === 'patches') return (x, y, z) => noise(x * 5.2 * s + 3.1, y * 5.2 * s, z * 5.2 * s + 1.7) - .6 + c * .22;
}

export function body(S) {
  const R = rig(S), B = bodyPieces(S, R), W = wardrobe(S, R, B), out = [], parts = [B.torso];
  if (S.chestFluff > .05 && !W.top && !(S.outer !== 'none' && !S.openCoat)) {
    const k = S.chestFluff, y = R.neckY - .1, z = R.cd * .75;
    parts.push(U(.02, ...[[0, -.13, .055, .055], [.05, -.085, .045, .045], [-.05, -.085, .045, .045], [.035, -.03, .055, .04], [-.035, -.03, .055, .04]].map(([x, d, o, r]) => cone([x * .7, y + .02, z * .7], [x * 1.4 * k, y + d * k, z + o * k], r, .006))));
  }
  let f = U(.045, U(.03, ...parts), ...B.arms.map(a => U(.03, a.up, a.fo, a.hand)));
  const legs = B.legs.map(l => U(.04, ...l.shank, S.feet === 'paws' || W.shoes ? l.paw : null)); f = U(.03, f, U(.008, ...legs));
  const L = [], mix = coat(S, S.pattern), { neckY, torL, hipY } = R, armLen = .55 * S.arms;
  if (S.pattern === 'gradient') L.push({ slot: 'pattern', f: (x, y, z) => { const [w, t] = limbOf(B, x, y, z); return (w === 1 ? t * 1.2 - 1 : w === 2 ? t - .62 : -1) + (S.patAmount - 1) * .5 + .12 * sin(x * 60 + z * 47); } });
  else if (mix) L.push({ slot: 'pattern', f: (x, y, z, a, b, c) => { const [w, t] = limbOf(B, x, y, z); return w === 1 && t > .8 ? -1 : mix(x, y, z, a, b, c, w === 1 ? t * armLen : y); } });
  if (S.tummy !== 'none') {
    const full = S.tummy === 'full', cy = hipY + torL * (full ? .5 : .72), ry = torL * (full ? .82 : .7);
    const bx = R.bw * (full ? .8 : .62);
    L.push({ slot: 'second', f: (x, y, z) => B.arms.some(a => min(a.fo(x, y, z), a.hand(x, y, z)) < B.torso(x, y, z)) ? -1 : min(1 - (x / bx) ** 2 - ((y - cy) / ry) ** 2 + .1 * sin(y * 70 + abs(x) * 25) * (S.chestFluff > 0 ? 1 : 0), (z - .01) * 22) });
  }
  const jag = (x, y, z) => .025 * sin(Math.atan2(z, x * 2) * 5 + x * 40);
  if (S.gloves) L.push({ slot: 'accent', f: (x, y, z) => { const [w, t] = limbOf(B, x, y, z); return w === 1 ? t - .56 + jag(x, y, z) : -.3; } });
  if (S.socks) L.push({ slot: 'accent', f: (x, y, z) => { const [w, t] = limbOf(B, x, y, z); return w === 2 ? t - .7 + jag(x, y, z) : -.3; } });
  out.push({ name: 'Body', sdf: f, tuck: W.cover, cell: .0168, slot: 'base', layers: L, bone: 'auto', fur: 1, cover: S.neckwear !== 'none' ? U(0, W.cover, ell(0, R.neckY - .05, .04, .19, .13 + (['tie', 'lanyard', 'scarf'].includes(S.neckwear) ? .16 : 0), .2)) : W.cover, big: 1 });
  // paw pads, claws, hooves, talons
  const hands = [];
  for (const a of B.arms) if (S.feet !== 'hooves' || 1) hands.push(U(0, ell(...a.P(.045, 0, .05), .026 * S.hands, .026 * S.hands, .026 * S.hands), ...[-.043, .001, .043].map((v, i) => ell(...a.P(.118 + (i === 1) * .008, v, .022), .0135 * S.hands))));
  out.push({ name: 'Paw pads', sdf: U(0, ...hands), cell: .0065, slot: 'pads', bone: 'auto', thin: .3 });
  if (S.feet !== 'paws' && !W.shoes) out.push({ name: 'Feet', cell: .012, slot: S.feet === 'hooves' ? 'claw' : 'claw', bone: 'auto', sdf: U(0, ...B.legs.map(l => {
    const { x, z, g, f: k, q } = l.foot, e = l.end;
    if (S.feet === 'hooves') return sub(cut(cone([x, g, z + .035 * k], [x, g + q * 1.75, z + .008], .082 * k, .058 * k), (a, y) => max(g - y, y - g - q * 1.6)), box(x, g, z + .13 * k, .007, q * 1.1, .05 * k, .003), .01);
    return cut(U(.02, cone(e, [x, g + q * .5, z + .01], .035 * k, .035 * k), ...[-.55, 0, .55].map(t => tube(smooth([[x, g + q * .5, z], [x + sin(t) * .09 * k, g + q * .6, z + cos(t) * .09 * k], [x + sin(t) * .165 * k, g + .008, z + cos(t) * .165 * k]], 5), [.03, .03, .028, .024, .016, .006].map(r => r * k))), cone([x, g + q * .5, z], [x, g + .012, z - .08 * k], .026 * k, .008 * k)), (a, y) => g - y);
  })) });
  if (S.feet === 'paws' && !W.shoes) out.push({ name: 'Claws', cell: .006, slot: 'claw', bone: 'auto', thin: .3, sdf: U(0, ...B.legs.flatMap(l => [-.047, 0, .047].map(d => { const { x, z, g, f: k, q } = l.foot, zz = z + (.176 - abs(d) * .3) * k; return cone([x + d * k, g + q * .62, zz], [x + d * k * 1.05, g + q * .3, zz + .02 * k], .0125 * k, .003); }))) });
  return [...out, ...W.parts];
}

// ---------------------------------------------------------------- tail
const TAILS = { // points relative to the tail base, then radius along the way
  fox: [[[0, 0, .03], [0, -.09, -.13], [0, -.1, -.33], [0, .08, -.52], [0, .36, -.56], [0, .56, -.44]], [.045, .075, .13, .165, .12, .012]],
  wolf: [[[0, 0, .03], [0, -.07, -.1], [0, -.24, -.2], [0, -.4, -.3], [0, -.48, -.44]], [.045, .075, .11, .095, .01]],
  curl: [[[0, 0, .03], [0, .08, -.12], [0, .27, -.21], [.05, .41, -.12], [.11, .36, .02], [.12, .24, -.02]], [.05, .085, .11, .105, .08, .02]],
  cat: [[[0, 0, .03], [0, -.07, -.14], [0, -.02, -.32], [0, .2, -.4], [.02, .42, -.34], [.04, .56, -.42]], [.036, .037, .037, .037, .037, .03]],
  lion: [[[0, 0, .03], [0, -.1, -.12], [0, -.18, -.28], [0, -.06, -.44], [0, .12, -.48]], [.034, .03, .027, .025, .022]],
  stub: [[[0, 0, 0], [0, .045, -.06], [0, .07, -.085]], [.06, .085, .06]],
  ringtail: [[[0, 0, .03], [0, -.12, -.13], [0, -.2, -.32], [0, -.08, -.52], [0, .14, -.6], [0, .28, -.56]], [.055, .085, .108, .112, .1, .05]],
  squirrel: [[[0, 0, .03], [0, .02, -.16], [0, .24, -.27], [0, .56, -.25], [0, .82, -.34], [0, .78, -.52], [0, .64, -.5]], [.045, .09, .13, .15, .145, .1, .03]],
  thin: [[[0, 0, .03], [0, -.12, -.14], [0, -.26, -.32], [.03, -.22, -.52], [.08, -.02, -.6], [.06, .12, -.52]], [.026, .023, .02, .017, .014, .008]],
  horse: [[[0, 0, .03], [0, .06, -.09], [0, -.06, -.2], [0, -.28, -.24], [.02, -.46, -.27]], [.04, .06, .085, .08, .012]],
  cow: [[[0, 0, .03], [0, -.1, -.1], [0, -.28, -.15], [.02, -.42, -.24]], [.028, .02, .018, .016]],
  otter: [[[0, 0, .05], [0, -.12, -.12], [0, -.28, -.3], [0, -.36, -.52], [0, -.34, -.7]], [.1, .1, .078, .05, .016]],
  dragon: [[[0, 0, .06], [0, -.14, -.14], [0, -.3, -.34], [0, -.34, -.6], [.05, -.22, -.82], [.12, -.04, -.92]], [.115, .11, .088, .062, .036, .012]],
  shark: [[[0, 0, .06], [0, -.12, -.14], [0, -.22, -.34], [0, -.22, -.56], [0, -.16, -.68]], [.115, .11, .085, .05, .03]],
  gecko: [[[0, 0, .05], [0, -.12, -.14], [0, -.24, -.32], [0, -.24, -.54], [0, -.1, -.7]], [.075, .1, .115, .07, .01]],
  feather: [[[0, 0, .02], [0, -.03, -.08], [0, -.06, -.13]], [.06, .06, .04]],
};
function tailPath(S, b) {
  const T = TAILS[S.tail]; if (!T) return null;
  const L = S.tailLen, w = S.tailW, n = 14, P = smooth(T[0].map(p => [b[0] + p[0] * L, Math.max(p[1] * L, .06 - b[1]) + b[1], b[2] + p[2] * L]), n), r = smooth(T[1].map(v => [v * w]), n).map(v => max(.006, v[0]));
  return { path: tube(P, r), r, P };
}
export function tail(S) {
  const R = rig(S), T = R.tail; if (!T) return [];
  const { path, P, r } = T, k = S.tail, w = S.tailW, len = S.tailLen, out = [], end = P[P.length - 1], dir = nrm(add(end, P[P.length - 3], -1)); let f = path; const L = [], extra = [];
  const hair = (f, name = 'Tail tuft', c = .014) => out.push({ name, sdf: f, cell: c, slot: 'hair', bone: 'tail4', fur: 1, layers: [{ slot: 'hair2', f: (x, y, z) => dot(add([x, y, z], end, -1), dir) - .075 * w }] });
  if (k === 'fox' || k === 'squirrel') { const q = path.at(k === 'fox' ? .72 : .55), g = nrm(add(path.at(.8), q, -1)); for (const a of [-1, 0, 1]) extra.push(cone(add(q, [a * .06 * w, 0, 0]), add(add(q, g, .13 * len), [a * .15 * w, -.02, -.07 * w]), .07 * w, .008)); }
  if (k === 'lion') hair(U(.03, ell(...end, .055 * w, .06 * w, .055 * w), cone(end, add(end, dir, .14), .055 * w, .006)));
  if (k === 'cow') hair(U(.03, cone(end, add(end, dir, .08), .03 * w, .042 * w), cone(add(end, dir, .08), add(end, dir, .19), .042 * w, .005)));
  if (k === 'horse') { f = path; const s = [-.05, -.02, .02, .055].map((x, i) => tube(smooth(P.filter((_, j) => j % 3 === 0).map((p, j) => add(p, [x * w * (j * .45), -(i % 2) * .02 * j, (i % 3 - 1) * .012 * j])), 8), [.03, .045, .06, .06, .055, .05, .04, .026, .006].map(v => v * w))); f = U(.022, path, ...s); }
  if (k === 'shark') { const p = plate(poly([[-.05, 0], [.02, .12], [.12, .25], [.1, .1], [.075, 0], [.09, -.08], [.09, -.16], [0, -.09]]), [-.06, -.17, .13, .26], .017); f = U(.03, path, xf(p, [end[0], end[1], end[2] + .02], [0, PI / 2, 0], w * .9 + .1)); }
  if (k === 'dragon') out.push({ name: 'Tail blade', cell: .012, slot: 'horn', bone: 'tail4', sdf: xf(plate(poly([[0, -.02], [.05, .03], [0, .15], [-.05, .03]]), [-.05, -.02, .05, .15], .016), add(end, dir, -.015), [-1.15, 0, -.5], 1.05) });
  if (k === 'otter') f = xf(path, [0, 0, 0], [0, 0, 0], [1.25, 1, 1]);
  if (k === 'feather') {
    const fe = (a, l, z) => xf(cut(ell(0, l * .55, 0, .052 * w, l * .55, .016), (x, y) => -y), [0, P[1][1], P[1][2] + z], [-2.05, 0, 0]);
    const fan = [-.62, -.31, 0, .31, .62].map((a, i) => { const l = (.42 - abs(a) * .12) * len, g = ell(0, l * .52, 0, .05 * w, l * .52, .015); const M = mat([0, P[1][1] - .01 * abs(i - 2), P[1][2]], [-2.15, 0, 0]).multiply(mat([0, 0, -.012 * abs(i - 2)], [0, 0, a])); return xf(g, M); });
    out.push({ name: 'Tail feathers', cell: .0125, slot: 'wing', bone: 'tail2', sdf: U(0, ...fan), thin: .5, layers: [{ slot: 'wing2', f: (x, y, z) => Math.hypot(x, y - P[1][1], z - P[1][2]) - .3 * len }] });
  }
  if (extra.length) f = U(.04, f, ...extra);
  const total = .9 * len, mix = coat(S, S.pattern), W = wardrobe(S, R, bodyPieces(S, R)), t = path.t;
  if (S.pattern === 'gradient') L.push({ slot: 'pattern', f: (x, y, z) => t(x, y, z) - .5 + (S.patAmount - 1) * .5 + .08 * sin(x * 60 + y * 47) });
  else if (mix) L.push({ slot: 'pattern', f: (x, y, z, a, b, c) => mix(x, y, z, a, b, 0, t(x, y, z) * total) });
  if (['otter', 'dragon', 'shark', 'gecko'].includes(k) && S.tummy !== 'none') L.push({ slot: 'second', f: (x, y, z, a, b) => -b - .55 });
  if (S.tailMark === 'tip') L.push({ slot: k === 'fox' || k === 'squirrel' || k === 'wolf' ? 'second' : 'accent', f: (x, y, z) => t(x, y, z) - .72 + .035 * sin(Math.atan2(y - z, x) * 4 + x * 30) });
  if (S.tailMark === 'rings') L.push({ slot: 'accent', f: (x, y, z) => min(sin(t(x, y, z) * 34 - .9) - .05, (t(x, y, z) - .1) * 20) });
  if (S.tailMark === 'stripe') L.push({ slot: 'accent', f: (x, y, z, a, b, c) => { const p = path.at(min(.98, t(x, y, z))); return min(.045 * w - abs(x - p[0]), (c < .2 && (b > -.2 || c < -.3) ? 1 : -1) * .1) * 10; } });
  const cv = W.cover;
  out.unshift({ name: 'Tail', sdf: f, cell: k === 'thin' || k === 'cow' || k === 'lion' ? .0125 : .0165, slot: k === 'horse' ? 'hair' : 'base', layers: k === 'horse' ? [{ slot: 'hair2', f: (x, y, z) => t(x, y, z) - .66 }] : L, bone: 'tail', fur: 1, cover: cv, big: 1 });
  if (S.back === 'spikes' && !['feather', 'stub', 'horse'].includes(k)) out.push({ name: 'Tail spikes', cell: .012, slot: 'horn', bone: 'tail', sdf: U(0, ...[.2, .33, .46, .59, .72, .84].map((q, i) => { const p = path.at(q), d = nrm(add(path.at(min(1, q + .05)), p, -1)), up = nrm(cross(d, [1, 0, 0])), h = (.09 - i * .009) * w, rr = r[Math.round(q * 14)]; const s = up[1] < 0 ? -1 : 1; return cone(add(p, up, s * rr * .7), add(add(p, up, s * (rr + h)), d, .03), .03 * w, .004); })) });
  return out;
}

// ---------------------------------------------------------------- head (head units from here on)
const MUZ = { // length, radius at face, radius at tip, height at face, height at tip, x stretch, y stretch
  slim: [.98, .46, .17, -.24, -.3, 1.08, .92], wolf: [.86, .5, .27, -.24, -.3, 1.04, .94], short: [.32, .4, .26, -.3, -.3, 1.22, .86], round: [.5, .46, .33, -.27, -.29, 1.12, .92], button: [.26, .36, .22, -.27, -.27, 1.2, .9],
  long: [1.0, .5, .33, -.2, -.44, 1, .96], reptile: [.98, .52, .34, -.22, -.24, 1.12, .82], shark: [.92, .78, .26, -.06, 0, 1.05, .8], pointy: [.72, .42, .13, -.27, -.3, 1.05, .95], beak: [.1, .4, .3, -.2, -.24, 1, 1], hooked: [.1, .42, .32, -.18, -.22, 1, 1], flat: [.3, .62, .5, -.3, -.28, 1.3, .7],
};
export function headShape(S) {
  const [l, r1, r2, y, ty, sx, sy] = MUZ[S.muzzle], len = l * S.muzzleLen, W = S.muzzleW, z0 = .5, tip = [0, ty, z0 + len], ck = S.cheek;
  const mz = [xf(cone([0, y / sy, z0], [0, ty / sy, z0 + len], r1, r2), [0, 0, 0], [0, 0, 0], [sx * W, sy, 1])];
  if (['short', 'round', 'button'].includes(S.muzzle)) mz.push(mir(ell(r2 * .55 * W, ty - .03, z0 + len + r2 * .12, r2 * .78 * W, r2 * .7, r2 * .85)));
  if (S.muzzle === 'reptile') mz.push(mir(ell(.17 * W, ty + .2, z0 + len + .02, .13, .11, .16)), mir(ell(.42, .3, .5, .2, .14, .3)));
  if (S.muzzle === 'shark') mz.push(ell(0, -.42, .5, .62, .34, .6));
  const fl = [];
  if (S.cheekFluff > .05) { const c = S.cheekFluff; for (const [a, b, e, r] of [[.42, -.08, -.12, .22], [.4, -.34, -.06, .21], [.24, -.52, .02, .18]]) fl.push(mir(cone([.58, -.28 + b * .3, .12], [.66 + a * c, -.28 + b * c, .1 + e], r, .02))); }
  const core = U(.3, ell(0, .06, 0, .98, .92, .88), mir(ell(.48 * ck, -.34, .2, .46 * ck, .44, .5)), ...mz), base = fl.length ? U(.12, core, ...fl) : core;
  const O = [0, ty - .02, z0 + len * .55 - .12], G = { len, r2, tip, W, O, ty };
  let shape = base, beak = null, gape = null;
  if (S.muzzle === 'beak' || S.muzzle === 'hooked') {
    const h = S.muzzle === 'hooked', q = S.muzzleLen, up = h ? tube(smooth([[0, -.02, .72], [0, .02, .98], [0, -.16, 1.02 + .3 * q], [0, -.52, 1.0 + .22 * q]], 9), [.27, .27, .26, .24, .2, .16, .12, .08, .05, .02].map(v => v * W)) : cone([0, -.1, .74], [0, -.3, .98 + .5 * q], .27 * W, .03);
    beak = U(0, up, h ? cone([0, -.26, .74], [0, -.42, .96 + .12 * q], .17 * W, .06) : cone([0, -.26, .74], [0, -.36, .9 + .34 * q], .17 * W, .02));
  } else if (S.mouth === 'open') {
    const p = rayOut(base, O, nrm([0, -.5, 1])), wide = S.muzzle === 'shark' || S.muzzle === 'flat' ? 1.5 : 1;
    gape = cut(ell(p[0], p[1] + .04, p[2] - .02, max(.2, r2 * 1.02) * W * wide, .24, max(.28, len * .34)), (x, y) => y - p[1] - .07 - .5 * x * x); G.gape = p; shape = sub(base, gape, .03);
  }
  return { shape, base, core, beak, gape, G };
}
const eyeSpot = (S, base, s) => {
  const x = .39 * S.eyeGap * s, y = .13 + S.eyeY, p = rayIn(base, [x, y, 3], [0, 0, -1]), g = grad(base, ...p), n = nrm([g[0] * .75 + s * .08, g[1] * .3, g[2] + .35]), v = nrm(add([0, 1, 0], n, -n[1])), u = cross(v, n);
  return { p, n, u, v, loc: (X, Y, Z) => { const d = [X - p[0], Y - p[1], Z - p[2]]; return [dot(d, u) * s, dot(d, v), dot(d, n)]; }, at: (a, b, c) => add(add(add(p, u, a * s), v, b), n, c) };
};
const EYE = { round: [.25, .27], tall: [.225, .325], almond: [.285, .22], bead: [.125, .155] };

export function head(S) {
  const R = rig(S), { shape, base, core, beak, gape, G } = headShape(S), out = [], L = [], { HM: M, H } = R, hw = headwear(S), eyes = [1, -1].map(s => eyeSpot(S, base, s));
  const push = (name, sdf, cell, slot, o = {}) => out.push({ name, sdf, cell, slot, M, bone: 'head', ...o });
  // markings
  const mix = coat(S, S.pattern), px = S.patScale;
  if (S.pattern === 'stripes') L.push({ slot: 'pattern', f: (x, y, z) => { const c = S.patAmount - 1; return max(min(sin(y * 12.5 / px + abs(x) * 3) - .3 + c * .6, (abs(x) - .62 - z * .25) * 5), min(cos(x * 13 / px) - .35 + c * .6, (y - .5 - abs(x) * .55) * 4, .9 - z), z < .1 ? sin(y * 12.5 / px) - .35 + c * .6 : -1); } });
  else if (S.pattern === 'gradient') L.push({ slot: 'pattern', f: (x, y) => y - .62 + (S.patAmount - 1) * .5 + .06 * sin(x * 14) });
  else if (mix) L.push({ slot: 'pattern', f: (x, y, z, a, b, c) => min(mix(x * H, y * H + 1, z * H, a, b, c, y * H), S.pattern === 'patches' ? 1 : (.78 - z + max(0, y - .35)) * 2) });
  const mz = ell(0, G.ty - .16, .5 + G.len * .75, max(.34, G.r2 * 1.55) * G.W, .3, G.len * .75 + .32), F = { muzzle: [mz], cheeks: [mz, ell(0, -.78, .3, .6, .4, .8), mir(ell(.5, -.62, .35, .5, .42, .75)), mir(ell(.95, -.5, .05, .42, .3, .5))], mask: [mz, ell(0, -.78, .3, .6, .4, .8), mir(ell(.5, -.5, .4, .55, .5, .8)), mir(ell(.44, .16, .8, .3, .42, .55)), mir(ell(.95, -.45, .05, .42, .34, .5))], full: [ell(0, -.12, .85, .84, .78, .75)] }[S.face];
  if (F) { const q = U(.12, ...F); L.push({ slot: 'second', f: (x, y, z) => -q(x, y, z) * 3 }); }
  if (S.blaze) L.push({ slot: 'second', f: (x, y, z) => min((.1 + max(0, y - .1) * .12 - abs(x)) * 6, z + .7) });
  const E = (f) => mir(f), em = { bandit: [E(ell(.45, .1, .75, .4, .27, .6)), E(ell(.8, -.04, .45, .3, .22, .4))], patches: [E(xf(ell(0, 0, 0, .28, .4, .7), [.44, .06, .72], [0, 0, .5]))], one: [ell(.46, .2, .7, .38, .46, .6)], dots: [E(ell(.33, .56, .75, .115, .1, .4))], streak: [E(xf(ell(0, 0, 0, .1, .46, .6), [.5, -.36, .62], [0, 0, .22]))] }[S.eyeMark];
  if (em) { const q = U(.1, ...em); L.push({ slot: 'accent', f: (x, y, z) => -q(x, y, z) * 4 }); }
  if (S.blush) { const q = mir(ell(.6, -.24, .7, .17, .1, .5)); L.push({ slot: 'blush', f: (x, y, z) => -q(x, y, z) * 6 }); }
  if (S.freckles) { const q = U(0, ...[[.5, -.12], [.6, -.2], [.68, -.1]].map(([x, y]) => mir(ell(x, y, .6, .032, .03, .5)))); L.push({ slot: 'accent', f: (x, y, z) => -q(x, y, z) * 20 }); }
  if (gape) L.push({ slot: 'mouth', f: (x, y, z) => .022 - gape(x, y, z) });
  const [ea, eb] = EYE[S.eyeShape].map(v => v * S.eyeSize), noseP = rayIn(core, [0, G.ty + G.r2 * .6, 4], [0, 0, -1]);
  const keep = U(0, ell(...eyes[0].p, ea * 1.35, eb * 1.3, .3), ell(...eyes[1].p, ea * 1.35, eb * 1.3, .3), ell(...noseP, .3, .22, .3), beak, ell(...G.tip, G.r2 * 1.3 * G.W, G.r2 * 1.2, .35), hw.cover);
  push('Head', shape, .046, 'base', { layers: L, fur: 1, cover: keep, tuck: hw.cover, big: 1, furMax: .8 });
  if (beak) push('Beak', beak, .03, 'beak');
  // eyes
  const mood = S.mood;
  eyes.forEach((e, i) => {
    const s = i ? -1 : 1, shut = mood === 'happy' || (mood === 'wink' && i === 0), bead = S.eyeShape === 'bead', big = mood === 'wide' ? 1.1 : 1, a = ea * big, b = eb * big, c = bead ? .1 : .085, [ux, uy, uz] = e.u, [vx, vy, vz] = e.v, [nx, ny, nz] = e.n, [X, Y, Z] = add(e.p, e.n, -.022);
    const lay = [], put = (slot, f, on) => lay.push({ slot, on, f: (x, y, z) => { x -= X; y -= Y; z -= Z; return f((x * ux + y * uy + z * uz) * s, x * vx + y * vy + z * vz); } }), q = (u, v, ru, rv) => 1 - (u / ru) ** 2 - (v / rv) ** 2;
    const ir = min(a, b) * .74 * S.irisSize, iv = min(b, ir * (b / a) ** .8), iu = -a * .1, iy = -b * .04, pr = ir * .52 * S.pupilSize;
    if (!shut) {
      if (!bead) {
        put(i ? 'irisR' : 'irisL', (u, v) => q(u - iu, v - iy, ir, iv));
        const P = { round: (u, v) => q(u, v, pr, pr * iv / ir), slit: (u, v) => 1 - abs(u) / (pr * .5) - (v / (iv * .86)) ** 2, goat: (u, v) => q(u, v, ir * .82, pr * .42), heart: (u, v) => heart(u / pr / 1.5, v / pr / 1.5) * 2, star: (u, v) => star(u / pr / 1.6, v / pr / 1.6) * 3, ring: (u, v) => .13 - abs(sqrt((u / pr) ** 2 + (v / pr) ** 2) - .95), none: null }[S.pupilShape];
        if (P) put('pupil', (u, v) => P(u - iu, v - iy));
      }
      const hx = s * a * -.26, k = bead ? .8 : 1; put('shine', (u, v) => q(u - hx - iu, v - b * .3, a * .24 * k, b * .2 * k)); put('shine', (u, v) => q(u + hx * .8 - iu, v + b * .32, a * .11 * k, b * .09 * k));
      const lid = { sleepy: () => b * .12, sly: u => b * (.3 + .1 * u / a), angry: u => b * (.42 + .62 * u / a), sad: u => b * (.5 - .5 * u / a) }[mood];
      if (lid) { put('liner', (u, v) => (v - lid(u)) * 12); put(hw.lid || 'base', (u, v) => (v - lid(u) - b * .16) * 12); }
      if (!bead) put('liner', (u, v) => min(sqrt((u / a) ** 2 + (v / b) ** 2) - .87, (v + b * .15 + u * .12) * 5), ['sclera', 'irisL', 'irisR', 'pupil', 'shine']);
    } else put('liner', (u, v) => (.042 * S.eyeSize - abs(v - b * .3 + .6 * b * (u / a) ** 2) * .8) * 20);
    const Me = R.HM, f0 = ell(0, 0, 0, a, b, c), sdf = (x, y, z) => { x -= X; y -= Y; z -= Z; return f0(x * ux + y * uy + z * uz, x * vx + y * vy + z * vz, x * nx + y * ny + z * nz); }; const rr = max(a, b) + .02; sdf.b = [X - rr, Y - rr, Z - .16, X + rr, Y + rr, Z + .16]; if (abs(nx) > .5) { sdf.b[2] = Z - rr; sdf.b[5] = Z + rr; }
    out.push({ name: i ? 'Right eye' : 'Left eye', sdf, cell: .0165 * max(.7, S.eyeSize), slot: shut ? 'base' : bead ? 'pupil' : 'sclera', layers: lay, M: Me, bone: i ? 'eyeR' : 'eyeL', pivot: [X, Y, Z], thin: .5 });
    const pt = (u, v, w = 0) => add(add(add(e.p, e.u, u * s), e.v, v), e.n, w);
    if (S.lashes) push('Lashes', U(.01, ...[[.92, .42, .2, .1], [.74, .66, .17, .17], [.5, .85, .1, .18]].map(([u, v, du, dv]) => cone(pt(u * a, v * b, .01), pt(u * a + du * .8, v * b + dv * .7, .03), .028, .006))), .014, 'liner', { bone: i ? 'eyeR' : 'eyeL', pivot: [X, Y, Z], thin: .4 });
    if (S.brows && !hw.hideBrow) {
      const t = { angry: -.34, sad: .34, sly: -.16, wide: .05, sleepy: .06 }[mood] || 0, up = mood === 'wide' ? .13 : mood === 'angry' ? -.02 : .05, pts = [-.8, -.3, .3, .8].map(u => { const g = pt(u * a * .85, b + .1 + up - .06 * u * u - t * u * .42, 0), q = rayIn(base, [g[0], g[1], 3], [0, 0, -1]); return q; });
      push(i ? 'Right brow' : 'Left brow', tube(smooth(pts, 6), [.03, .042, .05, .05, .046, .036, .018]), .017, 'brow', { thin: .4 });
    }
  });
  // nose
  const [nX, nY, nZ] = noseP, nk = max(.6, min(1.25, G.r2 / .22)) * (.5 + .5 * G.W);
  if (!beak) {
    if (S.nose === 'triangle') push('Nose', U(.07, mir(ell(.085 * nk, nY + .02, nZ - .01, .085 * nk, .07 * nk, .1 * nk)), ell(0, nY - .055 * nk, nZ, .05 * nk, .05 * nk, .08 * nk)), .017, 'nose');
    if (S.nose === 'round') push('Nose', ell(0, nY, nZ - .01, .17 * nk, .125 * nk, .14 * nk), .018, 'nose');
    if (S.nose === 'small') push('Nose', U(.03, mir(ell(.045, nY + .01, nZ, .05, .042, .06)), ell(0, nY - .03, nZ, .03, .03, .05)), .013, 'nose');
    if (S.nose === 'nostrils') { const q = rayIn(core, [.52 * G.r2 * G.W, G.ty + G.r2 * .45, 4], [0, 0, -1]); push('Nostrils', mir(xf(ell(0, 0, 0, .035, .055, .035), q, [0, 0, -.5])), .014, 'nose', { thin: .5 }); }
  }
  // mouth
  if (S.mouth !== 'none' && !beak) {
    const m = S.mouth, wide = S.muzzle === 'shark' || S.muzzle === 'flat', fm = m === 'cat' ? 1.05 : wide ? 1.35 : 1.25, bas = m === 'open' ? -.3 : -.46, el = t => m === 'cat' ? bas - .17 * sin(min(1, t * 1.15) * PI) + .1 * t : bas + (m === 'frown' ? -.36 * t * t : m === 'neutral' ? .02 * t : -.13 * sin(t * PI * .8) + .4 * t * t);
    const at = (t, lift = 0) => { const a = t * fm, d = nrm([sin(a), el(t) * (m === 'open' ? .9 : 1), cos(a)]); return add(rayOut(base, G.O, d), d, lift); }, pts = []; for (let i = 0; i <= 9; i++) pts.push(at(i / 9));
    const w = .02, half = tube(pts, pts.map((_, i) => i > 7 ? w * (i === 9 ? .5 : .85) : w)), segs = [mir(half)];
    if (S.nose !== 'none' && S.nose !== 'nostrils' && m !== 'open') { const d = t => { const v = nrm([0, bas * t, 1]); return rayOut(base, G.O, v); }; segs.push(tube([...[1, .85, .7, .55, .4, .25, .1].map(t => add(d(t), [0, 0, .006])), [0, nY - .05, nZ - .02]], w * .85)); }
    push('Mouth', U(0, ...segs), .0125, 'liner', { thin: .45 });
    if (m === 'blep') { const p = at(0), q = rayOut(base, G.O, nrm([0, bas * 1.6, 1])); push('Tongue', U(.05, ell(p[0], p[1] - .06, p[2] + .015, .1, .1, .045), ell(q[0], q[1] - .02, q[2] + .035, .095, .1, .04)), .018, 'tongue'); }
    if (m === 'open') {
      const p = G.gape, k = max(.2, G.r2 * 1.02) * G.W; push('Tongue', cut(ell(p[0], p[1] - .06, p[2] - .12, k * .7, .1, .22), (x, y, z) => base(x, y, z) + .015), .02, 'tongue');
      push('Teeth', U(0, ...(S.muzzle === 'shark' ? [.12, .3, .47, .62] : [.42]).map(t => { const q = at(t, -.025); return mir(cone(add(q, [0, .02, 0]), add(q, [0, -.11, -.01]), .042, .006)); })), .015, 'teeth', { thin: .3 });
    }
    if (m === 'fangs') { const q = at(.36, .004); push('Teeth', mir(cone(add(q, [0, .02, -.01]), add(q, [0, -.13, .005]), .04, .005)), .013, 'teeth'); }
  }
  if (S.whiskers && !beak) push('Whiskers', mir(U(0, ...[.12, 0, -.12].map((d, i) => { const q = rayOut(base, G.O, nrm([.9, d * .8 - .12, .55])); return tube([add(q, [-.03, 0, 0]), add(q, [.24, d * .35 + .02, -.05]), add(q, [.5, d * .9 - .02, -.16])], [.012, .011, .007]); }))), .0115, 'liner', { thin: .3 });
  if (S.species === 'shark' && S.muzzle === 'shark') push('Gills', mir(U(0, ...[0, 1, 2].map(i => { const x = z => rayIn(base, [3, -.25, z], [-1, 0, 0]), z = -.1 - i * .15, a = rayIn(base, [3, -.12, z], [-1, 0, 0]), b = rayIn(base, [3, -.42, z + .03], [-1, 0, 0]); return cone(a, b, .018); }))), .014, 'liner', { thin: .4 });
  out.push(...ears(S, R, hw), ...horns(S, R), ...hairdo(S, R, hw, eyes), ...hw.parts.map(p => ({ M, bone: 'head', ...p })), ...hw.late({ eyes, core, base, ea, eb, G }).map(p => ({ M, bone: 'head', ...p })));
  return out;
}
export const heart = (x, y) => { x = abs(x); y += .15; return .36 - ((x * x + (y - .62 * sqrt(x + .02)) ** 2)) * .9; };
export const star = (x, y) => { const a = Math.atan2(x, y), r = sqrt(x * x + y * y), k = 2 * PI / 5, t = abs(((a % k) + k) % k - k / 2) / (k / 2); return .42 + .5 * t ** 1.3 * 1 - r; };

// ---------------------------------------------------------------- ears, horns, hair
function ears(S, R, hw) {
  const t = S.ears; if (t === 'none') return [];
  // local ear: grows along +y from the origin, opens towards +z
  const tri = (l, w, d = .42, lean = 0) => { const o = xf(cone([0, 0, 0], [lean, l, -.02], w, .035), [0, 0, 0], [0, 0, 0], [1, 1, d]), dish = xf(cone([0, .1, .3], [lean, l * .8, .16], w * .6, .02), [0, 0, 0], [0, 0, 0], [1, 1, .8]); return [sub(o, dish, .05), dish]; };
  let pos = [.52, .68, -.02], rot = [-.08, .2, -.3], f, dish, layers = [], extra = [], cell = .034, tipY = 9;
  if (t === 'pointed') { [f, dish] = tri(.86, .34); tipY = .52; }
  if (t === 'tall') { [f, dish] = tri(1.25, .36); tipY = .8; }
  if (t === 'cat' || t === 'tufted') { [f, dish] = tri(.66, .36); tipY = .42; pos = [.55, .64, 0]; rot = [-.05, .2, -.38]; }
  if (t === 'tufted') { extra.push(cone([0, .55, -.02], [.03, .98, -.03], .06, .006), cone([.04, .55, -.02], [.1, .86, -.03], .05, .006)); tipY = .58; }
  if (t === 'round') { const o = ell(0, .2, 0, .34, .34, .15); dish = ell(0, .2, .16, .22, .22, .13); f = sub(o, dish, .04); pos = [.66, .58, -.04]; rot = [0, .25, -.62]; tipY = -9; }
  if (t === 'mouse') { const o = ell(0, .42, 0, .56, .56, .11); dish = ell(0, .42, .13, .45, .45, .1); f = sub(o, dish, .03); pos = [.6, .52, -.1]; rot = [-.05, .3, -.62]; tipY = -9; }
  if (t === 'floppy') { f = U(.12, xf(cone([0, -.02, 0], [.3, .02, .02], .17, .22), [0, 0, 0]), xf(ell(.42, -.42, .02, .27, .52, .1), [0, 0, 0], [0, 0, .12])); pos = [.68, .52, .02]; rot = [0, .15, 0]; tipY = -9; layers = 'flop'; }
  if (t === 'folded') { const [a, d] = tri(.62, .36); f = U(.08, cut(a, (x, y) => y - .42), xf(cone([0, .05, 0], [0, -.42, .1], .23, .05), [0, .4, .06], [.45, 0, 0], [1, 1, .42])); dish = d; tipY = 9; pos = [.55, .64, 0]; }
  if (t === 'rabbit' || t === 'lop') { const o = ell(0, .82, 0, .25, .9, .12); dish = ell(0, .84, .14, .15, .74, .11); f = sub(o, dish, .03); pos = [.32, .72, -.05]; rot = [-.12, .12, -.16]; tipY = 1.35; if (t === 'lop') { pos = [.6, .62, 0]; rot = [.15, 1.0, -2.75]; } }
  if (t === 'leaf') { const o = xf(ell(0, .44, 0, .24, .52, .12), [0, 0, 0]); dish = ell(0, .46, .13, .15, .38, .1); f = sub(o, dish, .03); pos = [.78, .4, -.05]; rot = [0, .2, -1.25]; tipY = .72; }
  if (t === 'bat') { const p = poly([[-.3, -.05], [.3, -.05], [.48, .45], [.42, .95], [.12, 1.32], [-.12, .95], [-.3, .5]]); f = plate(p, [-.3, -.05, .48, 1.32], .075); dish = plate((x, y) => p(x, y) + .1, [-.2, 0, .4, 1.2], .5); const d2 = dish; f = sub(f, xf(d2, [0, 0, .55], [0, 0, 0]), .02); dish = xf(d2, [0, 0, .54]); pos = [.5, .62, -.05]; rot = [-.05, .3, -.35]; tipY = 9; }
  if (t === 'frill') { const spikes = [[.05, .95, .06], [.42, .78, .055], [.62, .46, .05], [.66, .12, .045]]; f = U(.03, plate(poly([[-.08, -.2], [-.02, .3], [.05, .92], [.22, .66], [.42, .74], [.42, .5], [.6, .44], [.5, .24], [.62, .1], [.3, -.12]]), [-.1, -.2, .64, .94], .035), ...spikes.map(([x, y, r]) => cone([0, 0, 0], [x, y, 0], .075, r * .4))); pos = [.84, .12, -.2]; rot = [0, .55, -.55]; tipY = 9; layers = 'frill'; }
  if (t === 'gills') { const st = [[1.15, .7], [1.32, .12], [1.1, -.42]]; f = U(.03, ...st.map(([x, y]) => tube(smooth([[0, y * .25, 0], [x * .45, y * .8, -.05], [x * .8, y * 1.05, -.12]], 5), [.12, .11, .1, .085, .065, .04]))); extra.push(...st.flatMap(([x, y]) => [.45, .65, .85].flatMap(q => [1, -1].map(g => { const p = [x * .8 * q, y * (.4 + .65 * q), -.1 * q]; return cone(p, [p[0] + .1, p[1] + g * .16, p[2]], .045, .02); })))); pos = [.8, .1, -.1]; rot = [0, .25, 0]; tipY = -9; layers = 'gills'; }
  if (t === 'plume') { f = U(.04, xf(cone([0, 0, 0], [.1, .7, -.12], .16, .02), [0, 0, 0], [0, 0, 0], [1, 1, .6]), xf(cone([-.05, 0, .04], [-.12, .5, -.05], .13, .02), [0, 0, 0], [0, 0, 0], [1, 1, .6]), xf(cone([.1, -.02, 0], [.32, .5, -.1], .13, .02), [0, 0, 0], [0, 0, 0], [1, 1, .6])); pos = [.42, .74, .1]; rot = [-.2, 0, -.3]; tipY = .4; }
  if (extra.length) f = U(.03, f, ...extra);
  const lay = [];
  if (S.earTip) lay.push({ slot: 'accent', f: (x, y) => (y - tipY + .05 * sin(x * 16)) * 4 });
  if (layers === 'gills') lay.length = 0;
  if (dish) lay.push({ slot: 'earIn', f: (x, y, z) => (.022 - dish(x, y, z)) * 8 });
  if (layers === 'flop') lay.push({ slot: 'earIn', f: (x, y, z, a) => min(.2 - x, -.12 - y) * 5 });
  if (layers === 'frill') lay.push({ slot: 'wing', f: (x, y, z) => .12 });
  const size = S.earSize; rot = [rot[0], rot[1], rot[2] - S.earAngle * -1]; rot[2] -= 0;
  return [1, -1].map(s => {
    const E = mat(pos, rot, size), back = inv(E), g = xf(f, E), sdf = s > 0 ? g : flipX(g);
    return { name: s > 0 ? 'Left ear' : 'Right ear', sdf, M: R.HM, bone: s > 0 ? 'earL' : 'earR', pivot: [pos[0] * s, pos[1], pos[2]], cell: cell * max(.8, size), slot: layers === 'gills' ? 'accent' : 'base', layers: lay.map(l => ({ slot: l.slot, f: (x, y, z) => l.f(...back(x * s, y, z)) })), fur: ['frill', 'gills', 'bat', 'mouse'].includes(t) ? 0 : 1, furMax: .45, cover: hw.cover, tuck: 0, thin: .35 };
  });
}
function horns(S, R) {
  const k = S.horns, z = S.hornSize; if (k === 'none') return [];
  const curve = (p, r, n = 9) => { const q = smooth(p, n), w = smooth(r.map(v => [v]), n).map(v => max(.01, v[0])); return tube(q, w); }, P = (b, p) => p.map(v => b.map((c, i) => c + v[i] * z)), Rr = r => r.map(v => v * (.6 + .4 * z)); let f, c, rings;
  if (k === 'antlers') { const b = [.3, .82, .02]; f = U(.03, curve(P(b, [[0, 0, 0], [.18, .38, -.08], [.42, .72, -.1], [.52, 1.16, .02]]), Rr([.09, .075, .06, .03])), curve(P(b, [[.1, .24, -.04], [.08, .44, .16], [.14, .58, .26]]), Rr([.06, .05, .02]), 5), curve(P(b, [[.34, .6, -.1], [.62, .76, -.08], [.84, 1.02, -.02]]), Rr([.055, .045, .02]), 5), curve(P(b, [[.46, .9, -.05], [.36, 1.1, .06], [.32, 1.3, .1]]), Rr([.045, .035, .015]), 4)); }
  if (k === 'dragon') { const b = [.4, .78, -.1]; c = curve(P(b, [[0, 0, 0], [.14, .22, -.3], [.22, .34, -.72], [.24, .6, -1.05]]), Rr([.15, .125, .08, .012])); rings = 1; }
  if (k === 'ram') { const b = [.52, .7, -.1], q = []; for (let i = 0; i <= 8; i++) { const a = -.5 + i * .72, r = .46 - i * .026; q.push([.1 + i * .055, .12 + r * cos(a) - .3, -.12 - r * sin(a)]); } c = curve(P(b, [[-.1, -.05, .06], ...q]), Rr([.19, .185, .17, .15, .12, .08, .015]), 16); rings = 1; }
  if (k === 'goat') { const b = [.26, .86, .02]; c = curve(P(b, [[0, 0, 0], [.05, .36, -.05], [.14, .72, -.28], [.24, .88, -.66]]), Rr([.13, .11, .08, .012])); rings = 1; }
  if (k === 'bull') { const b = [.58, .68, -.05]; c = curve(P(b, [[-.05, -.04, 0], [.3, .12, 0], [.52, .34, .06], [.46, .66, .12]]), Rr([.14, .12, .085, .012])); }
  if (k === 'imp') { const b = [.3, .84, .16]; c = curve(P(b, [[0, -.05, 0], [.06, .2, .02], [.04, .38, .1]]), Rr([.12, .09, .012]), 6); }
  if (k === 'unicorn') { const a = [0, .72, .52], q = [0, .72 + 1.0 * z, .52 + .48 * z], g = cone(a, q, .13, .012); f = (x, y, zz) => { const t = (y - a[1]) / (q[1] - a[1]); return g(x, y, zz) - .013 * sin(t * 46 + Math.atan2(x, zz - .52 - t * .48 * z)) * (1 - t); }; f.b = g.b; return [{ name: 'Horn', sdf: f, cell: .024, slot: 'horn', M: R.HM, bone: 'head' }]; }
  if (rings) { const g = c; c = (x, y, w) => { const d = g(x, y, w); return d > .2 ? d : d - .012 * abs(sin(g.t(x, y, w) * 40)); }; c.b = g.b; }
  return [{ name: 'Horns', sdf: mir(f || c), cell: .028, slot: 'horn', M: R.HM, bone: 'head' }];
}
function hairdo(S, R, hw) {
  const k = S.hair, out = [], q = S.hairSize; let f = [], K = .05, tipY = -.35, dir = -1;
  const lock = (p, r) => tube(smooth(p, 7), smooth(r.map(v => [v * q]), 7).map(v => max(.012, v[0]))), hat = hw.hidesHair, sk = o => ell(0, .06, -.02, .98 + o, .92 + o, .88 + o);
  const capf = (line) => cut(sk(.085 * q), line), topCap = capf((x, y, z) => .42 + z * .3 - y), backCap = capf((x, y, z) => max(z * .9 - .18 - max(0, y - .5) * 1.4, -.45 - y));
  if (k === 'tuft' && !hat) { f = [[-.3, .3, -.38, .2], [-.14, .42, -.14, .24], [.05, .5, .12, .26], [.22, .36, .36, .22], [.02, .3, .02, .26]].map(([x, h, lean, r], i) => lock(i < 4 ? [[x * .7, .84, .22], [x + lean * .35, 1.0 + h * .55, .38], [x + lean * 1.1, .98 + h * .95 * q, .66 + i * .03]] : [[0, .86, .3], [.06, .9, .72], [.2, .68, .98]], [r * .8, r * .62, .012])); K = .025; tipY = 1.22; dir = 1; }
  if (['fringe', 'bob', 'long', 'ponytail', 'buns', 'braids'].includes(k)) {
    const bangs = [[-.62, .5], [-.38, .38], [-.12, .43], [.14, .36], [.4, .43], [.64, .52]].map(([x, y], i) => lock([[x * .45, .92, .4], [x * .8, .78, .74 - abs(x) * .16], [x * 1.05, y, .9 - abs(x) * .36]], [.16, .17, .03]));
    f = hat ? bangs.map(b => b) : [topCap, ...bangs]; if (k !== 'fringe') f.push(backCap); K = .045;
    const side = (len, w = .2) => mir(lock([[.74, .62, .3], [.98, .1, .28], [.99, len * .6, .22], [.86, len, .26]], [w * .9, w, w * .9, .03]));
    if (k === 'bob') { f.push(side(-.62, .24), ...[-.6, -.2, .2, .6].map(x => lock([[x * .8, .3, -.78], [x * 1.2, -.3, -.94 + abs(x) * .3], [x * 1.05, -.78, -.72 + abs(x) * .3]], [.3, .32, .08]))); }
    if (k === 'long') { f.push(side(-1.25, .19), ...[-.62, -.3, 0, .3, .62].map((x, i) => lock([[x * .8, .3, -.78], [x * 1.25, -.5, -.95 + abs(x) * .25], [x * 1.35, -1.3, -.92], [x * 1.1, -1.9 - (i % 2) * .2, -1.02]], [.28, .3, .24, .03]))); tipY = -1.15; }
    if (k === 'ponytail') { f.push(ell(0, .62, -1.0, .2, .2, .2), ...[-.12, .02, .15].map((x, i) => lock([[x, .62, -.98], [x * 1.8, .72, -1.42], [x * 2.4, .1, -1.72], [x * 2, -.75 - i * .14, -1.6]], [.15, .23, .21, .02]))); tipY = -.1; }
    if (k === 'buns' && !hat) f.push(mir(ell(.66, .98, -.32, .33, .33, .33)));
    if (k === 'braids') { const b = []; for (let i = 0; i < 6; i++) b.push(ell(.92 + .05 * sin(i * 3.1), -.22 - i * .23, .16 + .04 * i, .17 - .012 * i, .16, .16 - .012 * i)); f.push(mir(U(.04, ...b, cone([.96, -1.6, .4], [.97, -1.85, .44], .1, .02))), mir(lock([[.7, .5, .1], [.95, .1, .12], [.92, -.2, .16]], [.2, .2, .16]))); tipY = -1.35; }
  }
  if (k === 'spiky') { const r = [[0, 1.55, .3], [.42, 1.5, .1], [-.42, 1.5, .1], [.2, 1.6, -.35], [-.2, 1.6, -.35], [.7, 1.2, -.4], [-.7, 1.2, -.4], [.35, 1.25, -.95], [-.35, 1.25, -.95], [0, .85, -1.35], [.6, .45, -1.15], [-.6, .45, -1.15]]; f = [...(hat ? [] : [topCap]), backCap, ...r.filter(p => !hat || p[1] < .9).map(([x, y, z]) => cone([x * .55, .35 + y * .28, z * .5], [x * q, .06 + (y - .06) * (.75 + .25 * q), z * q], .26, .015)), ...[[-.35, .42], [0, .36], [.35, .42]].map(([x, y]) => cone([x * .8, .85, .55], [x * 1.3, y, .9], .16, .015))]; tipY = 1.12; dir = 1; }
  if (k === 'mohawk') { for (let i = 0; i < 9; i++) { const a = .75 - i * .36, c = cos(a - PI / 2 + PI / 2), y = .06 + .9 * cos(a), z = -.02 + .86 * sin(a), l = .46 * q * (1 - abs(i - 3) * .05); if (hat && a > -1.1) continue; f.push(cone([0, y * .92, z * .92], [0, y + l * cos(a - .35), z + l * sin(a - .35)], .17, .03)); } tipY = 99; }
  if (k === 'curly') { for (let i = 0; i < 46; i++) { const u = i * 2.39996, y = 1 - i / 46 * 1.22, r = sqrt(max(0, 1 - y * y)), x = r * cos(u), z = r * sin(u); if (z > .35 && y < .52) continue; if (hat && y > .3) continue; f.push(ell(x * 1.0, .08 + y * .97, z * .95 - .02, .235 * q, .235 * q, .235 * q)); } K = .03; tipY = 99; dir = 1; if (hat) f.push(backCap); }
  if (k === 'sidecut') { f = [...(hat ? [] : [cut(topCap, (x, y) => -x - .55)]), ...[[.1, .55, .5], [.35, .3, .85], [.62, .05, .95], [.86, -.1, .7]].map(([x, y, z], i) => lock([[-.3, .92, .1 + i * .08], [x * .7, .98 - i * .06, z * .85 + .08], [x * 1.12, .5 - i * .1, z * .86 + .04], [x * 1.18, y - .1 - i * .1, z * .78]], [.16, .22, .2, .02]))]; tipY = .12; }
  if (f.length) out.push({ name: 'Hair', sdf: U(K, ...f), cell: .04, slot: 'hair', M: R.HM, bone: 'head', big: 1, fur: .6, cover: hw.cover, tuck: hw.cover, layers: k === 'mohawk' ? [{ slot: 'hair2', f: (x, y, z) => Math.hypot(x, y - .06, z) - 1.2 }] : [{ slot: 'hair2', f: (x, y, z) => ((y - tipY) * dir + .05 * sin(x * 12 + z * 9)) * 3 }] });
  if (k === 'ponytail') out.push({ name: 'Hair tie', sdf: xf(ring(0, 0, 0, .17, .17, .05), [0, .63, -1.08], [1.4, 0, 0]), cell: .025, slot: 'hat3', M: R.HM, bone: 'head' });
  if (S.back === 'mane') {
    const m = []; for (const [n, r, z, s] of [[13, 1.02, .2, .42], [14, 1.12, -.2, .5], [12, .95, -.6, .5]]) for (let i = 0; i < n; i++) { const a = (i + (z < 0 && z > -.4 ? .5 : 0)) / n * 2 * PI, x = cos(a), y = sin(a); m.push(cone([x * .72, y * .7 - .02, z], [x * (r + s * .62), y * (r + s * .5) - .08, z - .18], .32, .06)); }
    out.push({ name: 'Mane', sdf: U(.07, ...m), cell: .05, slot: 'hair', M: R.HM, bone: 'head', fur: 1, big: 1, cover: hw.cover, layers: [{ slot: 'hair2', f: (x, y, z) => (-.02 - z + .05 * sin(x * 9 + y * 9)) * 4 }] });
  }
  return out;
}

// ---------------------------------------------------------------- wings, spine, dorsal fin, ruff
export function back(S) {
  const R = rig(S), out = [], { neckY, hipY, torL, cd } = R, k = S.back, W = S.outer !== 'none' || S.top !== 'none' ? .045 : 0;
  if (k === 'spikes' || k === 'fin') {
    const B = bodyPieces(S, R), W2 = wardrobe(S, R, B), at = y => rayIn(W2.cover ? U(0, B.torso, W2.cover) : B.torso, [0, y, -1], [0, 0, 1]);
    if (k === 'spikes') { out.push({ name: 'Back spikes', cell: .013, slot: 'horn', bone: 'auto', sdf: U(0, ...[.92, .74, .56, .38, .2].map(t => { const p = at(hipY + torL * t); return cone(add(p, [0, -.01, .02]), add(p, [0, .035, -.075]), .032, .004); })) }); if (S.hat === 'none' && !['mohawk', 'spiky', 'curly'].includes(S.hair)) out.push({ name: 'Head spikes', cell: .035, slot: 'horn', bone: 'head', M: R.HM, sdf: U(0, ...[.25, -.2, -.65, -1.15, -1.7].map((a, i) => cone([0, .06 + .86 * cos(a), .82 * sin(a)], [0, .06 + (1.22 - i * .02) * cos(a - .15), 1.18 * sin(a - .15)], .1, .012))) }); }
    else { const p = at(hipY + torL * .62); out.push({ name: 'Dorsal fin', cell: .013, slot: 'horn', bone: 'auto', sdf: xf(plate(poly([[-.02, -.1], [-.03, .1], [.06, .11], [.15, .06], [.23, -.06], [.12, -.03]]), [-.05, -.11, .24, .12], .017), p, [0, PI / 2, 0], 1.15) }); }
  }
  if (k === 'ruff') { const m = []; for (let j = 0; j < 2; j++) for (let i = 0; i < 12; i++) { const a = (i + j * .5) / 12 * 2 * PI, x = cos(a), z = sin(a); m.push(cone([x * .07, neckY + .005, z * .06 - .005], [x * (.2 + j * .02), neckY - .03 - j * .07 - (z > 0 ? .03 : 0), z * (.17 + j * .02)], .05, .008)); } out.push({ name: 'Neck ruff', sdf: U(.022, ...m), cell: .0165, slot: 'hair', bone: 'chest', fur: 1, big: 1, layers: [{ slot: 'hair2', f: (x, y, z) => (neckY - .075 - y) * 20 }] }); }
  const w = S.wings, z = S.wingSize; if (w === 'none') return out;
  let f, L = [], slot = 'wing', cell = .013;
  if (w === 'dragon') { const T = [[0, 0], [.2, .24], [.36, .36], [.78, .3], [.66, .08], [.6, -.2], [.46, -.08], [.36, -.32], [.24, -.14], [.1, -.26]], wr = [.36, .36]; const bones = [[[0, 0], [.2, .22]], [[.2, .22], wr], [wr, [.8, .3]], [wr, [.6, -.21]], [wr, [.36, -.33]], [[.2, .22], [.1, -.27]]].map(([a, b], i) => cone([...a, 0], [...b, 0], i < 2 ? .03 : .021, i < 2 ? .024 : .009)); const fr = U(.01, ...bones, cone([...wr, 0], [.38, .46, 0], .02, .004)); f = U(.012, plate(poly(T), [0, -.33, .8, .38], .0135), fr); L = [{ slot: 'wing2', f: (x, y, q) => (.004 - fr(x, y, q)) * 30 }]; }
  if (w === 'feather') { const fe = []; const row = (n, a0, a1, l0, l1, x0, z, w2) => { for (let i = 0; i < n; i++) { const t = i / (n - 1), a = a0 + (a1 - a0) * t, l = l0 + (l1 - l0) * sin(t * 2.2), o = [x0 * (1 - t) * 1 + .02, .2 * (1 - t) ** .8 * 1.1, z - .003 * i]; fe.push(xf(ell(0, l * .5, 0, w2, l * .56, .0125), o, [0, 0, a])); } }; row(9, -1.35, -3.0, .5, .52, .34, -.012, .05); row(8, -1.3, -2.9, .3, .32, .3, .008, .045); f = U(0, ...fe, tube(smooth([[0, 0, .012], [.14, .2, .016], [.34, .24, .016], [.5, .2, .01]], 6), [.04, .042, .042, .04, .036, .03, .018])); L = [{ slot: 'wing2', f: (x, y) => (Math.hypot(x - .14, (y - .16) * 1.05) - .4) * 10 }]; }
  if (w === 'fairy') { f = U(.01, plate((x, y) => ell(.3, .24, 0, .34, .19, 1)(x * .92 + y * .38 + 0, y * .92 - x * .38 + .12, 0), [-.05, -.05, .72, .55], .0135), plate((x, y) => ell(.2, -.14, 0, .23, .12, 1)(x * .94 - y * .34, y * .94 + x * .34 - .08, 0), [-.05, -.35, .5, .1], .0135)); L = [{ slot: 'wing2', f: (x, y) => { const [d] = cells(x * 9, y * 9, 0, .9); return .33 - d; } }]; }
  const y = neckY - .17 * S.torso, Z = -cd * .78 - W;
  for (const s of [1, -1]) { const M = mat([.045, y, Z], [-.12, .42, .12], z), bk = inv(M), g = xf(f, M); out.push({ name: s > 0 ? 'Left wing' : 'Right wing', sdf: s > 0 ? g : flipX(g), cell: cell * max(.85, z), slot, bone: s > 0 ? 'wingL' : 'wingR', thin: .6, layers: L.map(l => ({ slot: l.slot, f: (a, b, c) => l.f(...bk(a * s, b, c)) })) }); }
  return out;
}
export function gear(S) { const R = rig(S), B = bodyPieces(S, R); return trinkets(S, R, B, wardrobe(S, R, B)); }

export const BUILDERS = { head, body, tail, back, gear };
