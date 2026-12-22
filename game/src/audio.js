// Tiny WebAudio synth: engine hum, drift squeal, item chimes, countdown.
// No audio files, nothing fetched; sound starts on the first user gesture.
export function createAudio() {
  let ctx = null, engine = null, engineGain = null, muted = false;
  const ensure = () => {
    if (ctx || muted) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engine = ctx.createOscillator(); engine.type = "sawtooth";
      const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 700;
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      engine.connect(filter).connect(engineGain).connect(ctx.destination);
      engine.start();
    } catch { ctx = null; }
  };
  const tone = (freq, dur = 0.15, type = "sine", vol = 0.16, slide = 0) => {
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
  };
  return {
    unlock: ensure,
    setEngine(speed01, drifting) {
      if (!ctx || !engine) return;
      engine.frequency.value = 70 + speed01 * 190 + (drifting ? 26 : 0);
      engineGain.gain.value = 0.015 + speed01 * 0.035;
    },
    silence() { if (engineGain) engineGain.gain.value = 0; },
    count(final) { tone(final ? 880 : 440, final ? 0.45 : 0.18, "square", 0.12); },
    pickup() { tone(990, 0.1, "sine", 0.14, 500); },
    coin() { tone(1320, 0.09, "triangle", 0.1, 300); },
    boost() { tone(320, 0.35, "sawtooth", 0.1, 700); },
    hit() { tone(160, 0.3, "square", 0.16, -90); },
    shield() { tone(660, 0.25, "sine", 0.13, 220); },
    lap() { [660, 880, 1100].forEach((f, i) => setTimeout(() => tone(f, 0.16, "triangle", 0.14), i * 110)); },
    fanfare() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) =>
      setTimeout(() => tone(f, 0.28, "triangle", 0.16), i * 150)); },
    toggleMute() { muted = !muted; if (muted) this.silence(); return muted; },
  };
}
