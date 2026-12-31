// Physical key codes, so WASD also sits right on AZERTY and QWERTZ boards.
export class Input {
  constructor() {
    this.down = new Set(); this.hit = new Set(); this.enabled = true;
    addEventListener('keydown', (e) => {
      if (e.target.matches?.('input')) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.hit.add(e.code); this.down.add(e.code);
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.down.clear());
  }
  is(...c) { return c.some((k) => this.down.has(k)); }
  pressed(...c) { return c.some((k) => this.hit.has(k)); }
  take(...c) { let r = false; for (const k of c) r = this.hit.delete(k) || r; return r; }
  get fwd() { return this.is('KeyW', 'ArrowUp'); }
  get back() { return this.is('KeyS', 'ArrowDown'); }
  get side() { return (this.is('KeyD', 'ArrowRight') ? 1 : 0) - (this.is('KeyA', 'ArrowLeft') ? 1 : 0); }
  endFrame() { this.hit.clear(); }
}
