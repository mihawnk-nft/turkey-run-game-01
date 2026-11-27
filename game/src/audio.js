// Sound, synthesized live with WebAudio: no audio files, no network, nothing to load.
// Every effect is a few oscillators and a noise burst. The context is created on the first
// player gesture (browsers block audio before that) and M toggles mute.

export function createAudio() {
  let context = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return context;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.35;
      master.connect(context.destination);
    } catch {
      context = null;
    }
    return context;
  }

  /** One short tone: frequency slides from `from` to `to` over `seconds`. */
  function tone(from, to, seconds, type, volume, when = 0) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const start = ctx.currentTime + when;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.02);
  }

  /** A burst of filtered noise: a thud, a rustle, a squawk's rasp. */
  function noise(seconds, volume, frequency, when = 0) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const start = ctx.currentTime + when;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = frequency;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  return {
    /** Call from any player gesture so the browser unlocks audio. */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    click() {
      tone(660, 520, 0.07, 'triangle', 0.25);
    },
    jump() {
      tone(280, 620, 0.16, 'sine', 0.3);
    },
    pickup() {
      tone(880, 880, 0.08, 'triangle', 0.3);
      tone(1318, 1318, 0.12, 'triangle', 0.3, 0.07);
    },
    /** Mystery box: a bright little arpeggio, higher than a plain pickup. */
    box() {
      tone(660, 660, 0.09, 'triangle', 0.3);
      tone(880, 880, 0.09, 'triangle', 0.3, 0.08);
      tone(1318, 1318, 0.09, 'triangle', 0.3, 0.16);
      tone(1760, 1760, 0.16, 'triangle', 0.3, 0.24);
    },
    /** Using a held item: a pop, then a rising whoosh. */
    useItem() {
      tone(300, 900, 0.18, 'sine', 0.3);
      noise(0.15, 0.2, 2500, 0.05);
    },
    /** A trap goes off behind the turkey: the farmer's slip-whistle. */
    slip() {
      tone(900, 180, 0.4, 'sine', 0.3);
      noise(0.2, 0.25, 900, 0.05);
    },
    /** Jet Ayam ignition: a rising roar. */
    jet() {
      noise(0.4, 0.3, 1800);
      tone(180, 720, 0.4, 'sawtooth', 0.2);
    },
    feather() {
      tone(1046, 1046, 0.09, 'sine', 0.3);
      tone(1568, 1568, 0.09, 'sine', 0.3, 0.08);
      tone(2093, 2093, 0.16, 'sine', 0.3, 0.16);
    },
    hit() {
      noise(0.18, 0.5, 500);
      tone(220, 70, 0.25, 'sawtooth', 0.35);
      // The turkey's squawk: two fast descending chirps.
      tone(900, 500, 0.09, 'square', 0.16, 0.02);
      tone(800, 420, 0.09, 'square', 0.16, 0.12);
    },
    hide() {
      noise(0.35, 0.2, 1200);
    },
    throwKnife() {
      noise(0.12, 0.18, 3000);
    },
    stage() {
      tone(523, 523, 0.1, 'triangle', 0.3);
      tone(784, 784, 0.14, 'triangle', 0.3, 0.09);
    },
    caught() {
      tone(392, 392, 0.22, 'triangle', 0.35);
      tone(311, 311, 0.22, 'triangle', 0.35, 0.2);
      tone(233, 180, 0.5, 'triangle', 0.35, 0.4);
    },
    escaped() {
      const notes = [523, 659, 784, 1046, 784, 1046, 1318];
      notes.forEach((note, index) => tone(note, note, 0.16, 'triangle', 0.32, index * 0.11));
    },
  };
}
