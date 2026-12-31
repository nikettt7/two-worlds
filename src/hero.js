// The man on the road: one body, two outfits. He is drawn in both worlds with the same pose,
// so standing on the seam shows half a cardigan and half a suit of armour.
import * as THREE from 'three';
import { CFG, stageOf } from './config.js';
import { clamp, damp, dampAng, lerp, smooth, TAU } from './util.js';
import { litMaterial } from './geo.js';
import { Humanoid, CLIPS, POSES, ATTACKS, ROLL, RISE, DIE, HIT, WAVE, seq, newPose, mixInto, NCH } from './rig.js';

const LOOK = { skin: '#e9b893', hair: '#4d3225', top: '#2f6f7e', bottom: '#46587a', shoes: '#5b3d2e', scarf: '#d9483b', bag: '#a8703f' };

export class Hero {
  constructor(game) {
    this.g = game;
    this.matW = litMaterial(); this.matD = litMaterial({ flash: true, glow: 2.2 });
    this.warm = new Humanoid(LOOK, this.matW); this.dark = new Humanoid({ ...LOOK, top: '#23303c', bottom: '#2c2830', shoes: '#1f1b20', bag: null, glove: '#1f1b20' }, this.matD, { plates: true });
    game.warm.scene.add(this.warm.group); game.dark.scene.add(this.dark.group);
    this.w = CFG.stages.map(() => 0); this.pose = newPose(); this.over = newPose(); this.overW = 0; this.tmp = newPose();
    this.reset(CFG.lane.startX);
  }
  reset(x) {
    Object.assign(this, { x, s: this.s || 0, vx: 0, vs: 0, yaw: 0, phase: 0, cyc: 0, mode: 'free', t: 0, combo: 0, comboT: 0, queued: false, invuln: 0, cool: 0, armor: x > 0 ? 1 : 0, side: x > 0 ? 1 : 0, struck: false, breath: 0, hitstop: 0 });
    this.w.fill(0); this.w[7] = 1; this.overW = 0;
  }
  get inDark() { return this.x > 0; }
  get stage() { return stageOf(this.g.heart); }
  get speed() { return Math.hypot(this.vx, this.vs); }
  get down() { return this.stage === 2 && !this.inDark && this.cyc > CFG.stumble.fallAt && this.cyc < CFG.stumble.downUntil + .1; }
  set(mode) { this.mode = mode; this.t = 0; }

  update(dt, input) {
    const g = this.g, st = this.stage, dark = this.inDark, locked = g.dialogue || !g.playing;
    this.t += dt; this.invuln = Math.max(0, this.invuln - dt); this.cool = Math.max(0, this.cool - dt); this.comboT = Math.max(0, this.comboT - dt);
    let fwd = !locked ? (input.fwd ? 1 : dark && input.back ? CFG.armor.back : 0) : 0, side = locked ? 0 : input.side;
    if (this.mode === 'dead') fwd = side = 0;

    // ---- crossing ----
    if (dark && !this.side) { this.side = 1; g.onCross(1); if (this.mode === 'sit' || this.mode === 'wave') this.set('free'); if (g.heart < CFG.armor.weakBelow && this.mode !== 'dodge') { this.set('rise'); this.riseLow = st <= 2; this.invuln = CFG.armor.riseInvuln; } }
    if (!dark && this.side) { this.side = 0; g.onCross(0); if (['attack', 'rise', 'hit'].includes(this.mode)) this.set('free'); }
    this.armor = clamp(this.armor + (dark ? dt / CFG.armor.formTime : -dt / .35));

    // ---- actions ----
    if (!locked) {
      if (dark) {
        if (input.take('Space')) { if (this.mode === 'free') this.startAttack(); else if (this.mode === 'attack') this.queued = true; }
        if (input.take('ShiftLeft', 'ShiftRight') && this.cool <= 0 && ['free', 'attack', 'hit'].includes(this.mode) && !(this.mode === 'attack' && this.combo === 2 && this.t < .1)) this.startDodge(fwd, side);
      } else if (this.mode === 'free' && input.take('Space') && st >= 4) { this.set('wave'); g.onWave(); }
      if (this.mode === 'sit' && this.t > .4 && (fwd || side || input.pressed('KeyE'))) { input.take('KeyE'); this.set('free'); g.sfx.play('cloth'); }
      if (this.mode === 'wave' && (this.t > 1.3 || fwd || side)) this.set('free');
    }

    // held diagonally into a corner: step round the obstacle, then carry on the way he was going
    if (!dark && fwd && side && this.mode === 'free') { if (this.moved < dt * .25) { this.pin = (this.pin || 0) + dt; if (this.pin > .22 && !(this.detour > 0)) { this.away = g.warm.indoors(this.x, this.s) ? Math.sign(g.warm.doorX - this.x) || 1 : -side; this.detour = .3; } } else this.pin = 0; } else this.pin = this.detour = 0;
    if (this.detour > 0) { side = this.away; if (this.s - (this.lastS ?? this.s) > dt * .6) this.detour -= dt; } this.lastS = this.s;

    // ---- target velocity ----
    const S = CFG.stages[st]; let sp, sd;
    if (dark) { const f = lerp(CFG.armor.minFactor, 1, smooth(15, 75, g.heart)); sp = CFG.armor.speed * f; sd = CFG.armor.side * f; }
    else { sp = S.speed; sd = S.side; }
    if (fwd && side) { sp *= .82; sd *= .82; }
    if (!dark && st === 2) { // stagger, fall, struggle up
      const C = CFG.stumble, was = this.cyc, moving = fwd || side; if (moving || this.cyc > C.fallAt - .06) this.cyc += dt / C.cycle;
      if (was < C.fallAt && this.cyc >= C.fallAt) g.onFall(); if (was < C.downUntil && this.cyc >= C.downUntil) g.sfx.play('struggle');
      if (this.cyc >= 1) this.cyc = 0; if (this.cyc > C.fallAt - .02) { const crawlK = this.cyc < C.downUntil ? .25 : .55; sp *= crawlK; sd *= crawlK; }
    } else this.cyc = 0;
    if (this.mode === 'attack' || this.mode === 'hit' || this.mode === 'sit' || this.mode === 'dead') { fwd = side = 0; }
    if (this.mode === 'rise') { const k = smooth(.45, 1, this.t / CFG.armor.weakRiseTime); fwd *= k; side *= k; }
    if (this.mode !== 'dodge' && this.mode !== 'attack') { this.vs = damp(this.vs, fwd * sp, 9, dt); this.vx = damp(this.vx, side * sd, 10, dt); }

    // ---- modes ----
    if (this.mode === 'attack') this.tickAttack(dt);
    else if (this.mode === 'dodge') { const k = this.t / CFG.dodge.time, v = CFG.dodge.dist / CFG.dodge.time * (k < 1 ? 1.45 * (1 - k * k * .9) : 0); this.vx = this.dx * v; this.vs = this.ds * v; if (k >= 1) { this.set('free'); this.cool = CFG.dodge.cooldown; if (this.queued) { this.queued = false; this.startAttack(); } } }
    else if (this.mode === 'hit') { this.vx *= Math.exp(-6 * dt); this.vs *= Math.exp(-6 * dt); if (this.t > CFG.hurt.stagger) this.set('free'); }
    else if (this.mode === 'rise' && this.t > CFG.armor.weakRiseTime) this.set('free');

    // ---- move and collide ----
    let nx = this.x + this.vx * dt, ns = Math.max(this.s - (this.mode === 'dodge' ? 99 : 0), this.s + this.vs * dt); if (this.mode === 'dodge') ns = this.s + this.vs * dt;
    const before = { x: this.x, s: this.s };
    if (nx < 0) { const r = g.warm.collide(this.x, this.s, nx, ns, .34, fwd); nx = r.x; ns = r.s; } else { const r = g.dark.collide(this.x, this.s, nx, ns, .4); nx = r.x; ns = r.s; }
    this.x = clamp(nx, CFG.lane.min, CFG.lane.max); this.s = ns; this.moved = Math.hypot(this.x - before.x, this.s - before.s); if (this.s > before.s) g.walked += this.s - before.s;

    // ---- facing ----
    const v = this.speed;
    if (this.mode === 'dodge') { if (!this.back) this.yaw = dampAng(this.yaw, Math.atan2(-this.dx, this.ds), 30, dt); }
    else if (this.mode === 'attack' || this.mode === 'sit') this.yaw = dampAng(this.yaw, this.aim ?? 0, 22, dt);
    else if (g.dialogue?.npc) { const n = g.dialogue.npc; this.yaw = dampAng(this.yaw, Math.atan2(-(n.x - this.x), n.s - this.s), 7, dt); }
    else if (v > .25) this.yaw = dampAng(this.yaw, Math.atan2(-this.vx, dark ? this.vs : Math.max(this.vs, .001)), dark ? 13 : 8, dt);
    else if (dark) { const e = g.combat.nearest(this.x, this.s, 7); if (e) this.yaw = dampAng(this.yaw, Math.atan2(-(e.x - this.x), e.s - this.s), 7, dt); }

    // ---- animation phase and footsteps ----
    const rate = dark ? lerp(.9, 1.7, clamp(v / 6)) : S.rate, frac = clamp(v / Math.max(.4, dark ? sp : Math.max(sp, .4)));
    const prev = this.phase; if (v > .15) this.phase = (this.phase + dt * rate * lerp(.55, 1, frac)) % 1;
    if (v > .3 && this.mode === 'free' && !this.down) for (const m of [.25, .75]) if ((prev < m && this.phase >= m) || (this.phase < prev && m > prev)) g.onStep(m > .5 ? 1 : 0);
    this.animate(dt, v, dark, st);
  }

  startAttack() {
    const g = this.g; if (this.comboT <= 0) this.combo = 0;
    this.struck = false; this.queued = false; this.set('attack');
    const e = g.combat.nearest(this.x, this.s, CFG.attack.assist); this.aim = e ? Math.atan2(-(e.x - this.x), e.s - this.s) : this.yaw; this.tgt = e; g.sfx.play('swing', { n: this.combo });
  }
  tickAttack(dt) {
    const A = CFG.attack, i = this.combo, slow = this.g.peace < CFG.peace.blur ? CFG.peace.slowAttack : 1, T = A.time[i] / slow, k = this.t / T;
    const fx = -Math.sin(this.aim), fs = Math.cos(this.aim), e = this.tgt, gap = e ? Math.hypot(e.x - this.x, e.s - this.s) - e.radius - .7 : 9, mv = k < .5 ? Math.min(A.step[i] / T * 2, Math.max(0, gap) * 9) : 0; this.vx = fx * mv; this.vs = fs * mv;
    if (!this.struck && k >= A.hitAt[i]) { this.struck = true; this.g.combat.heroStrike(i, this.aim); }
    if (k >= 1) { const again = this.queued; this.combo = (i + 1) % 3; this.comboT = A.comboWindow; this.set('free'); if (again) this.startAttack(); }
  }
  startDodge(fwd, side) {
    this.back = !fwd && !side; fwd = Math.sign(fwd); const L = Math.hypot(fwd, side) || 1; this.dx = side / L; this.ds = this.back ? -.75 : fwd / L; this.set('dodge'); this.queued = false; this.invuln = Math.max(this.invuln, CFG.dodge.invuln); this.g.sfx.play('dodge'); this.g.onDodge();
  }
  hurt(fx, fs) { this.invuln = this.g.heart < CFG.armor.mercyBelow ? CFG.armor.mercyInvuln : CFG.hurt.invuln; if (this.mode !== 'rise') this.set('hit'); this.vx = fx * 4; this.vs = fs * 4; this.combo = 0; this.comboT = 0; }

  animate(dt, v, dark, st) {
    const g = this.g, w = this.w, t = g.time, moving = clamp(v / .8);
    const target = dark ? (this.g.heart < 41 ? 6 : 7) : Math.max(1, st), k = 1 - Math.exp(-CFG.stageBlend * dt * (dark ? 2.4 : 1));
    for (let i = 0; i < w.length; i++) w[i] += ((i === target ? 1 : 0) - w[i]) * k;
    const p = this.pose; p.fill(0); const G = CLIPS.GAIT, still = 1 - moving, tired = dark ? .12 : 1 - smooth(10, 75, g.heart);
    if (w[7] > .01) mixInto(p, CLIPS.gait(this.phase, G.run), w[7] * moving); if (w[6] > .01) mixInto(p, CLIPS.gait(this.phase, G.jog), w[6] * moving);
    if (w[5] > .01) mixInto(p, CLIPS.gait(this.phase, G.walk), w[5] * moving); if (w[4] > .01) mixInto(p, CLIPS.gait(this.phase, G.slow), w[4] * moving);
    if (w[3] > .01) mixInto(p, CLIPS.limp(this.phase), w[3] * moving);
    const up = w[3] + w[4] + w[5] + w[6] + w[7]; if (up * still > .01) { const id = CLIPS.idle(t, tired); if (dark) for (let i = 0; i < NCH; i++) id[i] = lerp(id[i], POSES.READY[i], .85); mixInto(p, id, up * still); }
    if (w[2] > .01) { const busy = this.cyc > CFG.stumble.fallAt - .06 ? 1 : moving; if (busy > .01) mixInto(p, CLIPS.stumble(this.phase, this.cyc, CFG.stumble), w[2] * busy); if (busy < .99) mixInto(p, CLIPS.idle(t, .95), w[2] * (1 - busy)); }
    if (w[1] + w[0] > .01) mixInto(p, CLIPS.crawl(this.phase), w[1] + w[0]);

    let o = null, rate = 16;
    if (this.mode === 'attack') { const T = CFG.attack.time[this.combo] / (g.peace < CFG.peace.blur ? CFG.peace.slowAttack : 1); o = seq(clamp(this.t / T), ATTACKS[this.combo], this.tmp); rate = 30; }
    else if (this.mode === 'dodge') { o = ROLL(clamp(this.t / CFG.dodge.time), this.back); rate = 40; }
    else if (this.mode === 'rise') { o = RISE(clamp(this.t / CFG.armor.weakRiseTime), this.riseLow); rate = 6; }
    else if (this.mode === 'dead') { o = DIE(clamp(this.t / 2)); rate = 7; }
    else if (this.mode === 'hit') { o = HIT; rate = 26; } else if (this.mode === 'sit') { o = POSES.SIT; rate = 6; } else if (this.mode === 'wave') { o = WAVE(this.t); rate = 9; }
    if (o) { this.over.set(o); this.overW = damp(this.overW, 1, rate, dt); } else this.overW = this.lastMode === 'dodge' ? 0 : damp(this.overW, 0, 11, dt);
    this.lastMode = this.mode; if (this.overW > .005) for (let i = 0; i < NCH; i++) p[i] = lerp(p[i], this.over[i], this.overW);

    for (const b of [this.warm, this.dark]) { b.apply(p, t, v); b.group.position.set(this.x, 0, 0); b.root.rotation.y = this.yaw; }
    if (this.mode === 'sit') { this.warm.group.position.y = (this.seatY ?? .5) - .5; } else this.warm.group.position.y = damp(this.warm.group.position.y, this.g.warm.floorAt(this.x, this.s), 14, dt);
    this.dark.plates(this.armor); this.warm.group.visible = this.x < 1.1; this.dark.group.visible = this.x > -1.1;
    const f = this.matD.u.uFlash.value; f.w = Math.max(0, f.w - dt * 4); if (this.armor < 1 && dark) f.w = Math.max(f.w, (1 - this.armor) * .5);
  }
}
