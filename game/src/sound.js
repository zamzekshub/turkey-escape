// Sound only: every effect is synthesized with WebAudio, so the game ships no audio
// files. The context is created on the first user gesture; M toggles mute.

export function createSound() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        context = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') context.resume();
    return context;
  }

  function tone(freq, dur, type, gain, slide) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slide), ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  function noise(dur, gain, low) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const length = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(ctx.destination);
    src.start();
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    jump() {
      tone(280, 0.16, 'sine', 0.12, 520);
    },
    dash() {
      noise(0.18, 0.1, 2400);
    },
    corn(gold) {
      tone(gold ? 880 : 660, 0.09, 'triangle', 0.12);
      if (gold) setTimeout(() => tone(1320, 0.12, 'triangle', 0.1), 70);
    },
    hit() {
      noise(0.22, 0.22, 500);
      tone(140, 0.25, 'sawtooth', 0.12, 60);
    },
    caught() {
      tone(220, 0.4, 'sawtooth', 0.14, 55);
    },
    hide() {
      noise(0.25, 0.08, 900);
    },
    stage() {
      tone(523, 0.12, 'triangle', 0.12);
      setTimeout(() => tone(659, 0.12, 'triangle', 0.12), 110);
      setTimeout(() => tone(784, 0.2, 'triangle', 0.12), 220);
    },
    win() {
      [523, 659, 784, 1047].forEach((freq, index) => {
        setTimeout(() => tone(freq, 0.22, 'triangle', 0.13), index * 130);
      });
    },
    gobble() {
      tone(180, 0.09, 'square', 0.08, 120);
      setTimeout(() => tone(160, 0.09, 'square', 0.08, 110), 100);
      setTimeout(() => tone(200, 0.14, 'square', 0.09, 130), 200);
    },
    alarm() {
      tone(980, 0.1, 'square', 0.05, 980);
    },
  };
}
