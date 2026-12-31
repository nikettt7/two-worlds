import * as THREE from 'three';
import { CFG, stageOf } from './config.js';
import { clamp, damp, lerp, smooth } from './util.js';
import { Input } from './input.js';
import { shared } from './geo.js';
import { SplitRenderer } from './render.js';
import { WarmWorld } from './world-warm.js';
import { DarkWorld } from './world-dark.js';
import { Hero } from './hero.js';
import { Combat } from './combat.js';
import { People } from './people.js';
import { UI } from './ui.js';
import { Engine } from './audio/engine.js';
import { Music } from './audio/music.js';
import { Sfx } from './audio/sfx.js';

const $ = (s) => document.querySelector(s);
const WHISPERS = ['You should have called.', 'It will only be bigger tomorrow.', 'They noticed.', 'Not now. Not ever.', 'Who are you when you stop?', 'Leave it. You always leave it.', 'So tired.', 'Everyone else manages.'];

class Game {
  constructor() {
    Object.assign(this, { time: 0, heart: CFG.heart.start, peace: CFG.peace.start, walked: 0, scroll: 0, playing: false, paused: false, dialogue: null, dead: false, black: 0, dim: 0, beatT: 0, hitstop: 0, manual: false, deaths: 0, checkpoint: { s: 0, x: CFG.lane.startX, name: 'where the road began' }, gear: new Set(), facts: new Set(), hints: new Set(), whisperT: 6, auto: null });
    this.input = new Input(); this.ui = new UI(this); this.view = new SplitRenderer($('#c')); this.warm = new WarmWorld(this); this.dark = new DarkWorld(this);
    this.sfx = new Sfx(this); this.combat = new Combat(this); this.hero = new Hero(this); this.people = new People(this); this.hero.x = 0; this.view.follow(0, 0, true);
    this.combat.prewarm(); this.initAudio(); $('#play').onclick = () => this.start();
    addEventListener('visibilitychange', () => { if (document.hidden && this.playing && !this.dead) this.pause(true); });
    addEventListener('keydown', (e) => this.key(e));
    let last = performance.now(); const loop = (n) => { requestAnimationFrame(loop); const dt = Math.min(.05, (n - last) / 1000); last = n; if (this.manual) return; if (!this.paused) this.step(dt); this.view.adapt((n - (this.lf || n)) / 1000); this.lf = n; this.draw(); }; requestAnimationFrame(loop);
  }
  async initAudio() {
    const b = $('#play'); b.disabled = true;
    try { const AC = window.AudioContext || window.webkitAudioContext; this.ctx = new AC({ latencyHint: 'interactive' }); this.engine = new Engine(this.ctx); this.music = new Music(this.ctx, this.engine.music); await this.music.prepare((p) => (b.textContent = `Tuning up ${Math.round(p * 100)}%`)); this.sfx = new Sfx(this, this.engine); this.sfx.play('none'); } catch (e) { console.warn('Playing without sound', e); this.music = this.engine = null; }
    b.disabled = false; b.textContent = 'Play'; this.ready = true;
  }
  start() {
    if (this.playing) return; this.ctx?.resume(); if (this.music && !this.music.on) this.music.start(); this.playing = true; $('#title').classList.add('gone'); setTimeout(() => this.ui.show('#title', false), 900); this.ui.show('#hud', true); document.activeElement?.blur();
    this.auto = { side: -1, t: .75 }; this.hintOnce('walk', 'Hold [W] to walk. Hold [A] or [D] to drift between the two sides.', 9);
  }
  hintOnce(id, text, time) { if (this.hints.has(id)) return; this.hints.add(id); this.ui.hint(text, time); }
  pause(on) { if (!this.playing || this.dead || this.paused === on) return; this.paused = on; this.ui.show('#pause', on); on ? this.ctx?.suspend() : this.ctx?.resume(); if (on) $('#resume').focus(); else document.activeElement?.blur(); this.input.down.clear(); }

  // ---- debug keys: [ ] heart, ; ' peace, V villain, B story villain, N evolve, K clear, ` overlay ----
  key(e) {
    if (e.code === 'Escape' && this.playing) return this.dialogue ? this.people.leave?.() : this.pause(!this.paused);
    if (!this.playing || this.paused || e.target.matches?.('input')) return; const h = (d) => { this.heart = clamp(this.heart + d, 0, 100); }, p = (d) => { this.peace = clamp(this.peace + d, 0, 100); };
    ({ BracketLeft: () => h(-5), BracketRight: () => h(5), Semicolon: () => p(-10), Quote: () => p(10), KeyV: () => this.combat.spawn(), KeyB: () => this.combat.spawnStory?.(), KeyN: () => this.combat.evolveAll?.(), KeyK: () => this.combat.killAll?.(), Backquote: () => { this.debug = !this.debug; this.ui.show('#debug', this.debug); } })[e.code]?.();
  }

  // ---- events from the hero ----
  onCross(dark) { this.sfx.play('whoosh', { dark }); this.view.fx.cross = 1; this.sfx.play(dark ? 'armor' : 'unarmor'); this.combat.onCross(dark); this.ui.show('#hint', false); if (dark) this.hintOnce('fight', '[Space] attack, three hits in a row. [Shift] dodge. Go back left whenever you need to.', 8); }
  onFall() { this.sfx.play('fall'); this.shake(.5); }
  onStep(foot) { const st = this.hero.stage; this.sfx.play('step', { on: this.hero.inDark ? 'armor' : this.warm.surfaceAt?.(this.hero.x, this.hero.s) || 'pavement', soft: this.hero.stage < 5, drag: st === 3 && foot === 0, crawl: st === 1 && !this.hero.inDark }); }
  onDodge() {} onWave() { this.people.wave?.(); }
  shake(v) { if (!this.calm) this.view.shake = Math.max(this.view.shake, v); }
  hurt(n, e) {
    const h = this.hero; if (this.dead || h.invuln > 0 || !h.inDark) return false; this.heart = Math.max(0, this.heart - n); const dx = e ? h.x - e.x : 0, ds = e ? h.s - e.s : -1, L = Math.hypot(dx, ds) || 1; h.hurt(dx / L, ds / L); this.view.fx.hurt = this.calm ? .4 : 1; this.shake(.7); this.sfx.play('hurt'); this.hitstop = .05; return true;
  }
  gain(n) { this.heart = Math.min(CFG.heart.max, this.heart + n); }
  die() { this.dead = true; this.deaths++; this.people.leave?.(); this.hero.set('dead'); this.sfx.play('die'); setTimeout(() => { $('#death p').textContent = `He can start again from ${this.checkpoint.name}.`; this.ui.show('#death', true); $('#again').focus(); }, this.manual ? 0 : 2600); }
  respawn() { this.ui.show('#death', false); this.dead = false; this.heart = CFG.heart.respawn; this.peace = Math.max(this.peace, 50); this.hero.s = this.checkpoint.s; this.hero.reset(this.checkpoint.x); this.view.follow(this.hero.x, 0, true); this.black = 1; this.combat.reset(CFG.heart.respawnVillains); document.activeElement?.blur(); this.input.down.clear(); this.ui.toast('Back on the road', `${CFG.heart.respawnVillains} are already waiting.`); }

  step(dt) {
    this.time += dt; shared.uTime.value = this.time; const h = this.hero, s0 = h.s; let hd = dt; if (this.hitstop > 0) { this.hitstop -= dt; hd = dt * .08; }
    if (this.auto) { this.auto.t -= dt; const k = this.auto.side < 0 ? 'KeyA' : 'KeyD'; this.auto.t > 0 ? this.input.down.add(k) : (this.input.down.delete(k), (this.auto = null)); }
    this.people.interact(this.input); h.update(hd, this.input); this.scroll = h.s - s0;
    const v = this.view; v.follow(h.x, dt, false, this.dialogue ? .13 : 0); const cx = v.cam.position.x; this.warm.update(dt, h.s, cx); this.dark.update(dt, h.s, cx); this.combat.update(hd, dt); this.people.update(dt);
    if (this.playing && !this.dead) this.bars(dt); this.feel(dt); this.ui.update(dt); if (this.debug) this.overlay(); this.input.endFrame();
  }
  bars(dt) {
    const h = this.hero, P = CFG.peace, waiting = this.combat.crowd.length, was = stageOf(this.heart);
    if (!h.inDark && !this.god) this.heart = Math.max(0, this.heart - waiting * CFG.heart.drainPerVillain * dt);
    if (this.combat.fighting) this.peace -= P.combatDrain * dt * (this.gear.has('candle') ? CFG.gear.candle.peaceDrain : 1); else if (!h.inDark) this.peace += (h.mode === 'sit' ? P.restGain : P.warmGain) * dt; this.peace = clamp(this.peace, 0, 100);
    const now = stageOf(this.heart); if (now < was && !h.inDark) { if (now === 6) this.hintOnce('jog', 'Something is waiting on the other side. It gets heavier the longer he leaves it.', 7); if (now === 3) this.hintOnce('limp', 'He is fading. Cross over with [D] and face them.', 7); if (now === 1) this.ui.hint('Cross now. He can still stand up in there. Hold [D]', 9); }
    if (this.peace < P.whisper && (this.whisperT -= dt) < 0) { this.whisperT = lerp(2.2, 7, this.peace / P.whisper); this.ui.whisper(WHISPERS[Math.floor(Math.random() * WHISPERS.length)]); this.sfx.play('whisper', { k: 1 - this.peace / P.whisper }); }
    if (this.heart <= 0) this.die();
  }
  feel(dt) { // everything the player senses about the two bars
    const v = this.view, u = v.u, f = v.uf, h = this.hero, H = this.playing ? this.heart : 100, warm = !h.inDark, P = CFG.peace;
    u.fade.value = damp(u.fade.value, .85 * (1 - smooth(18, 74, H)), 2, dt); u.red.value = damp(u.red.value, 1 - smooth(6, 28, H), 2, dt); f.lowk.value = damp(f.lowk.value, 1 - smooth(5, 45, H), 2, dt); f.blur.value = damp(f.blur.value, smooth(P.blur + 2, P.blur - 14, this.peace) * (this.playing ? 1 : 0) || 0, 2, dt); f.whis.value = damp(f.whis.value, clamp(1 - this.peace / P.whisper), 2, dt);
    u.dim.value = damp(u.dim.value, this.dim, 3, dt); u.stir.value = damp(u.stir.value, clamp(this.combat.crowd.length / 12) * (warm ? 1 : .2), 1.5, dt); v.fx.cross = Math.max(0, v.fx.cross - dt * 1.7); v.fx.hurt = Math.max(0, v.fx.hurt - dt * 2.4); this.black = this.dead ? Math.min(.86, this.black + dt * (h.t > 1.2 ? .55 : 0)) : Math.max(0, this.black - dt * .9); f.black.value = this.black;
    const rate = lerp(.42, 1.05, clamp(H / 85)); this.beatT -= dt; u.beat.value = Math.max(0, u.beat.value - dt * 3.2); if (this.beatT <= 0 && !(this.dead && h.t > 2.2)) { this.beatT = rate * (this.dead ? 1.8 : 1); this.ui.pulse(); u.beat.value = 1; const vol = H > 85 ? 0 : lerp(1, .12, smooth(8, 86, H)); if (vol && this.playing) this.sfx.play('heart', { vol, gap: rate * .3 }); }
    const hush = this.dead ? 1 : warm && H <= 10 ? 1 : h.down ? .8 : 0; this.music?.update(dt, { share: v.share, heart: warm ? H : Math.max(H, 45), fight: this.combat.fighting, hush: this.playing ? hush : 0, duck: this.dialogue ? .6 : 0 }); this.sfx.update(dt);
  }
  overlay() { const h = this.hero, i = this.view.r.info.render; $('#debug').textContent = `fps ${this.view.fps.toFixed(0)}  scale ${this.view.scale.toFixed(2)}  calls ${i.calls}  tris ${(i.triangles / 1000).toFixed(0)}k\nx ${h.x.toFixed(2)}  warm ${(this.view.share * 100).toFixed(0)}%  road ${h.s.toFixed(0)}\nheart ${this.heart.toFixed(1)} (${CFG.stages[h.stage].id})  peace ${this.peace.toFixed(1)}  ${h.mode}\nwaiting ${this.combat.crowd.length}  field ${this.combat.list.length}  biome ${this.dark.biomeName || '-'}  place ${this.warm.placeName || '-'}\n[ ] heart   ; ' peace   V villain   B story villain\nN evolve   K clear   \` hide`; }
  draw() { this.view.render(this.warm.scene, this.dark.scene, this.time); }
  project(x, y, z) { const v = this._v || (this._v = new THREE.Vector3()); this.view.cam.updateMatrixWorld(); v.set(x, y, z).project(this.view.cam); return { x: (v.x * .5 + .5) * innerWidth, y: (-v.y * .5 + .5) * innerHeight }; }
}
window.game = new Game(); window.CFG = CFG;
