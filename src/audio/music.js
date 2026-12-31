// Background music: real players of gayageum, geomungo and daegeum with janggu, recorded by the National Gugak Center and published
// under the Korea Open Government License type 1 (free use with attribution). tools/gugak.mjs put the recorded phrases together; the
// files are in public/assets/music. The pieces follow each other with a few seconds of wind in between.
export const PIECES = ['gayageum-jinyang', 'cheongseong', 'geomungo-jinyang', 'daegeum-jinyang', 'gayageum-jungmori', 'geomungo-jungmori'];
const GAP = 6500, GAIN = 1.2;

/** Transport with volume and on/off. Browsers only allow sound after a click or key press, so the first one starts it. */
export class Music {
  constructor({ on = true, volume = .6 } = {}) { this.on = on; this.volume = volume; this.place = .8; this.ctx = null; this.n = 0; this.i = 0; this.wait = 0; this.bad = 0; this.onpiece = null; document.addEventListener('visibilitychange', () => this._sync()); }
  get piece() { return PIECES[this.i]; }
  unlock() { if (!this.ctx) this._boot(); this._sync(); }
  _boot() {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.ctx = new C({ latencyHint: 'interactive' }); this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(c.destination); this.fxOut = c.createGain(); this.fxOut.gain.value = 0; this.fxOut.connect(c.destination);
    const a = this.el = new Audio(); a.preload = 'auto'; c.createMediaElementSource(a).connect(this.master); this._load(0); // one element for all pieces: browsers keep it unlocked after the first click
    a.addEventListener('ended', () => { this.wait = setTimeout(() => { this.wait = 0; this._load(this.i + 1); this._sync(); }, GAP); });
    a.addEventListener('playing', () => { this.bad = 0; if (this.told === this.piece) return; this.told = this.piece; this.n++; this.onpiece?.(this.piece); });
    a.addEventListener('error', () => { if (++this.bad < PIECES.length) this.wait = setTimeout(() => { this.wait = 0; this._load(this.i + 1); this._sync(); }, 3000); });
  }
  _load(i) { this.i = (i + PIECES.length) % PIECES.length; this.told = null; this.el.src = new URL(`assets/music/${this.piece}.m4a`, document.baseURI).href; }
  /** Skip to the next piece at once (switches the music on when it was off). */
  next() { this.on = true; if (!this.ctx) { this.unlock(); return; } clearTimeout(this.wait); this.wait = 0; this.bad = 0; this._load(this.i + 1); this._sync(); }
  /** place sounds (wind, fire, steps) stay on when only the music is off */
  _sync() {
    const c = this.ctx; if (!c) return; clearTimeout(this.off); const live = !document.hidden, play = live && this.on; if (live) c.resume(); const set = (g, v, k) => { g.cancelScheduledValues(c.currentTime); g.setTargetAtTime(v, c.currentTime, k); }; set(this.master.gain, play ? this.volume ** 1.5 * GAIN : 0, play ? .25 : .12); set(this.fxOut.gain, live ? this.place * 1.8 : 0, .2);
    if (play) { if (this.el.paused && !this.wait) this.el.play().catch(() => { /* not allowed yet: the next click or key tries again */ }); } else this.off = setTimeout(() => { this.el.pause(); if (!live) c.suspend(); }, 700);
  }
  toggle(v = !this.on) { this.on = v; if (v) this.unlock(); else this._sync(); return v; }
  setPlace(v) { this.place = v; if (this.ctx) this._sync(); }
  setVolume(v) { this.volume = v; if (this.ctx) this._sync(); }
}
