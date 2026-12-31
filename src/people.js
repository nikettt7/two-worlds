// Neighbours: who stands where, what they say next, and the conversation box.
import * as THREE from 'three';
import { CFG } from './config.js';
import { clamp, damp, dampAng, hash, rng } from './util.js';
import { MeshWriter, litMaterial } from './geo.js';
import { Humanoid, CLIPS, POSES, WAVE, P, C, NCH, newPose, mixInto } from './rig.js';
import { PEOPLE, GEAR, stranger, LOOKS, CONCERN } from './stories.js';
const $ = (s) => document.querySelector(s), L = CFG.chunk.length;

export class People {
  constructor(game) {
    this.g = game; this.mat = litMaterial({ occl: true }); this.cast = {}; this.active = []; this.R = rng(CFG.seed + 31); this.met = 0; this.strangers = 0;
    const add = (key, look) => { const h = new Humanoid(look, this.mat); h.group.visible = false; game.warm.scene.add(h.group); const b = new THREE.Mesh(this.bubble(), this.mat); h.group.add(b); b.position.y = 2.25 * (look.scale || 1); return { key, body: h, bub: b, pose: newPose(), over: newPose(), q: null }; };
    for (const k in PEOPLE) { this.cast[k] = Object.assign(add(k, PEOPLE[k].look), { who: PEOPLE[k] }); } this.extras = LOOKS.map((l, i) => add('x' + i, { shoes: '#4a3630', ...l }));
    for (const q of game.warm.ring.slots) if (q.i !== null) this.populate(q, q.i);
    $('#talk').addEventListener('click', (e) => { if (!e.target.closest('button')) this.next(); });
  }
  bubble() { if (this._b) return this._b; const w = new MeshWriter(2000, 3000); w.rbox(0, 0, 0, .5, .32, .1, '#fffaf0', { r: .05, glow: .25 }); w.cone(0, .02, 0, .07, .16, '#fffaf0', { rx: Math.PI, glow: .25 }); for (const x of [-.12, 0, .12]) w.sph(x, .16, .05, .035, '#d9483b', { lo: 1 }); for (const x of [-.12, 0, .12]) w.sph(x, .16, -.05, .035, '#d9483b', { lo: 1 }); return (this._b = w.build()); }

  // ---- who is here ----
  release(p) { p.q = null; p.body.group.visible = false; this.active = this.active.filter((a) => a !== p); }
  populate(q, i) {
    for (const p of [...this.active]) if (p.q === q && this.g.dialogue?.npc !== p) this.release(p); if (i < 0) return; const R = rng(hash(CFG.seed, i, 6)), type = q.type; let spots = q.spots.slice();
    const put = (p, sp) => { Object.assign(p, { q, qi: i, x: sp.x, s: i * L + sp.s, yaw: sp.yaw, home: sp.yaw, wave: 0, t: R() * 9, sit: !!sp.sit, walk: sp.walk || 0, spd: 0, phase: R(), seatY: sp.y }); p.body.group.visible = true; this.active.push(p); };
    const free = (p) => p && !p.q, key = spots.find((s) => s.key), kp = key && this.cast[key.key]; if (free(kp)) { put(kp, key); spots = spots.filter((s) => s !== key); }
    if (type === 'school' && this.g.facts.has('beat:pile') && free(this.cast.daniel)) put(this.cast.daniel, spots.pop());
    const pool = R.shuffle(Object.values(this.cast).filter((p) => free(p) && p.who.at.includes(type) && !['margaret', 'daniel', 'luca'].includes(p.key))).sort((a, b) => (this.fresh(b.who, b.key) ? 1 : 0) - (this.fresh(a.who, a.key) ? 1 : 0));
    const road = type === 'road', want = road ? (R.chance(.85) ? 1 : 0) : type === 'park' ? 2 : R.chance(.55) ? 1 : 0;
    for (let n = 0; n < want && spots.length; n++) { const named = pool.length && (!road || R.chance(.6) || i === 0) ? pool.shift() : null, p = named || this.extras.find(free); if (!p) break; if (!named) { p.who = stranger(R, this.strangers++); p.key = 'x' + i + '-' + n; } if (named?.who.sits && q.seats.length) { const st = q.seats[0]; st.taken = true; put(named, { ...st, sit: true }); continue; } const sp = spots.splice(Math.floor(R() * spots.length), 1)[0]; put(p, road && !named && R.chance(.5) ? { x: -5.05, s: 20, yaw: Math.PI, walk: 1 } : sp); }
  }
  // the next unheard stage, or null for small talk
  fresh(who, key) { const F = this.g.facts; for (let n = 0; n < who.stages.length; n++) { if (F.has(`seen:${key}:${n}`)) continue; const s = who.stages[n]; if (s.when && !s.when(F)) { if (s.skip) continue; return null; } return { n, s }; } return null; }

  near() {
    const g = this.g, h = g.hero; if (h.inDark || h.mode !== 'free' || g.dead) return null; let best = null, m = 99;
    for (const p of this.active) { const d = Math.hypot(p.x - h.x, p.s - h.s); if (d < CFG.people.talkRange && d < m) { m = d; best = { p, x: p.x, s: p.s, y: p.sit ? 1.9 : 2.75 * (p.body.look.scale || 1), text: g.facts.has('met:' + p.key) ? `Talk to ${p.who.name}` : 'Say hello' }; } }
    for (const q of g.warm.ring.slots) if (q.i !== null && Math.abs(q.i * L + 12 - h.s) < 20) for (const st of q.seats) { if (st.taken) continue; const d = Math.hypot(st.x - h.x, q.i * L + st.s - h.s) + .3; if (d < CFG.people.sitRange && d < m) { m = d; best = { seat: st, x: st.x, s: q.i * L + st.s, y: 1.5, text: st.label }; } } return best;
  }
  interact(input) {
    const g = this.g; if (!g.playing) return; if (g.dialogue) { g.ui.prompt(null); this.drive(input); return; } const n = this.near(); this.target = n; if (!n) return g.ui.prompt(null); const p = g.project(n.x, n.y, g.hero.s - n.s); g.ui.prompt(n.text, p.x, p.y); g.hintOnce('talk', 'Press [E] to talk, or to sit and rest.', 5);
    if (input.take('KeyE')) { if (n.p) this.open(n.p); else { const h = g.hero; h.x = n.seat.x; h.s = n.s; h.aim = n.seat.yaw; h.seatY = n.seat.y; h.vx = h.vs = 0; h.set('sit'); g.sfx.play('cloth'); g.sfx.play('cup', { vol: g.warm.indoors(h.x, h.s) ? 1 : 0 }); g.hintOnce('rest', 'Resting brings peace of mind back faster.', 5); } }
  }

  // ---- conversation ----
  open(p) {
    const g = this.g, f = this.fresh(p.who, p.key), known = g.facts.has('met:' + p.key); let lines = f ? [...f.s.lines] : [p.who.idle[Math.floor(Math.random() * p.who.idle.length)]]; if (f && g.heart < 41) lines.unshift(CONCERN[Math.floor(Math.random() * 3)]);
    g.dialogue = { npc: p, lines, at: -1, stage: f?.n, text: '', shown: 0, pick: 0 }; g.facts.add('met:' + p.key); $('#talk').style.setProperty('--c', p.who.color); $('#talk .who').textContent = p.who.name; g.ui.show('#talk', true); g.ui.show('#hint', false); this.next(true); if (!known) this.met++;
  }
  drive(input) {
    const d = this.g.dialogue, dt = 1 / 60; if (d.choices) { for (let i = 0; i < d.choices.length; i++) if (input.take('Digit' + (i + 1), 'Numpad' + (i + 1))) return this.choose(i); if (input.take('ArrowDown', 'KeyS')) this.mark(d.pick + 1); if (input.take('ArrowUp', 'KeyW')) this.mark(d.pick - 1); if (input.take('KeyE', 'Enter', 'Space')) this.choose(d.pick); } else if (input.take('KeyE', 'Space', 'Enter')) this.next();
  }
  mark(i) { const d = this.g.dialogue, b = $('#talk .choices').children; d.pick = (i + b.length) % b.length; [...b].forEach((e, k) => e.firstChild.classList.toggle('on', k === d.pick)); }
  next(first) {
    const g = this.g, d = g.dialogue; if (!d || d.choices) return; if (!first && d.shown < d.text.length) { d.shown = d.text.length; $('#talk .line').textContent = d.text; return; }
    const e = d.lines[++d.at]; $('#talk .choices').replaceChildren(); if (e === undefined) return this.finish(); if (typeof e === 'string' || typeof e === 'function') { d.text = typeof e === 'function' ? e(g.facts) : e; d.shown = 0; $('#talk .line').textContent = ''; return; }
    if (e.ask) { d.choices = e.ask; $('#talk .choices').replaceChildren(...e.ask.map(([t], i) => { const li = document.createElement('li'), b = document.createElement('button'); b.textContent = t; b.onclick = (ev) => { ev.stopPropagation(); this.choose(i); }; li.append(b); return li; })); this.mark(0); return; }
    if (e.know) g.facts.add('know:' + e.know); if (e.set) g.facts.add(e.set); if (e.give && !g.gear.has(e.give)) { g.gear.add(e.give); d.gift = e.give; g.sfx.play('gift'); g.ui.gear([...g.gear].map((k) => GEAR[k][0])); } this.next(true);
  }
  choose(i) { const d = this.g.dialogue, c = d.choices[i]; if (!c) return; d.choices = null; this.g.sfx.play('choose'); if (c[2]) this.g.facts.add(c[2]); d.lines.splice(d.at + 1, 0, ...c[1]); this.next(true); }
  finish() {
    const g = this.g, d = g.dialogue; if (d.stage !== undefined) { g.facts.add(`seen:${d.npc.key}:${d.stage}`); g.peace = Math.min(CFG.peace.max, g.peace + CFG.peace.newTalk); g.sfx.play('peace'); this.talks = (this.talks || 0) + 1; for (let i = 0; i < 10; i++) g.warm.fx.add(g.hero.x + (Math.random() - .5), 1 + Math.random(), (Math.random() - .5), 0, .8 + Math.random(), 0, '#9ad8f5', .1, 1.3); }
    if (d.gift) g.ui.toast(GEAR[d.gift][0], GEAR[d.gift][1], 4.5); this.close();
  }
  leave() { if (this.g.dialogue) this.close(); }
  close() { this.g.dialogue = null; this.g.ui.show('#talk', false); document.activeElement?.blur(); }
  wave() { const h = this.g.hero; for (const p of this.active) if (Math.hypot(p.x - h.x, p.s - h.s) < 11 && !p.sit) p.wave = 1.6 + Math.random() * .4; }

  update(dt) {
    const g = this.g, h = g.hero, d = g.dialogue, t = g.time; if (d && !d.choices && d.shown < d.text.length) { const a = Math.floor(d.shown); d.shown = Math.min(d.text.length, d.shown + dt * CFG.people.textSpeed); const b = Math.floor(d.shown); if (b > a) { $('#talk .line').textContent = d.text.slice(0, b); if (Math.floor(b / CFG.people.blipEvery) !== Math.floor(a / CFG.people.blipEvery) && /\w/.test(d.text[b - 1] || '')) g.sfx.play('blip', { pitch: d.npc.who.pitch, ch: d.text.charCodeAt(b - 1) }); } }
    for (const p of [...this.active]) {
      const z = h.s - p.s, dx = h.x - p.x, dist = Math.hypot(dx, z); if (p.qi < Math.floor(h.s / L) - CFG.chunk.behind && d?.npc !== p) { this.release(p); continue; } p.t += dt; p.wave = Math.max(0, p.wave - dt); const talking = d?.npc === p, close = dist < 5 && !h.inDark; let go = 0; if (p.walk && !talking && dist > 3.2 && p.s > p.qi * L + 1) go = 1.15; p.spd = damp(p.spd, go, 6, dt); p.s -= p.spd * dt; p.phase = (p.phase + dt * .85 * clamp(p.spd)) % 1;
      const face = close || talking ? Math.atan2(-dx, z) : p.home; p.yaw = dampAng(p.yaw, p.sit ? p.home : go ? Math.PI : face, 5, dt); p.pose.fill(0); const m = clamp(p.spd); if (p.sit) { p.pose.set(POSES.SIT); p.pose[C.hdX] += Math.sin(p.t) * .05; } else { if (m > .01) mixInto(p.pose, CLIPS.gait(p.phase, CLIPS.GAIT.walk), m); mixInto(p.pose, CLIPS.idle(p.t, 0), 1 - m); }
      if (talking && !d.choices && d.shown < d.text.length) { p.pose[C.aRx] += .45 + Math.sin(t * 5) * .22; p.pose[C.eR] += .8 + Math.sin(t * 6.3) * .3; p.pose[C.aLx] += .2 + Math.sin(t * 4.1 + 1) * .15; p.pose[C.eL] += .5; p.pose[C.hdX] += Math.sin(t * 8) * .05; p.pose[C.hdZ] = Math.sin(t * 2.3) * .07; } if (p.wave > 0) { const w = WAVE(p.t), k = clamp(p.wave * 3) * .95; for (let i = 0; i < NCH; i++) p.pose[i] += (w[i] - p.pose[i]) * k; }
      if (p.sit) { const rel = ((Math.atan2(-dx, z) - p.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; if (close) p.pose[C.hdY] = clamp(rel, -1.1, 1.1); }
      p.body.apply(p.pose, p.t, p.spd); const G = p.body.group; G.position.set(p.x, p.sit ? (p.seatY ?? .5) - .5 : g.warm.floorAt(p.x, p.s), z); p.body.root.rotation.y = p.yaw; G.visible = z > -75 && z < 12; const nb = !talking && dist < 26 && this.fresh(p.who, p.key); p.bub.visible = !!nb; if (nb) p.bub.position.y = (p.sit ? 1.75 : 2.2) * (p.body.look.scale || 1) + Math.sin(t * 2.4 + p.x) * .05;
    }
  }
}
