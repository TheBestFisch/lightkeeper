(() => {
  'use strict';

  const MASTER_VOLUME = 0.22;

  /** Crystal chimes by light colour: a different note for each mix, all from one pentatonic scale. */
  const CHIME_NOTES = { 1: 523.25, 2: 587.33, 4: 659.25, 3: 783.99, 6: 880, 5: 1046.5, 7: 1174.66 };
  const SOLVE_ARPEGGIO = [523.25, 659.25, 783.99, 1046.5];

  /**
   * Small synthesized sound effects, so the game ships without audio files.
   * The audio context starts lazily on the first sound, which always follows
   * a click or key press, so browsers allow it.
   */
  class Sound {
    #context = null;
    #master = null;

    constructor({ enabled = true } = {}) {
      this.enabled = enabled;
    }

    /** A short wooden click when a mirror or splitter turns. */
    turn() {
      this.#tone({ type: 'triangle', from: 420, to: 260, duration: 0.07, gain: 0.7 });
    }

    /** A bell-like chime whose pitch depends on the crystal's colour. */
    chime(colorMask) {
      const frequency = CHIME_NOTES[colorMask] ?? CHIME_NOTES[7];
      this.#tone({ type: 'sine', from: frequency, duration: 0.9, gain: 0.5, release: 0.85 });
      this.#tone({ type: 'sine', from: frequency * 2, duration: 0.5, gain: 0.15, release: 0.45 });
    }

    /** A low slide for a door opening. */
    door() {
      this.#tone({ type: 'sawtooth', from: 110, to: 70, duration: 0.35, gain: 0.25, filter: 600 });
    }

    hint() {
      this.#tone({ type: 'sine', from: 880, to: 1320, duration: 0.18, gain: 0.35 });
    }

    /** Rising arpeggio when every crystal is lit. */
    solve() {
      SOLVE_ARPEGGIO.forEach((frequency, i) => {
        this.#tone({ type: 'triangle', from: frequency, duration: 0.5, gain: 0.45, delay: i * 0.11, release: 0.45 });
      });
    }

    /** Two quick notes for an achievement. */
    fanfare() {
      this.#tone({ type: 'square', from: 659.25, duration: 0.12, gain: 0.2, filter: 2400 });
      this.#tone({ type: 'square', from: 987.77, duration: 0.3, gain: 0.2, delay: 0.12, filter: 2400, release: 0.25 });
    }

    #tone({ type, from, to = from, duration, gain, delay = 0, release = duration * 0.6, filter = 0 }) {
      if (!this.enabled) return;
      const ctx = this.#ensureContext();
      if (!ctx) return;

      const start = ctx.currentTime + delay;
      const oscillator = ctx.createOscillator();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(from, start);
      if (to !== from) oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);

      const envelope = ctx.createGain();
      envelope.gain.setValueAtTime(0, start);
      envelope.gain.linearRampToValueAtTime(gain, start + 0.01);
      envelope.gain.setValueAtTime(gain, start + Math.max(0.01, duration - release));
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      let output = envelope;
      if (filter) {
        const lowpass = ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.value = filter;
        envelope.connect(lowpass);
        output = lowpass;
      }
      oscillator.connect(envelope);
      output.connect(this.#master);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.05);
    }

    #ensureContext() {
      if (this.#context) return this.#context;
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      this.#context = new AudioContextClass();
      this.#master = this.#context.createGain();
      this.#master.gain.value = MASTER_VOLUME;
      this.#master.connect(this.#context.destination);
      return this.#context;
    }
  }

  Object.assign(Keeper, { Sound });
})();
