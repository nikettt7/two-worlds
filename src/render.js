// Draws both worlds with one camera, each into its own slice, then joins them along a living seam.
import * as THREE from 'three';
import { CFG } from './config.js';
import { clamp, damp, lerp } from './util.js';

const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;\n' + fs, uniforms: u, depthTest: false, depthWrite: false });

export class SplitRenderer {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); this.r.autoClear = false; this.r.info.autoReset = false;
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.cam = new THREE.PerspectiveCamera(50, 1, 0.3, 260); this.half = CFG.camera.halfWidth; this.shake = 0; this.scale = 1; this.lift = 0; this.vx = CFG.lane.startX; this.pitch = Math.atan2(CFG.camera.height - CFG.camera.lookY, CFG.camera.dist + CFG.camera.lookAhead);
    const rt = (o) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, ...o });
    this.A = rt({ samples: CFG.render.msaa }); this.B = rt({ samples: CFG.render.msaa }); this.mix = rt({ depthBuffer: false }); this.q1 = rt({ depthBuffer: false }); this.q2 = rt({ depthBuffer: false });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera();
    const U = (this.u = { a: { value: this.A.texture }, b: { value: this.B.texture }, share: { value: .5 }, seam: { value: 1 }, time: { value: 0 }, fade: { value: 0 }, red: { value: 0 }, beat: { value: 0 }, dim: { value: 0 }, asp: { value: 1 }, stir: { value: 0 } });
    this.mJoin = pass(`
      uniform sampler2D a,b;uniform float share,seam,time,fade,red,beat,dim,asp,stir;
      vec3 curve(vec3 c){return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);}
      void main(){
        float y=v.y*9.;
        float w=(sin(y*1.7+time*1.1)*.5+sin(y*3.9-time*1.7)*.3+sin(y*9.1+time*2.6)*.2)*(${CFG.render.seamWobble}+stir*.012)*seam;
        float d=v.x-share-w, k=smoothstep(-.0009,.0009,d);
        vec3 W=vec3(0.),D=vec3(0.);
        if(k<1.&&share>0.){ W=texture2D(a,v).rgb; float l=dot(W,vec3(.3,.59,.11));
          W=mix(W,vec3(l)*vec3(1.02,.98,.95),fade*.72);
          float edge=smoothstep(.55,1.15,length((v-.5)*vec2(1.5,1.35))), seep=exp(-abs(d)*lerpk(red))*red;
          W=mix(W,W*vec3(1.12,.42,.36)+vec3(.05,0.,0.),clamp(red*.35+edge*red*.8+seep*.6+beat*red*.12,0.,.92));
        }
        if(k>0.&&share<1.){ D=texture2D(b,v).rgb*(1.-dim*.72); D=curve(D*1.15); }
        vec3 c=mix(W,D,k);
        if(seam>0.){ float g=exp(-abs(d)*asp*260.), h=exp(-abs(d)*asp*34.);
          vec3 gold=vec3(1.,.72,.34), ember=vec3(1.,.2,.1); vec3 sc=mix(gold,ember,clamp(red+stir*.4,0.,1.));
          c+=sc*(g*1.6+h*.16*(1.+stir))*seam; c=mix(c,vec3(1.,.93,.8),exp(-abs(d)*asp*900.)*.8*seam); }
        gl_FragColor=vec4(c,1.);
      }`.replace('lerpk(red)', '(14.-red*9.)'), U);
    this.ub = { t: { value: null }, d: { value: new THREE.Vector2() } };
    this.mBlur = pass('uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,v).rgb*.227;c+=(texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*.316;c+=(texture2D(t,v+d*3.231).rgb+texture2D(t,v-d*3.231).rgb)*.07;gl_FragColor=vec4(c,1.);}', this.ub);
    this.uf = { t: { value: this.mix.texture }, q: { value: this.q1.texture }, share: U.share, time: U.time, blur: { value: 0 }, whis: { value: 0 }, black: { value: 0 }, cross: { value: 0 }, hurt: { value: 0 }, lowk: { value: 0 }, beat: U.beat };
    this.mFinal = pass(`
      uniform sampler2D t,q;uniform float share,time,blur,whis,black,cross,hurt,lowk,beat;
      float n(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){
        vec2 c0=v-.5; float r=length(c0*vec2(1.25,1.)); vec2 u=v;
        u+=vec2(sin(v.y*14.+time*1.3),cos(v.x*11.+time*1.1))*.0035*blur*smoothstep(.1,.6,r);
        vec3 c=texture2D(t,u).rgb, b=texture2D(q,u).rgb; float dk=step(share,v.x);
        c+=max(b-.42,0.)*mix(.12,.85,dk);
        c=mix(c,b,clamp(blur*smoothstep(.12,.42,r)*1.15,0.,1.));
        float vg=smoothstep(.35,.95,r); c*=1.-vg*(mix(.1,.45,dk)+blur*.4+whis*.18+lowk*.25);
        c=mix(c,vec3(.55,.02,.02),clamp(vg*(hurt*.9+lowk*(.16+beat*.22)),0.,.85));
        c+=cross*vec3(1.,.8,.55)*exp(-abs(v.x-share)*9.)*.5;
        c*=1.-black; c=clamp(c,0.,1.); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
        gl_FragColor=vec4(c+(n(v+fract(time))-.5)/255.,1.);
      }`, this.uf);
    this.fx = { cross: 0, hurt: 0 }; this.acc = 0; this.frames = 0; this.fps = 60; this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() {
    const W = innerWidth, H = Math.max(1, innerHeight), pr = Math.min(devicePixelRatio || 1, CFG.render.maxPixelRatio) * this.scale;
    this.r.setPixelRatio(pr); this.r.setSize(W, H, false); this.w = Math.max(8, Math.floor(W * pr)); this.h = Math.max(8, Math.floor(H * pr));
    for (const t of [this.A, this.B, this.mix]) t.setSize(this.w, this.h); this.qw = Math.max(4, this.w >> 2); this.qh = Math.max(4, this.h >> 2); this.q1.setSize(this.qw, this.qh); this.q2.setSize(this.qw, this.qh);
    const C = CFG.camera, asp = W / H, D = this.depth = C.dist * Math.cos(this.pitch) + (C.height - C.lookY) * Math.sin(this.pitch); let v = 2 * Math.atan(C.halfWidth / D / asp); v = Math.min(v, C.maxVfov * Math.PI / 180); this.half = Math.tan(v / 2) * asp * D; this.cam.fov = v * 180 / Math.PI; this.cam.aspect = asp; this.u.asp.value = asp;
  }
  // Drops resolution a little when a machine can't hold the target, and restores it when it can.
  adapt(dt) {
    if (dt > .3) return; if ((this.warmup = (this.warmup || 0) + dt) < 3) return; this.acc += dt; this.frames++; if (this.acc < 1) return; this.fps = this.frames / this.acc; this.acc = 0; this.frames = 0; if (document.hidden) return;
    const T = CFG.render.targetFps; if (this.fps < T * .85 && this.scale > CFG.render.minScale) { this.scale = Math.max(CFG.render.minScale, this.scale * .86); this.good = 0; this.resize(); } else if (this.fps > T * .97 && this.scale < 1) { if (++this.good > 8) { this.good = 0; this.scale = Math.min(1, this.scale * 1.08); this.resize(); } } else this.good = 0;
  }
  get share() { return clamp(.5 - this.vx / CFG.lane.shareSpan); }
  follow(x, dt, snap, tilt = 0) {
    const C = CFG.camera; this.vx = snap ? x : damp(this.vx, x, C.smooth, dt); this.shake = damp(this.shake, 0, C.shakeDecay, dt); this.t = (this.t || 0) + dt;
    const k = this.half / 8, X = this.vx * k, sh = this.shake * .22, t = this.t; // k keeps the seam pinned to x = 0 at the hero's depth
    this.cam.position.set(X + Math.sin(t * 61) * sh * .35, C.height + Math.sin(t * 53) * sh + this.lift, C.dist); this.tilt = damp(this.tilt || 0, tilt, 3.5, dt); this.cam.rotation.set(-this.pitch - this.tilt, 0, Math.sin(t * 47) * sh * .06); this.cam.updateMatrixWorld();
  }
  _draw(scene, rt, x0, x1) {
    const w = x1 - x0; if (w <= 0) return; const { r, cam } = this; cam.setViewOffset(this.w, this.h, x0, 0, w, this.h); rt.viewport.set(x0, 0, w, this.h); rt.scissor.set(x0, 0, w, this.h); rt.scissorTest = true;
    r.setRenderTarget(rt); r.clear(); r.render(scene, cam);
  }
  _quad(m, rt) { this.quad.material = m; this.r.setRenderTarget(rt); this.r.render(this.qs, this.qc); }
  render(warm, dark, time) {
    const s = this.share, W = this.w, m = Math.ceil(W * .03), u = this.u; this.r.info.reset();
    u.share.value = s; u.seam.value = clamp(Math.min(s, 1 - s) * 30); u.time.value = time; this.uf.cross.value = this.fx.cross; this.uf.hurt.value = this.fx.hurt;
    if (s > 0) this._draw(warm, this.A, 0, Math.min(W, Math.ceil(s * W) + m)); if (s < 1) this._draw(dark, this.B, Math.max(0, Math.floor(s * W) - m), W);
    this.cam.clearViewOffset(); this._quad(this.mJoin, this.mix);
    this.ub.t.value = this.mix.texture; this.ub.d.value.set(1 / this.qw, 0); this._quad(this.mBlur, this.q2); this.ub.t.value = this.q2.texture; this.ub.d.value.set(0, 1 / this.qh); this._quad(this.mBlur, this.q1);
    if (this.uf.blur.value > .01) for (const k of [2, 3]) { this.ub.t.value = this.q1.texture; this.ub.d.value.set(k / this.qw, 0); this._quad(this.mBlur, this.q2); this.ub.t.value = this.q2.texture; this.ub.d.value.set(0, k / this.qh); this._quad(this.mBlur, this.q1); }
    this._quad(this.mFinal, null);
  }
}
