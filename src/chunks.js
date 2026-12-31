// A ring of reusable chunk slots. Each is rebuilt in place from its seed when the road passes it.
import { CFG } from './config.js';
const L = CFG.chunk.length;
export class ChunkRing {
  constructor(make, build) { this.slots = Array.from({ length: CFG.chunk.ahead + CFG.chunk.behind + 1 }, () => ({ i: null, ...make() })); this.build = build; this.byI = new Map(); }
  get(i) { return this.byI.get(i); }
  at(s) { return this.byI.get(Math.floor(s / L)); }
  update(s, all) { // at most one rebuild per frame, so walking never hitches
    const c = Math.floor(s / L), a = c - CFG.chunk.behind, b = c + CFG.chunk.ahead;
    for (let i = a; i <= b; i++) if (!this.byI.has(i)) { const free = this.slots.find((q) => q.i === null || q.i < a || q.i > b); if (!free) break; if (free.i !== null) this.byI.delete(free.i); free.i = i; this.byI.set(i, free); this.build(free, i); if (!all) break; }
    for (const q of this.slots) if (q.i !== null) { q.group.position.z = s - q.i * L; q.group.visible = q.i >= a && q.i <= b; }
  }
}
