// Zero-asset procedural Web Audio synthesizer for lane switches, near-misses, dawn bonus, engine hum, and crashes.

export function createAudioEngine(initialMuted = false) {
  let ctx = null;
  let muted = Boolean(initialMuted);
  let noiseBuffer = null;
  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx({ latencyHint: 'interactive' });

      // Pre-build 0.5s white noise buffer once
      const sr = ctx.sampleRate;
      noiseBuffer = ctx.createBuffer(1, Math.floor(sr * 0.5), sr);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Subtle engine hum node
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;

      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 150;

      engineGain = ctx.createGain();
      engineGain.gain.value = 0;

      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  return {
    unlock() {
      ensureContext();
    },
    setMuted(nextMuted) {
      muted = Boolean(nextMuted);
      if (muted && engineGain && ctx) {
        engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      }
    },
    isMuted() {
      return muted;
    },
    updateEngine(speedKmh, active) {
      if (!ctx || !engineGain || !engineOsc || !engineFilter) return;
      const now = ctx.currentTime;
      if (muted || !active) {
        engineGain.gain.setTargetAtTime(0, now, 0.05);
        return;
      }
      const norm = Math.max(0, Math.min(1, (speedKmh - 95) / 145));
      engineOsc.frequency.setTargetAtTime(48 + norm * 62, now, 0.08);
      engineFilter.frequency.setTargetAtTime(130 + norm * 160, now, 0.08);
      engineGain.gain.setTargetAtTime(0.025 + norm * 0.018, now, 0.08);
    },
    playLaneSwitch(comboStep = 0) {
      const c = ensureContext();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      const baseFreq = 190 + comboStep * 28;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.65, now + 0.065);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    },
    playEdgeBump() {
      const c = ensureContext();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.09);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    },
    playNearMiss(streak = 1, honk = false) {
      const c = ensureContext();
      if (!c || !noiseBuffer) return;
      const now = c.currentTime;

      // Doppler noise whoosh
      const src = c.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 2.2;
      filter.frequency.setValueAtTime(1350, now);
      filter.frequency.exponentialRampToValueAtTime(380, now + 0.16);
      const gain = c.createGain();
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      src.start(now);
      src.stop(now + 0.18);

      // Rising reward ping
      const ping = c.createOscillator();
      const pGain = c.createGain();
      const pitch = 520 + Math.min(streak, 8) * 55;
      ping.type = 'sine';
      ping.frequency.setValueAtTime(pitch, now);
      ping.frequency.exponentialRampToValueAtTime(pitch * 1.25, now + 0.09);
      pGain.gain.setValueAtTime(0.075, now);
      pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      ping.connect(pGain);
      pGain.connect(c.destination);
      ping.start(now);
      ping.stop(now + 0.12);

      // Occasional brief two-tone Brazilian horn ("bi-bi!")
      if (honk) {
        for (let b = 0; b < 2; b++) {
          const t0 = now + 0.04 + b * 0.11;
          const hOsc = c.createOscillator();
          const hGain = c.createGain();
          hOsc.type = 'sawtooth';
          hOsc.frequency.setValueAtTime(420, t0);
          hGain.gain.setValueAtTime(0.035, t0);
          hGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.075);
          hOsc.connect(hGain);
          hGain.connect(c.destination);
          hOsc.start(t0);
          hOsc.stop(t0 + 0.08);
        }
      }
    },
    playDawnBonus() {
      const c = ensureContext();
      if (!c) return;
      const now = c.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      for (let i = 0; i < notes.length; i++) {
        const t0 = now + i * 0.07;
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(notes[i], t0);
        gain.gain.setValueAtTime(0.09, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.35);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(t0);
        osc.stop(t0 + 0.36);
      }
    },
    playCrash() {
      const c = ensureContext();
      if (!c || !noiseBuffer) return;
      const now = c.currentTime;

      const src = c.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1200, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + 0.38);

      const gain = c.createGain();
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      src.start(now);
      src.stop(now + 0.43);

      const thump = c.createOscillator();
      const tGain = c.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(135, now);
      thump.frequency.exponentialRampToValueAtTime(34, now + 0.25);
      tGain.gain.setValueAtTime(0.28, now);
      tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      thump.connect(tGain);
      tGain.connect(c.destination);
      thump.start(now);
      thump.stop(now + 0.27);
    },
  };
}
