(() => {
  'use strict';

  const { generatePuzzle } = Keeper;

  /** The daily puzzle is as hard as this endless-mode puzzle number. */
  const DAILY_DIFFICULTY = 11;

  const pad = (n) => String(n).padStart(2, '0');

  /** Local calendar day as `YYYY-MM-DD`, so the puzzle changes at the player's midnight. */
  function dayKey(date = new Date()) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  /** The day before `key`, as a key. */
  function previousDayKey(key) {
    const [year, month, day] = key.split('-').map(Number);
    return dayKey(new Date(year, month - 1, day - 1));
  }

  /** A stable 32-bit seed for a day (FNV-1a), the same for every player. */
  function daySeed(key) {
    let hash = 0x811c9dc5;
    for (const char of key) {
      hash ^= char.charCodeAt(0);
      hash = Math.imul(hash, 0x01000193);
    }
    return hash >>> 0;
  }

  /** Today's puzzle (or any day's): everyone gets the same one. */
  function dailyPuzzle(key) {
    return generatePuzzle(daySeed(key), DAILY_DIFFICULTY);
  }

  Object.assign(Keeper, { dayKey, previousDayKey, daySeed, dailyPuzzle, DAILY_DIFFICULTY });
})();
