// Tiny WebAudio sound: countdown beeps, pickup chime, boost whoosh and a
// finish jingle, all synthesised — no audio files, no network. Starts on
// the first key or click, as browsers require; M mutes.

export function makeAudio() {
  let ctx = null, muted = false, unlocked = false;
  const ensure = () => {
    if (!unlocked) return null;
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  const tone = (freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) => {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  };
  return {
    unlock() { unlocked = true; return ensure(); },
    toggleMute() { muted = !muted; return muted; },
    countdown(final) { tone(final ? 880 : 440, final ? 0.45 : 0.18, 'square', 0.07); },
    pickup() { tone(660, 0.12, 'sine', 0.12); tone(990, 0.18, 'sine', 0.12, null, 0.09); },
    boost() { tone(300, 0.5, 'sawtooth', 0.06, 900); },
    spin() { tone(700, 0.5, 'triangle', 0.12, 160); },
    shield() { tone(520, 0.3, 'sine', 0.1, 780); },
    lap(final) { tone(final ? 784 : 587, 0.16, 'square', 0.06); tone(final ? 1047 : 880, 0.24, 'square', 0.06, null, 0.14); },
    finish(win) {
      [523, 659, 784, win ? 1047 : 659].forEach((f, i) => tone(f, 0.32, 'triangle', 0.13, null, i * 0.16));
    },
  };
}
