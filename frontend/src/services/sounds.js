// Synthesized sound effects using Web Audio API
// No external files needed - all generated in-browser

class SoundEngine {
  constructor() {
    this.ctx = null
    this.enabled = true
    this.volume = 0.6
  }

  _getCtx() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)()
    }
    return this.ctx
  }

  _gain(value, when = 0, duration = 0.3) {
    const ctx = this._getCtx()
    const g = ctx.createGain()
    g.gain.setValueAtTime(value * this.volume, ctx.currentTime + when)
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + duration)
    g.connect(ctx.destination)
    return g
  }

  _osc(type, freq, gain, when = 0, duration = 0.3) {
    const ctx = this._getCtx()
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(freq, ctx.currentTime + when)
    osc.connect(gain)
    osc.start(ctx.currentTime + when)
    osc.stop(ctx.currentTime + when + duration)
  }

  move() {
    if (!this.enabled) return
    try {
      const g = this._gain(0.4, 0, 0.15)
      this._osc('triangle', 440, g, 0, 0.05)
      this._osc('triangle', 520, g, 0.05, 0.1)
    } catch (e) {}
  }

  capture() {
    if (!this.enabled) return
    try {
      const ctx = this._getCtx()
      // Thud + crunch
      const g1 = this._gain(0.7, 0, 0.4)
      this._osc('sawtooth', 80, g1, 0, 0.15)
      this._osc('square', 120, g1, 0, 0.2)
      // High crack
      const g2 = this._gain(0.3, 0, 0.15)
      this._osc('square', 800, g2, 0, 0.08)
    } catch (e) {}
  }

  check() {
    if (!this.enabled) return
    try {
      const g = this._gain(0.5, 0, 0.6)
      this._osc('sine', 660, g, 0, 0.1)
      this._osc('sine', 880, g, 0.1, 0.1)
      this._osc('sine', 1100, g, 0.2, 0.2)
    } catch (e) {}
  }

  checkmate() {
    if (!this.enabled) return
    try {
      const g = this._gain(0.6, 0, 1.2)
      ;[220, 277, 330, 440].forEach((f, i) => {
        this._osc('sine', f, g, i * 0.15, 0.4)
      })
    } catch (e) {}
  }

  select() {
    if (!this.enabled) return
    try {
      const g = this._gain(0.25, 0, 0.1)
      this._osc('sine', 600, g, 0, 0.08)
    } catch (e) {}
  }

  mine() {
    if (!this.enabled) return
    try {
      const ctx = this._getCtx()
      // Boom
      const g = this._gain(0.8, 0, 0.8)
      this._osc('sawtooth', 60, g, 0, 0.3)
      this._osc('square', 40, g, 0, 0.5)
      // Sparkle
      const g2 = this._gain(0.4, 0.1, 0.4)
      this._osc('sine', 2000, g2, 0.1, 0.15)
      this._osc('sine', 1500, g2, 0.25, 0.15)
    } catch (e) {}
  }

  trap() {
    if (!this.enabled) return
    try {
      const g = this._gain(0.5, 0, 0.5)
      this._osc('triangle', 200, g, 0, 0.1)
      this._osc('triangle', 150, g, 0.1, 0.1)
      this._osc('triangle', 100, g, 0.2, 0.2)
    } catch (e) {}
  }

  slide() {
    if (!this.enabled) return
    try {
      const ctx = this._getCtx()
      const g = this._gain(0.35, 0, 0.4)
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(600, ctx.currentTime)
      osc.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 0.4)
      osc.connect(g)
      osc.start(ctx.currentTime)
      osc.stop(ctx.currentTime + 0.4)
    } catch (e) {}
  }

  illegal() {
    if (!this.enabled) return
    try {
      const g = this._gain(0.4, 0, 0.2)
      this._osc('square', 180, g, 0, 0.08)
      this._osc('square', 160, g, 0.1, 0.08)
    } catch (e) {}
  }

  ability() {
    if (!this.enabled) return
    try {
      const g = this._gain(0.5, 0, 0.6)
      ;[400, 600, 800, 1000].forEach((f, i) => {
        this._osc('sine', f, g, i * 0.08, 0.15)
      })
    } catch (e) {}
  }
}

export const sounds = new SoundEngine()
