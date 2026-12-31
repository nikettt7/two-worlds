import { CFG } from './config.js';
import { clamp, damp } from './util.js';
const $ = (s) => document.querySelector(s);
const keyed = (s) => s.replace(/\[(\w+(?: \w+)?)\]/g, '<kbd>$1</kbd>'); // our own strings only

export class UI {
  constructor(game) {
    this.g = game; this.lag = 100; this.hf = $('#hfill'); this.hl = $('#hlag'); this.pf = $('#pfill'); this.icon = $('#hicon'); this.beat = 0; this.toastT = 0; this.hintT = 0; this.pipKey = '';
    for (const k of ['master', 'music', 'effects', 'voices']) { const e = $('#v-' + k); let v = CFG.audio[k]; try { v = +(localStorage.getItem('two-sides-' + k) ?? v); } catch {} CFG.audio[k] = v; e.value = v; e.oninput = () => { CFG.audio[k] = +e.value; game.engine?.set(k, +e.value); try { localStorage.setItem('two-sides-' + k, e.value); } catch {} }; }
    const calm = $('#calm'); game.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; try { const c = localStorage.getItem('two-sides-calm'); if (c !== null) game.calm = c === '1'; } catch {} calm.checked = game.calm; calm.onchange = () => { game.calm = calm.checked; try { localStorage.setItem('two-sides-calm', calm.checked ? '1' : '0'); } catch {} };
    $('#cog').onclick = () => game.pause(true); $('#resume').onclick = () => game.pause(false); $('#again').onclick = () => game.respawn();
  }
  show(id, on) { $(id).hidden = !on; }
  toast(t, sub = '', time = 3.2) { const e = $('#toast'); e.replaceChildren(t); if (sub) { const s = document.createElement('small'); s.textContent = sub; e.append(s); } e.hidden = true; void e.offsetWidth; e.hidden = false; this.toastT = time; }
  hint(t, time = 6) { const e = $('#hint'); e.innerHTML = keyed(t); e.hidden = false; this.hintT = time; }
  prompt(t, x, y) { const e = $('#prompt'); if (!t) { e.hidden = true; return; } if (this.pt !== t) { e.innerHTML = '<kbd>E</kbd>'; e.append(t); this.pt = t; } e.hidden = false; e.style.left = clamp(x, 90, innerWidth - 90) + 'px'; e.style.top = clamp(y, 60, innerHeight - 60) + 'px'; }
  whisper(t) { const s = document.createElement('span'); s.textContent = t; s.style.left = 8 + Math.random() * 66 + '%'; s.style.top = 22 + Math.random() * 50 + '%'; $('#whisper').append(s); setTimeout(() => s.remove(), 5000); }
  gear(list) { $('#gear').replaceChildren(...list.map((g) => { const s = document.createElement('span'); s.textContent = g; return s; })); }
  boss(e) { const b = $('#boss'); if (!e) { b.hidden = true; return; } b.hidden = false; b.firstElementChild.textContent = e.name; b.querySelector('b').style.transform = `scaleX(${clamp(e.hp / e.maxHp)})`; }
  pulse() { this.beat = 1; }
  update(dt) {
    const g = this.g, h = g.heart / 100; this.lag = g.heart > this.lag ? g.heart : damp(this.lag, g.heart, 2.2, dt); this.beat = Math.max(0, this.beat - dt * 4.5);
    this.hf.style.transform = `scaleX(${h})`; this.hl.style.transform = `scaleX(${this.lag / 100})`; this.pf.style.transform = `scaleX(${g.peace / 100})`; const k = this.beat, s = 1 + .26 * Math.sin(k * Math.PI) * (1.3 - h * .5); this.icon.style.transform = `scale(${s})`;
    this.hf.parentNode.parentNode.setAttribute('aria-valuenow', Math.ceil(g.heart)); this.pf.parentNode.parentNode.setAttribute('aria-valuenow', Math.round(g.peace));
    const w = g.combat.crowd, key = w.map((e) => e.evo + (e.story ? 'b' : '')).join(); if (key !== this.pipKey) { this.pipKey = key; $('#crowd').classList.toggle('on', w.length > 0); if (w.length) $('#crowdn').textContent = w.length === 1 ? '1 waiting for him' : `${w.length} waiting for him`; $('#pips').replaceChildren(...w.map((e) => { const s = document.createElement('s'); s.className = `e${e.evo}${e.story ? ' boss' : ''}`; return s; })); }
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) $('#toast').hidden = true; if (this.hintT > 0 && (this.hintT -= dt) <= 0) $('#hint').hidden = true;
  }
}
