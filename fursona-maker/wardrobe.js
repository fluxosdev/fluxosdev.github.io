// Clothes are grown outwards from the body's own shape, so they fit any proportions.
import { ell, cone, tube, smooth, box, cyl, ring, plate, poly, U, sub, cut, trim, off, mir, flipX, mat, inv, xf, rayIn, rayOut } from './sdf.js';
import { heart, star } from './creature.js';

const { sin, cos, abs, min, max, PI, sqrt } = Math;
const add = (a, b, s = 1) => a.map((v, i) => v + b[i] * s), nrm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const shell = (f, t) => { const g = (x, y, z) => abs(f(x, y, z)) - t; g.b = f.b.map((v, i) => v + (i < 3 ? -t : t)); return g; };
const near = (f, lim, v) => (x, y, z) => f(x, y, z) < lim ? v(x, y, z) : -1;

// flat motifs for prints, badges and trims; positive inside, roughly 1 across
const MOTIF = {
  paw: (x, y) => max(1 - (x / .5) ** 2 - ((y + .28) / .4) ** 2, ...[[-.55, .14], [-.2, .5], [.2, .5], [.55, .14]].map(([a, b]) => 1 - ((x - a) / .17) ** 2 - ((y - b) / .23) ** 2)),
  star: (x, y) => star(x, y) * 2, heart: (x, y) => heart(x, y) * 2,
  bone: (x, y) => { const X = abs(x), Y = abs(y); return max(min(.62 - X, .17 - Y) * 5, .26 - Math.hypot(X - .62, Y - .19)); },
  bolt: (() => { const p = poly([[.12, .95], [-.5, -.1], [-.06, -.1], [-.2, -.95], [.5, .18], [.05, .18]]); return (x, y) => -p(x, y); })(),
  moon: (x, y) => min(.7 - Math.hypot(x, y), Math.hypot(x - .34, y - .12) - .6),
};

function sleeve(a, r, end, o, fl = 0) { // end: 0 shoulder, 1 wrist
  const L1 = Math.hypot(...add(a.el, a.sh, -1)), L2 = Math.hypot(...add(a.wr, a.el, -1)), s = end * (L1 + L2), plane = (p, d) => (x, y, z) => (x - p[0]) * d[0] + (y - p[1]) * d[1] + (z - p[2]) * d[2];
  if (s <= L1) { const p = add(a.sh, a.u, s); return { sdf: trim(cone(a.sh, p, r[0] + o, r[1] + o + fl + .012), plane(p, a.u), .018), p, d: a.u }; }
  const p = add(a.el, a.f, s - L1); return { sdf: U(.03, cone(a.sh, a.el, r[0] + o, r[1] + o + fl * .3), trim(cone(a.el, p, r[1] + o + fl * .3, r[2] + o + fl), plane(p, a.f), .018)), p, d: a.f };
}
function trouser(l, r, end, o, fl = 0) {
  const J = [l.hip, ...l.J], seg = [], ls = []; for (let i = 1; i < J.length; i++) ls.push(Math.hypot(...add(J[i], J[i - 1], -1)));
  let s = end * ls.reduce((a, b) => a + b, 0), p, d; const R = [r[0], r[1], r[2], r[2]];
  for (let i = 0; i < ls.length && s > 0; i++) {
    d = nrm(add(J[i + 1], J[i], -1)); const last = s <= ls[i] || i === ls.length - 1, t = min(s, ls[i]); p = add(J[i], d, t); const f0 = fl * max(0, i - .5) * .8, f1 = last ? fl : fl * i * .8;
    const c = cone(J[i], p, R[i] + o + f0, R[i] + (R[i + 1] - R[i]) * t / ls[i] + o + f1), P = p, D = d; seg.push(last ? trim(c, (x, y, z) => (x - P[0]) * D[0] + (y - P[1]) * D[1] + (z - P[2]) * D[2], .014) : c); s -= ls[i]; if (last) break;
  }
  return { sdf: U(.03, ...seg), p, d };
}
// hanging cloth: an elliptical bell between two heights, open below
function bell(y0, y1, a0, b0, a1, b1, { n = 0, amp = 0, th = .036, ease = 1, cz = 0 } = {}) {
  const A = max(a0, a1) * (1 + amp), C = max(b0, b1) * (1 + amp);
  const f = (x, y, z) => { const t = max(0, min(1, (y0 - y) / (y0 - y1))), e = t ** ease, a = a0 + (a1 - a0) * e, b = b0 + (b1 - b0) * e; let k = sqrt((x / a) ** 2 + ((z - cz) / b) ** 2); if (n) k /= 1 + amp * t * cos(Math.atan2(x / a, (z - cz) / b) * n); const d = (k - 1) * min(a, b) * .85; return max(d, -d - th, y - y0, y1 - y); };
  f.b = [-A, y1, cz - C, A, y0, cz + C]; return f;
}

const TOPS = { // o: thickness, sl: sleeve, hem: above the hip line, neck, cw: cuff and hem band
  tee: { o: .026, sl: .42, hem: -.035, neck: 'crew', cw: .014 }, tank: { o: .024, sl: 0, hem: -.03, neck: 'scoop', cw: .012 }, crop: { o: .024, sl: .36, hem: .2, neck: 'scoop', cw: .014 },
  long: { o: .026, sl: .97, hem: -.03, neck: 'crew', cw: .02 }, sweater: { o: .036, sl: .97, hem: -.03, neck: 'crew', cw: .04, knit: 1 }, turtle: { o: .03, sl: .97, hem: -.02, neck: 'turtle', cw: .035 },
  hoodie: { o: .037, sl: .97, hem: -.035, neck: 'hood', cw: .035, pocket: 1 }, shirt: { o: .027, sl: .97, hem: -.045, neck: 'collar', cw: .026, buttons: 1 }, raglan: { o: .026, sl: .7, hem: -.03, neck: 'crew', cw: .014, sleeves: 1 }, dress: { o: .025, sl: .36, hem: .09, neck: 'crew', cw: .014, skirt: 1 },
};
const OUTERS = {
  bomber: { o: .056, sl: .96, hem: -.005, neck: 'rib', cw: .036, gap: .05 }, varsity: { o: .055, sl: .96, hem: -.01, neck: 'rib', cw: .034, gap: .05, sleeves: 1, buttons: 1 }, leather: { o: .052, sl: .97, hem: .01, neck: 'lapel', cw: .02, gap: .055 }, denim: { o: .052, sl: .97, hem: .01, neck: 'collar', cw: .024, gap: .045, buttons: 1, seams: 1 },
  ziphoodie: { o: .056, sl: .97, hem: -.03, neck: 'hood', cw: .034, gap: .045 }, cardigan: { o: .053, sl: .95, hem: -.06, neck: 'open', cw: .03, gap: .06, edge: 1, knit: 1 }, puffer: { o: .066, sl: .95, hem: .0, neck: 'puff', cw: .018, gap: .05, puff: 1 }, vest: { o: .062, sl: 0, hem: .0, neck: 'puff', cw: .016, gap: .05, puff: 1 },
  trench: { o: .054, sl: .97, hem: -.62, neck: 'lapel', cw: .024, gap: .05, belt: 1, flare: .07 }, lab: { o: .052, sl: .97, hem: -.55, neck: 'lapel', cw: .012, gap: .055, flare: .05, pockets: 1 }, raincoat: { o: .056, sl: .96, hem: -.4, neck: 'hood', cw: .014, gap: .025, flare: .08, buttons: 1 }, kimono: { o: .054, sl: .84, hem: -.3, neck: 'open', cw: .022, gap: .06, flare: .03, edge: 1, fl: .06 },
};

export function wardrobe(S, R, B) {
  const { hipY, neckY, torL, legL, pw, pd, cw, cd, bw, bd, aR, lR } = R, W = { parts: [] }, C = .0152, tl = min(1.15, max(.75, S.torso)), torso = B.torso, hipsy = U(.05, torso, U(0, ...B.legs.map(l => cone(l.hip, add(l.hip, [0, -.09, 0]), lR[0], lR[0]))));
  const arm = i => near(B.arms[i].up, .13, (x, y, z) => 1);
  const garment = (spec, c1, c2, c3, open) => {
    const { o } = spec, front = z => max(0, z), puff = spec.puff ? (x, y, z) => .012 * (abs(cos(y * 44)) - .75) : spec.knit ? (x, y, z) => .0022 * cos(Math.atan2(x, z) * 46) : null;
    const nk = neckY - (spec.neck === 'scoop' ? .035 : .012), v = spec.neck === 'lapel' || spec.neck === 'open' ? .5 : spec.neck === 'collar' ? .32 : 0;
    const neckCut = (x, y, z) => { const f = front(z + .02); return y - nk + f * (spec.neck === 'scoop' ? .5 : .16) - 0 * v; };
    let bodyHem = max(spec.hem, -.075) * tl + hipY, t = trim(off(hipsy, o), (x, y, z) => max(neckCut(x, y, z) * .9, bodyHem - y), .012);
    if (spec.sl === 0) t = sub(t, U(0, ...B.arms.map(a => off(cone(add(a.sh, a.u, .01), add(a.sh, a.u, .2), aR[0], aR[0]), .012))), .02);
    const sl = spec.sl ? B.arms.map(a => sleeve(a, aR, spec.sl, o * .76, spec.fl)) : [];
    let f = U(.022, t, ...sl.map(s => s.sdf)), hemY = bodyHem;
    if (spec.hem < -.08 || spec.skirt) {
      const y0 = hipY + (spec.skirt ? .13 * tl : .03), y1 = spec.skirt ? hipY - min(.3, legL * .55) : max(.05, hipY + spec.hem * legL / .55 * .85), fl = Math.max(spec.flare ?? .13, spec.skirt ? 0 : { maxi: .15, tutu: .22, pleats: .13 }[S.bottom] || 0), a = max(pw, spec.skirt ? bw : pw) + o + .004, b = max(pd, spec.skirt ? bd : pd) + o + .004;
      hemY = y1; f = U(.03, f, bell(y0, y1, spec.skirt ? bw + o - .004 : a, spec.skirt ? bd + o - .002 : b, a + fl, b + fl * .9, { n: spec.skirt ? 9 : 5, amp: spec.skirt ? .05 : .025, th: .036, ease: spec.skirt ? .8 : 1 }));
    }
    if (puff) { const g = f; f = (x, y, z) => { const d = g(x, y, z); return d > .05 || d < -.05 ? d : d - puff(x, y, z); }; f.b = g.b.map((q, i) => q + (i < 3 ? -.01 : .01)); }
    let G = 0; const L = [], isArm = (x, y, z) => { let d = torso(x, y, z), k = -1; B.arms.forEach((a, i) => { const e = min(a.up(x, y, z), a.fo(x, y, z)); if (e < d - .008) { d = e; k = i; } }); return k; };
    if (spec.gap) { G = open ? spec.gap : .004; const w = y => open ? G * (1 + max(0, (y - hipY - torL * .45)) * v * 3) + max(0, hipY + torL * .4 - y) * .06 : .004; f = sub(f, (x, y, z) => max(abs(x) - w(y), -z), .008); L.w = w; }
    const { cw: band } = spec, cuff = (x, y, z) => { let r = -1; for (const s of sl) { const q = [x - s.p[0], y - s.p[1], z - s.p[2]]; if (Math.hypot(...q) < .14 + (spec.fl || 0)) r = max(r, q[0] * s.d[0] + q[1] * s.d[1] + q[2] * s.d[2] + band); } return r; };
    if (spec.sleeves) L.push({ slot: c2, f: (x, y, z) => isArm(x, y, z) >= 0 ? .05 : -.05 });
    L.push({ slot: c2, f: (x, y, z) => isArm(x, y, z) < 0 ? -1 : cuff(x, y, z) * 20 });
    L.push({ slot: c2, f: (x, y, z) => isArm(x, y, z) >= 0 ? -1 : (hemY + band - y) * 20 });
    if (spec.neck === 'crew' || spec.neck === 'scoop') L.push({ slot: c2, f: (x, y, z) => isArm(x, y, z) >= 0 ? -1 : (neckCut(x, y, z) + .02) * 20 });
    if (spec.edge && open) L.push({ slot: c2, f: (x, y, z) => z < 0 ? -1 : (L.w(y) + .026 - abs(x)) * 20 });
    if (spec.seams) L.push({ slot: c2, f: (x, y, z) => isArm(x, y, z) >= 0 ? -1 : (.0035 - abs(y - neckY + .15 * tl)) * 20 });
    if (c3 && spec.hem < -.08) L.push({ slot: c3, f: (x, y, z, a, b, c) => y < hipY - .02 && x * a + z * c < -.02 ? 1 : -1 });
    const parts = [], fz = (x, y) => rayIn(f, [x, y, .9], [0, 0, -1])[2], add1 = (name, sdf, slot, cell = .012, more = {}) => parts.push({ name, sdf, slot, cell, bone: 'chest', thin: .3, ...more });
    // necklines
    const rx = .118 + o * .55, rz = .108 + o * .5, tilt = [.2, 0, 0], opened = spec.gap && open, front2 = g => opened ? sub(g, (x, y, z) => max(abs(x) - L.w(neckY - .03) * .9, -z), .006) : g;
    if (spec.neck === 'turtle') add1('Collar', xf(ring(0, 0, 0, .092, .09, .026, .05), [0, neckY + .005, .002], [.08, 0, 0]), c1);
    if (spec.neck === 'rib') add1('Collar', front2(xf(ring(0, 0, 0, rx - .02, rz - .012, .02, .026), [0, neckY - .012, .004], tilt)), c2);
    if (spec.neck === 'puff') add1('Collar', front2(xf(U(.01, ring(0, -.018, 0, rx, rz, .026), ring(0, .02, 0, rx - .004, rz - .004, .024)), [0, neckY - .002, .004], tilt)), c1);
    if (spec.neck === 'collar' || spec.neck === 'lapel') { const la = spec.neck === 'lapel', g = xf(bell(.03, -.03, rx - .034, rz - .028, rx + .012, rz + .012, { th: .02 }), [0, neckY - .002, .004], [.22, 0, 0]); add1('Collar', sub(g, (x, y, z) => max(abs(x) - (la ? .03 : .012) - max(0, neckY - .0 - y) * .9, -z), .004), la ? c2 : c2 === 'top2' ? c1 : c2, .0105); if (la) add1('Lapels', mir(plateOn(f, poly([[L.w(neckY - .1) + .004, neckY - .05], [L.w(neckY - .1) + .058, neckY - .085], [L.w(neckY - .1) + .046, neckY - .11], [L.w(neckY - .1) + .056, neckY - .125], [L.w(neckY - .22) + .004, neckY - .24 * tl]]), [0, neckY - .26 * tl, .22, neckY - .04], .012)), c2, .0105); }
    if (spec.neck === 'hood') { const h = sub(U(.03, ell(0, neckY - .02, -.12, .175, .1, .125), front2(xf(ring(0, 0, 0, rx - .004, rz - .004, .027), [0, neckY - .014, .002], tilt))), ell(0, neckY + .055, -.1, .13, .1, .1), .015); add1('Hood', h, c1, .013, { layers: [{ slot: c3 || c2, f: (x, y, z) => (.012 - ell(0, neckY + .055, -.1, .13, .1, .1)(x, y, z)) * 20 }] }); if (!spec.gap) for (const s of [1, -1]) { const x = s * .036, z = q => rayIn(f, [x, q, .9], [0, 0, -1])[2]; add1('Drawstring', tube([neckY - .05, neckY - .1, neckY - .15].map(y => [x, y, z(y) + .006]), [.0065, .0065, .01]), c2, .0065); } }
    if (spec.pocket) add1('Front pocket', plateOn(f, poly([[-.1, hipY + .005], [.1, hipY + .005], [.1, hipY + .05], [.062, hipY + .115], [-.062, hipY + .115], [-.1, hipY + .05]]), [-.11, hipY - .005, .11, hipY + .12], .012), c1, .012, { bone: 'spine' });
    if (spec.pockets) add1('Pockets', mir(plateOn(f, poly([[.1, hipY - .1], [.17, hipY - .1], [.17, hipY - .02], [.1, hipY - .02]]), [.09, hipY - .11, .18, hipY - .01], .009)), c1, .011, { bone: 'hips' });
    if (spec.buttons) { const n = 4, bx = spec.gap ? L.w(neckY - .2) + .018 : 0; add1('Buttons', U(0, ...Array.from({ length: n }, (_, i) => { const y = neckY - .09 - i * (neckY - .1 - max(bodyHem, hipY)) / n; const x = spec.gap && open ? L.w(y) + .018 : bx * 0; return ell(x, y, fz(x, y), .0115, .0115, .007); })), c2, .0055, { bone: 'auto' }); }
    if (spec.belt) { const y = hipY + torL * .22; add1('Coat belt', cut(off(f, .009), (x, q) => abs(q - y) - .02), c2, .012, { bone: 'auto' }); }
    if (!spec.gap && S.print !== 'none' && c1 === 'top1') {
      const y0 = neckY - (spec.skirt ? .2 : .19) * tl - (spec.hem > .1 ? -.03 : 0), q = .096 * (.7 + .3 * S.chest) * (spec.hem > .1 ? .75 : 1), m = MOTIF[S.print];
      if (m) L.push({ slot: 'print', on: [c1], f: (x, y, z, a, b, c) => z < .02 || isArm(x, y, z) >= 0 ? -1 : m(x / q, (y - y0) / q) });
      if (S.print === 'stripes') L.push({ slot: 'print', on: [c1], f: (x, y, z) => sin((y - hipY) * 92) - .1 });
      if (S.print === 'band') L.push({ slot: 'print', on: [c1], f: (x, y, z) => isArm(x, y, z) >= 0 ? -1 : (.032 - abs(y - y0 - .02)) * 20 });
    }
    return { sdf: f, L, parts };
  };

  const top = TOPS[S.top], outer = OUTERS[S.outer]; let T, Q, P, F;
  if (top) T = garment(top, 'top1', 'top2');
  if (outer) Q = garment(outer, 'out1', 'out2', 'out3', S.openCoat);
  if (['poncho', 'cape', 'cloak'].includes(S.outer)) {
    const k = S.outer, a = cw + aR[0] + (k === 'poncho' ? .06 : .045), b = cd + .06, y0 = neckY - .015, y1 = k === 'poncho' ? hipY + .05 : max(.06, k === 'cloak' ? .1 : hipY - legL * .55);
    const spread = k === 'poncho' ? .2 : .07, G = bell(y0, y1, .1, .09, a + spread, b + spread * .9, { n: k === 'poncho' ? 7 : 11, amp: .035, th: .036, ease: .34 });
    const f = k === 'poncho' ? G : sub(G, (x, y, z) => max(abs(x) - .03 - max(0, y0 - y) * .5, -z - .01), .01);
    Q = { sdf: f, solid: cut(off(G, 0), () => -1), L: [{ slot: 'out3', f: (x, y, z, i, j, l) => y < neckY - .05 && x * i / a + z * l / b < -.02 ? 1 : -1 }], parts: [] };
    Q.L.push({ slot: 'out2', f: (x, y, z) => (y1 + (k === 'poncho' ? .03 : .02) - y) * 20 }); if (k === 'poncho') Q.L.push({ slot: 'out2', on: ['out1'], f: (x, y) => (.012 - abs(y - y1 - .075 - .018 * abs(((x * 14 % 2) + 2) % 2 - 1))) * 20 });
    if (k === 'cloak') { const dish = ell(0, neckY + .055, -.11, .14, .1, .11); Q.parts.push({ name: 'Hood', sdf: sub(U(.03, ell(0, neckY - .02, -.13, .19, .11, .14), xf(ring(0, 0, 0, .125, .12, .026), [0, neckY - .012, .002], [.2, 0, 0])), dish, .015), slot: 'out1', cell: .013, bone: 'chest', layers: [{ slot: 'out3', f: (x, y, z) => (.012 - dish(x, y, z)) * 20 }] }); }
    if (k === 'cape') Q.parts.push({ name: 'Cape collar', sdf: xf(ring(0, 0, 0, .112, .108, .024), [0, neckY - .012, .002], [.2, 0, 0]), slot: 'out2', cell: .012, bone: 'chest' });
    if (k !== 'poncho') Q.parts.push({ name: 'Clasp', sdf: ell(0, neckY - .038, .125 + .0, .021, .021, .012), slot: 'metal', cell: .007, bone: 'chest' });
  }
  // bottoms
  const b = S.bottom; if (b !== 'none') {
    const L = [], wy = hipY + .075 * tl, parts = [], waist = (h, o) => cut(off(torso, o), (x, y) => max(y - wy, hipY - .13 - y)), legs = (end, o, fl) => B.legs.map(l => trouser(l, lR, end, o, fl)), O = .016;
    let f, ends = [], band = .026, wb = ['trunks', 'joggers', 'leggings', 'shorts', 'pants', 'flares'].includes(b);
    const spec = { shorts: [.42, O + .006, .02], trunks: [.3, O + .006, .022], pants: [.94, O + .004, .008], joggers: [.88, O + .012, 0], leggings: [.95, O - .006, 0], flares: [.95, O - .005, .026], overalls: [.92, O + .008, .012] }[b];
    if (spec) { ends = legs(...spec); f = U(.028, waist(0, b === 'leggings' ? .011 : O + .002), U(.006, ...ends.map(e => e.sdf))); L.push({ slot: 'bot2', f: (x, y, z) => { let r = -1; for (const e of ends) { const q = [x - e.p[0], y - e.p[1], z - e.p[2]]; if (Math.hypot(...q) < .2 && x * e.p[0] > 0) r = max(r, q[0] * e.d[0] + q[1] * e.d[1] + q[2] * e.d[2] + (b === 'joggers' ? .035 : b === 'pants' || b === 'overalls' ? .03 : b === 'leggings' ? -1 : .014)); } return r * 20; } }); }
    if (b === 'trunks' || b === 'joggers') L.push({ slot: 'bot2', f: (x, y, z) => y > wy - .02 ? -1 : min(.012 - abs(z), abs(x) - .1) * 20 });
    const a = pw + O, d = pd + O, sk = { skirt: [.42, .075, 0, 0], pleats: [.4, .1, 18, .045], maxi: [.88, .11, 7, .035], tutu: [.24, .19, 24, .1] }[b];
    if (sk) { const y1 = hipY - legL * sk[0]; f = U(.02, waist(0, O), bell(hipY + .045, y1, a - .004, d - .002, a + sk[1], d + sk[1] * .9, { n: sk[2], amp: sk[3], th: .036, ease: b === 'tutu' ? .5 : .75 })); if (b === 'tutu') f = U(.01, f, bell(hipY + .02, y1 + .05, a - .004, d - .002, a + sk[1] * .9, d + sk[1] * .85, { n: 21, amp: .09, th: .036, ease: .45 })); L.push({ slot: 'bot2', f: (x, y) => (y1 + (b === 'tutu' ? .02 : .016) - y) * 20 }); if (b === 'pleats') L.push({ slot: 'bot2', on: ['bot1'], f: (x, y) => (.005 - abs(y - y1 - .045)) * 20 }); wb = true; }
    if (b === 'overalls') { const bib = off(torso, (T ? top.o : .012) + .015), sx = .062, bibs = U(.01, cut(bib, (x, y, z) => max(abs(x) - .092, y - neckY + .13 * tl, hipY - y, -z)), cut(bib, (x, y, z) => max(abs(abs(x) - sx - max(0, .02 - z) * .1) - .017, neckY - .32 * tl - y, y - neckY + .005))); parts.push({ name: 'Bib', sdf: bibs, slot: 'bot1', cell: .013, bone: 'auto', tuck: Q?.sdf, thin: .3 }); const zz = y => rayIn(bibs, [sx, y, .9], [0, 0, -1])[2], y = neckY - .155 * tl; parts.push({ name: 'Buckles', sdf: mir(ell(sx, y, zz(y), .015, .015, .008)), slot: 'metal', cell: .006, bone: 'chest' }, { name: 'Bib pocket', sdf: plateOn(bibs, poly([[-.045, y - .085], [.045, y - .085], [.045, y - .025], [-.045, y - .025]]), [-.05, y - .09, .05, y - .02], .008), slot: 'bot2', cell: .01, bone: 'chest' }); }
    if (wb) L.push({ slot: 'bot2', f: (x, y) => (y - wy + band) * 20 });
    P = { sdf: f, L, parts };
  }
  // footwear
  const s = S.shoes; if (s !== 'none') {
    const L = [], G = B.legs[0].foot.g; let f, sole, tall = { sneakers: 0, boots: .62, wellies: .55, socks: .66, warmers: 0 }[s];
    const o = { sneakers: .016, boots: .018, wellies: .02, socks: .008 }[s], digi = B.legs[0].digi, sh = (e, o) => B.legs.map(l => { const top = l.J[digi ? 1 : 0], bot = l.end, p = digi ? add(l.J[0], add(l.J[1], l.J[0], -1), .55) : add(l.hip, add(l.J[1], l.hip, -1), e), y = p[1]; return cut(U(.02, ...l.shank.slice(1).map(c => off(c, o))), (x, q) => q - y); });
    if (s === 'warmers') { f = U(0, ...B.legs.map(l => { const y0 = l.foot.g + l.foot.q * 1.7, y1 = y0 + legL * .36, c = U(.02, ...l.shank.slice(1).map(c => off(c, .024))); return cut((() => { const g = (x, y, z) => c(x, y, z) - .009 * abs(sin(y * 90)); g.b = c.b; return g; })(), (x, y) => max(y - y1, y0 - y)); })); }
    else {
      const feet = B.legs.map(l => { const t = l.foot; return cut(U(.03, ell(t.x, t.g + t.q * .85, t.z + .06 * t.f, .087 * t.f, t.q * 1.02, .14 * t.f), ell(t.x, t.g + t.q * .9, t.z - .02, .062 * t.f, t.q, .06 * t.f)), (x, y) => t.g - y - .002); }).map((g, i) => off(s === 'socks' ? B.legs[i].paw : g, o)).map((g, i) => cut(g, (x, y) => B.legs[i].foot.g - .001 - y));
      f = U(.025, ...(tall ? sh(tall, o) : B.legs.map(l => { const t = l.foot; return cyl(l.end[0], t.g + t.q, l.end[2], t.g + t.q * 1.9 + .012, lR[2] + .02, lR[2] + .022); })), ...feet);
      if (s === 'boots' || s === 'sneakers' || s === 'wellies') L.push({ slot: 'shoe2', f: (x, y, z) => ((x > 0 ? B.legs[0] : B.legs[1]).foot.g + (s === 'boots' ? .022 : .025) - y) * 20 });
      if (s === 'sneakers') { L.push({ slot: 'shoe2', f: (x, y, z) => { const t = (x > 0 ? B.legs[0] : B.legs[1]).foot; return min(z - t.z - .125 * t.f, 9) * 20; } }); W.parts.push({ name: 'Laces', sdf: U(0, ...B.legs.flatMap(l => [0, 1, 2].map(i => { const t = l.foot, z = t.z + (.045 + i * .026) * t.f, y = x => rayIn(f, [x, t.g + .4, z], [0, -1, 0])[1]; return tube([-.032, 0, .032].map(d => [t.x + d * t.f, y(t.x + d * t.f) + .001, z]), .0055); }))), slot: 'shoe2', cell: .0055, bone: 'auto', thin: .3 }); }
      if (s === 'socks') L.push({ slot: 'shoe2', f: (x, y, z) => sin(y * 105) - (y > G + .16 ? .1 : 3) });
    }
    if (s === 'boots') { const l = B.legs[0]; }
    F = { sdf: f, L };
  }
  const all = [F && F.sdf, P && P.sdf, T && T.sdf, Q && Q.sdf].filter(Boolean), over = (...g) => { g = g.filter(Boolean).map(v => v.sdf); return g.length ? U(0, ...g) : null; };
  const give = (g, name, slot, tuck) => { if (!g) return; W.parts.push({ name, sdf: g.sdf, slot, layers: g.L, cell: C, bone: 'auto', tuck, big: 1, thin: .3 }, ...(g.parts || [])); };
  give(F, 'Footwear', 'shoe1', over(P)); give(P, 'Bottoms', 'bot1', over(T, Q)); give(T, 'Top', 'top1', over(Q)); give(Q, 'Outerwear', 'out1');
  W.top = T; W.bottom = P; W.outer = Q; W.shoes = F; W.cover = all.length ? U(0, ...all) : null; W.o = Q ? (outer?.o ?? .03) : T ? top.o : 0;
  const tors = U(0, torso, T?.sdf, Q?.sdf, P?.sdf); W.front = (x, y) => rayIn(tors, [x, y, .95], [0, 0, -1])[2]; W.back = (x, y) => rayIn(tors, [x, y, -.95], [0, 0, 1])[2]; W.skin = tors;
  return W;
}
// a flat patch that follows the surface below it
function plateOn(f, p2, b, h) { const g = (x, y, z) => max(p2(x, y), abs(f(x, y, z)) - h, -z); g.b = [b[0], b[1], 0, b[2], b[3], .5]; const z = rayIn(f, [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, .9], [0, 0, -1])[2]; g.b[2] = max(0, z - .1); g.b[5] = z + .07; return g; }

// ---------------------------------------------------------------- headgear (head units)
export function headwear(S) {
  const k = S.hat, parts = [], up = (sdf, name, slot, cell = .032, more = {}) => parts.push({ name, sdf, slot, cell, thin: .3, ...more }), sk = o => ell(0, .06, -.01, .98 + o, .92 + o, .88 + o), hairy = S.hair !== 'none' && !['tuft', 'fringe'].includes(S.hair) ? .06 : 0, h = .1 + hairy;
  const T = (f, r = [-.1, 0, .06], p = [0, 0, 0]) => xf(f, p, r), band = (y, H, o, t = 0) => trim(sk(o), (x, q, z) => abs(q - y - z * t) - H, .09), dome = (y, o, t = 0) => cut(sk(o), (x, q, z) => y + z * t - q);
  let hides = true, hideBrow = false, cover = null;
  if (k === 'beanie') { const f = dome(.5, h + .05, .16); up(f, 'Beanie', 'hat1', .04, { layers: [{ slot: 'hat1', f: () => -1 }] }); up(band(.5, .13, h + .1, .16), 'Beanie cuff', 'hat2', .036); up(ell(0, 1.26 + hairy, -.02, .2, .19, .2), 'Pom-pom', 'hat3', .034); cover = f; }
  if (k === 'cap' || k === 'backcap') { const f = dome(.52, h + .05, k === 'cap' ? .06 : .0), r = k === 'backcap' ? PI : 0; up(f, 'Cap', 'hat1', .04, { layers: [{ slot: 'hat2', f: (x, y, z) => k === 'cap' ? MOTIF.paw(x / .24, (y - .86) / .24) * (z > .2 ? 1 : -1) : -1 }] }); up(xf(cut(shell(ell(0, -.1, .5, .74, .24, .92), .034), (x, y, z) => max(.62 - z - .12 * x * x, -.075 - y + 0 * x)), [0, .52, .02], [k === 'cap' ? .12 : -.05, r, 0]), 'Peak', 'hat2', .026); up(ell(0, 1.12 + hairy, 0, .07, .05, .07), 'Cap button', 'hat2', .02); cover = f; }
  if (k === 'tophat') { const p = [.08, .93 + hairy, .02], r = [-.1, 0, -.12]; up(xf(U(.03, cyl(0, 0, 0, 1.0, .5, .56, .04), cyl(0, -.03, 0, .04, .86, .86, .03)), p, r), 'Top hat', 'hat1', .034, { layers: [{ slot: 'hat2', f: (x, y, z) => { const q = y - .93 - hairy - .0 + z * .1 + x * .12; return (Math.hypot(x, z) < .68 ? .1 : -.1) * 0 + min(.12 - abs(q - .17), .68 - Math.hypot(x, z)) * 9; } }] }); }
  if (k === 'witch') { const y = .84 + hairy; const c = tube(smooth([[0, y - .1, 0], [0, y + .55, -.04], [.05, y + 1.05, -.18], [.22, y + 1.32, -.42], [.42, y + 1.24, -.5]], 10), [.66, .56, .47, .39, .31, .24, .18, .13, .09, .055, .025]); up(U(.06, cut(c, (x, q) => y - .06 - q), xf(cyl(0, -.025, 0, .035, 1.22, 1.2, .025), [0, y, 0], [-.06, 0, .05])), 'Witch hat', 'hat1', .036, { layers: [{ slot: 'hat2', f: (x, q, z) => min(.1 - abs(q - y - .17), .72 - Math.hypot(x, z)) * 9 }] }); up(xf(sub(box(0, 0, 0, .13, .12, .03, .02), box(0, 0, 0, .075, .065, .1, .01)), [0, y + .17, .64], [-.12, 0, 0]), 'Buckle', 'metal', .018); }
  if (k === 'crown' || k === 'tiara') { hides = false; const t = k === 'tiara', y = t ? .8 : .86, R = t ? .82 : .56, H = t ? .3 : .42; const f = (x, q, z) => { const a = Math.atan2(x, z), r = Math.hypot(x, z), e = t ? H * max(.16, cos(a * 1.1)) * (.62 + .38 * cos(a * 12)) : H * (.62 + .38 * cos(a * 7)); return max(abs(r - R - (q - y) * .12) - .035, y - .08 - q, q - y - e) * .7; }; f.b = [-.95, y - .1, t ? -.1 : -.95, .95, y + H + .05, .95]; const p = [0, hairy + .02, t ? -.05 : 0], r = t ? [-.1, 0, 0] : [-.08, 0, .1]; up(xf(f, p, r), t ? 'Tiara' : 'Crown', 'metal', .022); const n = t ? [0] : [0, 1, 2, 3, 4, 5, 6].map(i => i * 2 * PI / 7); up(xf(U(0, ...n.map(a => ell(sin(a) * (R + .045), y + .07, cos(a) * (R + .045), .062, .075, .04))), p, r), 'Jewels', 'hat3', .017); }
  if (k === 'flowers') { hides = false; const N = 9, fl = [[], []], cen = [], y = .66; for (let i = 0; i < N; i++) { const a = i / N * 2 * PI + .0, o = 1.0 + hairy - .16, p = [sin(a) * o, y + .09 * cos(a * 3) + .03, cos(a) * o * .9], r = i % 2 ? .14 : .18; for (let j = 0; j < 5; j++) { const b = j / 5 * 2 * PI, t = [cos(a), 0, -sin(a)]; fl[i % 2].push(ell(p[0] + t[0] * cos(b) * r, p[1] + sin(b) * r, p[2] + t[2] * cos(b) * r, r * .72, r * .72, r * .72)); } cen.push(ell(p[0] * 1.09, p[1], p[2] * 1.09, .08)); } up(ring(0, y, 0, .86 + hairy, .78 + hairy, .055), 'Garland', 'hat1', .026); up(U(.01, ...fl[0]), 'Flowers', 'hat3', .026); up(U(.01, ...fl[1]), 'Small flowers', 'hat2', .026); up(U(0, ...cen), 'Flower centres', 'metal', .018); }
  if (k === 'headphones') { hides = false; const o = hairy; const b = (x, y, z) => { const r = Math.hypot(x / (1.06 + o), (y - .06) / (1.06 + o)); return max(sqrt(((r - 1) * 1.0) ** 2 + (z * .55) ** 2) - .06, -y + .06); }; b.b = [-1.2 - o, .0, -.15, 1.2 + o, 1.25 + o, .15]; up(b, 'Headband', 'hat1', .026); const c = xf(cyl(0, -.12, 0, .12, .34, .3, .06), [1.05 + o * .6, -.02, 0], [0, 0, -PI / 2]); up(mir(c), 'Ear cups', 'hat1', .028, { layers: [{ slot: 'hat2', f: (x, y, z) => (abs(x) - 1.13 - o * .6) * 20 * (Math.hypot(y + .02, z) < .23 ? 1 : -1) }] }); up(mir(xf(ring(0, 0, 0, .23, .23, .09), [.95 + o * .6, -.02, 0], [0, 0, PI / 2])), 'Ear cushions', 'hat3', .03); }
  if (k === 'goggles') { hides = false; const o = .05 + hairy; up(band(.58, .085, o, .18), 'Goggle strap', 'hat1', .026); const M = [.3, .72, .86 + o * .6], r = [-.62, .22, 0]; up(U(.03, mir(xf(ring(0, 0, 0, .22, .22, .06), M, [r[0] + PI / 2, 0, -r[1]])), ell(0, .75, .92 + o * .6, .12, .05, .05)), 'Goggle frame', 'hat2', .022); up(mir(xf(ell(0, 0, 0, .21, .21, .07), M, r)), 'Goggle lenses', 'lens', .022); }
  if (k === 'party') { const p = [.2, .9 + hairy, .12], r = [.05, 0, -.24], f = cut(cone([0, -.1, 0], [0, 1.0, 0], .44, .02), (x, y) => -y); const I = inv(mat(p, r)); up(xf(f, p, r), 'Party hat', 'hat1', .03, { layers: [{ slot: 'hat2', f: (x, y, z) => { const q = I(x, y, z); return sin(q[1] * 17 + Math.atan2(q[0], q[2])) - .15; } }] }); up(xf(U(.02, ...Array.from({ length: 8 }, (_, i) => cone([0, 0, 0], [sin(i * .8) * .16, .1 * cos(i * 2.1) + .06, cos(i * .8) * .16], .05, .03))), [p[0] + .24, p[1] + .98, p[2] + .06]), 'Pom-pom', 'hat3', .022); }
  if (k === 'cowboy') { const y = .8 + hairy, br = (x, q, z) => { const r = sqrt((x / 1.32) ** 2 + (z / 1.12) ** 2), Y = q - .3 * max(0, abs(x) - .5) ** 1.4 * 1.5 + .06 * z * z; return max((r - 1) * 1.05, abs(Y) - .032) * .75; }; br.b = [-1.35, -.12, -1.15, 1.35, .6, 1.15]; const crown = sub(cyl(0, -.05, 0, .72, .66, .5, .16), ell(0, .86, 0, .13, .24, .5), .1), pinch = mir(ell(.5, .62, .42, .2, .24, .2)); up(xf(U(.05, sub(crown, pinch, .1), br), [0, y, 0], [-.1, 0, 0]), 'Cowboy hat', 'hat1', .036, { layers: [{ slot: 'hat2', f: (x, q, z) => min(.07 - abs(q - y - .13 + z * -.1 * -1), .74 - Math.hypot(x, z)) * 9 }] }); }
  if (k === 'beret') { const p = [.14, .9 + hairy, -.04], r = [-.12, 0, -.24]; up(xf(U(.08, ell(0, .08, 0, .92, .24, .88), cyl(0, -.16, 0, .04, .68, .72, .04)), p, r), 'Beret', 'hat1', .036); up(cone([p[0] + .08, p[1] + .28, p[2]], [p[0] + .12, p[1] + .46, p[2]], .04, .03), 'Beret stalk', 'hat1', .02); }
  if (k === 'santa') { const y = .6; const f = U(.05, dome(y, h + .05), tube(smooth([[0, 1.0, 0], [.1, 1.42 + hairy, -.1], [.5, 1.6 + hairy, -.25], [.95, 1.3, -.3], [1.12, .92, -.28]], 9), [.62, .54, .45, .36, .3, .24, .18, .13, .09, .06])); up(f, 'Santa hat', 'hat3', .038); up(ring(0, y, 0, .97 + hairy, .88 + hairy, .15), 'Fluffy brim', 'hat2', .036, { fur: .7 }); up(ell(1.14, .82, -.28, .19), 'Pom-pom', 'hat2', .034, { fur: .7 }); cover = f; }
  if (k === 'chef') { const y = .72 + hairy; up(U(.05, cyl(0, y, 0, y + .5, .68, .66, .04), ...Array.from({ length: 8 }, (_, i) => ell(sin(i * PI / 4) * .46, y + .72, cos(i * PI / 4) * .46, .36, .3, .36)), ell(0, y + .82, 0, .5, .32, .5)), 'Chef hat', 'hat2', .038, { layers: [{ slot: 'hat1', f: (x, q) => (y + .11 - q) * 9 }] }); }
  if (k === 'viking') { const f = dome(.5, h + .06, .05); up(f, 'Helmet', 'metal', .038); up(U(.02, band(.52, .08, h + .11, .05), cut(sk(h + .1), (x, y, z) => max(abs(x) - .09, .5 - y))), 'Helmet bands', 'hat1', .028); up(mir(tube(smooth([[.86, .82, 0], [1.3, .95, 0], [1.58, 1.3, .05], [1.5, 1.72, .14]], 8), [.2, .19, .17, .145, .12, .09, .06, .035, .012])), 'Helmet horns', 'hat2', .03); cover = f; }
  if (k === 'propeller') { const f = dome(.54, h + .05, .05); up(f, 'Propeller cap', 'hat1', .038, { layers: [{ slot: 'hat3', f: (x, y, z) => sin(Math.atan2(x, z) * 3) }] }); up(U(.03, cone([0, 1.1 + hairy, 0], [0, 1.36 + hairy, 0], .03, .03), ...[0, PI].map(a => xf(ell(.32, 0, 0, .32, .1, .024), [0, 1.36 + hairy, 0], [.5, a, 0]))), 'Propeller', 'hat2', .02); up(xf(cut(shell(ell(0, -.1, .5, .74, .24, .92), .034), (x, y, z) => max(.62 - z - .12 * x * x, -.075 - y + 0 * x)), [0, .54, .02], [.1, 0, 0]), 'Peak', 'hat2', .026); cover = f; }
  if (k === 'ushanka') { const f = dome(.5, h + .07); up(f, 'Ushanka', 'hat1', .04); up(U(.06, cut(sub(sk(h + .2), sk(h + .02)), (x, y, z) => max(abs(y - .72) - .25, .2 - z)), mir(xf(ell(0, 0, 0, .13, .5, .3), [1.08, .02, -.05], [0, 0, .1]))), 'Fur flaps', 'hat2', .038, { fur: .8 }); up(xf(plate(poly(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? .055 : .13, a = i * PI / 5; return [sin(a) * r, cos(a) * r]; })), [-.13, -.13, .13, .13], .03), [0, .78, 1.0 + h * .9], [-.5, 0, 0]), 'Hat pin', 'metal', .018); cover = f; }
  if (k === 'bandana') { const f = cut(sk(h - .02), (x, y, z) => .42 + z * .22 - y); up(f, 'Bandana', 'hat1', .038, { layers: [{ slot: 'hat2', f: (x, y, z) => { const a = Math.atan2(x, z) * 7, b = (y - .1) * 6; return .1 - ((a % 1.6 + 1.6) % 1.6 - .8) ** 2 - ((b % 1.6 + 1.6) % 1.6 - .8) ** 2; } }] }); up(U(.03, ell(0, .3, -1.0 - h, .12, .1, .1), ...[-1, 1].map(s => xf(cone([0, 0, 0], [s * .24, -.42, -.06], .1, .05), [0, .3, -1.02 - h], [0, 0, 0], [1, 1, .6]))), 'Bandana knot', 'hat1', .03); cover = f; }
  if (k === 'sweatband') { hides = false; up(band(.55, .12, .06 + hairy, .14), 'Sweatband', 'hat1', .03, { layers: [{ slot: 'hat2', f: (x, y, z) => (.04 - abs(y - .55 - z * .14)) * 20 }] }); }
  if (k === 'bow') { hides = false; up(xf(U(.04, mir(xf(ell(.3, 0, 0, .3, .22, .12), [0, 0, 0], [0, 0, .12])), ell(0, 0, .03, .11, .12, .13)), [.36, 1.02 + hairy, .22], [-.35, 0, -.3], 1.1), 'Bow', 'hat1', .03, { layers: [{ slot: 'hat2', f: (x, y, z) => (.13 - Math.hypot(x - .36, y - 1.04 - hairy, z - .27)) * 9 }] }); }
  if (k === 'halo') { hides = false; up(xf(ring(0, 0, 0, .55, .55, .065), [0, 1.62 + hairy, -.05], [-.18, 0, 0]), 'Halo', 'glow', .026); }
  if (k === 'bubble') { hides = false; const e = Math.max(1.75, 1.1 + S.muzzleLen * .75); up(sub(ell(0, .2, .22, e, e, e), ell(0, .2, .22, e - .13, e - .13, e - .13)), 'Helmet glass', 'glass', .08, { bubble: 1 }); up(ring(0, -1.22, .1, 1.0, .95, .14), 'Helmet ring', 'hat2', .05); }
  if (['cap', 'backcap', 'beanie', 'santa', 'viking', 'propeller', 'ushanka', 'bandana'].includes(k) && !cover) cover = dome(.52, h);
  const lid = S.eyeMark === 'patches' || S.eyeMark === 'bandit' ? 'accent' : S.face === 'mask' || S.face === 'full' ? 'second' : 'base';
  return { cover, hidesHair: hides && k !== 'none', hideBrow, lid, parts, late: ctx => eyewear(S, ctx) };
}
function eyewear(S, { eyes, core, ea, eb }) {
  const k = S.eyewear, out = []; const up = (sdf, name, slot, cell = .02, more = {}) => out.push({ name, sdf, slot, cell, thin: .3, ...more });
  const xs = x => rayIn(core, [3, eyes[0].p[1] + .04, x], [-1, 0, 0])[0];
  if (k !== 'none') {
    const [A, B] = eyes, ex = abs(A.p[0]), ey = A.p[1], ez = A.p[2] + .16, w = max(.24, min(.36, max(ea * 1.1, eb * .97))), tilt = .16, r = [0, tilt, 0], P = [ex, ey, ez];
    const rim = { round: (x, y) => Math.hypot(x, y) - w * 1.08, square: (x, y) => { const a = abs(x) - w * 1.12 + .08, b = abs(y) - w * .95 + .08; return Math.hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - .08; }, shades: (x, y) => { const a = abs(x) - w * 1.16 + .1, b = abs(y + .01) - w * .95 + .1 + max(0, -x) * .08; return Math.hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - .1; }, star: (x, y) => -star(x / (w * 1.75), y / (w * 1.75)) * w * .9 }[k];
    const arms = () => mir(tube([[ex + w * .95, ey + .06, ez - .07], [xs(.45) + .07, ey + .08, .45], [xs(-.05) + .05, ey + .1, -.05]], .026));
    if (rim) {
      const dark = k === 'shades' || k === 'star', b2 = [-w * 1.75, -w * 1.75, w * 1.75, w * 1.75], fr = plate((x, y) => abs(rim(x, y)) - .03, b2, .03);
      up(U(.02, mir(xf(fr, P, r)), tube([[-ex + w * .95, ey + .05, ez + .02], [0, ey + .1, ez + .05], [ex - w * .95, ey + .05, ez + .02]], .026), arms()), 'Glasses', 'eyewear', .019);
      up(mir(xf(plate(rim, b2, .016), P, r)), dark ? 'Dark lenses' : 'Lenses', dark ? 'lens2' : 'lens', .019);
    }
    if (k === 'monocle') { const p = [B.p[0], ey, ez]; up(xf(ring(0, 0, 0, w * 1.05, w * 1.05, .032), p, [PI / 2, 0, tilt]), 'Monocle', 'metal', .018); up(xf(ell(0, 0, 0, w, w, .018), p, [0, -tilt, 0]), 'Monocle lens', 'lens', .018); up(tube(smooth([[p[0] - w, ey, ez], [p[0] - w - .06, ey - .4, ez - .12], [p[0] - w + .02, ey - .72, ez - .3]], 8), .013), 'Monocle chain', 'metal', .012); }
    if (k === 'eyepatch') { up(xf(plate((x, y) => max(Math.hypot(x / 1.02, y / 1.1) - w * 1.12, y - w * .62), [-w * 1.3, -w * 1.4, w * 1.3, w], .04), [B.p[0], ey, B.p[2] + .1], [-.05, -.3, 0]), 'Eye patch', 'eyewear', .022); const sk = ell(0, .06, -.01, 1.012, .952, .912); up(cut(U(.05, sk, cut(off(core, .012), (x, y, z) => .1 - y)), (x, y, z) => abs(y - .33 - x * .26) - .028), 'Patch strap', 'eyewear', .026); }
    if (k === 'visor') { const f = (x, y, z) => max(sqrt((x / 1.13) ** 2 + (z / (ez + .12)) ** 2) - 1, .93 - sqrt((x / 1.13) ** 2 + (z / (ez + .12)) ** 2), abs(y - ey) - w * (1.05 - .22 * abs(x)), -.1 - z) * .8; f.b = [-1.2, ey - w, -.1, 1.2, ey + w, ez + .2]; up(f, 'Visor', 'lens2', .028, { layers: [{ slot: 'eyewear', f: (x, y) => (abs(y - ey) - w * (.86 - .22 * abs(x))) * 20 }] }); }
  }
  const E = S.extras; // small things worn on the head
  if (E.includes('clip')) { const p = rayIn(core, [-.62, .62, 3], [0, 0, -1]); up(xf(plate((x, y) => -star(x / .24, y / .24) * .15, [-.26, -.26, .26, .26], .045), add(p, [-.02, .03, .07]), [-.35, -.45, .2]), 'Star clip', 'acc2', .018); }
  if (E.includes('flower')) { const p = [.74, .6, .42]; up(xf(U(.02, ...[0, 1, 2, 3, 4].map(i => ell(cos(i * 1.2566) * .13, sin(i * 1.2566) * .13, 0, .105, .105, .05))), p, [-.2, .6, 0]), 'Ear flower', 'acc2', .02); up(ell(p[0] + .03, p[1] + .01, p[2] + .05, .06), 'Flower centre', 'metal', .016); }
  if (E.includes('earring')) { const T = { round: [.98, .7], rabbit: [.5, 1.05], lop: [.95, -.05], floppy: [1.18, -.12], leaf: [1.28, .28], mouse: [1.42, .62], bat: [.9, .92], none: [1.0, -.2], frill: [1.4, .3], gills: [1.0, -.25] }[S.ears] || [.92, .92], s = S.earSize, p = [(T[0] - .5) * (.5 + s * .5) + .5, (T[1] - .6) * (.5 + s * .5) + .6, .02]; up(mir(xf(ring(0, 0, 0, .1, .1, .024), p, [PI / 2, 0, 1.1])), 'Ear hoops', 'metal', .014, {}); }
  return out;
}

// ---------------------------------------------------------------- neckwear, belts, bags, things in hand
export function trinkets(S, R, B, W) {
  const { hipY, neckY, torL, cw, cd, pw, pd } = R, out = [], o = W.o, up = (name, sdf, slot, cell = .011, bone = 'chest', more = {}) => out.push({ name, sdf, slot, cell, bone, thin: .3, ...more }), E = S.extras, big = S.back === 'ruff' ? .03 : 0;
  const ny = neckY + .004, gx = rayIn(W.skin, [1, ny, 0], [-1, 0, 0])[0], gz = rayIn(W.skin, [0, ny - .008, 1], [0, 0, -1])[2], nr = max(.092 + o * .7, min(gx, .15)) + .007 + big, nz = max(.088 + o * .66, min(gz, .14)) + .007 + big, at = (sdf) => xf(sdf, [0, ny, .002], [.1, 0, 0]), fz = nz + .008, fy = ny - .016;
  const n = S.neckwear, z = y => W.front(0, y), hang = (y, d = .012) => [0, y, z(y) + d];
  if (['collar', 'spiked', 'bell', 'choker'].includes(n)) {
    const h = n === 'choker' ? .012 : .019; up('Collar', at(ring(0, 0, 0, nr, nz, .011, h)), 'neck1', .0085);
    if (n === 'collar') { up('Tag', xf(ell(0, 0, 0, .024, .024, .007), [0, fy - .03, fz + .012], [-.15, 0, 0]), 'metal', .007); }
    if (n === 'bell') { up('Bell', sub(ell(0, fy - .03, fz + .014, .03), box(0, fy - .044, fz + .014, .006, .02, .1, .002)), 'metal', .008); }
    if (n === 'choker') up('Charm', xf(plate((x, y) => -heart(x / .024, y / .024) * .015, [-.024, -.026, .024, .026], .007), [0, fy - .022, fz + .01]), 'neck2', .006);
    if (n === 'spiked') up('Studs', at(U(0, ...Array.from({ length: 11 }, (_, i) => { const a = i / 11 * 2 * PI, c = sin(a), d = cos(a); return cone([c * nr, 0, d * nz], [c * (nr + .04), 0, d * (nz + .04)], .013, .003); }))), 'metal', .008);
  }
  if (n === 'bandana') { const y0 = ny - .02, g = off(W.skin, .012), f = cut(g, (x, y, q) => max(y - y0 - .035 + max(0, q) * .2, abs(x) * .85 - (y - y0 + .15) * 1.0, -q - .02)); f.b = [-.2, y0 - .16, -.03, .2, y0 + .05, .5]; up('Bandana', U(.015, f, at(ring(0, 0, 0, nr + .004, nz + .004, .018, .022))), 'neck1', .0115, 'chest', { layers: [{ slot: 'neck2', f: (x, y, q) => { const a = ((x * 26) % 1.4 + 2.1) % 1.4 - .7, b = ((y * 26) % 1.4 + 2.1) % 1.4 - .7; return .05 - a * a - b * b; } }] }); }
  if (n === 'scarf') { const r = .034, L = [{ slot: 'neck2', f: (x, y, q) => sin(Math.atan2(x, q) * 9) - .35 }], y = ny + .004; up('Scarf', xf(U(.012, ring(0, -.012, 0, nr + .012, nz + .012, r), ring(0, .024, 0, nr + .002, nz + .002, r * .85)), [0, y, .002], [.16, .15, 0]), 'neck1', .0125, 'chest', { layers: L }); const x = .062, ys = [y - .02, y - .11, y - .2, y - .29], q = ys.map(v => W.front(x, v)); up('Scarf end', xf(tube(ys.map((v, i) => [x + i * .008, v, q[i] + .02]).map(p => [p[0] / 1.9, p[1], p[2]]), [.024, .023, .023, .024]), [0, 0, 0], [0, 0, 0], [1.9, 1, 1]), 'neck1', .012, 'chest', { layers: [{ slot: 'neck2', f: (a, b) => sin(b * 95) - .35 }] }); }
  if (n === 'bowtie') up('Bow tie', xf(U(.01, mir(xf(ell(.036, 0, 0, .036, .028, .014), [0, 0, 0], [0, 0, .1])), ell(0, 0, .006, .014, .015, .015)), [0, ny - .045 - o * .2, z(ny - .045) + .014], [-.2, 0, 0], 1.15), 'neck1', .0085, 'chest', { layers: [{ slot: 'neck2', f: (x, y) => .02 - Math.hypot(((x * 60) % 1 + 1.5) % 1 - .5, ((y * 60) % 1 + 1.5) % 1 - .5) * .1 - .003 }] });
  if (n === 'tie') { const y = ny - .04, f = (x, q, zz) => { const t = (y - q) / .24, w = t < .1 ? .017 + .006 * (1 - t * 10) : t < .85 ? .013 + (t - .1) * .024 : .031 * (1 - (t - .85) / .15); return max(abs(x) - max(0, w), abs(W.skin(x, q, zz) - .008) - .009, -zz, q - y, y - .24 - q) * .9; }; f.b = [-.04, y - .25, .04, .04, y + .01, .5]; up('Necktie', f, 'neck1', .0085, 'chest', { layers: [{ slot: 'neck2', f: (x, q) => sin((q + x * .9) * 120) - .45 }] }); }
  if (n === 'lanyard' || n === 'pendant') {
    const lan = n === 'lanyard', y1 = ny - (lan ? .23 : .13), pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8, x = (nr - .005) * (1 - t) ** (lan ? .9 : .6), y = ny + .005 + (y1 - ny) * t; pts.push([x, y, i === 0 ? .0 : W.front(x, y) + .004]); }
    up(lan ? 'Lanyard' : 'Chain', U(0, mir(tube(pts, lan ? .008 : .006)), cut(at(ring(0, 0, 0, nr, nz, lan ? .008 : .006)), (x, y, q) => q - .01)), lan ? 'neck1' : 'metal', .0065);
    const p = [0, y1 - (lan ? .045 : .02), z(y1 - .04) + .012]; if (lan) up('Con badge', xf(box(0, 0, 0, .042, .056, .007, .006), p, [-.03, 0, 0]), 'neck2', .008, 'chest', { layers: [{ slot: 'neck1', f: (x, y, q) => q < p[2] ? -1 : max((y - p[1] - .032) * 20, MOTIF.paw(x / .026, (y - p[1] + .008) / .026)) }] }); else { up('Gem', xf(ell(0, 0, 0, .021, .028, .013), p), 'neck1', .007); up('Gem setting', xf(ring(0, 0, 0, .021, .028, .006), p, [PI / 2, 0, 0]), 'metal', .006); }
  }
  // wrists and hands
  const cover = W.outer ? .06 : W.top ? .035 : 0, wrist = (a, t, len, th) => cone(add(a.wr, a.f, -t), add(a.wr, a.f, -t + len), R.aR[2] + th + cover, R.aR[2] + th + cover - .001), slab = (f, a, t, len) => cut(f, (x, y, z) => { const q = (x - a.wr[0]) * a.f[0] + (y - a.wr[1]) * a.f[1] + (z - a.wr[2]) * a.f[2]; return max(q + t - len, -q - t); }), lim = a => ({ bone: 'auto' });
  if (E.includes('wrist')) up('Wristbands', U(0, ...B.arms.map(a => slab(wrist(a, .05, .04, .014), a, .05, .042))), 'acc1', .0095, 'auto', { layers: [{ slot: 'acc2', f: (x, y, z) => { let r = -1; for (const a of B.arms) { const q = (x - a.wr[0]) * a.f[0] + (y - a.wr[1]) * a.f[1] + (z - a.wr[2]) * a.f[2]; if (x * a.s > 0) r = max(r, .006 - abs(q + .029)); } return r * 20; } }] });
  if (E.includes('spikes')) { up('Cuffs', U(0, ...B.arms.map(a => slab(wrist(a, .05, .04, .012), a, .05, .042))), 'acc1', .0095, 'auto'); up('Cuff studs', U(0, ...B.arms.flatMap(a => Array.from({ length: 8 }, (_, i) => { const t = i * PI / 4, d = add(a.w.map(v => v * cos(t)), a.n, sin(t)), c = add(a.wr, a.f, -.029), r = R.aR[2] + cover + .008; return cone(add(c, d, r), add(c, d, r + .032), .012, .003); }))), 'metal', .0075, 'auto'); }
  if (E.includes('watch')) { const a = B.arms[0], c = add(a.wr, a.f, -.022), d = a.n.map(v => -v), r = R.aR[2] + cover; up('Watch strap', slab(wrist(a, .036, .028, .008), a, .036, .028), 'acc1', .008, 'leftLowerArm'); up('Watch face', cone(add(c, d, r), add(c, d, r + .012), .026, .025), 'acc2', .008, 'leftLowerArm'); }
  if (E.includes('gloves')) up('Fingerless gloves', U(0, ...B.arms.map(a => slab(U(.02, off(ell(...a.palm, .06 * S.hands, .06 * S.hands, .058 * S.hands), .01), wrist(a, .045, .06, .01)), a, .045, .045 + .075 * S.hands))), 'acc1', .0105, 'auto');
  if (E.includes('belt')) { const y = hipY + .062, b = cut(off(W.skin, .012), (x, q) => abs(q - y) - .017); up('Belt', b, 'acc1', .0115, 'hips'); const q = z(y); up('Belt buckle', sub(box(0, y, q + .016, .03, .024, .007, .005), box(0, y, q + .016, .018, .012, .03, .003)), 'metal', .0065, 'hips'); }
  if (E.includes('satchel')) { const g = off(W.skin, .01), nx = .62, l = Math.hypot(1, nx), mid = [0, hipY + torL * .5], strap = cut(g, (x, y) => abs((y - mid[1]) + (x) * 1.25) / 1.6 - .013); up('Satchel strap', cut(strap, (x, y) => max(y - neckY + .02, hipY + .04 - y)), 'acc1', .011, 'auto'); const x = pw + .055 + o, y = hipY - .03; up('Satchel', U(.004, box(x, y, .01, .035, .07, .085, .02), box(x + .012, y + .03, .01, .03, .045, .089, .015)), 'acc1', .012, 'hips', { layers: [{ slot: 'acc2', f: (a, b, c) => max((.007 - abs(b - y + .012)) * (a > x ? 1 : -1), .014 - Math.hypot(b - y + .02, c - .01)) * 20 * (a > x + .02 ? 1 : -1) * 1 }] }); }
  if (E.includes('backpack')) { const y = hipY + torL * .52, q = W.back(0, y), Z = q - .065; up('Backpack', U(.02, box(0, y, Z, .125, .155, .07, .05), box(0, y - .055, Z - .06, .085, .07, .035, .03)), 'acc1', .0145, 'chest', { layers: [{ slot: 'acc2', f: (a, b, c) => max((.005 - abs(b - y - .07)), (.005 - abs(b - y - .0)) * (c < Z - .055 ? 1 : -1)) * 20 }] }); const g = off(W.skin, .013); up('Backpack straps', cut(g, (x, b, c) => max(abs(abs(x) - .092) - .018, b - neckY + .015, y - .08 - b)), 'acc2', .0125, 'chest'); }
  if (E.includes('pin')) { const x = -.085, y = neckY - .13, c = W.front(x, y); up('Paw badge', xf(cone([0, 0, 0], [0, 0, .008], .028, .026), [x, y, c + .002], [-.15, -.35, 0]), 'acc1', .0075, 'chest', { layers: [{ slot: 'acc2', f: (a, b) => MOTIF.paw((a - x + .003) / .02, (b - y - .001) / .02) }] }); }
  if (E.includes('anklet') && S.shoes === 'none') up('Anklet', U(0, ...[B.legs[0]].map(l => { const p = l.J[l.digi ? 1 : 0], q = l.end, t = l.digi ? .6 : .78, c = add(p, add(q, p, -1), t); return xf(ring(0, 0, 0, R.lR[2] + .012, R.lR[2] + .012, .008), c, [l.digi ? .5 : .05, 0, .06]); })), 'metal', .0075, 'leftLowerLeg');
  if (R.tail && (E.includes('tailbow') || E.includes('tailring'))) {
    const { path, r, P } = R.tail, along = (f, t) => { const p = path.at(t), q = path.at(t + .04), d = nrm(add(q, p, -1)); let b = 9, i = 0; P.forEach((v, j) => { const e = Math.hypot(...add(v, p, -1)); if (e < b) { b = e; i = j; } }); return [p, d, r[i] + .004]; };
    if (E.includes('tailring')) { const t0 = [.3, .38, .46], g = U(0, ...t0.map(t => { const [p, d, q] = along(0, t); const e = (x, y, z) => { const a = [x - p[0], y - p[1], z - p[2]], h = a[0] * d[0] + a[1] * d[1] + a[2] * d[2], m = sqrt(max(0, a[0] ** 2 + a[1] ** 2 + a[2] ** 2 - h * h)); return Math.hypot(m - q - .003, h) - .0095; }; const w = q + .03; e.b = [p[0] - w, p[1] - w, p[2] - w, p[0] + w, p[1] + w, p[2] + w]; return e; })); up('Tail rings', g, 'metal', .0085, 'tail2'); }
    if (E.includes('tailbow')) { const [p, d, q] = along(0, .22), n = nrm([0, -d[2], d[1]]).map(v => v), s = n[1] < 0 ? -1 : 1, c = add(p, n, (q + .012) * s); up('Tail bow', xf(U(.01, mir(xf(ell(.05, 0, 0, .05, .036, .02), [0, 0, 0], [0, 0, .15])), ell(0, 0, .004, .018, .02, .02)), c, [-.9, 0, 0], 1.15), 'acc2', .0095, 'tail1'); }
  }
  // held item: gripped in the character's right paw, upright
  const k = S.held; if (k !== 'none') {
    const a = B.arms[S.pose === 'point' || S.pose === 'think' ? 1 : S.pose === 'hips' ? 0 : 1], c = add(a.P(.075, .0, .062), [0, 0, .0]), H = a.s > 0 ? 'leftHand' : 'rightHand', lean = [.12, 0, -a.s * .1], M = (f) => xf(f, c, lean, .95), I = inv(mat(c, lean, .95)), g = (n, f, s, cell = .009, L) => up(n, M(f), s, cell, H, L ? { layers: L.map(l => ({ slot: l.slot, f: (x, y, z) => l.f(...I(x, y, z)) })) } : {});
    if (k === 'boba') { g('Cup', cyl(0, -.075, 0, .085, .036, .052, .008), 'held1', .009, [{ slot: 'held2', f: (x, y, z) => (y - .058) * 20 }, { slot: 'pupil', f: (x, y, z) => { const q = Math.atan2(x, z) * 2.2, b = (y + .06) * 34; return y > -.022 ? -1 : .16 - ((q % 1 + 1) % 1 - .5) ** 2 - ((b % 1 + 1) % 1 - .5) ** 2; } }]); g('Lid and straw', U(0, cyl(0, .08, 0, .096, .056, .05, .006), cone([.01, .05, 0], [.022, .19, 0], .009)), 'held2', .007); }
    if (k === 'mug') { g('Mug', U(.008, sub(cyl(0, -.05, 0, .055, .046, .05, .008), cyl(0, -.035, 0, .1, .038, .042, .004)), xf(ring(0, 0, 0, .028, .028, .009), [a.s * -.06, 0, 0], [PI / 2, 0, 0])), 'held1', .008); g('Cocoa', cyl(0, .02, 0, .04, .04, .04, .004), 'acc1', .009); }
    if (k === 'lolly') { g('Lollipop', ell(0, .17, 0, .068, .068, .022), 'held1', .009, [{ slot: 'held2', f: (x, y) => sin(Math.hypot(x, y - .17) * 150 + Math.atan2(x, y - .17)) }]); g('Stick', cone([0, -.09, 0], [0, .13, 0], .0085), 'held2', .007); }
    if (k === 'wand') { g('Wand', cone([0, -.12, 0], [0, .2, 0], .0095, .0085), 'held2', .0075); g('Wand star', xf(plate((x, y) => -star(x / .09, y / .09) * .05, [-.09, -.09, .09, .09], .018), [0, .25, 0]), 'held1', .0085); }
    if (k === 'balloon') { g('Balloon', U(.02, ell(0, .74, 0, .125, .15, .125), cone([0, .6, 0], [0, .575, 0], .012, .02)), 'held1', .015); g('String', tube(smooth([[0, -.05, 0], [.015, .2, 0], [-.01, .4, 0], [0, .59, 0]], 8), .0055), 'held2', .0055); }
    if (k === 'sword') { g('Blade', xf(plate(poly([[-.026, .05], [.026, .05], [.022, .5], [0, .56], [-.022, .5]]), [-.03, .05, .03, .56], .01), [0, 0, 0]), 'held2', .0085); g('Hilt', U(.005, cone([0, -.075, 0], [0, .04, 0], .013), cone([-.07, .05, 0], [.07, .05, 0], .013), ell(0, -.085, 0, .02)), 'held1', .008); }
    if (k === 'book') { g('Book', box(0, .02, 0, .075, .1, .024, .006), 'held1', .01, [{ slot: 'held2', f: (x, y, z) => max(min(.016 - abs(z), abs(y - .02) - .092), min(.016 - abs(z), x * -a.s - .066), z > .015 ? MOTIF.star(x / .035, (y - .03) / .035) * .01 : -1) * 20 }]); }
    if (k === 'paint') { g('Brush handle', cone([0, -.13, 0], [0, .14, 0], .008, .012), 'held2', .0075); g('Ferrule', cyl(0, .13, 0, .165, .014, .016, .003), 'metal', .007); g('Bristles', U(.01, ell(0, .19, 0, .021, .034, .021), cone([0, .19, 0], [0, .24, 0], .018, .003)), 'held1', .0075); }
    if (k === 'sign') { g('Sign post', cone([0, -.12, 0], [0, .2, 0], .011), 'acc1', .009); g('Sign board', box(0, .27, 0, .15, .095, .012, .008), 'held2', .0125, [{ slot: 'held1', f: (x, y) => max(abs(x) - .138, abs(y - .27) - .083) * 20 }]); }
  }
  return out;
}
