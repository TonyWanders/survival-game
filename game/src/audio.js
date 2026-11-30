// Synthesised sound effects, no audio files: a short WebAudio blip per event, built from
// oscillators and filtered noise. Created lazily on the first user gesture, so browsers
// that block audio before interaction stay silent instead of throwing.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  function tone(frequency, seconds, type, gainValue, slideTo) {
    const audio = ensure();
    if (audio === null || muted) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, audio.currentTime);
    if (slideTo !== undefined) oscillator.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + seconds);
    gain.gain.setValueAtTime(gainValue, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seconds);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + seconds);
  }

  function noise(seconds, filterFrequency, gainValue) {
    const audio = ensure();
    if (audio === null || muted) return;
    const length = Math.floor(audio.sampleRate * seconds);
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFrequency;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(gainValue, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);
    source.start();
  }

  return {
    unlock() {
      const audio = ensure();
      if (audio !== null && audio.state === 'suspended') audio.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    chop() {
      noise(0.09, 900, 0.25);
      tone(140, 0.08, 'triangle', 0.2, 70);
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.18, 880);
    },
    build() {
      tone(220, 0.12, 'triangle', 0.2, 330);
      noise(0.12, 1400, 0.12);
    },
    hurt() {
      tone(180, 0.25, 'sawtooth', 0.22, 60);
    },
    growl() {
      tone(70, 0.7, 'sawtooth', 0.16, 45);
      noise(0.6, 300, 0.1);
    },
    eat() {
      tone(520, 0.08, 'sine', 0.15, 700);
      tone(700, 0.08, 'sine', 0.12, 900);
    },
    fire() {
      noise(0.5, 2400, 0.08);
    },
    wolfDie() {
      tone(320, 0.3, 'square', 0.12, 90);
    },
    win() {
      tone(523, 0.18, 'sine', 0.2);
      setTimeout(() => tone(659, 0.18, 'sine', 0.2), 160);
      setTimeout(() => tone(784, 0.3, 'sine', 0.2), 320);
    },
    over() {
      tone(220, 0.5, 'triangle', 0.2, 110);
    },
  };
}
