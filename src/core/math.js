(() => {
  'use strict';

  /** Deterministic hash of an integer, in [0, 1). */
  function hash1(n, seed) {
    let h = Math.imul(n ^ seed, 0x27d4eb2d);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
  }

  /** Mulberry32 PRNG: fast and seedable, so generated puzzles are reproducible. */
  function createRng(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Integer in [min, max], inclusive. */
  const randomInt = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));

  /**
   * Fisher-Yates shuffle into a new array. Sorting with a random comparator
   * is not used because its result depends on the engine's sort algorithm,
   * which would give different puzzles in different browsers.
   */
  function shuffled(rng, items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  const easeOutBack = (t) => {
    const c = 1.70158;
    return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
  };

  Object.assign(Keeper, { hash1, createRng, randomInt, shuffled, easeOutBack });
})();
