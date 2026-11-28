// Sound, made on the spot: every effect is a short WebAudio oscillator tone with its own envelope,
// so the game ships no audio files and needs no network. The context is only made on the first
// gesture, as browsers require, and M mutes everything.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ready() {
    if (typeof window === 'undefined') return null;
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return null;
    if (!ctx) {
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = 0.32;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, duration, type = 'sine', volume = 0.5, options = {}) {
    const c = ready();
    if (!c || muted) return;
    const { slide = 0, delay = 0, attack = 0.006 } = options;
    const at = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (slide !== 0) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), at + duration);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(at);
    osc.stop(at + duration + 0.02);
  }

  const effects = {
    chip: () => tone(180 + Math.random() * 40, 0.06, 'triangle', 0.18, { slide: -40 }),
    break: () => {
      tone(220, 0.12, 'square', 0.16, { slide: -120 });
      tone(120, 0.16, 'triangle', 0.2, { slide: -50 });
    },
    place: () => {
      tone(320, 0.08, 'triangle', 0.18);
      tone(480, 0.06, 'sine', 0.1, { delay: 0.03 });
    },
    gem: () => {
      tone(660, 0.1, 'sine', 0.18);
      tone(990, 0.16, 'sine', 0.14, { delay: 0.07 });
    },
    warn: () => tone(150, 0.5, 'sawtooth', 0.16, { slide: 40 }),
    fall: () => tone(90, 0.45, 'triangle', 0.22, { slide: -50 }),
    beacon: () => {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.5, 'sine', 0.22, { delay: i * 0.09 }));
    },
    lost: () => {
      tone(330, 0.25, 'triangle', 0.24, { slide: -180 });
      tone(220, 0.4, 'sine', 0.2, { delay: 0.16, slide: -120 });
    },
    win: () => {
      [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.7, 'triangle', 0.2, { delay: i * 0.12 }));
    },
    click: () => tone(440, 0.05, 'sine', 0.12),
  };

  return {
    play(name) {
      if (muted) return;
      const effect = effects[name];
      if (effect) effect();
    },
    unlock() {
      ready();
    },
    toggleMute() {
      muted = !muted;
      if (!muted) ready();
      return muted;
    },
    get muted() {
      return muted;
    },
  };
}
