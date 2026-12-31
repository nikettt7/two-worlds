// The warm side: an endless storybook street. Roofs and near walls melt away when he steps inside.
import * as THREE from 'three';
import { CFG } from './config.js';
import { clamp, damp, hash, lerp, rng, smooth, TAU } from './util.js';
import { Particles } from './particles.js';
import { ChunkRing } from './chunks.js';
import { MeshWriter, litMaterial, shade, view } from './geo.js';
import * as T from './town.js';
const { WOOD, CREAM, WHITE } = T, L = CFG.chunk.length;

export const skyMesh = (top, mid, low, extra = '') => { const u = { top: { value: new THREE.Color(top) }, mid: { value: new THREE.Color(mid) }, low: { value: new THREE.Color(low) }, t: { value: 0 }, sc: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 p;uniform vec3 top,mid,low;uniform float t,sc;void main(){vec3 d=normalize(p);float h=d.y;vec3 c=mix(low,mid,smoothstep(-.02,.16,h));c=mix(c,top,smoothstep(.12,.55,h));${extra}gl_FragColor=vec4(c,1.);}` })); m.renderOrder = -10; m.frustumCulled = false; m.u = u; return m; };

// building footprint, in road coordinates
const B = { x0: -12.5, x1: -5.9, s0: 4, s1: 20, door: -8.9, dw: 1.25, side: 12, sw: 1.6, h: 3.1 };
export const PLACES = ['house', 'office', 'cafe', 'park', 'library', 'school', 'bakery'];
const LABEL = { house: 'the brick house', office: 'the office', cafe: "Luca's café", park: 'the park', library: 'the library', school: 'the school hall', bakery: 'the bakery', road: 'the road' };

export class WarmWorld {
  constructor(game) {
    this.g = game; const S = (this.scene = new THREE.Scene()); S.fog = new THREE.Fog('#f6e3c0', 40, 125);
    this.sky = skyMesh('#7fc4d6', '#cfe6d8', '#f9e2b8', 'float s=distance(d,normalize(vec3(-.42,.34,-.84)));c=mix(c,vec3(1.,.93,.72),smoothstep(.085,.075,s));c+=vec3(.35,.2,.05)*exp(-s*5.);'); S.add(this.sky);
    this.hemi = new THREE.HemisphereLight('#dff0f5', '#dcb98f', 1.8); S.add(this.hemi);
    const d = (this.sun = new THREE.DirectionalLight('#ffe2b0', 2.5)); d.castShadow = true; d.shadow.mapSize.setScalar(CFG.render.warmShadow); d.shadow.radius = 4; d.shadow.bias = -0.0006; d.shadow.normalBias = 0.05; Object.assign(d.shadow.camera, { left: -19, right: 19, top: 24, bottom: -18, near: 1, far: 80 }); S.add(d, d.target);
    this.fx = new Particles(S, 260, false); this.mat = litMaterial({ glow: 1.1, occl: true }); this.red = new THREE.Color('#ff8a6a'); this.sunC = new THREE.Color('#ffe2b0');
    // distant hills and clouds stay put while the street moves
    const w = new MeshWriter(16000, 24000), R = rng(CFG.seed); for (let i = 0; i < 15; i++) { const x = -150 + i * 21 + R.range(-6, 6); w.sph(x, -6, -118 + R.range(-6, 10), R.range(15, 25), R.pick(['#a9c98c', '#bdd29a', '#9cc0a0']), { sy: .75 }); } w.box(0, -.35, -60, 300, .2, 150, '#a9c67a'); this.hills = new THREE.Mesh(w.build(), this.mat); this.hills.receiveShadow = true; S.add(this.hills);
    const c = new MeshWriter(16000, 24000); for (let i = 0; i < 9; i++) { const x = -90 + i * 23, y = R.range(24, 38), z = R.range(-125, -95); for (let k = 0; k < 5; k++) c.sph(x + (k - 2) * 3.4, y + R.range(-.8, .8), z, R.range(2, 4.2) * (k === 2 ? 1.25 : 1), '#fffaf0', { sy: .6, glow: .25 }); } this.clouds = new THREE.Mesh(c.build(), new THREE.MeshBasicMaterial({ color: '#fff6e4', fog: false })); S.add(this.clouds);
    this.ring = new ChunkRing(() => { const group = new THREE.Group(); S.add(group); const o = { group, w: new MeshWriter(62000, 80000), lid: new MeshWriter(26000, 34000), far: new MeshWriter(9000, 12000), lidCut: 0, farCut: 0, busy: [] }; o.lidMat = litMaterial({ glow: 1.1, dissolve: true, occl: true }); o.farMat = litMaterial({ glow: 1.1, dissolve: true, occl: true }); o.m = o.w.mesh(this.mat); o.lm = o.lid.mesh(o.lidMat); o.fm = o.far.mesh(o.farMat); for (const m of [o.m, o.lm, o.fm]) { m.castShadow = m.receiveShadow = true; group.add(m); } return o; }, (q, i) => this.build(q, i));
    this.ring.update(0, true);
  }
  typeOf(i) { if (i < 1 || i % 2 === 0) return 'road'; const p = (i - 1) / 2, n = PLACES.length, c = Math.floor(p / n); if (c === 0) return PLACES[p]; const ord = rng(hash(CFG.seed, c, 3)).shuffle(PLACES), prev = c === 1 ? PLACES[n - 1] : rng(hash(CFG.seed, c - 1, 3)).shuffle(PLACES)[n - 1]; if (ord[0] === prev) ord.push(ord.shift()); return ord[p % n]; }
  label(i) { return LABEL[this.typeOf(i)]; }
  get placeName() { const q = this.ring.at(this.g.hero.s); return q?.type; }

  build(q, i) {
    const t0 = performance.now(), R = rng(hash(CFG.seed, i, 1)), w = q.w.reset(), type = this.typeOf(i); q.lid.reset(); q.far.reset(); Object.assign(q, { type, walls: [], seats: [], spots: [], floor: null, lidCut: 0, farCut: 0, wasIn: false, rev: (q.rev || 0) + 1 });
    // street
    w.box(0, -.12, -L / 2, 8, .12, L, '#8f8b87'); for (const q2 of [-1, 1]) { w.box(q2 * 4.05, -.12, -L / 2, .22, .2, L, '#d8cdb8'); w.box(q2 * 4.95, -.12, -L / 2, 1.6, .17, L, '#cfc0a6'); for (let k = 0; k < 12; k++) w.box(q2 * 4.95, .045, -k * 2 - .5, 1.55, .012, .05, '#b5a68c'); } for (let k = 0; k < 6; k++) w.box(-1.9, .002, -k * 4 - 1.6, .13, .008, 1.7, '#e9dfc8'); if (i % 2 === 0) for (let k = 0; k < 7; k++) w.box(-3.4 + k * 1.1, .002, -2.6, .55, .01, 1.9, '#f3ead6');
    w.box(-20, -.12, -L / 2, 28.6, .12, L, R.pick(['#a8c878', '#a2c472', '#b0cb80'])); w.box(20, -.12, -L / 2, 28.6, .12, L, '#a8c878');
    if (type === 'road') this.road(q, w, R, i); else if (type === 'park') this.park(q, w, R); else this.building(q, w, R, type);
    this.farSide(w, R, i);
    q.w.flush(); q.lid.flush(); q.far.flush(); this.buildMs = Math.max(this.buildMs || 0, performance.now() - t0); this.g.people?.populate(q, i);
  }
  wall(q, x0, x1, s0, s1) { q.walls.push([Math.min(x0, x1), Math.max(x0, x1), Math.min(s0, s1), Math.max(s0, s1)]); }

  // rows of neighbours across the street and behind the gardens
  farSide(w, R, i) {
    for (let k = 0; k < 2; k++) { const z = -5.5 - k * 12.5 + R.range(-.6, .6); this.cottage(w, R, 10.8 + R.range(-.3, .6), z, R.range(5.4, 7), R.range(7, 9), 1); if (R.chance(.75)) T.tree(w, R, 6.5, z - 6.2, R.range(.8, 1.1)); else T.poplar(w, R, 6.6, z - 6.2); if (R.chance(.6)) T.bush(w, R, 7, z + 2.5, 1, R.pick(['#e8604a', '#f3c94f', '#fffaf0'])); }
    if (R.chance(.8)) T.car(w, R, 3.05, -R.range(5, 19)); T.lamp(w, 4.4, -12, -1); if (i % 2) T.lamp(w, -4.5, -1.4, 1);
    for (let k = 0; k < 2; k++) if (R.chance(.8)) this.cottage(w, R, -18.5 - R() * 3, -6 - k * 12, 6, 7.5, -1); for (let k = 0; k < 3; k++) T.tree(w, R, -14.6 - R() * 1.6, -3 - k * 8 - R() * 3, R.range(1, 1.45), R.chance(.2) ? T.AUT : T.LEAF);
  }
  cottage(w, R, x, z, a, d, q) { // simple neighbour house, front toward the road
    const c = R.pick(R.chance(.6) ? T.BRICKS : T.PAINT), h = R.range(3, 5), r = R.pick(T.ROOFS), f = -q; w.rbox(x, 0, z, a, h, d, c, { r: .08 }); w.prism(x, h, z, a + .7, R.range(1.6, 2.4), d + .7, r); w.rbox(x + a * .2, h + .4, z + d * .2, .6, 2.1, .6, shade(c, -.15), { r: .05 }); const fx = x + f * a / 2, n = h > 4 ? 2 : 1;
    for (let l = 0; l < n; l++) for (const k of [-1, 1]) { T.glass(w, fx + f * .02, 1 + l * 2, z + k * d * .28, 1.1, 1.15, f * Math.PI / 2); w.box(fx + f * .08, .86 + l * 2, z + k * d * .28, .22, .1, 1.35, WHITE); } w.rbox(fx, 0, z, .14, 2.1, 1.05, R.pick(['#355766', '#a8433a', '#e0b052', '#4f7a5a']), { r: .05 }); w.box(fx + f * .5, 0, z, 1, .14, 1.6, '#d8cdb8'); w.prism(fx + f * .45, 2.3, z, 1.2, .5, 1.8, r); this.bricks(w, R, fx + f * .01, h, z, d, f);
    for (const k of [-1, 1]) T.glass(w, x + k * a * .22, 1.1, z + d / 2 + .02, .95, 1.1, 0);
  }
  bricks(w, R, x, h, z, d, f) { for (let k = 0; k < 9; k++) { const y = R.range(.3, h - .4), p = z + R.range(-d * .46, d * .46); w.box(x, y, p, .05, .13, .34, 'rgb(150,84,66)', {}); if (R.chance(.6)) w.box(x, y + .17, p + .2, .05, .13, .34, 'rgb(205,128,98)', {}); } }

  // ---- a plain stretch of road: gardens, fences, post, a bench ----
  road(q, w, R, i) {
    const pal = R.chance(.25) ? T.AUT : T.LEAF; T.fence(w, -6.1, -1.2, -6.1, -9.4, R.pick([WHITE, '#d9c39a', '#a3b8b0'])); T.fence(w, -6.1, -13, -6.1, -22.6, WHITE); this.wall(q, -6.2, -6, 1.2, 9.4); this.wall(q, -6.2, -6, 13, 22.6);
    for (const [x, s] of [[-8.6, 4.5], [-11, 9], [-7.8, 17.5], [-11.4, 20]]) if (R.chance(.85)) { T.tree(w, R, x + R.range(-.4, .4), -s, R.range(.85, 1.2), pal); this.wall(q, x - .55, x + .55, s - .3, s + .3); } for (let k = 0; k < 4; k++) T.bush(w, R, R.range(-12, -7), -R.range(2, 22), R.range(.7, 1), R.pick([null, '#e8604a', '#f3c94f', '#d98ab0'])); for (let k = 0; k < 5; k++) T.flowers(w, R, R.range(-12, -6.8), -R.range(1, 23), 7);
    const bs = 11.2; T.bench(w, -5.45, -bs, -Math.PI / 2, R.pick([WOOD, '#5f8f80', '#c9705a'])); this.wall(q, -5.85, -5.35, bs - .85, bs + .85); q.seats.push({ x: -5.35, s: bs, yaw: -Math.PI / 2, y: .5, label: 'Sit for a while' }); T.lamp(w, -4.5, -bs - 2.2, 1); if (R.chance(.7)) T.mailbox(w, -4.7, -5, R.pick(['#d9483b', '#4e7f8c', '#e0b052'])); if (R.chance(.5)) T.hydrant(w, -4.55, -18); else T.postbox(w, -4.65, -18);
    if (R.chance(.5)) { T.car(w, R, -3.1, -20.6); this.wall(q, -4, -2.2, 18.8, 22.4); } if (R.chance(.45)) T.bike(w, -5.7, -7.5, .1);
    if (R.chance(.6)) { const x = -9.6, z = -13.5; T.table(w, x, z, .6, WHITE); T.chair(w, x - .8, z, Math.PI / 2, WHITE); T.chair(w, x + .8, z, -Math.PI / 2, WHITE); T.cup(w, x + .1, .76, z); this.wall(q, x - .6, x + .6, 12.9, 14.1); q.seats.push({ x: x + .8, s: 13.5, yaw: Math.PI / 2, y: .5, label: 'Sit in the garden' }); }
    q.spots.push({ x: -5, s: 14.8, yaw: Math.PI * .85 }, { x: -5.1, s: 3.2, yaw: Math.PI }, { x: -9, s: 11.4, yaw: Math.PI * .8 }); q.floor = null;
    if (i === 0) { w.local(-4.9, 0, -7.4, -.35, () => { w.cyl(0, 0, 0, .06, 2.1, WOOD); w.rbox(.35, 1.62, 0, 1.3, .3, .07, WHITE, { r: .04 }); w.rbox(-.25, 1.2, 0, 1.1, .28, .07, '#e0b052', { r: .04 }); }); }
  }
  park(q, w, R) {
    w.box(-9.1, 0, -L / 2, 6.6, .03, L, '#9cc268'); const path = (x, z, r) => w.disc(x, .04, z, r, '#e6d3a4'); for (let k = 0; k < 17; k++) path(-8.6 + Math.sin(k * .55) * 1.3, -k * 1.45 - .4, 1.05);
    w.disc(-10.6, .05, -14.8, 2.1, '#cdbb92'); w.disc(-10.6, .06, -14.8, 1.8, '#7cc0cc'); w.disc(-10.4, .065, -14.6, 1, '#94d2da'); this.wall(q, -12.2, -9.1, 13.2, 16.4); for (const [a, b, r] of [[-11.2, -14.2, .5], [-10, -15.6, .8]]) this.duck(w, a, b, r * 5);
    for (const [x, s, k] of [[-11.8, 3.5, 1.5], [-6.7, 7.4, 1.05], [-12, 9, 1.25], [-6.6, 17.8, 1.2], [-11.9, 20.8, 1.5]]) { T.tree(w, R, x, -s, k, R.chance(.3) ? T.AUT : T.LEAF); this.wall(q, x - .4, x + .4, s - .3, s + .3); }
    T.bench(w, -10.9, -6.3, -Math.PI / 2); this.wall(q, -11.4, -10.8, 5.4, 7.2); q.seats.push({ x: -10.8, s: 6.3, yaw: -Math.PI / 2, y: .5, label: 'Sit in the park' }); T.bench(w, -6.5, -12.4, Math.PI / 2, '#5f8f80'); this.wall(q, -6.6, -6, 11.5, 13.3); q.seats.push({ x: -6.6, s: 12.4, yaw: Math.PI / 2, y: .5, label: 'Watch the ducks' }); for (let k = 0; k < 10; k++) T.flowers(w, R, R.range(-12, -6), -R.range(1, 23), 6, .6); T.lamp(w, -6.1, -3, -1);
    w.local(-6.9, 0, -21.4, 0, () => { w.box(-.9, 0, 0, .1, 2, .1, '#d96b52'); w.box(.9, 0, 0, .1, 2, .1, '#d96b52'); w.box(0, 1.95, 0, 1.95, .1, .1, '#d96b52'); for (const k of [-.4, .4]) { w.box(k - .18, .55, 0, .02, 1.4, .02, '#7a6350'); w.box(k + .18, .55, 0, .02, 1.4, .02, '#7a6350'); w.box(k, .5, 0, .42, .05, .2, WOOD); } }); this.wall(q, -7.9, -5.9, 21.2, 21.6);
    q.spots.push({ x: -8.2, s: 9.8, yaw: Math.PI * .9 }, { x: -7.4, s: 15.2, yaw: Math.PI * .75 }, { x: -9.6, s: 19, yaw: Math.PI });
  }
  duck(w, x, z, a) { w.local(x, .08, z, a, () => { w.sph(0, .1, 0, .16, WHITE, { sz: 1.5, lo: 1 }); w.sph(0, .3, -.2, .09, '#4f7a5a', { lo: 1 }); w.cone(0, .29, -.27, .04, .11, '#e9a23b', { rx: -Math.PI / 2 }); }); }

  // ---- walk-through buildings ----
  building(q, w, R, type) {
    const S = { house: { wall: R.pick(T.BRICKS), roof: 'gable', in: '#f3dcb4', floor: '#c48e5c', door: '#355766' }, office: { wall: '#d6c7ab', roof: 'tower', in: '#dfe6df', floor: '#9fb0b0', door: '#355766', tile: 1 }, cafe: { wall: '#3f6f66', roof: 'flat', in: '#f0d5a8', floor: '#a8714a', door: '#e0b052', awn: ['#d9483b', WHITE], sign: '#e0b052' }, library: { wall: '#b86f55', roof: 'gable', in: '#ead9b8', floor: '#8a5e40', door: '#4f3a30', col: 1 }, school: { wall: '#c98a5e', roof: 'gable', in: '#f2e3c2', floor: '#d6a368', door: '#a8433a', bell: 1 }, bakery: { wall: '#e9b7a0', roof: 'flat', in: '#fbe9cc', floor: '#e2c79c', door: '#8a5e40', awn: ['#e3a6b0', WHITE], sign: '#a8433a', tile: 1 } }[type];
    const { x0, x1, s0, s1, door, dw, side, sw, h } = B, wt = .2, lid = q.lid, far = q.far, cx = (x0 + x1) / 2, W = x1 - x0, D = s1 - s0, cz = -(s0 + s1) / 2; q.floor = S.tile ? 'tile' : 'wood'; q.inside = true;
    w.box(cx, -.05, cz, W, .11, D, S.floor); if (S.tile) for (let a = 0; a < 6; a++) for (let b = a % 2; b < 14; b += 2) w.box(x0 + .55 + a * 1.1, .055, -s0 - .55 - b * 1.14, 1.08, .012, 1.12, shade(S.floor, .22)); else for (let a = 0; a < 13; a++) w.box(x0 + .27 + a * .51, .055, cz, .03, .006, D - .3, shade(S.floor, -.22));
    // back-left wall stays; it is never between him and the camera
    w.box(x0, 0, cz, wt, h, D, S.wall); w.box(x0 + .13, .05, cz, .06, h - .06, D - .2, S.in); w.box(x0 + .17, .05, cz, .05, .5, D - .2, shade(S.in, -.18)); for (const s of [7, 12, 17]) { T.glass(w, x0 + .17, 1.15, -s, 1.3, 1.25, Math.PI / 2); }
    // road-side wall: knee-high forever, full height until he is inside
    const seg = (W2, z0, z1, y, hh) => { W2.box(x1, y, -(z0 + z1) / 2, wt, hh, z1 - z0, S.wall); W2.box(x1 - .13, y, -(z0 + z1) / 2, .06, hh, z1 - z0 - .1, S.in); }; for (const [a, b] of [[s0, side - sw / 2], [side + sw / 2, s1]]) { seg(w, a, b, 0, .8); w.box(x1, .8, -(a + b) / 2, .32, .07, b - a, WHITE); seg(lid, a, b, .87, h - .87); this.wall(q, x1 - .12, x1 + .12, a, b); const m = (a + b) / 2; T.glass(lid, x1 + .1, 1.15, -m, 2.4, 1.3, Math.PI / 2); if (type === 'house') { for (const k of [-1, 1]) lid.box(x1 + .14, 1.1, -m + k * 1.5, .06, 1.45, .45, S.door); } lid.rbox(x1 + .25, .87, -m, .32, .2, 2.3, '#a8714a', { r: .04 }); for (let k = 0; k < 7; k++) lid.sph(x1 + .3, 1.14, -m - 1 + k * .33, .11, R.pick(['#e8604a', '#f3c94f', '#fffaf0', '#7fa650']), { lo: 1 }); }
    lid.box(x1, 2.35, -side, wt, h - 2.35, sw, S.wall);
    // front and back walls with doorways
    const front = (W2, s, o) => { for (const [a, b] of [[x0, door - dw / 2 - .1], [door + dw / 2 + .1, x1]]) { W2.box((a + b) / 2, 0, -s, b - a, h, wt, S.wall); W2.box((a + b) / 2, .05, -s - o * .12, b - a - .1, h - .06, .05, S.in); this.wall(q, a, b, s - .12, s + .12); const m = (a + b) / 2; T.glass(W2, m, 1.15, -s + o * .11, 1.3, 1.25, o > 0 ? 0 : Math.PI); T.glass(W2, m, 1.15, -s - o * .15, 1.3, 1.25, o > 0 ? Math.PI : 0); if (type === 'house' || type === 'library' || type === 'school') for (let k = 0; k < 9; k++) W2.box(R.range(a + .2, b - .2), R.range(.2, h - .3), -s + o * .1, .32, .12, .04, shade(S.wall, R.range(-.16, .14))); } W2.box(door, 2.3, -s, dw + .24, h - 2.3, wt, S.wall); W2.box(door, 2.22, -s, dw + .4, .14, .34, WHITE); for (const k of [-1, 1]) W2.box(door + k * (dw / 2 + .12), 0, -s, .14, 2.3, .32, WHITE); };
    front(lid, s0, 1); front(far, s1, -1); far.rbox(door - dw / 2 - .02, .05, -s1 + .55, .07, 2.1, 1.05, S.door, { r: .03 }); lid.rbox(door - dw / 2 - .02, .05, -s0 - .55, .07, 2.1, 1.05, S.door, { r: .03 }); lid.sph(door - dw / 2 + .05, 1.1, -s0 - .95, .05, '#e0b052', { lo: 1 });
    w.rbox(door, 0, -s0 + .8, 2.5, .09, 1.5, '#d8cdb8', { r: .03 }); w.rbox(door, .06, -s0 + .6, 1.1, .03, .7, '#a8433a', { r: .01 }); w.rbox(door, 0, -s1 - .8, 2.5, .09, 1.5, '#d8cdb8', { r: .03 }); w.box((x1 - 4.1) / 2, .02, -side, 2.1, .06, sw, '#d8cdb8');
    // roofs
    if (S.roof === 'gable') { const rc = type === 'house' ? R.pick(T.ROOFS) : '#5b4a50'; lid.prism(cx, h, cz, W + 1, 2.7, D + 1, rc); lid.prism(cx, h - .1, -s0 + .18, W + .1, 2.5, .3, shade(S.wall, .06)); lid.cyl(cx, h + .9, -s0 + .3, .5, .1, WHITE, { rx: Math.PI / 2 }); lid.cyl(cx, h + .9, -s0 + .38, .4, .08, '#bfe0e2', { rx: Math.PI / 2 }); lid.box(cx + 1.9, h + .4, cz - 3, .8, 2.7, .8, S.wall); lid.box(cx + 1.9, h + 3, cz - 3, 1, .16, 1, WHITE); }
    if (S.roof === 'flat') { lid.box(cx, h, cz, W + .3, .25, D + .3, shade(S.wall, -.1)); for (const [x, z, a, b] of [[cx, -s0 + .1, W + .4, .2], [x1 + .1, cz, .2, D + .4]]) lid.box(x, h + .2, z, a, .5, b, S.wall); lid.rbox(cx - .6, h + .1, -s0 + .3, 3.4, .75, .14, S.sign, { r: .08 }); lid.rbox(x1 + .3, h + .1, cz, .14, .75, 4.2, S.sign, { r: .08 }); if (type === 'cafe') { lid.cyl(cx - .6, h + .22, -s0 + .38, .2, .32, WHITE); lid.link && lid.local(cx - .36, h + .4, -s0 + .4, 0, () => lid.link(.09, WHITE)); } else lid.caps(cx - 1, h + .48, -s0 + .42, cx - .2, h + .48, -s0 + .42, .16, .16, '#e0b052'); }
    if (S.awn) for (let k = 0; k < 14; k++) lid.box(x1 + .72, 2.35, -s0 - .6 - k * 1.13, 1.4, .06, 1.13, S.awn[k % 2], { rz: -.35 }); if (S.awn) for (let k = 0; k < 6; k++) lid.box(x0 + .55 + k * 1.1, 2.55, -s0 + .65, 1.1, .06, 1.3, S.awn[k % 2], { rx: .35 });
    if (S.roof === 'tower') { for (let l = 0; l < 3; l++) { const y = h + l * 2.7; lid.box(cx, y, cz, W, 2.7, D, l % 2 ? S.wall : shade(S.wall, .1)); lid.box(cx, y, cz, W + .25, .16, D + .25, WHITE); for (let k = 0; k < 4; k++) T.glass(lid, x0 + .95 + k * 1.57, y + .75, -s0 + .03, 1, 1.35, 0, '#6b7d80'); for (let k = 0; k < 6; k++) T.glass(lid, x1 + .03, y + .75, -s0 - 1.4 - k * 2.6, 1.3, 1.35, Math.PI / 2, '#6b7d80'); } lid.box(cx, h + 8.1, cz, W + .4, .4, D + .4, '#8b7d68'); lid.rbox(cx, h + 8.5, cz, 1.8, 1.2, 1.8, '#a89a80'); }
    if (S.col) for (const k of [-1.5, 1.5]) { lid.cyl(door + k, 0, -s0 + 1.35, .2, h - .1, WHITE); } if (S.col) lid.prism(door, h - .1, -s0 + .9, 4.2, 1, 1.4, WHITE); if (S.bell) { lid.box(cx, h + 2.2, -s0 - 1.6, 1.3, 1.5, 1.3, WHITE); lid.cone(cx, h + 3.7, -s0 - 1.6, 1.1, 1.3, '#5b4a50'); lid.sph(cx, h + 2.9, -s0 - .95, .28, '#e0b052'); }
    if (type === 'house') { lid.box(door, 2.55, -s0 + .85, 3.2, .14, 1.9, '#6d4a4a', { rx: .12 }); for (const k of [-1.4, 1.4]) lid.cyl(door + k, 0, -s0 + 1.6, .08, 2.45, WHITE); }
    for (const [x, s] of [[-12, 1.6], [-6.6, 1.8], [-12, 22.4], [-6.6, 22.3]]) R.chance(.5) ? T.bush(w, R, x, -s, .9, R.pick(['#e8604a', '#f3c94f', '#d98ab0'])) : T.pot(w, R, x, -s, 1.2);
    T.bench(w, -5.35, -6.6, -Math.PI / 2, S.door); this.wall(q, -5.75, -5.2, 5.7, 7.5); q.seats.push({ x: -5.25, s: 6.6, yaw: -Math.PI / 2, y: .5, label: 'Sit for a while' });
    this[type](q, w, R);
  }
  seat(q, x, s, yaw, label, y = .5) { q.seats.push({ x, s, yaw, label, y }); }
  house(q, w, R) {
    T.rug(w, -10.7, -8, 1.35, '#c65b46', '#f1d9a0'); T.sofa(w, -11.6, -8, -Math.PI / 2, '#5f8f80'); this.wall(q, -12.3, -11.2, 7, 9); this.seat(q, -11.4, 8.3, -Math.PI / 2, 'Sink into the sofa', .56); w.rbox(-7, 0, -8.4, .5, .5, 1.3, WOOD, { r: .05 }); w.rbox(-7, .5, -8.4, .1, .62, 1, '#3b3634', { r: .04 }); this.wall(q, -7.3, -6.7, 7.7, 9.1); T.pot(w, R, -6.6, -5, 1.2);
    w.rbox(-12.1, 0, -11, .5, 1.25, 1.6, '#cbb08e', { r: .05 }); w.rbox(-12, .15, -11, .4, .7, .9, '#3b2a26', { r: .08 }); w.sph(-11.8, .32, -11, .16, '#ff9a3c', { glow: 1.2, sy: 1.4 }); w.rbox(-12.05, 1.25, -11, .7, .1, 1.9, WHITE, { r: .03 }); for (let k = 0; k < 3; k++) T.pic(w, R, -11.95, 1.45, -10.5 - k * .5, Math.PI / 2, .3, .36);
    T.rect(w, -7, -14.8, 1.1, 1.9, WOOD); this.wall(q, -7.5, -6.5, 13.8, 15.7); for (const s of [14.3, 15.3]) { T.chair(w, -7.85, -s, Math.PI / 2, WOOD, '#e3b65c'); } T.cup(w, -7.1, .77, -14.5); T.cup(w, -6.9, .77, -15.2, '#e0b052'); w.sph(-7, .85, -14.85, .12, '#d96b52', { lo: 1 }); T.pendant(w, -7, 2.4, -14.8); this.seat(q, -7.85, 14.3, -Math.PI / 2, 'Sit at the table');
    w.rbox(-12, 0, -15.6, .75, .92, 3.6, '#e6eadd', { r: .04 }); w.box(-12, .92, -15.6, .8, .06, 3.7, WOOD); w.rbox(-12, .98, -16.4, .5, .3, .5, '#3b3634', { r: .05 }); w.sph(-12, 1.2, -14.6, .17, '#d9483b', { sy: .85 }); w.rbox(-12, 1.95, -15.6, .5, .7, 2.6, '#7fa8a0', { r: .04 }); w.rbox(-12, 0, -18.4, .8, 2, .85, '#f1d9a0', { r: .12 }); this.wall(q, -12.4, -11.6, 13.7, 18.9); T.pic(w, R, -12.28, 1.5, -13, Math.PI / 2, .8, .6);
    q.spots.push({ x: -10.2, s: 10.6, yaw: Math.PI * .75, key: 'margaret' }, { x: -10.4, s: 16, yaw: Math.PI * .7 });
  }
  office(q, w, R) {
    const desk = (x, s, ry) => { w.local(x, 0, -s, ry, () => { T.rect(w, 0, 0, 1.6, .8, '#d8b184'); w.rbox(0, .76, -.12, .7, .46, .05, '#3b4648', { r: .03 }); w.box(0, .84, -.09, .6, .32, .03, '#a8d8e0', { glow: .35 }); w.box(0, .75, .15, .5, .03, .18, WHITE); let y = .76; for (let k = 0; k < R.int(3, 9); k++) { w.box(.6 + R.range(-.03, .03), y, R.range(-.05, .05), .3, .05, .36, R.pick([WHITE, '#e0b052', '#d96b52', CREAM])); y += .05; } T.cup(w, -.6, .76, .1, '#4e7f8c'); }); this.wall(q, x - .8, x + .8, s - .45, s + .45); };
    for (const s of [6.6, 10, 14.4, 17.6]) { desk(-11.2, s, 0); T.chair(w, -11.2, -s + .75, 0, '#4e7f8c'); } desk(-6.95, 7.6, 0); T.chair(w, -6.95, -6.8, 0, '#4e7f8c'); desk(-6.95, 16.4, 0); this.seat(q, -6.95, 6.8, 0, 'Sit at an empty desk');
    w.rbox(-7, 0, -10.2, .45, 1.15, .45, '#cfe6ea', { r: .1 }); w.cyl(-7, 1.1, -10.2, .17, .45, '#a8d8e0'); this.wall(q, -7.3, -6.7, 9.9, 10.5); T.pot(w, R, -6.5, -18.8, 1.5); T.pot(w, R, -12, -12.3, 1.4); w.rbox(-12.2, 1.4, -8.4, .06, 1, 1.9, WHITE, { r: .02 }); for (let k = 0; k < 7; k++) w.box(-12.15, 1.5 + R() * .7, -7.7 - k * .22, .04, .15, .15, R.pick(['#f3c94f', '#e8a0a0', '#a8d0a0'])); for (const s of [7, 12, 17]) w.rbox(-9, 3, -s, .5, .06, 1.8, '#fff6da', { glow: .7, r: .02 });
    q.spots.push({ x: -10, s: 12.2, yaw: Math.PI * .8, key: 'daniel' }, { x: -7.6, s: 11.6, yaw: Math.PI * 1.1 });
  }
  cafe(q, w, R) {
    const set = (x, s, l) => { T.table(w, x, -s, .48, '#8a5e40'); T.chair(w, x - .1, -s + .75, 0, '#3f6f66'); T.chair(w, x + .1, -s - .75, Math.PI, '#3f6f66'); T.cup(w, x - .15, .76, -s + .1); w.cyl(x + .15, .75, -s - .05, .035, .15, '#bfe0e2'); w.sph(x + .15, .95, -s - .05, .06, '#e8604a', { lo: 1 }); this.wall(q, x - .45, x + .45, s - .45, s + .45); T.pendant(w, x, 2.35, -s, '#e0b052'); if (l) this.seat(q, x - .1, s - .75, 0, 'Take a table'); };
    set(-6.85, 6.2, 1); set(-6.85, 9.4); set(-6.85, 15); set(-6.85, 18, 1); set(-11.4, 6.3);
    w.rbox(-10.9, 0, -13.6, .75, 1.02, 5.2, '#8a5e40', { r: .05 }); w.box(-10.9, 1.02, -13.6, .95, .07, 5.4, '#ead9b8'); w.rbox(-10.95, 1.09, -11.8, .55, .42, 1.1, '#d8e8e6', { r: .05 }); for (let k = 0; k < 4; k++) w.sph(-10.9, 1.2, -11.45 - k * .24, .09, R.pick(['#c98a4e', '#e3a6b0', '#7d5240']), { lo: 1, sy: .7 }); w.rbox(-10.95, 1.09, -15.2, .5, .55, .8, '#c9ccc8', { r: .06 }); w.caps(-10.65, 1.3, -15, -10.5, 1.25, -15, .04, .03, '#3b3634'); T.cup(w, -10.75, 1.09, -13.4); T.cup(w, -10.8, 1.09, -14); this.wall(q, -11.35, -10.45, 10.9, 16.3);
    T.shelf(w, R, -12.2, -13.6, -Math.PI / 2, 3.6, 2.2, '#8a5e40'); w.rbox(-12.25, 2.2, -8.6, .06, .8, 1.3, '#3b4648', { r: .03 }); for (let k = 0; k < 4; k++) w.box(-12.2, 2.32 + k * .15, -8.6 + R.range(-.1, .1), .03, .04, R.range(.5, .9), CREAM); T.pot(w, R, -12, -18.8, 1.4); T.pic(w, R, -12.28, 1.5, -10, Math.PI / 2, .5, .6);
    q.spots.push({ x: -10.05, s: 9.4, yaw: Math.PI * .85, key: 'luca' }, { x: -7.6, s: 16.6, yaw: Math.PI });
  }
  library(q, w, R) {
    for (const s of [5.4, 7.4, 14.3, 16.3, 18.3]) { T.shelf(w, R, -11.95, -s, -Math.PI / 2, 1.9, 2.5, '#7d5240'); } this.wall(q, -12.4, -11.6, 4.3, 19.4); for (const s of [6, 8.4, 15.4, 17.8]) { T.shelf(w, R, -6.8, -s, Math.PI, 1.4, 1.1, '#7d5240'); this.wall(q, -7.5, -6.1, s - .25, s + .25); }
    T.rug(w, -10.6, -10.9, 1.2, '#4e7f8c', '#ead9b8'); T.rect(w, -10.7, -10.9, .9, 1.7, '#8a5e40'); this.wall(q, -11.1, -10.3, 10.1, 11.7); w.cyl(-10.7, .75, -10.4, .1, .05, '#e0b052'); w.cyl(-10.7, .78, -10.4, .02, .32, '#e0b052'); w.cone(-10.7, 1.05, -10.4, .2, .2, '#4f7a5a'); w.sph(-10.7, 1.05, -10.4, .07, '#fff0b8', { glow: 1, lo: 1 }); for (let k = 0; k < 4; k++) w.box(-10.7 + R.range(-.06, .06), .76 + k * .06, -11.4, .34, .055, .26, R.pick(['#c65b46', '#4e7f8c', '#e0b052']), { ry: R.range(-.3, .3) }); T.chair(w, -9.95, -10.9, -Math.PI / 2, '#7d5240', '#c65b46'); this.seat(q, -9.95, 10.9, Math.PI / 2, 'Read for a while'); T.sofa(w, -11.6, -12.6, -Math.PI / 2, '#c9705a'); q.spots.push({ x: -10.1, s: 7.6, yaw: Math.PI * .85, key: 'june' }, { x: -10.2, s: 15.6, yaw: Math.PI * .8 });
  }
  school(q, w, R) { // a hall with a tiny stage, ready for the play
    w.rbox(-11.1, 0, -15.4, 2.5, .5, 6.8, '#8a5e40', { r: .04 }); this.wall(q, -12.4, -9.85, 12, 18.8); for (const s of [12.1, 18.7]) for (let k = 0; k < 4; k++) w.caps(-12 + k * .3, .5, -s, -12 + k * .3, 3, -s, .17, .14, k % 2 ? '#a8433a' : '#c65b46'); for (let k = 0; k < 9; k++) w.sph(-11 + 0, 2.95, -12.2 - k * .8, .3, '#c65b46', { sx: .5, sy: .7, lo: 1 }); w.disc(-12.1, 0, 0, .001, WHITE); w.cyl(-12.2, 1.9, -15.4, .7, .08, '#f3c94f', { rz: Math.PI / 2, glow: .4 }); for (const [s, c] of [[13.4, '#7fa650'], [17.3, '#94b85a']]) { w.caps(-11.8, .5, -s, -11.8, 1.3, -s, .08, .07, WOOD); w.sph(-11.8, 1.7, -s, .5, c, { sx: .3 }); }
    for (let a = 0; a < 3; a++) for (const x of [-7.4, -6.5]) T.chair(w, x, -13.4 - a * 1.5, Math.PI / 2, '#4e7f8c'); this.wall(q, -7.7, -6.2, 13, 16.8); this.seat(q, -7.4, 13.4, -Math.PI / 2 + Math.PI, 'Sit in the audience'); for (const s of [6.4, 8.8]) { T.rect(w, -11.3, -s, 1.1, 1.3, '#e3b65c', .6); this.wall(q, -11.9, -10.7, s - .65, s + .65); for (let k = 0; k < 4; k++) w.box(-11.3 + R.range(-.4, .4), .61, -s + R.range(-.45, .45), .24, .012, .18, R.pick([WHITE, '#e8a0a0', '#a8d0a0', '#a8c8e0']), { ry: R() * 3 }); }
    for (let k = 0; k < 8; k++) w.box(-12.3, 1.5 + (k % 2) * .5, -5.2 - k * .55, .04, .38, .46, R.pick(['#f3c94f', '#e8a0a0', '#a8d0a0', '#a8c8e0']), { rx: R.range(-.1, .1) }); for (let k = 0; k < 12; k++) { const t = k / 11; w.sph(-12.1 + t * 6, 2.95 - Math.sin(t * Math.PI) * .35, -10.6, .1, ['#d96b52', '#e0b052', '#4e7f8c'][k % 3], { lo: 1 }); } q.spots.push({ x: -9.3, s: 10.4, yaw: Math.PI, key: 'maya' }, { x: -8, s: 17.6, yaw: Math.PI * 1.1 });
  }
  bakery(q, w, R) {
    w.rbox(-10.7, 0, -12.6, .8, 1, 6.4, '#e9cfa4', { r: .05 }); w.box(-10.7, 1, -12.6, 1, .07, 6.6, WHITE); w.rbox(-10.7, 1.07, -11.4, .7, .5, 2.6, '#dcecea', { r: .05 }); this.wall(q, -12.4, -10.2, 9.3, 15.9); for (let k = 0; k < 9; k++) w.caps(-10.7, 1.16, -10.3 - k * .27, -10.5, 1.18, -10.3 - k * .27, .09, .07, R.pick(['#d9a05a', '#c98a4e', '#e3a6b0']), { lo: 1 }); w.cyl(-10.7, 1.07, -14.3, .26, .05, WHITE); w.cyl(-10.7, 1.12, -14.3, .2, .16, '#e3a6b0'); w.cyl(-10.7, 1.28, -14.3, .13, .13, WHITE); w.sph(-10.7, 1.46, -14.3, .06, '#d9483b', { lo: 1 });
    for (let l = 0; l < 4; l++) { w.box(-12.1, .5 + l * .55, -12, .5, .05, 4.6, WOOD); for (let k = 0; k < 7; k++) w.sph(-12.1, .65 + l * .55, -10 - k * .62, .17, R.pick(['#c98a4e', '#d9a05a', '#b5733f']), { sx: 1, sz: 1.5, sy: .75, lo: 1 }); } w.rbox(-12, 0, -17.2, .9, 1.9, 1.8, '#c0694f', { r: .1 }); w.sph(-11.6, .8, -17.2, .3, '#ff9a3c', { sx: .3, glow: .9 }); this.wall(q, -12.4, -11.5, 8.9, 18.2);
    for (const s of [6.4, 17.4]) { T.table(w, -6.9, -s, .48, WHITE); T.chair(w, -6.9, -s + .78, 0, '#e3a6b0'); T.cup(w, -6.8, .76, -s); this.wall(q, -7.35, -6.45, s - .45, s + .45); this.seat(q, -6.9, s - .78, 0, 'Have something sweet'); } w.rbox(-6.7, 0, -9, .9, .7, 1, '#b5804f', { r: .05 }); for (let k = 0; k < 7; k++) w.caps(-6.95 + (k % 3) * .22, .5, -8.7 - (k % 2) * .4, -6.9 + (k % 3) * .22, 1.15, -8.65 - (k % 2) * .4, .07, .05, '#d9a05a', { lo: 1 }); this.wall(q, -7.2, -6.2, 8.5, 9.5); q.spots.push({ x: -9.6, s: 8, yaw: Math.PI * .9, key: 'amelie' }, { x: -8, s: 15.2, yaw: Math.PI });
  }

  // ---- queries ----
  get doorX() { return B.door; }
  surfaceAt(x, s) { const q = this.ring.at(s), l = s - Math.floor(s / L) * L; if (q?.floor && x > B.x0 && x < B.x1 && l > B.s0 && l < B.s1) return q.floor; return x > -5.9 ? 'pavement' : 'grass'; }
  floorAt(x, s) { return this.surfaceAt(x, s) === 'wood' || this.surfaceAt(x, s) === 'tile' ? .06 : x < -4 ? .04 : 0; }
  indoors(x, s) { const f = this.surfaceAt(x, s); return f === 'wood' || f === 'tile' ? this.ring.at(s)?.type : null; }
  collide(x, s, nx, ns, r, fwd) {
    const c = Math.floor(s / L); for (let i = c - 1; i <= c + 1; i++) { const q = this.ring.get(i); if (!q) continue; const o = i * L; for (const [a, b, u, v] of q.walls) { const s0 = o + u - r, s1 = o + v + r, x0 = a - r, x1 = b + r; if (nx <= x0 || nx >= x1 || ns <= s0 || ns >= s1) continue; if (x <= x0 + .001) nx = x0; else if (x >= x1 - .001) nx = x1; else if (s <= s0 + .001) { ns = s0; if (fwd) nx += this.steer(q, o, x, s, a, b, u) * .035; } else if (s >= s1 - .001) ns = s1; else { const d = [nx - x0, x1 - nx, ns - s0, s1 - ns], m = d.indexOf(Math.min(...d)); if (m === 0) nx = x0; else if (m === 1) nx = x1; else if (m === 2) ns = s0; else ns = s1; } } }
    return { x: nx, s: ns };
  }
  steer(q, o, x, s, a, b, u) { if (q.inside && q.floor && (Math.abs(u - B.s0) < .3 || Math.abs(u - B.s1) < .3)) return Math.sign(B.door - x); return x - a < b - x && a - .4 > CFG.lane.min ? -1 : b + .4 > 0 ? -1 : 1; } // walking into a wall slides him to the door

  update(dt, s, camX) {
    const g = this.g, h = g.hero; this.sky.position.x = camX; this.hills.position.x = camX * .9; this.clouds.position.x = camX * .9 + Math.sin(g.time * .01) * 12; this.sun.position.set(camX - 20, 34, 6); this.sun.target.position.set(camX - 1, 0, -9); view.uHeroV.value = h.x - camX; this.ring.update(s);
    const low = 1 - smooth(8, 30, g.playing ? g.heart : 100); this.sun.color.copy(this.sunC).lerp(this.red, low * .7); this.sun.intensity = lerp(2.5, 1.7, low);
    for (const q of this.ring.slots) { if (!q.floor) { q.lm.visible = q.fm.visible = false; continue; } const l = s - q.i * L, on = h.x < B.x1 + .5 && h.x > B.x0 - .5, inA = on && l > B.s0 - 1.6 && l < B.s1 + 9.5, inB = on && l > B.s1 - 2.2 && l < B.s1 + 9.5; q.lidCut = damp(q.lidCut, inA ? 1 : 0, 7, dt); q.farCut = damp(q.farCut, inB ? 1 : 0, 7, dt); for (const [m, mat, k] of [[q.lm, q.lidMat, q.lidCut], [q.fm, q.farMat, q.farCut]]) { mat.u.uCut.value = k > .985 ? 1 : k < .015 ? 0 : k; m.visible = k < .985; m.castShadow = k < .5; }
      const inside = on && h.x < B.x1 && l > B.s0 && l < B.s1; if (inside !== q.wasIn) { q.wasIn = inside; if (g.playing) g.sfx.play('door', { bell: q.type === 'cafe' || q.type === 'bakery', open: inside }); } }
    // checkpoints: the last doorstep he reached
    if (g.playing && !g.dead) { const i = Math.floor(s / L); if (i > 0 && this.typeOf(i) !== 'road' && g.checkpoint.i !== i) g.checkpoint = { i, s: i * L + 1.6, x: CFG.lane.startX, name: this.label(i) }; }
    if (g.playing && Math.random() < dt * 2.2 * clamp(g.heart / 60)) this.fx.add(camX + (Math.random() - .5) * 22, 4 + Math.random() * 3, -4 - Math.random() * 18, .5 + Math.random() * .7, -.55, .2, ['#f6c9c0', '#fff3da', '#f0b36a'][Math.floor(Math.random() * 3)], .11, 7, 0, 0, .9);
    this.fx.update(dt, g.scroll, g.view.h * 1.1);
  }
}
