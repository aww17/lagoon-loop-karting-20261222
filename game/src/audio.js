// Tiny WebAudio synth: countdown beeps, pickups, boosts and a soft engine hum.
// Everything is generated locally; no audio assets and no network requests.

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }

  // Browsers only allow audio after a user gesture, so this is called lazily
  // from the first key press / click.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch (err) {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, type = 'sine', vol = 0.25, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, vol = 0.2, freq = 900, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.8;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  countBeep(final) {
    if (final) {
      this.tone(880, 0.45, 'square', 0.16);
      this.tone(1320, 0.45, 'sine', 0.2);
    } else {
      this.tone(440, 0.18, 'square', 0.14);
    }
  }

  pickup() {
    this.tone(660, 0.12, 'triangle', 0.22);
    this.tone(990, 0.16, 'triangle', 0.22, null, 0.07);
  }

  boost() {
    this.noise(0.5, 0.22, 1400);
    this.tone(220, 0.5, 'sawtooth', 0.1, 660);
  }

  shieldUp() {
    this.tone(520, 0.3, 'sine', 0.2, 1040);
  }

  dropSlick() {
    this.tone(300, 0.25, 'sine', 0.18, 90);
  }

  spinOut() {
    this.tone(700, 0.7, 'triangle', 0.22, 140);
    this.noise(0.4, 0.14, 600);
  }

  shieldBreak() {
    this.noise(0.25, 0.25, 2400);
    this.tone(1180, 0.3, 'triangle', 0.18, 420);
  }

  lapJingle(finalLap) {
    const base = finalLap ? 784 : 587;
    this.tone(base, 0.14, 'triangle', 0.22);
    this.tone(base * 1.25, 0.14, 'triangle', 0.22, null, 0.1);
    this.tone(base * 1.5, 0.26, 'triangle', 0.24, null, 0.2);
  }

  finishJingle() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.32, 'triangle', 0.24, null, i * 0.13));
  }

  // Continuous engine note whose pitch follows the player's speed.
  engine(speedRatio, active) {
    if (!this.ctx) return;
    if (!this.engineOsc) {
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter).connect(this.engineGain).connect(this.master);
      this.engineOsc.start();
    }
    const t = this.ctx.currentTime;
    const freq = 55 + Math.abs(speedRatio) * 165;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineGain.gain.setTargetAtTime(active && !this.muted ? 0.035 : 0, t, 0.09);
  }
}
