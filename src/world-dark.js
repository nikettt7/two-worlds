// The other side: one endless canyon that passes through four hells, with crystals growing everywhere.
import * as THREE from 'three';
import { CFG } from './config.js';
import { clamp, hash, lerp, rng, smooth, TAU } from './util.js';
import { Particles } from './particles.js';
import { ChunkRing } from './chunks.js';
import { MeshWriter, litMaterial, mixCol, view } from './geo.js';
import { skyMesh } from './world-warm.js';
const L = CFG.chunk.length, BL = L * CFG.chunk.biomeEvery;

const BIOMES = [
  { id: 'red', name: 'Red crystal caverns', ground: '#54363f', rock: '#6a3a47', deep: '#33202a', crystal: ['#ff3b4e', '#ff7f74', '#d4204a'], vein: '#ff2f3f', fog: '#4c1426', top: '#12050c', mid: '#3a0f20', low: '#8e2438', sky: '#ffbdb8', under: '#4a1c2c', key: '#ffe0c8', mote: '#ff7a70' },
  { id: 'blue', name: 'Blue hell', ground: '#2c4468', rock: '#355684', deep: '#182844', crystal: ['#4fc3ff', '#a6ecff', '#3f74ff'], vein: '#38b6ff', fog: '#123463', top: '#040a1c', mid: '#0f2c5c', low: '#2f7fc0', sky: '#9ad0ff', under: '#16305c', key: '#c8e6ff', mote: '#a6ecff' },
  { id: 'green', name: 'Green hell', ground: '#31503a', rock: '#3f6844', deep: '#1a3222', crystal: ['#7dff6a', '#d4ff5c', '#2fe0a0'], vein: '#9dff3a', fog: '#184a28', top: '#04100a', mid: '#12401f', low: '#6aa838', sky: '#c0ff9a', under: '#173c20', key: '#eaffb8', mote: '#d4ff5c' },
  { id: 'lava', name: 'Volcanic lava fields', ground: '#46322c', rock: '#54382f', deep: '#241816', crystal: ['#ffb13b', '#ff6a1f', '#ffe08a'], vein: '#ff7a14', fog: '#6e2a0c', top: '#120605', mid: '#54190a', low: '#e06a1c', sky: '#ffb27a', under: '#5c2410', key: '#ffd08a', mote: '#ffb13b' },
];
const order = (k) => { if (k < 0) k = 0; const c = Math.floor(k / 4), o = c === 0 ? [0, 1, 2, 3] : rng(hash(CFG.seed, c, 9)).shuffle([0, 1, 2, 3]); if (c > 0) { const p = c === 1 ? 3 : rng(hash(CFG.seed, c - 1, 9)).shuffle([0, 1, 2, 3])[3]; if (o[0] === p) o.push(o.shift()); } return BIOMES[o[k % 4]]; };
const blendAt = (s) => { const k = Math.floor(s / BL + .5), b = k * BL, t = k <= 0 ? 1 : smooth(b - CFG.chunk.biomeBlend / 2, b + CFG.chunk.biomeBlend / 2, s); return k <= 0 ? [order(0), order(0), 1, 0] : [order(k - 1), order(k), t, b]; };
const vn = (x, y, q) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, f = (i, j) => hash(i, j, q) / 4294967296, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return lerp(lerp(f(a, b), f(a + 1, b), s), lerp(f(a, b + 1), f(a + 1, b + 1), s), t); };
const height = (x, s) => { const n = vn(x * .28, s * .28, 1), m = vn(x * .11 + 7, s * .11, 2), r = Math.max(0, x - 13), l = Math.max(0, -5.5 - x); return (r > 0 ? Math.min(13, Math.pow(r, 1.35) * (.55 + m * .9)) + n * Math.min(2, r) : 0) + (l > 0 ? Math.min(7, Math.pow(l, 1.2) * (.25 + m * .6)) + n * Math.min(1.5, l) : 0) + (r || l ? 0 : (n - .5) * .09); };

export class DarkWorld {
  constructor(game) {
    this.g = game; const S = (this.scene = new THREE.Scene()); S.fog = new THREE.Fog('#3a0a14', 16, 92);
    this.sky = skyMesh('#0a0308', '#2a0710', '#5a0f1c', 'vec2 q=floor(vec2(atan(d.x,-d.z)*70.,d.y*70.));float r=fract(sin(dot(q,vec2(12.98,78.23)))*43758.5);c+=low*step(.988,r)*smoothstep(.12,.5,h)*(.6+.4*sin(t*2.+r*900.));'); S.add(this.sky);
    this.hemi = new THREE.HemisphereLight('#a03848', '#30080f', 2.1); S.add(this.hemi);
    const d = (this.key = new THREE.DirectionalLight('#ffb59a', 2.3)); d.castShadow = true; d.shadow.mapSize.setScalar(CFG.render.darkShadow); d.shadow.radius = 3; d.shadow.bias = -0.001; d.shadow.normalBias = 0.06; Object.assign(d.shadow.camera, { left: -14, right: 14, top: 16, bottom: -13, near: 1, far: 60 }); S.add(d, d.target);
    this.rim = new THREE.DirectionalLight('#ffffff', 1.1); S.add(this.rim, this.rim.target); this.lamp = new THREE.PointLight('#ffc27a', 14, 9, 1.6); S.add(this.lamp);
    this.fx = new Particles(S, 700, true); this.mat = litMaterial({ glow: 1.15, occl: true, veins: true }); this.tmp = new THREE.Color();
    this.ring = new ChunkRing(() => { const group = new THREE.Group(); S.add(group); const o = { group, w: new MeshWriter(42000, 42000) }; o.m = o.w.mesh(this.mat); o.m.castShadow = o.m.receiveShadow = true; group.add(o.m); return o; }, (q, i) => this.build(q, i)); this.ring.update(0, true);
  }
  col(key, s, i) { const [a, b, t] = blendAt(s), f = (o) => (i === undefined ? o[key] : o[key][i]); return mixCol(f(a), f(b), t); }
  get biomeName() { const [a, b, t] = blendAt(this.g.hero.s); return (t > .5 ? b : a).name; }

  build(q, i) {
    const t0 = performance.now(), w = q.w.reset(), R = rng(hash(CFG.seed, i, 2)), S0 = i * L, bi = (s) => { const [a, b, t] = blendAt(s); return t > .5 ? b : a; }, B = bi(S0 + L / 2); q.walls = []; q.biome = B.id;
    // ground and canyon walls: faceted, seamless between chunks
    const xs = [-34, -26, -20, -15, -11, -8, -5.5, 0, 4.5, 9, 13, 14.6, 16.4, 18.6, 21.5, 25, 30, 38], NS = 9, dz = L / NS, P = (x, k) => [x, height(x, S0 + k * dz), -k * dz];
    for (let k = 0; k < NS; k++) { const s = S0 + (k + .5) * dz, g = this.col('ground', s), r = this.col('rock', s), dp = this.col('deep', s); for (let a = 0; a < xs.length - 1; a++) { const x0 = xs[a], x1 = xs[a + 1], m = (x0 + x1) / 2, flat = x0 >= -5.5 && x1 <= 13, A = P(x0, k), C = P(x1, k), D = P(x0, k + 1), E = P(x1, k + 1), c = flat ? mixCol(g, dp, vn(m, s, 5) * .35) : mixCol(r, dp, clamp(vn(m * .5, s * .5, 4) * 1.1 - .1)), v = flat ? 5 : 0; w.tri(A, C, E, c, v); w.tri(A, E, D, c, v); } }
    const cry = (x, s, r, h, o = {}) => w.crystal(x, o.y ?? height(x, S0 + s) - .1, -s, r, h, this.col('crystal', S0 + s, R.int(0, 2)), { rx: o.rx ?? R.range(-.25, .25), rz: o.rz ?? R.range(-.25, .25), ry: R() * 6, glow: o.glow ?? R.range(.3, .75) });
    const cluster = (x, s, k, n = 6) => { for (let j = 0; j < n; j++) { const a = j / n * TAU + R(), d = j ? k * .55 : 0; cry(x + Math.cos(a) * d, s + Math.sin(a) * d, k * R.range(.16, .28), k * R.range(.7, j ? 1.3 : 2.1), { rx: Math.sin(a) * -.55 * (j ? 1 : 0), rz: -Math.cos(a) * .55 * (j ? 1 : 0) }); } w.rock(x, .02, -s, k * .55, this.col('rock', S0 + s), { sy: .45 }); };
    // crystals: on the path (solid), along its edges, and up the walls
    for (let k = 0; k < 2; k++) if (i > 0 && R.chance(.75)) { const x = R.range(4, 11.5), s = 3 + k * 11 + R.range(0, 7), z = R.range(.7, 1.05); cluster(x, s, z); q.walls.push([x, S0 + s, z * .75]); }
    for (let k = 0; k < 6; k++) cluster(R.chance(.65) ? R.range(12.9, 15) : R.range(-7.5, -4.6), R.range(0, L), R.range(.6, 1.5), 6); for (let k = 0; k < 13; k++) { const x = R.chance(.6) ? R.range(15, 27) : R.range(-22, -8); cry(x, R.range(0, L), R.range(.35, 1), R.range(1.6, 5), { rz: x > 0 ? R.range(.1, .6) : R.range(-.6, -.1) }); } for (let k = 0; k < 12; k++) cry(R.range(-4, 12.5), R.range(0, L), R.range(.05, .1), R.range(.2, .5));
    for (let k = 0; k < 7; k++) { const x = R.range(-5, 12.5), s = R.range(0, L); w.rock(x, 0, -s, R.range(.12, .3), this.col('rock', S0 + s), { sy: .7 }); }
    this[B.id](w, R, S0, cry, q); q.w.flush(); this.buildMs = Math.max(this.buildMs || 0, performance.now() - t0);
  }
  // hanging teeth, crystal arches, hearts of rock
  red(w, R, S0, cry) {
    for (let k = 0; k < 12; k++) { const x = R.range(-20, 26), s = R.range(0, L), y = R.range(12, 17), h = R.range(3, 7); w.cone(x, y, -s, R.range(.6, 1.6), h, this.col('rock', S0 + s), { rx: Math.PI }); if (R.chance(.6)) cry(x + 1, s, .3, R.range(1.5, 3), { y: y - 1, rx: Math.PI, rz: 0 }); }
    if (R.chance(.7)) { const s = R.range(6, 18), c = this.col('rock', S0 + s); let p = [-8, 0]; for (let k = 1; k <= 12; k++) { const a = Math.PI * (1 - k / 12), n = [3.5 + Math.cos(a) * 12, Math.sin(a) * 11]; w.caps(p[0], p[1], -s, n[0], n[1], -s, 1.15 + Math.sin(k) * .2, 1.1, c, { lo: 1 }); if (k > 1 && k < 11) cry(n[0], s, .28, 1.9, { y: n[1] - .4, rx: Math.PI, rz: 0, glow: .8 }); p = n; } }
    w.crystal(R.range(20, 25), 3, -R.range(4, 20), 2.6, 13, this.col('crystal', S0 + 12, 0), { rz: .35, glow: .45 }); w.crystal(R.range(-17, -12), 0, -R.range(4, 20), 1.9, 9, this.col('crystal', S0 + 12, 2), { rz: -.3, glow: .45 });
  }
  // frozen spires, floating shards, cold braziers
  blue(w, R, S0, cry) {
    for (let k = 0; k < 8; k++) { const r = R.chance(.6), x = r ? R.range(15, 27) : R.range(-22, -8), s = R.range(0, L); w.crystal(x, 0, -s, R.range(1, 2.2), R.range(8, 17), this.col('rock', S0 + s), { rz: R.range(-.12, .12), ry: R() * 6, glow: .12 }); }
    for (let k = 0; k < 9; k++) { const s = R.range(0, L), x = R.range(-12, 22), y = R.range(6, 12); w.rock(x, y, -s, R.range(.6, 1.7), this.col('rock', S0 + s), { sy: .5 }); cry(x, s, .3, R.range(1, 2), { y: y - .4, rx: Math.PI, rz: 0 }); cry(x, s, .25, R.range(.8, 1.6), { y: y + .2, rx: 0, rz: 0 }); }
    for (const x of [-4.4, 12.6]) { const s = R.range(4, 20); w.cyl(x, 0, -s, .22, 1.3, this.col('deep', S0 + s)); w.cone(x, 1.85, -s, .55, .6, this.col('rock', S0 + s), { rx: Math.PI }); w.sph(x, 2.15, -s, .36, '#7fe0ff', { glow: 1.7, sy: 1.5, lo: 1 }); w.sph(x, 2.6, -s, .18, '#dff8ff', { glow: 1.8, sy: 1.8, lo: 1 }); }
  }
  // giant fungi, roots like ribs, poison pools
  green(w, R, S0, cry) {
    for (let k = 0; k < 8; k++) { const r = R.chance(.55), x = r ? R.range(13.4, 23) : R.range(-18, -5), s = R.range(0, L), h = R.range(2.5, 8), y = height(x, S0 + s), c = R.pick(['#c2506e', '#7a4fb0', '#d08a3a']), t = R.range(-.6, .6); w.caps(x, y - .4, -s, x + t, y + h, -s, .32 + h * .04, .2 + h * .03, '#cfd8a8', { lo: 1 }); w.sph(x + t, y + h, -s, .7 + h * .22, c, { sy: .5 }); w.sph(x + t, y + h - .05, -s, .62 + h * .2, '#d4ff8a', { sy: .22, glow: .6 }); for (let j = 0; j < 4; j++) { const a = R() * 6; w.sph(x + t + Math.cos(a) * h * .13, y + h + .28 + h * .07, -s + Math.sin(a) * h * .13, .13 + h * .02, '#f3ffd0', { glow: .5, lo: 1 }); } }
    for (let k = 0; k < 3; k++) { const s = R.range(1, L - 1), c = mixCol(this.col('deep', S0 + s), '#6b5a34', .45); let p = [-9 - R() * 3, -.5, s]; const top = R.range(7, 11), span = R.range(22, 27); for (let j = 1; j <= 10; j++) { const a = j / 10, n = [p0(a, span), Math.sin(a * Math.PI) * top - .5, s + Math.sin(a * 5 + k) * 1.2]; w.caps(p[0], p[1], -p[2], n[0], n[1], -n[2], .5 - .2 * Math.sin(a * 3), .46, c, { lo: 1 }); if (j % 2 && j < 10) { w.caps(n[0], n[1], -n[2], n[0] + R.range(-.4, .4), n[1] - R.range(1, 2.6), -n[2], .07, .03, '#7fae4a', { lo: 1 }); w.sph(n[0], n[1] - R.range(1.4, 2.6), -n[2], .16, '#d4ff5c', { glow: 1.2, lo: 1 }); } p = n; } }
    for (let k = 0; k < 2; k++) { const x = R.chance(.5) ? R.range(-6, -2.5) : R.range(12.6, 13.6), s = R.range(3, 21), r = R.range(1, 1.9); w.disc(x, .06, -s, r * 1.15, this.col('deep', S0 + s)); w.disc(x, .08, -s, r, '#a8ff3a', { glow: .55 }); }
  }
  // cones that smoke, rivers of lava, basalt steps
  lava(w, R, S0, cry) {
    for (let k = 0; k < 2; k++) { const r = R.chance(.5), x = r ? R.range(24, 31) : R.range(-27, -18), s = R.range(4, 20), h = R.range(9, 15); w._t(coneCut(), x, -1, -s, h * .75, h, h * .75, this.col('rock', S0 + s)); w.disc(x, h - 1.4, -s, h * .23, '#ffb13b', { glow: 1.6 }); for (let j = 0; j < 4; j++) { const a = (r ? Math.PI : 0) + R.range(-.9, .9); let q = .3, y = h - 1.2; for (let n = 0; n < 5; n++) { const q2 = q + .11, y2 = y - h * .17, d = h * .75; w.caps(x + Math.cos(a) * q * d, y, -s + Math.sin(a) * q * d, x + Math.cos(a + .06 * n) * q2 * d, y2, -s + Math.sin(a + .06 * n) * q2 * d, .28, .34, '#ff6a14', { glow: 1.3, lo: 1 }); q = q2; y = y2; } } }
    for (const side of [-1, 1]) { const x0 = side < 0 ? -5.2 : 13.3; for (let k = 0; k < 12; k++) { const s = k * 2 + 1, x = x0 + Math.sin((S0 + s) * .35) * .5; w.sph(x, height(Math.min(12.9, Math.max(-5.4, x)), S0 + s) - .05, -s, 1.45, '#ff7a1a', { sx: .8, sz: 1.1, sy: .12, glow: 1.15, lo: 1 }); w.sph(x + .1, .03, -s, .8, '#ffd35a', { sx: .7, sz: 1.3, sy: .14, glow: 1.4, lo: 1 }); if (k % 2) w.rock(x + side * 1.6, .1, -s, .55, this.col('deep', S0 + s)); } }
    for (let k = 0; k < 16; k++) { const r = R.chance(.6), x = r ? R.range(15.5, 24) : R.range(-17, -8.5), s = R.range(0, L); w.cyl(x, 0, -s, R.range(.5, .9), height(x, S0 + s) + R.range(.6, 3.4), mixCol(this.col('deep', S0 + s), this.col('rock', S0 + s), R())); }
  }

  collide(x, s, nx, ns, r) { const c = Math.floor(s / L); for (let i = c - 1; i <= c + 1; i++) { const q = this.ring.get(i); if (q) for (const [a, b, k] of q.walls) { const dx = nx - a, ds = ns - b, d = Math.hypot(dx, ds) || .01, m = k + r; if (d < m) { nx = a + dx / d * m; ns = b + ds / d * m; if (Math.abs(dx) < .25) nx += .03 * (a > 8 ? -1 : 1); } } } return { x: nx, s: ns }; }
  mood(s) { // sky, fog and light drift from one hell to the next
    const [a, b, t, z] = blendAt(s), S = this.scene, f = (k, c) => mixCol(a[k], b[k], t, c); f('fog', S.fog.color); f('top', this.sky.u.top.value); f('mid', this.sky.u.mid.value); f('low', this.sky.u.low.value); f('sky', this.hemi.color); f('under', this.hemi.groundColor); f('key', this.key.color); f('low', this.rim.color); this.mote = f('mote', this.tmp);
    const n = Math.floor(s / BL + .35) + 0, k = Math.max(1, Math.floor((s + 30) / BL) || 1), zb = k * BL; view.uVA.value.set(order(k - 1).vein); view.uVB.value.set(order(k).vein); view.uVZ.value = s - zb;
  }
  update(dt, s, camX) {
    const g = this.g, h = g.hero; this.ring.update(s); view.uScroll.value = s % 4096; this.mood(s); this.sky.position.x = camX; this.sky.u.t.value = g.time;
    this.key.position.set(camX + 13, 26, 9); this.key.target.position.set(camX + 1, 0, -4); this.rim.position.set(camX - 6, 9, -22); this.rim.target.position.set(camX, 0, 0); this.lamp.position.set(h.x, 2.2, -.4); this.lamp.intensity = 12 * h.armor; this.rim.intensity = 1.5; const dm = 1 - (g.dim || 0) * .5; this.hemi.intensity = 2.1 * dm; this.key.intensity = 2.3 * dm;
    if (Math.random() < dt * 26) this.fx.add(camX + (Math.random() - .5) * 26, Math.random() * 5, -Math.random() * 26 + 4, (Math.random() - .5) * .6, .5 + Math.random() * .9, 0, this.mote, .05 + Math.random() * .1, 4, 0, 0, .8); this.fx.update(dt, g.scroll, g.view.h * 1.1);
  }
}
const p0 = (a, span) => -10 + a * span;
let _cc; const coneCut = () => { if (_cc) return _cc; const c = new THREE.CylinderGeometry(.3, 1, 1, 11, 1, true).toNonIndexed(); c.translate(0, .5, 0).computeVertexNormals(); const n = c.attributes.position.count; return (_cc = { p: c.attributes.position.array, n: c.attributes.normal.array, i: Uint16Array.from({ length: n }, (_, i) => i) }); };
