// The crowd at the seam, the fight, and everything that flies.
import * as THREE from 'three';
import { CFG } from './config.js';
import { angDelta, clamp, damp, lerp, rng } from './util.js';
import { Enemy, NAMES } from './enemies.js';
import { MeshWriter } from './geo.js';

const V = CFG.villain;
export class Combat {
  constructor(game) {
    this.g = game; this.list = []; this.timer = 0; this.arrivals = 0; this.tokens = 0; this.fighting = false; this.beaten = new Set(); this.R = rng(CFG.seed + 7); this.bolts = []; this.waves = []; this.nextAmbush = CFG.ambush.firstAfter; this.lull = 0; this.kills = 0; this.late = [];
    const S = game.dark.scene, w = new MeshWriter(600, 1000); w.crystal(0, -.25, 0, .13, .5, '#bff0ff', { glow: 2 }); this.boltGeo = w.build();
    const n = (this.tn = 16); this.tp = new Float32Array(n * 6); this.ta = new Float32Array(n * 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.tp, 3)); g.setAttribute('a', new THREE.BufferAttribute(this.ta, 1)); const ix = []; for (let i = 0; i < n - 1; i++) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } g.setIndex(ix); this.trail = [];
    this.trailMesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute float a;varying float v;void main(){v=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float v;void main(){gl_FragColor=vec4(vec3(1.,.66,.28)*v*v*.9,v*v*.6);}' })); this.trailMesh.frustumCulled = false; S.add(this.trailMesh);
    this.ringGeo = new THREE.RingGeometry(.9, 1, 48).rotateX(-Math.PI / 2); this.beam = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#9fc4ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.beam.visible = false; S.add(this.beam); this._a = new THREE.Vector3(); this._b = new THREE.Vector3();
  }
  get sworn() { return this.list.filter((e) => !e.dead && !e.ambient); } // villains that came for him, as opposed to cave wildlife
  get crowd() { return this.list.filter((e) => e.waiting && !e.dead); }
  nearest(x, s, r) { let b = null, m = r; for (const e of this.list) if (!e.dead && !e.waiting) { const d = Math.hypot(e.x - x, e.s - s) - e.radius * .5; if (d < m) { m = d; b = e; } } return b; }

  prewarm() { const L = Object.keys(V.types).map((t, i) => { const e = new Enemy(this.g, t, 2 + i, this.g.hero.s + 6, true); e.appear = 1; e.decal.visible = e.bar.visible = true; e.animate(.016); return e; }), S = this.g.dark.scene; this.bolt(L[2], 0, 1); this.pulse(3, 4, 2, '#fff', 1); this.beam.visible = this.trailMesh.visible = true; this.g.view.r.compile(S, this.g.view.cam); const v = this.g.view, x = v.vx; v.vx = 4; v.render(this.g.warm.scene, S, 0); v.vx = x; this.clearShots(); this.beam.visible = false; for (const e of L) e.dispose(); }

  // ---- arrivals ----
  add(type, x, s, ambient) { const e = new Enemy(this.g, type, x, s, ambient); this.list.push(e); return e; }
  spawn(type) {
    if (this.sworn.length >= CFG.heart.villainMax) return null; const h = this.g.hero; this.arrivals++;
    if (!type) { const n = this.arrivals, left = V.storyOrder.filter((k) => !this.beaten.has(k) && !this.list.some((e) => e.type === k)); if (n >= V.storyFirst && (n - V.storyFirst) % V.storyEvery === 0 && left.length) type = left[0]; else { const T = Object.entries(V.types).filter(([, t]) => t.weight), sum = T.reduce((a, [, t]) => a + t.weight, 0); let r = this.R() * sum; for (const [k, t] of T) if ((r -= t.weight) <= 0) { type = k; break; } } }
    const e = this.add(type || 'skitter', 6 + this.R() * 4, h.s + 8 + this.R() * 5); e.waiting = !h.inDark; this.g.sfx.play('growl', { x: 6, type: e.type }); if (e.story) this.g.ui.toast(e.name, { guilt: 'It drags its chains up to the line and stops.', pile: 'It settles beside the road and rustles.', hollow: 'The light goes thin where it stands.' }[e.type]);
    return e;
  }
  spawnStory() { const k = V.storyOrder.find((q) => !this.list.some((e) => e.type === q)); if (k) { this.beaten.delete(k); this.spawn(k); } }
  evolveAll() { for (const e of this.list) if (!e.dead) { const n = Math.min(2, e.evo + 1); e.age = Math.max(e.age, V.evolve[n - 1]); e.evolve(n); } }
  killAll() { for (const e of [...this.list]) if (!e.dead) this.kill(e); }
  reset(n) { for (const e of this.list) e.dispose(); this.list = []; this.clearShots(); this.timer = 0; this.tokens = 0; for (let i = 0; i < n; i++) this.spawn(['skitter', 'wisp', 'skitter'][i % 3]); }
  clearShots() { for (const b of this.bolts) this.g.dark.scene.remove(b.m); for (const w of this.waves) this.g.dark.scene.remove(w.m); this.bolts = []; this.waves = []; }

  onCross(dark) {
    const h = this.g.hero; this.tokens = 0;
    if (dark) { const weak = this.g.heart < CFG.armor.weakBelow, A = CFG.armor; this.lull = weak ? A.mercyLull : .7; for (const e of this.list) { e.waiting = false; e.setState('chase'); e.cool = .5 + this.R() * 1.6; const dx = e.x - h.x, ds = e.s - h.s, d = Math.hypot(dx, ds) || 1; if (d < A.shockRadius) { const k = (weak ? 9 : 4) * (1 - d / A.shockRadius); e.vx += dx / d * k; e.vs += ds / d * k; e.stun = weak ? A.shockStun : .45; if (weak) this.late.push([.45, e, A.shockDamage, dx / d, ds / d]); } }
      this.pulse(h.x, h.s, weak ? A.shockRadius : 3, '#ffc46b', .5); this.g.dark.fx.burst(h.x, 1, 0, 26, '#ffc46b', { speed: 5, size: .16 }); }
    else { this.clearShots(); for (const e of this.list) { if (e.ambient) { e.dead = true; e.t = 0; e.quiet = true; } else { e.waiting = !e.dead; e.setState('chase'); e.decal.visible = false; e.stun = 0; } } }
  }

  // ---- blows ----
  heroStrike(i, aim) {
    const g = this.g, h = g.hero, A = CFG.attack, fin = i === 2, R = A.range[i] * (g.gear.has('pen') ? CFG.gear.pen.range : 1); let hits = 0;
    for (const e of this.list) { if (e.dead || e.waiting) continue; const dx = e.x - h.x, ds = e.s - h.s, d = Math.hypot(dx, ds) || .01; if (d - e.radius > R || (d > e.radius + .6 && Math.abs(angDelta(aim, Math.atan2(-dx, ds))) > A.arc[i] / 2)) continue; hits++; this.hit(e, A.damage[i] * (fin && g.gear.has('letter') ? CFG.gear.letter.finisher : 1), dx / d, ds / d, A.knock[i], fin); }
    for (const b of this.bolts) if (!b.back && Math.hypot(b.x - h.x, b.s - h.s) < R + .4) { b.back = true; b.vx *= -1.5; b.vs *= -1.5; b.life = 2; hits++; g.sfx.play('parry'); g.dark.fx.burst(b.x, 1.1, h.s - b.s, 10, '#bff0ff', { speed: 4 }); }
    if (hits) { g.hitstop = A.hitstop[i]; g.shake(fin ? .5 : .22); }
    if (fin) this.g.dark.fx.burst(h.x - Math.sin(aim) * 1.5, .15, -Math.cos(aim) * 1.5, 12, '#ffb56b', { speed: 3.5, size: .13 });
  }
  hit(e, n, fx, fs, kb, fin) {
    const g = this.g, z = g.hero.s - e.s, know = g.facts.has('know:' + e.type); let m = 1;
    if (e.story) {
      if (e.type === 'guilt') { if (know && fin && !e.broken) { e.broken = true; e.stun = 1.6; g.sfx.play('chains'); g.ui.toast('The chains break'); g.dark.fx.burst(e.x, 1.6, z, 40, '#c8ccd8', { speed: 6, size: .14 }); } m = e.broken ? V.weakBonus : V.resist; }
      if (e.type === 'pile') m = know ? (e.state === 'absorb' || e.state === 'recover' ? V.weakBonus : 1) : V.resist; if (e.type === 'hollow') m = know ? V.weakBonus : V.resist;
      if (m === V.resist && !e.told) { e.told = true; g.ui.toast('It barely notices', know ? 'Finish the combo to break the chains.' : 'Someone on the warm side might know why.'); }
      if (e.state === 'absorb' && e.t > .15) { e.absorbT = V.pileAbsorb.every; e.setState('recover'); e.stun = know ? 1.3 : .3; }
    }
    e.damage(n * m, fx, fs, kb); if (!e.story && e.radius < .8 || fin && !e.story) { if (e.state === 'wind') this.tokens = Math.max(0, this.tokens - 1); e.stun = Math.max(e.stun, fin ? .55 : .3); }
    g.sfx.play('hit', { heavy: fin, big: e.radius > .8, x: e.x }); g.dark.fx.burst(e.x - fx * .3, 1.1, z + fs * .3, fin ? 18 : 10, e.type === 'pile' ? ['#fffaf0', '#e5d9bd'] : ['#ffd08a', '#ff6a3c'], { speed: fin ? 6 : 4, size: .13, life: .45 }); if (e.hp <= 0) this.kill(e);
  }
  kill(e) {
    const g = this.g; if (e.dead) return; if (e.state === 'wind') this.tokens = Math.max(0, this.tokens - 1); const had = this.sworn.length; e.dead = true; e.t = 0; e.decal.visible = false; this.kills++; if (!g.dead) g.gain(CFG.heart.defeatGain); g.sfx.play('die-villain', { big: e.radius > .8, x: e.x });
    const z = g.hero.s - e.s; g.dark.fx.burst(e.x, 1.2, z, e.story ? 70 : 30, ['#ffc46b', '#ff7a4a', '#fff0c8'], { speed: e.story ? 6 : 3.5, size: .16, life: 1.1, grav: 2, drag: 2 });
    if (e.story) { this.beaten.add(e.type); g.facts.add('beat:' + e.type); g.ui.toast(`${e.name} is gone`, { guilt: 'Somewhere, Margaret is looking at the phone.', pile: 'Daniel would want to know there is time.', hollow: 'A light has come on in the café.' }[e.type], 4.5); g.shake(.8); }
    if (!e.ambient && had > 0 && this.sworn.length === 0) { g.gain(CFG.heart.clearGain); g.sfx.play('clear'); this.pulse(g.hero.x, g.hero.s, 14, '#ffe2ae', 1.2); if (!e.story) g.ui.toast('Nothing is waiting', 'His heart is whole again. Go home and rest.', 4.5); this.timer = 0; }
  }

  // ---- things in the air ----
  bolt(e, fx, fs) { const m = new THREE.Mesh(this.boltGeo, e.mat); m.rotation.set(-Math.PI / 2, Math.atan2(-fx, fs), 0, 'YXZ'); this.g.dark.scene.add(m); this.bolts.push({ m, x: e.x + fx * .7, s: e.s + fs * .7, vx: fx * V.boltSpeed, vs: fs * V.boltSpeed, life: V.boltLife, from: e }); }
  wave(e) { const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: '#ff6a3c', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.g.dark.scene.add(m); this.waves.push({ m, x: e.x, s: e.s, r: .5, v: 7, max: 8, hurts: e }); this.g.shake(.4); }
  pulse(x, s, max, color, time) { const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.g.dark.scene.add(m); this.waves.push({ m, x, s, r: .3, v: max / time, max }); }
  fxEvolve(e) { this.g.sfx.play('evolve', { x: e.x }); this.g.dark.fx.burst(e.x, 1.3, this.g.hero.s - e.s, 36, ['#ff5a3c', '#ffc04a'], { speed: 4, size: .17, life: .9, grav: 1 }); this.pulse(e.x, e.s, 2.4, '#ff5a3c', .5); this.g.hintOnce('evolve', 'One of them has grown. Waiting makes them stronger.', 6); }
  fxSlam(x, s, R) { this.g.shake(.45); this.g.dark.fx.burst(x, .1, this.g.hero.s - s, 26, ['#a06a5c', '#ff7a4a'], { speed: 5, size: .2, life: .6 }); this.pulse(x, s, R, '#ff7a4a', .3); }
  fxSweep(e, R) { const n = 26, z = this.g.hero.s - e.s; for (let i = 0; i < n; i++) { const a = e.yaw + lerp(-1.6, 1.6, i / n); this.g.dark.fx.add(e.x - Math.sin(a) * R * .85, .7, z - Math.cos(a) * R * .85, -Math.sin(a) * 2, 1, -Math.cos(a) * 2, i % 2 ? '#c8ccd8' : '#ff9a5c', .17, .45, -4, 1); } this.g.shake(.35); }
  fxBeam(e, fx, fs) { this.beam.visible = true; this.beamT = .3; this.beamE = [e.x + fx * 4.5, 1.3, e.s + fs * 4.5, e.yaw]; this.g.shake(.3); }
  fxAbsorb(e, dt) { for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28, r = 3 + Math.random(), z = this.g.hero.s - e.s; this.g.dark.fx.add(e.x + Math.cos(a) * r, .3 + Math.random() * 2, z + Math.sin(a) * r, -Math.cos(a) * r * 1.6, .4, -Math.sin(a) * r * 1.6, '#f4ecd8', .16, .6, 0, 0, .8); } }
  absorbNearby(p) { const e = this.list.find((q) => q !== p && !q.dead && !q.story && q.type === 'skitter' && Math.hypot(q.x - p.x, q.s - p.s) < 5); if (e) { p.hp += e.hp; p.maxHp += e.hp; p.grown = Math.min(V.pileAbsorb.maxGrow, p.grown + .1); e.dead = true; e.t = 0; e.quiet = true; e.decal.visible = false; } }

  update(dt, real) {
    const g = this.g, h = g.hero; h.radius0 = .4; if (!g.playing) return this.show(dt);
    this.lull = Math.max(0, this.lull - dt); const dark = h.inDark, live = this.list.filter((e) => !e.dead);
    if (!dark && !g.dead) { this.timer += real; if (this.timer >= CFG.heart.villainEvery) { this.timer -= CFG.heart.villainEvery; this.spawn(); } }
    // cave wildlife ambushes him as he explores
    if (dark && !g.dead) { if (live.length === 0) { this.nextAmbush -= Math.max(0, g.scroll); if (this.nextAmbush <= 0) { const A = CFG.ambush; this.nextAmbush = A.everyMin + this.R() * (A.everyMax - A.everyMin); const n = A.sizeMin + Math.floor(this.R() * (A.sizeMax - A.sizeMin + 1)); for (let i = 0; i < n; i++) this.add(this.R.pick(['skitter', 'skitter', 'wisp', 'brute']), clamp(h.x + (i - 1) * 2.6 + this.R() - .5, 1.5, 11.5), h.s + 10 + this.R() * 3, true); g.sfx.play('growl', { type: 'brute' }); } } }
    for (const l of this.late) if ((l[0] -= dt) <= 0 && !l[1].dead && dark) { const e = l[1]; e.damage(l[2], l[3], l[4], 2); if (e.hp <= 0) this.kill(e); } this.late = this.late.filter((l) => l[0] > 0);
    const many = live.length >= 8, tk = g.heart < CFG.armor.mercyBelow ? CFG.armor.mercyAttackers : many ? V.attackersMany : V.attackers; this.tokens = live.filter((e) => e.state === 'wind').length; let slot = 0, near = 99, light = 0;
    for (const e of this.list) {
      if (e.dead) { e.t += dt; if (e.t > .7) { e.gone = true; e.dispose(); } else e.animate(dt); continue; }
      if (e.waiting) e.aiWait(dt, slot++); else if (dark && !g.dead) { e.aiFight(dt, tk); const d = Math.hypot(e.x - h.x, e.s - h.s); near = Math.min(near, d); if (e.type === 'hollow' && d < V.hollowRadius + 3) { const s = g.gear.has('candle') ? .35 : 1; light = Math.max(light, clamp(1.4 - d / (V.hollowRadius + 3)) * s); if (d < V.hollowRadius) g.peace = Math.max(0, g.peace - V.hollowPeaceDrain * s * dt); } if (e.s < h.s - 12) e.s = h.s + 9; }
      else { e.vx = damp(e.vx, 0, 5, dt); e.vs = damp(e.vs, 0, 5, dt); e.windK = damp(e.windK, 0, 5, dt); e.decal.visible = false; }
    }
    for (let i = 0; i < live.length; i++) { const a = live[i]; for (let j = i + 1; j < live.length; j++) { const b = live[j], dx = b.x - a.x, ds = b.s - a.s, d = Math.hypot(dx, ds) || .01, m = (a.radius * a.scale + b.radius * b.scale) * .95; if (d < m) { const k = (m - d) / d * .5 * Math.min(1, dt * 10); a.x -= dx * k; a.s -= ds * k; b.x += dx * k; b.s += ds * k; } } if (dark && !a.waiting) { const dx = a.x - h.x, ds = a.s - h.s, d = Math.hypot(dx, ds) || .01, m = a.radius * a.scale + .35; if (d < m && h.mode !== 'dodge') { a.x += dx / d * (m - d) * .6; a.s += ds / d * (m - d) * .6; h.x = Math.max(.01, h.x - dx / d * (m - d) * .4); } } a.x = Math.max(.75, a.x); }
    this.fighting = dark && !g.dead && near < 14; this.near = near; g.dim = light; this.list = this.list.filter((e) => !e.gone); g.ui.boss(dark ? live.find((e) => e.story && Math.hypot(e.x - h.x, e.s - h.s) < 12) : null);
    this.show(dt);
  }
  show(dt) {
    const g = this.g, h = g.hero, S = g.dark.scene; for (const e of this.list) if (!e.dead) e.animate(dt);
    for (const b of this.bolts) { b.x += b.vx * dt; b.s += b.vs * dt; b.life -= dt; b.m.position.set(b.x, 1.1, h.s - b.s); if (Math.random() < .6) g.dark.fx.add(b.x, 1.1, h.s - b.s, 0, .3, 0, b.back ? '#ffc46b' : '#7fd8ff', .13, .35); if (!b.back && b.life > 0 && Math.hypot(b.x - h.x, b.s - h.s) < .55) { if (h.invuln <= 0) { g.hurt(CFG.heart.hitCost, b); b.life = 0; } } if (b.back) for (const e of this.list) if (!e.dead && Math.hypot(b.x - e.x, b.s - e.s) < e.radius + .4) { this.hit(e, 30, 0, 0, 2, false); b.life = 0; break; } if (b.x < .1 || b.life <= 0) { b.life = 0; S.remove(b.m); } }
    this.bolts = this.bolts.filter((b) => b.life > 0);
    for (const w of this.waves) { w.r += w.v * dt; const k = w.r / w.max; w.m.position.set(w.x, w.hurts ? .22 : .1, h.s - w.s); w.m.scale.set(w.r, 1, w.r); w.m.material.opacity = Math.max(0, 1 - k) * .95; if (w.hurts && !w.done && Math.abs(Math.hypot(h.x - w.x, h.s - w.s) - w.r) < .45) { if (g.hurt(CFG.heart.hitCost, w)) w.done = true; } if (k >= 1) { S.remove(w.m); w.m.material.dispose(); } }
    this.waves = this.waves.filter((w) => w.r < w.max);
    if (this.beam.visible) { this.beamT -= dt; const [x, y, s, yaw] = this.beamE; this.beam.position.set(x, y, h.s - s); this.beam.rotation.y = yaw; const k = clamp(this.beamT / .3); this.beam.scale.set(1.3 * k, .8 * k, 9); this.beam.material.opacity = k; if (this.beamT <= 0) this.beam.visible = false; }
    // sword ribbon
    const on = h.mode === 'attack' && h.t / CFG.attack.time[h.combo] > .22 && h.t / CFG.attack.time[h.combo] < .72, wp = h.dark.b.wp; for (const t of this.trail) { t[2] += g.scroll; t[5] += g.scroll; t[6] -= dt * 9; } if (on) { h.dark.group.updateMatrixWorld(true); const a = this._a.set(0, 0, -.45).applyMatrix4(wp.matrixWorld), b = this._b.set(0, 0, -1.68).applyMatrix4(wp.matrixWorld); this.trail.push([a.x, a.y, a.z, b.x, b.y, b.z, 1]); }
    this.trail = this.trail.filter((t) => t[6] > 0).slice(-this.tn); this.trailMesh.visible = this.trail.length > 1; if (this.trailMesh.visible) { for (let i = 0; i < this.tn; i++) { const t = this.trail[Math.min(i, this.trail.length - 1)]; for (let j = 0; j < 6; j++) this.tp[i * 6 + j] = t[j]; this.ta[i * 2] = 0; this.ta[i * 2 + 1] = t[6]; } const G = this.trailMesh.geometry; G.attributes.position.needsUpdate = G.attributes.a.needsUpdate = true; }
  }
}
