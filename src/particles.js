// A fixed pool of soft points per world: sparks, petals, dust, steam, embers.
import * as THREE from 'three';
import { col } from './geo.js';
export class Particles {
  constructor(scene, n, additive) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.z = new Float32Array(n); this.v = new Float32Array(n * 3); this.a = new Float32Array(n * 5); // life, max, grav, drag, size
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aC', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('aS', new THREE.BufferAttribute(this.z, 1)); this.g = g; this.h = { value: 600 };
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { h: this.h },
      vertexShader: 'attribute vec4 aC;attribute float aS;uniform float h;varying vec4 c;void main(){c=aC;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(90.,aS*h/-m.z);}',
      fragmentShader: 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.||c.a<=0.)discard;gl_FragColor=vec4(c.rgb,c.a*' + (additive ? '(1.-d*d)' : 'smoothstep(1.,.8,d)') + ');}' }));
    this.pts.frustumCulled = false; this.pts.renderOrder = 5; scene.add(this.pts);
  }
  add(x, y, z, vx, vy, vz, c, size, life, grav = 0, drag = 0, alpha = 1) {
    const i = this.i; this.i = (i + 1) % this.n; const j = i * 3; c = col(c); this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; this.v[j] = vx; this.v[j + 1] = vy; this.v[j + 2] = vz;
    this.c[i * 4] = c.r; this.c[i * 4 + 1] = c.g; this.c[i * 4 + 2] = c.b; this.c[i * 4 + 3] = alpha; const a = i * 5; this.a[a] = this.a[a + 1] = life; this.a[a + 2] = grav; this.a[a + 3] = drag; this.a[a + 4] = alpha; this.z[i] = size;
  }
  burst(x, y, z, n, c, { speed = 3, size = .1, life = .6, grav = -6, up = 1, drag = 1, alpha = 1 } = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, e = Math.random() * 2 - 1, q = Math.sqrt(1 - e * e), s = speed * (.4 + Math.random() * .8); this.add(x, y, z, Math.cos(a) * q * s, e * s + up, Math.sin(a) * q * s, Array.isArray(c) ? c[i % c.length] : c, size * (.6 + Math.random() * .8), life * (.6 + Math.random() * .7), grav, drag, alpha); } }
  update(dt, scroll, px) { // scroll: how far the road moved toward the camera
    this.h.value = px; for (let i = 0; i < this.n; i++) { const a = i * 5; if (this.a[a] <= 0) continue; const j = i * 3, k = Math.max(0, 1 - this.a[a + 3] * dt); this.a[a] -= dt; this.v[j] *= k; this.v[j + 1] = this.v[j + 1] * k + this.a[a + 2] * dt; this.v[j + 2] *= k; this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt + scroll; if (this.p[j + 1] < .02 && this.a[a + 2] < 0) { this.p[j + 1] = .02; this.v[j + 1] *= -.35; } const f = this.a[a] / this.a[a + 1]; this.c[i * 4 + 3] = this.a[a] <= 0 ? 0 : this.a[a + 4] * Math.min(1, f * 2.5, (1 - f) * 12 + .2); }
    for (const k of ['position', 'aC', 'aS']) this.g.attributes[k].needsUpdate = true;
  }
}
