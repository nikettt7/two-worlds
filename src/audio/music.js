// One tune, two worlds. A single clock schedules both arrangements note for note, and the
// screen share decides how much of each you hear. Instruments are rendered to buffers at load.
import { CFG } from '../config.js';
import { clamp, damp, lerp, smooth, rng } from '../util.js';
import { impulse } from './engine.js';

const N = (s) => { const m = /^([A-G])(b|#)?(\d)$/.exec(s); return { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0) + 12 * (+m[3] + 1); };
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

// 16 bars of 4/4 in F major / D minor. "note:beats", bars split by |
export const TUNE = `A4:1 C5:1 F5:1.5 E5:.5 | E5:1 D5:.5 C5:.5 G4:1 C5:1 | D5:1.5 E5:.5 F5:1 A5:1 | G5:1 F5:.5 D5:.5 F5:2 |
A4:1 C5:1 F5:1.5 E5:.5 | E5:1 D5:.5 C5:.5 G4:1 E5:1 | D5:1 Bb4:1 D5:1 G5:1 | F5:1 E5:1 C5:2 |
D5:.5 F5:.5 Bb5:2 A5:1 | A5:1 G5:.5 F5:.5 C5:2 | Bb4:.5 D5:.5 G5:2 F5:1 | F5:1 E5:.5 D5:.5 A4:2 |
A4:1 C5:1 F5:1.5 E5:.5 | E5:1 D5:.5 C5:.5 G4:1 C5:1 | D5:1.5 C5:.5 Bb4:1 D5:1 | C5:1 A4:1 F4:2`.split('|').map((b) => { let t = 0; return b.trim().split(/\s+/).map((x) => { const [n, d] = x.split(':'), o = { at: t, n: N(n), d: +d }; t += +d; return o; }); });
const ch = (s) => s.split(' ').map(N);
const WARM = ['F2 A3 C4 F4', 'E2 G3 C4 E4', 'D2 F3 C4 F4', 'Bb1 F3 Bb3 D4', 'F2 A3 C4 F4', 'E2 G3 C4 E4', 'G2 F3 Bb3 D4', 'C2 G3 C4 F4', 'Bb1 F3 Bb3 D4', 'A1 F3 C4 F4', 'G2 F3 Bb3 D4', 'D2 F3 A3 D4', 'A1 F3 C4 F4', 'E2 G3 C4 E4', 'Bb1 F3 Bb3 D4', 'F2 A3 C4 F4'].map(ch);
const DARK = ['D1 A2 D3 F3', 'A1 A2 C3 E3', 'D1 A2 D3 F3', 'Bb1 Bb2 D3 F3', 'D1 A2 D3 F3', 'A1 A2 C3 E3', 'G1 G2 Bb2 D3', 'A1 A2 C3 E3', 'Bb1 Bb2 D3 F3', 'D1 A2 D3 F3', 'G1 G2 Bb2 D3', 'D1 A2 D3 F3', 'D1 A2 D3 F3', 'A1 A2 C3 E3', 'Bb1 Bb2 D3 F3', 'D1 A2 D3 F3'].map(ch);

// ---------- instrument rendering ----------
const wave = (amps) => { const t = new Float32Array(2049); amps.forEach((a, k) => { if (a) for (let i = 0; i < 2049; i++) t[i] += a * Math.sin((k + 1) * i / 2048 * 6.283185); }); return t; };
function ensemble(out, sr, f, tab, voices, det, vibR, vibD, R) { // several slightly mistuned players on one wavetable
  for (let v = 0; v < voices; v++) { let ph = R() * 2048; const d = 2 ** ((v / Math.max(1, voices - 1) - .5) * 2 * det / 1200), vr = vibR * (.85 + R() * .3), vp = R() * 6.28, inc = f * d * 2048 / sr; let j = 0;
    for (let i = 0; i < out.length; i++) { if ((i & 63) === 0) j = 1 + vibD * Math.sin(vp + i / sr * vr * 6.283) * Math.min(1, i / sr * 2); ph += inc * j; if (ph >= 2048) ph -= 2048; const q = ph | 0; out[i] += tab[q] + (tab[q + 1] - tab[q]) * (ph - q); } }
}
const INST = {
  piano(d, sr, f, R) { for (let k = 1; k <= 12; k++) { const fk = f * k * Math.sqrt(1 + .0004 * k * k); if (fk > sr * .42) break; const a = Math.exp(-k * .62) * (k === 1 ? 1 : 1.25) * Math.abs(Math.sin(k * .43 + .5)), dec = (1.1 + f / 420) * (1 + k * .34);
      for (const u of [-.35, .4]) { const w = 6.283185 * (fk + u) / sr, c = 2 * Math.cos(w); let s0 = Math.sin(-w), s1 = 0, e = a * .5; const m = Math.exp(-dec / sr); for (let i = 0; i < d.length; i++) { const s = c * s1 - s0; s0 = s1; s1 = s; d[i] += s1 * e * (i < 130 ? i / 130 : 1); e *= m; } } }
    let lp = 0; for (let i = 0; i < 2600; i++) { lp += (R() * 2 - 1 - lp) * .08; d[i] += lp * .5 * Math.exp(-i / 500); } },
  guitar(d, sr, f, R) { const L = sr / f, n = Math.floor(L), b = new Float32Array(n + 1); let lp = 0; for (let i = 0; i <= n; i++) { lp += (R() * 2 - 1 - lp) * .42; b[i] = lp; } for (let i = n; i > 0; i--) b[i] -= .6 * b[Math.max(0, i - Math.floor(n * .2))]; const fr = L - n; let p = 0, y = 0, b1 = 0, b2 = 0; const damp = .9965 - f / 90000;
    for (let i = 0; i < d.length; i++) { const q = (p + 1) % n, v = b[p] * (1 - fr) + b[q] * fr; b[p] = damp * (.52 * b[p] + .48 * b[q]); y += (v - y) * .6; b1 += (y - b1) * .028; b2 += (b1 - b2) * .028; d[i] = y * .7 + b2 * 1.6; p = q; } },
  strings(d, sr, f, R) { const a = []; for (let k = 1; k * f < 6500 && k < 40; k++) a.push(Math.pow(k, -1.25) * (1 + .5 * Math.exp(-(((k * f - 900) / 500) ** 2))) / (1 + (k * f / 2600) ** 2)); ensemble(d, sr, f, wave(a), 5, 9, 5.3, .0045, R); },
  choir(d, sr, f, R) { const F = [[520, 90, 1], [870, 110, .6], [2350, 160, .12], [2900, 180, .07]], a = []; for (let k = 1; k * f < 4200 && k < 60; k++) { let e = .025; for (const [c, w, g] of F) e += g * Math.exp(-(((k * f - c) / w) ** 2) * .5); a.push(e * Math.pow(k, -.35)); } ensemble(d, sr, f, wave(a), 7, 17, 4.6, .009, R); let lp = 0; for (let i = 0; i < d.length; i++) { lp += (R() * 2 - 1 - lp) * .15; d[i] += lp * .12; } },
  lead(d, sr, f, R) { const a = []; for (let k = 1; k * f < 5000 && k < 60; k++) a.push(1 / k); const o = new Float32Array(d.length); ensemble(d, sr, f, wave(a), 3, 8, 4.8, .004, R); ensemble(o, sr, f / 2, wave(a), 2, 5, 4, .002, R); let l1 = 0, l2 = 0, hp = 0; for (let i = 0; i < d.length; i++) { const x = Math.tanh((d[i] * .55 + o[i] * .5) * 2.6); l1 += (x - l1) * .24; l2 += (l1 - l2) * .24; hp += (l2 - hp) * .006; d[i] = l2 - hp; } },
  bass(d, sr, f, R) { const a = []; for (let k = 1; k * f < 1800 && k < 40; k++) a.push(1 / k); ensemble(d, sr, f, wave(a), 2, 6, 1, .001, R); let l = 0; for (let i = 0; i < d.length; i++) { const x = Math.tanh(d[i] * 1.8); l += (x - l) * .09; d[i] = l; } },
};
const DRUM = {
  boom(d, sr, R) { let p = 0, l = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; p += (38 + 85 * Math.exp(-t * 26)) / sr * 6.283; l += (R() * 2 - 1 - l) * .2; d[i] = Math.tanh(Math.sin(p) * Math.exp(-t * 4.2) * 1.7 + l * Math.exp(-t * 60) * 1.4); } },
  taiko(d, sr, R) { let p = 0, l = 0, l2 = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; p += (78 + 60 * Math.exp(-t * 34)) / sr * 6.283; l += (R() * 2 - 1 - l) * .1; l2 += (l - l2) * .1; d[i] = Math.tanh((Math.sin(p) + .4 * Math.sin(p * 1.59)) * Math.exp(-t * 6.5) + l2 * 5 * Math.exp(-t * 22)); } },
  snare(d, sr, R) { let p = 0, l = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, n = R() * 2 - 1; l += (n - l) * .35; p += (165 + 60 * Math.exp(-t * 40)) / sr * 6.283; d[i] = Math.tanh((n - l) * 1.1 * Math.exp(-t * 11) + l * .9 * Math.exp(-t * 6) + Math.sin(p) * Math.exp(-t * 17)); } },
  hat(d, sr, R) { let l = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; let s = 0; for (const f of [4127, 5333, 6421, 8011]) s += Math.sign(Math.sin(t * f * 6.283)); s = s * .16 + (R() * 2 - 1) * .5; l += (s - l) * .55; d[i] = (s - l) * Math.exp(-t * 42); } },
  clang(d, sr) { for (let i = 0; i < d.length; i++) { const t = i / sr; let s = 0; [311, 457, 743, 1013, 1531].forEach((f, k) => (s += Math.sin(t * f * 6.283 + 2 * Math.sin(t * f * 1.41 * 6.283) * Math.exp(-t * 7)) * Math.exp(-t * (3 + k * 2.4)))); d[i] = Math.tanh(s * .5); } },
  shaker(d, sr, R) { let l = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, n = R() * 2 - 1; l += (n - l) * .5; d[i] = (n - l) * Math.sin(Math.min(1, t / .09) * Math.PI); } },
};

export class Music {
  constructor(ctx, out) {
    this.ctx = ctx; this.bank = {}; const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; }, F = (f, to, q = .5) => { const b = ctx.createBiquadFilter(); b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
    this.level = G(CFG.music.level, out); this.lp = F(CFG.music.muffleHigh, this.level);
    this.warmG = G(1, this.lp); this.warmF = F(18000, this.warmG); this.darkG = G(0, this.lp); this.darkF = F(18000, this.darkG); this.fightG = G(0, this.darkF);
    const rv = (sec, dec, tone, wet, to) => { const c = ctx.createConvolver(); c.buffer = impulse(ctx, sec, dec, tone); c.connect(G(wet, to)); return c; };
    this.warmR = rv(1.9, 2.6, .5, 1.1, this.warmF); this.darkR = rv(4.2, 2.2, .22, 1.5, this.darkF);
    this.step = 0; this.rate = 1; this.share = 1; this.fight = 0; this.R = rng(9); this.on = false; this.log = null;
  }
  async prepare(progress = () => {}) {
    const sr = this.ctx.sampleRate, jobs = [], add = (k, lo, hi, sec) => { for (let m = lo; m <= hi; m += 3) jobs.push([k, m, sec]); };
    add('piano', 33, 84, 3.4); add('guitar', 40, 77, 2.8); add('strings', 48, 84, 3.6); add('choir', 38, 74, 3.6); add('lead', 38, 72, 2.4); add('bass', 26, 38, 3.2);
    for (const k in DRUM) jobs.push([k, null, { boom: 1.1, taiko: .9, snare: .7, hat: .12, clang: 1.2, shaker: .09 }[k]]);
    let last = performance.now();
    for (let i = 0; i < jobs.length; i++) {
      const [k, m, sec] = jobs[i], b = this.ctx.createBuffer(1, Math.floor(sr * sec), sr), d = b.getChannelData(0), R = rng(i * 77 + 5);
      m === null ? DRUM[k](d, sr, R) : INST[k](d, sr, hz(m), R);
      let pk = 1e-6; for (let j = 0; j < d.length; j++) { const a = Math.abs(d[j]); if (a > pk) pk = a; } const tail = Math.min(d.length, 2000); for (let j = 0; j < d.length; j++) d[j] *= .8 / pk * (j > d.length - tail ? (d.length - j) / tail : 1);
      if (m === null) this.bank[k] = b; else (this.bank[k] = this.bank[k] || []).push([m, b]);
      if (performance.now() - last > 12) { progress((i + 1) / jobs.length); await new Promise((r) => setTimeout(r)); last = performance.now(); }
    }
    progress(1);
  }
  play(k, m, t, dur, vol, to, wet, { a = .004, r = .25, pan = 0 } = {}) {
    if (this.only && !this.only.includes(k)) return; const ctx = this.ctx, B = this.bank[k]; let buf = B, rate = 1; if (m !== null) { let best = B[0]; for (const e of B) if (Math.abs(e[0] - m) < Math.abs(best[0] - m)) best = e; buf = best[1]; rate = 2 ** ((m - best[0]) / 12); }
    const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate * this.bend; const g = ctx.createGain(), e = Math.min(t + dur, t + buf.duration / rate - r - .02); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); if (e > t + a) g.gain.setValueAtTime(vol, e); g.gain.linearRampToValueAtTime(0, Math.max(e, t + a) + r);
    let o = g; if (pan) { o = ctx.createStereoPanner(); o.pan.value = pan; g.connect(o); } s.connect(g); o.connect(to); if (wet) { const w = ctx.createGain(); w.gain.value = wet; o.connect(w); w.connect(to === this.warmF ? this.warmR : this.darkR); }
    s.start(t); s.stop(Math.max(e, t + a) + r + .02); if (this.log) this.log.push([k, m, t]);
  }
  get bend() { return lerp(.985, 1, smooth(.86, 1, this.rate)); }

  // Every sixteenth note, both arrangements read the same bar of the same tune.
  schedule(step, t, q) {
    const beat = q * 4, bar = Math.floor(step / 16), i = step % 16, b = bar % 16, pass = Math.floor(bar / 16) % 3, W = this.warmF, D = this.darkF, X = this.fightG, R = this.R, w = WARM[b], d = DARK[b], hum = () => R() * .009;
    for (const n of TUNE[b]) if (Math.round(n.at * 4) === i) {
      const len = n.d * beat, acc = i === 0 ? 1.1 : i % 4 ? .86 : 1;
      // warm: piano sings; guitar takes the lead on the third pass
      if (pass === 2) { this.play('guitar', n.n, t, len + .5, .5 * acc, W, .35, { r: .5, pan: -.2 }); this.play('piano', n.n + 12, t + .01, len, .13, W, .5, { r: .6, pan: .2 }); } else this.play('piano', n.n, t, len + .25, .46 * acc, W, .32, { r: .55, pan: .05 });
      if (pass === 1 && n.d >= 1) this.play('strings', n.n, t, len, .13, W, .5, { a: .16, r: .4, pan: .3 });
      // underworld: the same notes, two octaves down through distortion
      this.play('lead', n.n - 24, t, len * .96, .5 * acc, D, .2, { a: .012, r: .12 }); this.play('lead', n.n - 12, t, len * .96, .3 * acc, D, .4, { a: .02, r: .16, pan: .25 });
      if (pass > 0) this.play('choir', n.n - 12, t, len, pass === 2 ? .3 : .2, D, .7, { a: .07, r: .35, pan: -.2 });
    }
    // ---- warm accompaniment ----
    if (i === 0) { this.play('piano', w[0] + 12, t, beat * 3.5, .24, W, .2, { r: .8, pan: -.1 }); w.slice(1).forEach((n, k) => this.play('strings', n, t, beat * 3.9, (pass === 1 ? .1 : .055), W, .5, { a: .5, r: .8, pan: -.5 + k * .5 })); }
    if (i === 8) { this.play('piano', w[1], t, beat * 1.8, .14, W, .2, { r: .6, pan: -.1 }); this.play('piano', w[2], t + .012, beat * 1.8, .13, W, .2, { r: .6, pan: -.1 }); }
    if (i % 2 === 0) { const pat = [0, 2, 3, 1, 2, 3, 2, 1][i / 2], n = pat === 0 ? w[0] + 12 : w[pat]; this.play('guitar', n, t + hum(), beat * 1.6, (i === 0 ? .36 : .26) * (pass === 2 ? .7 : 1), W, .22, { r: .35, pan: .28 }); }
    if (pass > 0 && (i % 4 === 2)) this.play('shaker', null, t + hum(), .08, .045, W, .1, { pan: -.35 });
    // ---- underworld accompaniment ----
    if (i === 0) { this.play('bass', d[0] + (d[0] < 28 ? 12 : 0), t, beat * 3.9, .2, D, .05, { a: .02, r: .2 }); d.slice(1).forEach((n, k) => this.play('choir', n, t, beat * 3.85, .15, D, .8, { a: .45, r: .8, pan: -.6 + k * .6 })); }
    if (i === 0 || i === 6 || (i === 10 && b % 2)) this.play('boom', null, t, 1, i === 0 ? .54 : .36, D, .1);
    if (i === 8) this.play('snare', null, t, .6, .44, D, .5, { pan: .08 });
    if (i === 3 || i === 14 || (b % 4 === 3 && i >= 10 && i % 2 === 0)) this.play('taiko', null, t, .8, .3 + (i / 16) * .14, D, .35, { pan: i % 4 ? -.4 : .4 });
    if (b % 8 === 0 && i === 0) this.play('clang', null, t, 1.1, .11, D, .9, { pan: .4 });
    // ---- combat layer ----
    if (this.fight > .02) {
      this.play('hat', null, t, .1, i % 4 === 0 ? .75 : i % 2 ? .3 : .5, X, .06, { pan: .3 }); if (i === 4 || i === 12) this.play('snare', null, t, .6, .42, X, .25); if (i % 8 === 0 || i % 8 === 3 || i % 8 === 6) this.play('taiko', null, t, .7, .36, X, .2, { pan: i < 8 ? -.45 : .45 });
      if (i === 2 || i === 7 || i === 11) this.play('boom', null, t, .7, .26, X, .05); if (i % 2 === 0) this.play('lead', d[1] - (i % 8 === 6 ? 2 : 0) - (d[1] > 45 ? 12 : 0), t, q * 1.3, .15, X, .1, { a: .006, r: .06, pan: -.3 });
    }
  }
  start(at) { this.on = true; this.next = at ?? this.ctx.currentTime + .12; if (!this.timer && !this.offline) this.timer = setInterval(() => this.pump(), CFG.music.tick); }
  pump(until) { if (!this.on) return; const now = this.ctx.currentTime, lim = until ?? now + CFG.music.lookahead; if (this.next < now - .5) this.next = now + .05; while (this.next < lim) { const q = 60 / CFG.music.bpm / this.rate / 4; this.schedule(this.step, this.next, q); this.next += q; this.step++; } }
  // share: warm part of the screen. heart 0..100. fight: is he in combat. hush: 1 = only the heartbeat is left
  update(dt, { share, heart, fight, hush = 0, duck = 0 }) {
    const M = CFG.music, t = this.ctx.currentTime, set = (p, v, k = .06) => p.setTargetAtTime(v, t, k); this.share = share; this.fight = damp(this.fight, fight ? 1 : 0, 3 / (fight ? M.combatFade : M.calmFade), dt);
    const dk = 1 - share, k = 1 - smooth(12, 75, heart); this.rate = damp(this.rate, lerp(1, M.slowest, k), 1.2, dt);
    set(this.warmG.gain, M.warmTrim * Math.cos(dk * Math.PI / 2)); set(this.darkG.gain, M.darkTrim * Math.sin(dk * Math.PI / 2)); set(this.fightG.gain, this.fight);
    set(this.warmF.frequency, lerp(1500, 18000, Math.pow(share, 1.3))); set(this.darkF.frequency, lerp(380, 16000, Math.pow(dk, 1.6))); // each side opens up as it takes the screen
    set(this.lp.frequency, M.muffleHigh * Math.pow(M.muffleLow / M.muffleHigh, k * (.35 + .65 * share)), .12); set(this.level.gain, M.level * (1 - hush) * (1 - duck * .45), hush ? .35 : .2);
  }
}
