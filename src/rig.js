// A code-built human: one rigidly skinned mesh, a small skeleton, and procedural poses.
// Characters face -Z (away from the camera). Positive X-rotation swings a limb forward.
import * as THREE from 'three';
import { MeshWriter, shade } from './geo.js';
import { clamp, lerp, smooth, TAU } from './util.js';

const THIGH = 0.44, SHIN = 0.42, FOOT = 0.07;
const DEF = { // name: [parent, x, y, z]
  hips: [null, 0, THIGH + SHIN + FOOT, 0], spine: ['hips', 0, .08, 0], chest: ['spine', 0, .22, 0], neck: ['chest', 0, .27, 0], head: ['neck', 0, .07, 0],
  uaL: ['chest', -.25, .2, 0], laL: ['uaL', 0, -.27, 0], haL: ['laL', 0, -.25, 0], uaR: ['chest', .25, .2, 0], laR: ['uaR', 0, -.27, 0], haR: ['laR', 0, -.25, 0],
  thL: ['hips', -.11, 0, 0], shL: ['thL', 0, -THIGH, 0], ftL: ['shL', 0, -SHIN, 0], thR: ['hips', .11, 0, 0], shR: ['thR', 0, -THIGH, 0], ftR: ['shR', 0, -SHIN, 0],
  wp: ['haR', 0, -.05, 0], t1: ['chest', .06, .24, .13], t2: ['t1', 0, -.24, 0], t3: ['t2', 0, -.24, 0],
  pHelm: ['head', 0, 0, 0], pChest: ['chest', 0, 0, 0], pShL: ['uaL', 0, 0, 0], pShR: ['uaR', 0, 0, 0], pArL: ['laL', 0, 0, 0], pArR: ['laR', 0, 0, 0],
  pHip: ['hips', 0, 0, 0], pThL: ['thL', 0, 0, 0], pThR: ['thR', 0, 0, 0], pSnL: ['shL', 0, 0, 0], pSnR: ['shR', 0, 0, 0],
};
const NAMES = Object.keys(DEF);
export const PLATES = NAMES.filter((n) => n[0] === 'p').concat('wp');

// ---------- pose channels ----------
const CH = 'hipY hipX hipZ pitch roll yaw spX spY spZ hdX hdY hdZ aLx aLz aLy eL aRx aRz aRy eR lLx lLz kL fL lRx lRz kR fR wp abs'.split(' ');
export const C = Object.fromEntries(CH.map((n, i) => [n, i]));
export const NCH = CH.length;
export const newPose = () => new Float32Array(NCH);
export const P = (o) => { const p = newPose(); for (const k in o) p[C[k]] = o[k]; return p; };
export function mixInto(out, p, w) { for (let i = 0; i < NCH; i++) out[i] += p[i] * w; }
export function seq(t, keys, out = newPose()) { // eased keyframes [[time, pose], ...]
  let i = 0; while (i < keys.length - 1 && t > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)], k = a === b ? 0 : smooth(a[0], b[0], t);
  for (let j = 0; j < NCH; j++) out[j] = lerp(a[1][j], b[1][j], k); return out;
}

// ---------- locomotion clips ----------
const GAIT = {
  run:  { A: .95, lift: 1.5, back: .25, arm: .95, el: 1.45, lean: -.2, bob: .075, sway: .1, twist: .22, head: .1 },
  jog:  { A: .7, lift: 1.15, back: .2, arm: .65, el: 1.25, lean: -.12, bob: .05, sway: .07, twist: .16, head: .04 },
  walk: { A: .5, lift: .75, back: .08, arm: .42, el: .3, lean: -.03, bob: .02, sway: .05, twist: .1, head: 0 },
  slow: { A: .33, lift: .5, back: .12, arm: .16, el: .22, lean: -.17, bob: .012, sway: .06, twist: .05, head: -.28 },
};
const g = newPose();
function gait(phi, G) {
  g.fill(0); const s = Math.sin(phi * TAU), c = Math.cos(phi * TAU), leg = (q, l, k, f) => { const sn = Math.sin(q), cs = Math.cos(q); g[l] = sn * G.A + G.A * .12; g[k] = -(G.back + Math.max(0, cs) * G.lift * (sn > 0 ? 1 : .85) + Math.max(0, -sn) * .15); g[f] = sn > .3 ? .25 * G.A : -Math.max(0, -sn) * .5 * G.A; };
  leg(phi * TAU, C.lLx, C.kL, C.fL); leg(phi * TAU + Math.PI, C.lRx, C.kR, C.fR);
  g[C.aLx] = -s * G.arm + .05; g[C.aRx] = s * G.arm + .05; g[C.eL] = G.el + Math.max(0, -s) * .35 * G.arm; g[C.eR] = G.el + Math.max(0, s) * .35 * G.arm; g[C.aLz] = g[C.aRz] = .13;
  g[C.hipY] = Math.abs(c) * G.bob * 1.4 - G.bob * .4; g[C.roll] = s * G.sway * .35; g[C.hipX] = -s * G.sway * .3; g[C.spY] = -s * G.twist; g[C.yaw] = s * G.twist * .6; g[C.spX] = G.lean; g[C.hdX] = G.head - G.lean * .6; g[C.hdY] = s * G.twist * .5;
  return g;
}
function limp(phi) { // left leg drags, right hand clutches the chest
  gait(phi, GAIT.slow); const s = Math.sin(phi * TAU);
  g[C.kL] = -.1; g[C.lLx] *= .6; g[C.lLz] = .1; g[C.roll] = -.09 - Math.max(0, -s) * .16; g[C.hipX] = .05 * s; g[C.hipY] -= .05 * Math.max(0, -s);
  g[C.spX] = -.38; g[C.spZ] = .1; g[C.hdX] = -.12; g[C.hdZ] = .1; g[C.aRx] = .75; g[C.aRz] = -.15; g[C.aRy] = .55; g[C.eR] = 2.05; g[C.aLx] = .28 + s * .16; g[C.eL] = .4; g[C.aLz] = .22; return g;
}
function crawl(phi) {
  g.fill(0); const s = Math.sin(phi * TAU), c = Math.cos(phi * TAU);
  g[C.pitch] = -1.3; g[C.spX] = -.24; g[C.hdX] = .55 + .12 * c; g[C.lLx] = 1.3 + s * .36; g[C.kL] = -1.5 - s * .3; g[C.lRx] = 1.3 - s * .36; g[C.kR] = -1.5 + s * .3; g[C.fL] = g[C.fR] = -.9;
  g[C.aLx] = 1.62 - s * .55; g[C.aRx] = 1.62 + s * .55; g[C.eL] = .22 + Math.max(0, c) * .5; g[C.eR] = .22 + Math.max(0, -c) * .5; g[C.aLz] = g[C.aRz] = .12; g[C.roll] = s * .05; g[C.spY] = s * .1; g[C.spZ] = s * .08; g[C.hipX] = s * .04; return g;
}
const PRONE = P({ pitch: -1.46, abs: 1, hipY: .19, spX: .06, hdX: .3, hdY: .5, aLx: 2.3, aLz: .5, eL: 1.1, aRx: 1.1, aRz: .45, eR: 1.4, lLx: .12, kL: -.25, lRx: .02, kR: -.1, fL: -1, fR: -1, lLz: .12, lRz: .1 });
const HANDS = P({ pitch: -1.2, spX: -.3, hdX: .1, lLx: 1.2, kL: -1.5, lRx: 1.2, kR: -1.5, aLx: 1.5, aRx: 1.5, eL: .3, eR: .3, aLz: .2, aRz: .2, fL: -.9, fR: -.9 });
const KNEEL = P({ pitch: -.25, spX: -.45, hdX: -.05, lLx: 1.5, kL: -1.5, lRx: .15, kR: -1.75, fR: -.7, aLx: .9, eL: .5, aRx: .8, aRy: .5, eR: 2, aLz: .15 });
const HUNCH = P({ spX: -.5, hdX: .05, lLx: .3, kL: -.45, lRx: .1, kR: -.3, aLx: .4, eL: .3, aRx: .8, aRy: .55, eR: 2, aLz: .25 });
const STAND = P({ aLz: .14, aRz: .14, eL: .2, eR: .2, aLx: .03, aRx: .03, lLz: .04, lRz: .04 });
const st = newPose();
function stumble(phi, cyc, cfg) {
  const { fallAt: f, downUntil: d } = cfg;
  if (cyc < f) { limp(phi); g[C.roll] += Math.sin(cyc / f * 9) * .13; g[C.hipX] += Math.sin(cyc / f * 7) * .12; const k = smooth(f - .06, f, cyc); for (let i = 0; i < NCH; i++) g[i] = lerp(g[i], HANDS[i], k); return g; }
  return seq(cyc, [[f, HANDS], [f + .07, PRONE], [d - .12, PRONE], [d, HANDS], [d + .14, KNEEL], [1, HUNCH]], st);
}
function idle(t, tired) { // tired 0..1
  g.fill(0); const b = Math.sin(t * lerp(1.7, 3.6, tired)); for (let i = 0; i < NCH; i++) g[i] = lerp(STAND[i], HUNCH[i], smooth(.45, .85, tired));
  g[C.spX] += b * lerp(.018, .06, tired) - tired * .1; g[C.aLz] += b * .02; g[C.aRz] += b * .02; g[C.hipX] += Math.sin(t * .6) * .015; g[C.hdY] += Math.sin(t * .43) * .18 * (1 - tired); g[C.hdX] -= tired * .1; return g;
}
export const CLIPS = { gait, GAIT, limp, crawl, stumble, idle };
export const POSES = { PRONE, HANDS, KNEEL, HUNCH, STAND,
  SIT: P({ abs: 1, hipY: .52, hipZ: .05, lLx: 1.5, kL: -1.45, lRx: 1.42, kR: -1.35, spX: .06, aLx: .55, aRx: .55, eL: .75, eR: .75, aLz: .08, aRz: .08, hdX: -.05 }),
  READY: P({ spX: -.14, yaw: -.25, spY: .12, hdY: .13, lLx: .35, kL: -.35, lRx: -.2, kR: -.35, lLz: .08, lRz: .1, aLx: .45, eL: .9, aLz: .25, aRx: .25, aRz: .3, eR: .7, wp: -.35 }),
};
const R = POSES.READY, RP = (o) => { const p = R.slice(); for (const k in o) p[C[k]] = o[k]; return p; };
export const ATTACKS = [
  [[0, R], [.26, RP({ yaw: -.95, spY: -.35, aRz: 1.45, aRy: -.7, aRx: .1, eR: .55, wp: -1.2, aLx: .9 })], [.44, RP({ yaw: .6, spY: .45, aRz: 1.5, aRy: 1.75, eR: .1, wp: -1.45, lRx: .5, lLx: -.35, spX: -.25 })], [.62, RP({ yaw: .8, spY: .55, aRz: 1.4, aRy: 2.3, eR: .5, wp: -1.5, lRx: .5, lLx: -.35 })], [1, RP({ yaw: .5, aRz: 1.1, aRy: 2, eR: .9, wp: -1 })]],
  [[0, RP({ yaw: .7, spY: .5, aRz: 1.4, aRy: 2.3, eR: .7, wp: -1.5 })], [.22, RP({ yaw: .85, spY: .5, aRz: 1.6, aRy: 2.5, eR: .8, wp: -1.5 })], [.44, RP({ yaw: -.5, spY: -.4, aRz: 1.75, aRy: .3, eR: .05, wp: -1.45, lLx: .55, lRx: -.4, spX: -.2 })], [.62, RP({ yaw: -.85, spY: -.5, aRz: 1.6, aRy: -.5, eR: .2, wp: -1.4, lLx: .5, lRx: -.4 })], [1, RP({ yaw: -.4 })]],
  [[0, R], [.34, RP({ spX: .3, yaw: -.2, aRx: 2.9, aRz: .15, eR: .8, aLx: 2.6, eL: .9, aLz: -.1, wp: -.6, hipY: .3, lLx: .8, kL: -1.2, lRx: -.1, kR: -.9 })], [.5, RP({ spX: -.75, yaw: 0, aRx: .75, aRz: -.1, eR: .1, aLx: .8, aLz: -.25, eL: .3, wp: -1.3, lLx: .95, kL: -.95, lRx: -.55, kR: -.3 })], [.72, RP({ spX: -.7, yaw: 0, aRx: .6, eR: .15, aLx: .7, wp: -1.3, lLx: .95, kL: -.95, lRx: -.55, kR: -.3 })], [1, R]],
];
export const ROLL = (t, back) => { const k = smooth(0, 1, t), p = seq(t, [[0, HUNCH], [.25, P({ abs: 1, hipY: .5, spX: -.9, hdX: -.6, lLx: 2, kL: -2.1, lRx: 1.9, kR: -2.1, aLx: 1.4, eL: 1.5, aRx: 1.2, eR: 1.4, wp: -.8 })], [.72, P({ abs: 1, hipY: .48, spX: -.9, hdX: -.6, lLx: 2, kL: -2.1, lRx: 1.9, kR: -2.1, aLx: 1.4, eL: 1.5, aRx: 1.2, eR: 1.4, wp: -.8 })], [1, R]]); if (back) { p[C.pitch] += .25 * Math.sin(k * Math.PI); p[C.hipY] += .25 * Math.sin(k * Math.PI); } else p[C.pitch] = -TAU * k; return p; };
export const RISE = (t, low) => seq(t, [[0, low ? HANDS : HUNCH], [.35, KNEEL], [.62, KNEEL], [.85, HUNCH], [1, R]]);
export const DIE = (t) => seq(t, [[0, HUNCH], [.25, KNEEL], [.5, HANDS], [.75, PRONE], [1, PRONE]]);
export const HIT = RP({ spX: .3, spY: -.3, hdX: .25, yaw: -.3, aLx: -.2, aRx: -.3, eL: .8 });
export const WAVE = (t) => { const p = STAND.slice(); p[C.aRz] = 2.5; p[C.eR] = .5 + Math.sin(t * 12) * .35; p[C.hdZ] = -.08; return p; };

// ---------- body ----------
function person(on, w, L) {
  const { skin = '#e8b48f', hair = '#5a3a28', top = '#2f6c7a', bottom = '#b79a72', shoes = '#4a3630', belly = 0 } = L, sleeve = L.sleeve || top;
  on('hips', () => { w.caps(-.05, 0, 0, .05, 0, 0, .16, .16, L.dress ? top : bottom); w.caps(-.045, .07, 0, .045, .07, 0, .175, .175, top); if (L.dress) { w.cyl(0, -.5, 0, .001, .001, top); w._t(cone2(), 0, -.5, 0, .3, .55, .27, top); } });
  on('spine', () => w.caps(0, 0, 0, 0, .16, 0, .165 + belly, .175 + belly * .6, top));
  on('chest', () => { w.caps(-.08, .1, 0, .08, .1, 0, .175, .175, top); w.caps(-.17, .19, 0, .17, .19, 0, .085, .085, top); if (L.apron) { w.rbox(0, -.42, -.165, .3, .62, .05, L.apron, { r: .02 }); } if (L.tie) w.rbox(0, -.12, -.18, .06, .32, .03, L.tie, { r: .01 }); if (L.vest) w.caps(-.07, .06, .01, .07, .06, .01, .19, .19, L.vest); if (L.bag) { w.rbox(.02, -.25, .24, .3, .4, .16, L.bag, { r: .06 }); w.rbox(.02, -.22, .33, .2, .17, .05, shade(L.bag, -.2), { r: .02 }); } });
  on('neck', () => { w.caps(0, -.06, 0, 0, .1, 0, .065, .065, skin); if (L.scarf) { w.caps(-.07, 0, .01, .07, 0, .01, .1, .1, L.scarf); } if (L.collar) w.caps(-.05, -.02, 0, .05, -.02, 0, .085, .085, L.collar); });
  if (L.scarf) { const c = L.scarf, d = shade(c, -.15); on('t1', () => w.rbox(0, -.26, 0, .13, .28, .04, c, { r: .02 })); on('t2', () => w.rbox(0, -.25, 0, .13, .27, .04, d, { r: .02 })); on('t3', () => w.rbox(0, -.14, 0, .125, .16, .04, c, { r: .02 })); }
  on('head', () => {
    w.sph(0, .17, 0, .195, skin, { sy: 1.08, sz: .98 }); w.sph(0, .15, -.2, .033, shade(skin, -.12), { lo: 1 }); w.sph(-.19, .16, 0, .04, skin, { lo: 1, sx: .6 }); w.sph(.19, .16, 0, .04, skin, { lo: 1, sx: .6 });
    for (const q of [-1, 1]) { w.sph(q * .07, .19, -.178, .021, '#2a211d', { sy: 1.35, sz: .5, lo: 1 }); w.sph(q * .115, .115, -.155, .032, mixPink(skin), { sz: .35, lo: 1 }); w.caps(q * .045, .255, -.178, q * .1, .26, -.162, .011, .009, hair, { lo: 1 }); }
    w.caps(-.035, .085, -.178, 0, .075, -.184, .009, .009, '#8a4a3c', { lo: 1 }); w.caps(0, .075, -.184, .035, .085, -.178, .009, .009, '#8a4a3c', { lo: 1 });
    const h = L.hairStyle || 'short';
    if (h !== 'bald') w.sph(0, .22, .035, .205, hair, { sy: .92, sz: .95 });
    if (h === 'short') { w.sph(.05, .345, -.08, .1, hair, { lo: 1, sx: 1.3 }); w.sph(-.08, .33, -.06, .09, hair, { lo: 1 }); }
    if (h === 'bun') { w.sph(0, .42, .07, .095, hair); w.caps(-.12, .3, -.1, .12, .3, -.1, .06, .06, hair); }
    if (h === 'long') { w.caps(-.09, .12, .1, -.08, -.18, .13, .12, .08, hair); w.caps(.09, .12, .1, .08, -.18, .13, .12, .08, hair); w.caps(-.12, .31, -.09, .1, .33, -.1, .06, .06, hair); }
    if (h === 'curly') for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; w.sph(Math.cos(a) * .15, .27 + (i % 3) * .05, .04 + Math.sin(a) * .13, .095, hair, { lo: 1 }); }
    if (h === 'curly') w.sph(0, .39, .02, .13, hair, { lo: 1 });
    if (h === 'pony') { w.caps(-.1, .32, -.09, .1, .32, -.09, .06, .06, hair); w.caps(0, .28, .2, 0, .02, .27, .075, .04, hair); }
    if (h === 'bald') { w.sph(-.17, .17, .05, .07, hair, { lo: 1 }); w.sph(.17, .17, .05, .07, hair, { lo: 1 }); w.caps(-.12, .14, .13, .12, .14, .13, .08, .08, hair, { lo: 1 }); }
    if (L.beard) { w.caps(-.08, .06, -.1, .08, .06, -.1, .085, .085, L.beard); w.caps(-.05, .108, -.18, .05, .108, -.18, .022, .022, L.beard, { lo: 1 }); }
    if (L.glasses) for (const q of [-1, 1]) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, b = (i + 1) / 8 * TAU; w.caps(q * .075 + Math.cos(a) * .05, .19 + Math.sin(a) * .05, -.198, q * .075 + Math.cos(b) * .05, .19 + Math.sin(b) * .05, -.198, .008, .008, L.glasses, { lo: 1 }); }
    if (L.hat === 'cap') { w.sph(0, .27, .01, .21, L.hatCol, { sy: .75 }); w.rbox(0, .26, -.22, .26, .03, .18, L.hatCol, { r: .015 }); }
    if (L.hat === 'beanie') { w.sph(0, .27, .02, .215, L.hatCol, { sy: .9 }); w.caps(-.13, .26, -.07, .13, .26, -.07, .06, .06, shade(L.hatCol, -.15)); w.sph(0, .48, .02, .06, shade(L.hatCol, .3), { lo: 1 }); }
    if (L.hat === 'straw') { w.cyl(0, .28, 0, .36, .025, L.hatCol); w.sph(0, .3, 0, .2, L.hatCol, { sy: .8 }); w.cyl(0, .3, 0, .204, .05, '#c65b46'); }
    if (L.hat === 'chef') { w.cyl(0, .3, 0, .17, .16, '#fbf6ea'); w.sph(0, .5, 0, .21, '#fbf6ea', { sy: .6 }); }
  });
  for (const [s, q] of [['L', -1], ['R', 1]]) {
    on('ua' + s, () => w.caps(0, 0, 0, 0, -.25, 0, .082, .068, sleeve)); on('la' + s, () => { w.caps(0, 0, 0, 0, -.2, 0, .068, .055, L.short ? skin : sleeve); }); on('ha' + s, () => { w.sph(0, -.03, 0, .062, L.glove || skin, { sy: 1.2 }); w.sph(-q * .045, -.01, -.03, .024, L.glove || skin, { lo: 1 }); });
    on('th' + s, () => w.caps(0, 0, 0, 0, -.42, 0, .108, .08, bottom)); on('sh' + s, () => w.caps(0, 0, 0, 0, -.36, 0, .08, .062, L.dress ? skin : bottom));
    on('ft' + s, () => { w.caps(0, -.005, .035, 0, -.015, -.13, .062, .055, shoes); });
  }
}
let _c2; function cone2() { if (_c2) return _c2; const w = new THREE.CylinderGeometry(.62, 1, 1, 14, 1, false).translate(0, .5, 0); return (_c2 = { p: w.attributes.position.array, n: w.attributes.normal.array, i: w.index.array }); }
const mixPink = (s) => new THREE.Color(s).lerp(new THREE.Color('#e8705a'), .3);

function armor(on, w, L) {
  const S = '#474d5e', D = '#262a36', T = '#c99a4e', G = '#ffc46b';
  on('pHelm', () => { w.sph(0, .2, .01, .235, S, { sy: 1.02 }); w.rbox(0, .05, -.1, .36, .2, .3, D, { r: .08 }); w.rbox(0, .175, -.215, .25, .035, .05, G, { r: .015, glow: 1 }); w.rbox(0, .3, .02, .05, .2, .42, T, { r: .025 }); for (const q of [-1, 1]) w.caps(q * .2, .24, .03, q * .3, .47, .12, .045, .012, T); });
  on('pChest', () => { w.caps(-.1, .08, 0, .1, .08, 0, .215, .215, S); w.caps(-.06, -.1, 0, .06, -.1, 0, .2, .2, D); w.rbox(0, -.06, -.215, .09, .24, .04, T, { r: .02 }); w.sph(0, .1, -.215, .05, G, { glow: 1.4, sz: .5 }); w.rbox(0, -.1, .2, .07, .3, .05, G, { r: .02, glow: .7 }); w.caps(-.16, .22, 0, .16, .22, 0, .1, .1, D); });
  for (const [s, q] of [['L', -1], ['R', 1]]) {
    on('pSh' + s, () => { w.sph(q * .05, .03, 0, .16, S, { sy: .85 }); w.caps(q * .05, .1, -.02, q * .24, .2, .02, .06, .012, T); w.sph(q * .05, -.05, 0, .13, D, { sy: .7 }); });
    on('pAr' + s, () => { w.caps(0, -.03, 0, 0, -.2, 0, .092, .078, S); w.cyl(0, -.17, 0, .092, .03, G, { glow: .6 }); w.sph(0, -.28, 0, .08, D); });
    on('pTh' + s, () => w.caps(0, -.05, -.01, 0, -.34, -.01, .13, .1, S)); on('pSn' + s, () => { w.sph(0, 0, -.04, .1, T); w.caps(0, -.08, 0, 0, -.36, 0, .1, .085, S); w.caps(0, -.43, .03, 0, -.44, -.15, .08, .07, D); });
  }
  on('pHip', () => { w.caps(-.07, 0, 0, .07, 0, 0, .185, .185, D); for (let i = -1; i < 2; i++) { w.rbox(i * .15, -.26, -.15 + Math.abs(i) * .04, .14, .3, .04, S, { r: .02, ry: -i * .3 }); w.rbox(i * .15, -.26, .15 - Math.abs(i) * .04, .14, .3, .04, S, { r: .02, ry: i * .3 }); } w.rbox(0, -.04, -.19, .1, .09, .04, G, { r: .02, glow: .8 }); });
  on('wp', () => { // blade points along -Z
    w.cyl(0, 0, .16, .026, .3, '#3a2a22', { rx: -Math.PI / 2 }); w.sph(0, 0, .18, .045, T); w.rbox(0, -.045, -.17, .3, .09, .07, T, { r: .03 });
    w.rbox(0, -.055, -.83, .035, .11, 1.28, '#e9edf5', { r: .016 }); w.rbox(0, -.02, -.8, .05, .04, 1.16, G, { r: .015, glow: 1.5 }); w.cone(0, 0, -1.46, .055, .22, '#ffe2ae', { rx: -Math.PI / 2, glow: .8 });
  });
}

export class Humanoid {
  constructor(look, mat, { plates = false } = {}) {
    const w = new MeshWriter(16000, 26000, { skin: true }), bind = {};
    for (const n of NAMES) { const [p, x, y, z] = DEF[n], b = p ? bind[p] : [0, 0, 0]; bind[n] = [b[0] + x, b[1] + y, b[2] + z]; }
    const on = (n, fn) => { w.bone = NAMES.indexOf(n); const b = bind[n]; w.local(b[0], b[1], b[2], 0, fn); };
    person(on, w, look); if (plates) armor(on, w, look);
    this.b = {}; const list = NAMES.map((n) => { const [p, x, y, z] = DEF[n], b = new THREE.Bone(); b.position.set(x, y, z); if (p) this.b[p].add(b); return (this.b[n] = b); });
    this.group = new THREE.Group(); this.root = new THREE.Group(); this.group.add(this.root); this.root.add(this.b.hips);
    const mesh = new THREE.SkinnedMesh(w.build(), mat); mesh.frustumCulled = false; mesh.castShadow = true; this.root.add(mesh); this.mesh = mesh; this.group.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list));
    this.root.scale.setScalar(look.scale || 1); this.look = look; this.sway = 0;
  }
  apply(p, t = 0, speed = 0) {
    const b = this.b, c = C, pit = p[c.pitch];
    const ext = (a, k) => Math.max(THIGH * Math.cos(pit + a) + SHIN * Math.cos(pit + a + k) + FOOT, THIGH * Math.cos(pit + a) + .06, .17);
    const auto = Math.max(ext(p[c.lLx], p[c.kL]), ext(p[c.lRx], p[c.kR]));
    b.hips.position.set(p[c.hipX], lerp(auto + p[c.hipY], p[c.hipY], clamp(p[c.abs])), p[c.hipZ]);
    b.hips.rotation.set(pit, p[c.yaw], p[c.roll], 'YXZ'); b.spine.rotation.set(p[c.spX] * .5, p[c.spY] * .5, p[c.spZ] * .5); b.chest.rotation.set(p[c.spX] * .5, p[c.spY] * .5, p[c.spZ] * .5);
    b.neck.rotation.set(p[c.hdX] * .4, p[c.hdY] * .4, p[c.hdZ] * .4); b.head.rotation.set(p[c.hdX] * .6, p[c.hdY] * .6 - p[c.yaw] * .6, p[c.hdZ] * .6);
    b.uaL.rotation.set(p[c.aLx], -p[c.aLy], -p[c.aLz]); b.laL.rotation.x = p[c.eL]; b.uaR.rotation.set(p[c.aRx], p[c.aRy], p[c.aRz]); b.laR.rotation.x = p[c.eR];
    b.thL.rotation.set(p[c.lLx], 0, -p[c.lLz]); b.shL.rotation.x = p[c.kL]; b.ftL.rotation.x = p[c.fL]; b.thR.rotation.set(p[c.lRx], 0, p[c.lRz]); b.shR.rotation.x = p[c.kR]; b.ftR.rotation.x = p[c.fR];
    b.wp.rotation.x = p[c.wp];
    const k = clamp(speed / 6) * 1.1 + .06; b.t1.rotation.x = -k + Math.sin(t * 7) * .1 * k; b.t2.rotation.x = -k * .5 + Math.sin(t * 7 - 1) * .22 * k; b.t3.rotation.x = -k * .3 + Math.sin(t * 7 - 2) * .35 * k; b.t1.rotation.z = Math.sin(t * 3.1) * .08;
  }
  plates(a) { // 0 bare, 1 fully armoured; each piece snaps on in turn
    PLATES.forEach((n, i) => { const s = i / PLATES.length * .6, k = clamp((a - s) / .4), o = k < 1 ? k * k * (3 - 2 * k) * (1 + .5 * Math.sin(k * Math.PI)) : 1, b = this.b[n]; b.scale.setScalar(Math.max(.0001, o)); b.visible = k > 0; if (n !== 'wp') { b.position.z = (1 - k) * -.5; b.position.y = (1 - k) * .35; } });
  }
}
