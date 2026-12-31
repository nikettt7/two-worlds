// Audio graph: music, effects and voices each have a bus and a volume.
import { CFG } from '../config.js';
import { clamp } from '../util.js';

export function impulse(ctx, sec, decay, tone) { // decaying noise = a room
  const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += (Math.random() * 2 - 1 - lp) * tone * (1 - t * .7); d[i] = lp * Math.pow(1 - t, decay) * Math.min(1, i / 200); } } return b;
}
export class Engine {
  constructor(ctx) {
    this.ctx = ctx; const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -10; lim.knee.value = 8; lim.ratio.value = 8; lim.attack.value = .004; lim.release.value = .18; lim.connect(ctx.destination);
    this.master = G(CFG.audio.master, lim); this.music = G(CFG.audio.music, this.master); this.effects = G(CFG.audio.effects, this.master);
    this.voiceLP = ctx.createBiquadFilter(); this.voiceLP.frequency.value = 9000; this.voices = G(CFG.audio.voices, this.master); this.voiceLP.connect(this.voices);
    this.vol = {}; for (const k in CFG.audio) this.set(k, CFG.audio[k]);
  }
  set(name, v) { this.vol[name] = v = clamp(v); this[name].gain.setTargetAtTime(v * v * 1.25, this.ctx.currentTime, .03); }
}
