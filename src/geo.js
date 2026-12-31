// Code-made geometry. A MeshWriter stamps rounded primitives into one vertex buffer, so a whole
// street block or a whole character is a single draw call. Buffers are fixed-size and reused.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const tpl = (p, n, i) => ({ p: new Float32Array(p), n: new Float32Array(n), i: new Uint16Array(i) });

function latheTpl(seg, rings, caps) { // rings: [y, r, ny, nr]
  const p = [], n = [], idx = [];
  rings.forEach(([y, r, ny, nr]) => { for (let k = 0; k <= seg; k++) { const a = (k / seg) * TAU, c = Math.cos(a), s = Math.sin(a); p.push(c * r, y, s * r); n.push(c * nr, ny, s * nr); } });
  const w = seg + 1;
  for (let j = 0; j < rings.length - 1; j++) for (let k = 0; k < seg; k++) { const a = j * w + k, b = a + w; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  for (const [y, r, up] of caps || []) {
    const c0 = p.length / 3; p.push(0, y, 0); n.push(0, up, 0);
    for (let k = 0; k <= seg; k++) { const a = (k / seg) * TAU; p.push(Math.cos(a) * r, y, Math.sin(a) * r); n.push(0, up, 0); }
    for (let k = 1; k <= seg; k++) up > 0 ? idx.push(c0, c0 + k + 1, c0 + k) : idx.push(c0, c0 + k, c0 + k + 1);
  }
  return tpl(p, n, idx);
}
const sphere = (seg, half) => {
  const r = []; const N = half * 2;
  for (let j = 0; j <= N; j++) { const a = -Math.PI / 2 + (j / N) * Math.PI, y = Math.sin(a), c = Math.cos(a); r.push([y, c, y, c]); if (j === half) r.push([1e-4, 1, 0, 1]); }
  return latheTpl(seg, r);
};
const T = {
  sph: sphere(12, 4), sphLo: sphere(8, 3),
  cyl: latheTpl(14, [[0, 1, 0, 1], [1, 1, 0, 1]], [[1, 1, 1], [0, 1, -1]]),
  cone: latheTpl(12, [[0, 1, .5, .87], [1, 0, .5, .87]], [[0, 1, -1]]),
  disc: latheTpl(24, [[0, 1, 1, 0], [0.001, 0, 1, 0]]),
};
{ const g = new THREE.TorusGeometry(1, 0.34, 5, 9); T.link = tpl(g.attributes.position.array, g.attributes.normal.array, g.index.array); }
{ // plain box, bottom at y=0
  const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0); T.box = tpl(g.attributes.position.array, g.attributes.normal.array, g.index.array);
}
function faceted(make) { // flat-shaded template from triangles
  const p = [], n = [], i = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (const t of make()) { const k = p.length / 3; t.forEach((v) => p.push(...v)); a.set(...t[0]); b.set(...t[1]); c.set(...t[2]); b.sub(a); c.sub(a); b.cross(c).normalize(); for (let q = 0; q < 3; q++) n.push(b.x, b.y, b.z); i.push(k, k + 1, k + 2); }
  return tpl(p, n, i);
}
T.crystal = faceted(() => { // six-sided shard, unit height, radius 1
  const t = [], S = 6, ring = (y, r) => Array.from({ length: S }, (_, k) => { const a = (k / S) * TAU; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  const lo = ring(0, 0.72), hi = ring(0.72, 1), top = [0.18, 1, 0.1];
  for (let k = 0; k < S; k++) { const q = (k + 1) % S; t.push([lo[k], hi[k], lo[q]], [hi[k], hi[q], lo[q]], [hi[k], top, hi[q]]); }
  return t;
});
T.rock = faceted(() => {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, t = [], f = (x, y, z) => 1 + 0.22 * Math.sin(x * 5.1 + y * 3.7 + z * 4.3);
  for (let k = 0; k < p.count; k += 3) t.push([0, 1, 2].map((q) => { const x = p.getX(k + q), y = p.getY(k + q), z = p.getZ(k + q), s = f(x, y, z); return [x * s, y * s, z * s]; }));
  return t;
});
T.prism = faceted(() => { // gable roof: unit w(x) h(y) d(z), centred, base y=0
  const a = [-.5, 0, .5], b = [.5, 0, .5], c = [0, 1, .5], d = [-.5, 0, -.5], e = [.5, 0, -.5], f = [0, 1, -.5];
  return [[a, b, c], [e, d, f], [b, e, f], [b, f, c], [d, a, c], [d, c, f], [a, d, e], [a, e, b]];
});
// rounded box: signs + bevel normals, expanded per call
const RB = (() => {
  const s = [], n = [], idx = [], faces = [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]];
  for (const [u, v, w, d] of faces) {
    const b = s.length / 3;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const S = [0, 0, 0], N = [0, 0, 0]; S[u] = i < 2 ? -1 : 1; S[v] = j < 2 ? -1 : 1; S[w] = d;
      N[u] = i === 0 ? -1 : i === 3 ? 1 : 0; N[v] = j === 0 ? -1 : j === 3 ? 1 : 0; N[w] = d; const L = Math.hypot(...N); s.push(...S); n.push(N[0] / L, N[1] / L, N[2] / L);
    }
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const a = b + j * 4 + i; d > 0 ? idx.push(a, a + 1, a + 5, a, a + 5, a + 4) : idx.push(a, a + 5, a + 1, a, a + 4, a + 5); }
  }
  return { s: new Float32Array(s), n: new Float32Array(n), i: new Uint16Array(idx), p: new Float32Array(s.length) };
})();

const TP = new Float32Array(9), TN = new Float32Array(9), TI = [0, 1, 2];
const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _one = new THREE.Vector3(1, 1, 1);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const colCache = new Map(), _tc = new THREE.Color();
export function col(c) { if (c.isColor) return c; let v = colCache.get(c); if (!v) colCache.set(c, (v = new THREE.Color(c))); return v; }
export const mixCol = (a, b, t, out = new THREE.Color()) => out.copy(col(a)).lerp(col(b), t);
export const shade = (c, k) => { const o = col(c).clone(); return k < 0 ? o.multiplyScalar(1 + k) : o.lerp(_tc.set(1, 1, 1), k); };

export class MeshWriter {
  constructor(verts, tris, { skin = false } = {}) {
    this.cap = verts; this.icap = tris * 3; this.nv = 0; this.ni = 0; this.bone = 0; this.full = false;
    this.pos = new Float32Array(verts * 3); this.nor = new Float32Array(verts * 3); this.clr = new Float32Array(verts * 4);
    this.idx = verts > 65535 ? new Uint32Array(tris * 3) : new Uint16Array(tris * 3);
    if (skin) { this.si = new Uint8Array(verts * 4); this.sw = new Float32Array(verts * 4); }
    this.base = new THREE.Matrix4(); this.stack = [];
  }
  reset() { this.nv = this.ni = 0; this.base.identity(); this.stack.length = 0; this.full = false; return this; }
  // run fn with everything placed inside a moved/turned frame
  local(x, y, z, ry, fn, s = 1) { this.stack.push(this.base.clone()); _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(s, s, s)); this.base.multiply(_m); fn(this); this.base.copy(this.stack.pop()); return this; }
  _emit(P, N, I, m, c, glow) {
    const count = P.length / 3;
    if (this.nv + count > this.cap || this.ni + I.length > this.icap) { if (!this.full) console.warn('MeshWriter full'); this.full = true; return this; }
    m.premultiply(this.base); _n.getNormalMatrix(m);
    const e = m.elements, k = _n.elements, { pos, nor, clr } = this, r = c.r, g = c.g, b = c.b; let v = this.nv;
    for (let j = 0; j < P.length; j += 3, v++) {
      const x = P[j], y = P[j + 1], z = P[j + 2], a = N[j], d = N[j + 1], f = N[j + 2], o = v * 3, q = v * 4;
      pos[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const nx = k[0] * a + k[3] * d + k[6] * f, ny = k[1] * a + k[4] * d + k[7] * f, nz = k[2] * a + k[5] * d + k[8] * f, L = 1 / (Math.hypot(nx, ny, nz) || 1);
      nor[o] = nx * L; nor[o + 1] = ny * L; nor[o + 2] = nz * L; clr[q] = r; clr[q + 1] = g; clr[q + 2] = b; clr[q + 3] = glow;
      if (this.si) { this.si[q] = this.bone; this.sw[q] = 1; }
    }
    for (let j = 0; j < I.length; j++) this.idx[this.ni + j] = I[j] + this.nv;
    this.nv += count; this.ni += I.length; return this;
  }
  _mat(x, y, z, sx, sy, sz, o) { _e.set(o.rx || 0, o.ry || 0, o.rz || 0); return _m.compose(_p.set(x, y, z), _q.setFromEuler(_e), _s.set(sx, sy, sz)); }
  _t(t, x, y, z, sx, sy, sz, c, o = {}) { return this._emit(t.p, t.n, t.i, this._mat(x, y, z, sx, sy, sz, o), col(c), o.glow || 0); }
  // y is the bottom for box / rbox / cyl / cone / crystal / prism, the centre for sph / rock
  box(x, y, z, w, h, d, c, o) { return this._t(T.box, x, y, z, w, h, d, c, o); }
  cyl(x, y, z, r, h, c, o) { return this._t(T.cyl, x, y, z, r, h, r, c, o); }
  cone(x, y, z, r, h, c, o) { return this._t(T.cone, x, y, z, r, h, r, c, o); }
  sph(x, y, z, r, c, o = {}) { return this._t(o.lo ? T.sphLo : T.sph, x, y, z, r * (o.sx || 1), r * (o.sy || 1), r * (o.sz || 1), c, o); }
  rock(x, y, z, r, c, o = {}) { return this._t(T.rock, x, y, z, r * (o.sx || 1), r * (o.sy || 1), r * (o.sz || 1), c, o); }
  crystal(x, y, z, r, h, c, o) { return this._t(T.crystal, x, y, z, r, h, r, c, o); }
  prism(x, y, z, w, h, d, c, o) { return this._t(T.prism, x, y, z, w, h, d, c, o); }
  link(r, c, o) { return this._t(T.link, 0, 0, 0, r, r * 1.35, r, c, o); }
  disc(x, y, z, r, c, o = {}) { return this._t(T.disc, x, y, z, r * (o.sx || 1), 1, r * (o.sz || 1), c, o); }
  rbox(x, y, z, w, h, d, c, o = {}) {
    const r = Math.min(o.r ?? 0.06, w / 2, h / 2, d / 2), hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r, { s, n, p, i } = RB;
    for (let j = 0; j < s.length; j += 3) { p[j] = s[j] * hx + n[j] * r; p[j + 1] = s[j + 1] * hy + n[j + 1] * r + (o.mid ? 0 : h / 2); p[j + 2] = s[j + 2] * hz + n[j + 2] * r; }
    return this._emit(p, n, i, this._mat(x, y, z, 1, 1, 1, o), col(c), o.glow || 0);
  }
  // loose flat-shaded triangle in the current frame
  tri(a, b, c, k, glow = 0) { const u = _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), v = _b.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]), n = u.cross(v).normalize(); TP.set(a, 0); TP.set(b, 3); TP.set(c, 6); for (let i = 0; i < 3; i++) { TN[i * 3] = n.x; TN[i * 3 + 1] = n.y; TN[i * 3 + 2] = n.z; } return this._emit(TP, TN, TI, _m.identity(), col(k), glow); }
  // tapered capsule between two points
  caps(ax, ay, az, bx, by, bz, ra, rb, c, o = {}) {
    _a.set(ax, ay, az); _b.set(bx, by, bz); const d = _b.clone().sub(_a), L = d.length(); d.multiplyScalar(1 / (L || 1));
    const t = o.lo ? T.sphLo : T.sph, P = new Float32Array(t.p.length);
    for (let j = 0; j < P.length; j += 3) { const top = t.n[j + 1] > 0 || (t.n[j + 1] === 0 && t.p[j + 1] > 0), r = top ? rb : ra; P[j] = t.p[j] * r * (o.flat || 1); P[j + 1] = t.p[j + 1] * r + (top ? L : 0); P[j + 2] = t.p[j + 2] * r; }
    _m.compose(_a, _q.setFromUnitVectors(_up, d), _one);
    return this._emit(P, t.n, t.i, _m, col(c), o.glow || 0);
  }
  // exact-size geometry for things built once
  build() {
    const g = new THREE.BufferGeometry(), v = this.nv;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, v * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, v * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(this.clr.slice(0, v * 4), 4));
    if (this.si) { g.setAttribute('skinIndex', new THREE.BufferAttribute(this.si.slice(0, v * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(this.sw.slice(0, v * 4), 4)); }
    g.setIndex(new THREE.BufferAttribute(this.idx.slice(0, this.ni), 1)); return g;
  }
  // a mesh whose buffers are rewritten in place each time its chunk is recycled
  mesh(mat) {
    const g = new THREE.BufferGeometry(); this.g = g;
    for (const [k, a, n] of [['position', this.pos, 3], ['normal', this.nor, 3], ['color', this.clr, 4]]) { const at = new THREE.BufferAttribute(a, n); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at); }
    g.setIndex(new THREE.BufferAttribute(this.idx, 1).setUsage(THREE.DynamicDrawUsage)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3, -12), 34); g.setDrawRange(0, 0);
    return new THREE.Mesh(g, mat);
  }
  flush() {
    const g = this.g; for (const [k, n] of [['position', 3], ['normal', 3], ['color', 4]]) { const a = g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, this.nv * n); a.needsUpdate = true; }
    g.index.clearUpdateRanges(); g.index.addUpdateRange(0, this.ni); g.index.needsUpdate = true; g.setDrawRange(0, this.ni);
  }
}

// One lit material used everywhere. Vertex alpha > 0 glows; alpha < 0 sways in the wind.
export const shared = { uTime: { value: 0 } };
export const view = { uHeroV: { value: 0 }, uScroll: { value: 0 }, uVA: { value: new THREE.Color() }, uVB: { value: new THREE.Color() }, uVZ: { value: -999 } };
// occl: things between the camera and the hero melt away. veins: glowing cracks in underworld ground (vertex alpha of 5).
export function litMaterial({ dissolve = false, flash = false, glow = 1.6, occl = false, veins = false } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.u = { uGlow: { value: glow }, uCut: { value: 0 }, uFlash: { value: new THREE.Vector4(1, 1, 1, 0) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.u, { uTime: shared.uTime }, view);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;varying vec4 vO;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 wp=modelMatrix*vec4(transformed,1.);vO=vec4(mvPosition.x,wp.y,-mvPosition.z,wp.x);}')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_COLOR_ALPHA\nif(color.a<0.){float w=-color.a;transformed.x+=sin(uTime*1.3+position.z*.6+position.x*.9)*.09*w;transformed.z+=cos(uTime*1.1+position.x*.7)*.06*w;}\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uGlow,uCut,uHeroV,uScroll,uVZ,uTime;uniform vec4 uFlash;uniform vec3 uVA,uVB;varying vec4 vO;
        vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
        float vein(vec2 p){vec2 g=floor(p),f=p-g;float a=8.,b=8.;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 o=vec2(i,j);vec2 q=g+o;q.y=mod(q.y,4096.);float d=length(o+h2(q)*.85-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${veins ? `if(vColor.a>4.){vec2 q=vec2(vO.w,-(vO.z)-uScroll)*.42;float w=vein(q+.25*sin(q.yx*2.1)),z=-vO.z;float k=smoothstep(uVZ+10.,uVZ-10.,z);vec3 c=mix(uVA,uVB,k);float mk=smoothstep(.35,.8,.5+.5*sin(q.x*.9+1.3*sin(q.y*.53))*cos(q.y*.7+q.x*.31));float e=smoothstep(.05,.0,w)*(.1+.75*mk)+.12*mk*smoothstep(.3,.0,w);totalEmissiveRadiance+=c*e*(.6+.25*sin(uTime*1.4+q.x*1.7+q.y))*smoothstep(4.,4.8,vColor.a);}else` : ''}
        totalEmissiveRadiance += vColor.rgb * max(vColor.a, 0.) * uGlow;
        ${occl ? 'float oc=smoothstep(8.3,6.8,vO.z)*smoothstep(.75,1.15,vO.y)*smoothstep(2.5,1.5,abs(vO.x-uHeroV));if(oc>.01){float h=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));if(h<oc*.93)discard;}' : ''}
        ${flash ? 'totalEmissiveRadiance += uFlash.rgb * uFlash.a;' : ''}
        ${dissolve ? 'if(uCut>0.){vec2 q=floor(gl_FragCoord.xy);float h=fract(52.9829189*fract(dot(q,vec2(.06711056,.00583715))));if(h<uCut)discard;}' : ''}`);
  };
  m.customProgramCacheKey = () => `lit${+dissolve}${+flash}${+occl}${+veins}`;
  return m;
}
