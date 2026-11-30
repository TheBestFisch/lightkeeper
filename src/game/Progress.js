(() => {
  'use strict';

  const { readJson, writeJson, LEVELS, ACHIEVEMENTS, previousDayKey } = Keeper;

  const STORAGE_KEY = 'lightkeeper.progress';
  const MAX_SECONDS_PER_PUZZLE = 30 * 60;

  const integer = (value, fallback = 0) => (Number.isInteger(value) && value >= 0 ? value : fallback);

  /**
   * Saved progress: campaign stars, the endless run, the daily streak,
   * lifetime statistics and unlocked achievements. Level n unlocks once
   * level n − 1 has been solved. Dispatches `change` after any update.
   */
  class Progress extends EventTarget {
    #data;
    #persist;

    constructor({ persist = true } = {}) {
      super();
      this.#persist = persist;
      this.#data = Progress.#normalise(persist ? readJson(STORAGE_KEY, {}) : {});
    }

    /** Fills in anything missing from an older or damaged save. */
    static #normalise(saved) {
      const stats = saved.stats ?? {};
      return {
        stars: saved.stars && typeof saved.stars === 'object' ? saved.stars : {},
        endless: {
          seed: Number.isInteger(saved.endless?.seed) ? saved.endless.seed : Math.floor(Math.random() * 1e9),
          current: integer(saved.endless?.current, 1) || 1,
          solved: integer(saved.endless?.solved),
        },
        daily: {
          lastSolved: typeof saved.daily?.lastSolved === 'string' ? saved.daily.lastSolved : null,
          streak: integer(saved.daily?.streak),
          best: integer(saved.daily?.best),
        },
        stats: {
          solved: integer(stats.solved),
          perfect: integer(stats.perfect),
          solvedWithoutHints: integer(stats.solvedWithoutHints),
          turns: integer(stats.turns),
          hints: integer(stats.hints),
          playSeconds: integer(stats.playSeconds),
        },
        achievements: Array.isArray(saved.achievements) ? saved.achievements.filter((id) => typeof id === 'string') : [],
      };
    }

    // Campaign

    starsFor(number) {
      return this.#data.stars[number] ?? 0;
    }

    isUnlocked(number) {
      return number === 1 || this.starsFor(number - 1) > 0;
    }

    get totalStars() {
      return LEVELS.reduce((sum, level) => sum + this.starsFor(level.number), 0);
    }

    get maxStars() {
      return LEVELS.length * 3;
    }

    get campaignSolved() {
      return LEVELS.filter((level) => this.starsFor(level.number) > 0).length;
    }

    /** The next unsolved unlocked level, or the last level when all are done. */
    get nextLevel() {
      return LEVELS.find((level) => this.isUnlocked(level.number) && this.starsFor(level.number) === 0)?.number ?? LEVELS.length;
    }

    /** Keeps the best result. Returns true if it improved. */
    recordLevel(number, stars) {
      if (stars <= this.starsFor(number)) return false;
      this.#data.stars[number] = stars;
      this.#save();
      return true;
    }

    // Endless

    get endless() {
      return { ...this.#data.endless };
    }

    /** Moves the endless run on; `solved` is false when the puzzle was skipped. */
    advanceEndless({ solved }) {
      const run = this.#data.endless;
      run.current++;
      if (solved) run.solved++;
      this.#save();
    }

    // Daily

    get daily() {
      return { ...this.#data.daily };
    }

    isDailySolved(key) {
      return this.#data.daily.lastSolved === key;
    }

    /**
     * Records today's daily puzzle. Solving on consecutive days grows the
     * streak; missing a day starts it again. Solving the same day twice
     * changes nothing. Returns true if the streak changed.
     */
    recordDaily(key) {
      const daily = this.#data.daily;
      if (daily.lastSolved === key) return false;
      daily.streak = daily.lastSolved === previousDayKey(key) ? daily.streak + 1 : 1;
      daily.best = Math.max(daily.best, daily.streak);
      daily.lastSolved = key;
      this.#save();
      return true;
    }

    /** The streak as it stands today: it lapses once a day has been missed. */
    currentStreak(todayKey) {
      const { lastSolved, streak } = this.#data.daily;
      if (lastSolved === todayKey || lastSolved === previousDayKey(todayKey)) return streak;
      return 0;
    }

    // Statistics

    get stats() {
      return { ...this.#data.stats };
    }

    /** Adds a finished puzzle to the lifetime statistics. */
    recordSolve({ stars, moves, hintsUsed, seconds }) {
      const stats = this.#data.stats;
      stats.solved++;
      stats.turns += moves;
      stats.hints += hintsUsed;
      if (hintsUsed === 0) stats.solvedWithoutHints++;
      if (stars === 3 && hintsUsed === 0) stats.perfect++;
      stats.playSeconds += Math.min(MAX_SECONDS_PER_PUZZLE, Math.max(0, Math.round(seconds)));
      this.#save();
    }

    // Achievements

    hasAchievement(id) {
      return this.#data.achievements.includes(id);
    }

    get achievementCount() {
      return this.#data.achievements.length;
    }

    /** Unlocks every achievement whose condition now holds. Returns the new ids. */
    checkAchievements({ customCount = 0 } = {}) {
      const snapshot = {
        stars: this.#data.stars,
        stats: this.#data.stats,
        endless: this.#data.endless,
        daily: this.#data.daily,
        customCount,
      };
      const unlocked = ACHIEVEMENTS
        .filter((achievement) => !this.hasAchievement(achievement.id) && achievement.test(snapshot))
        .map((achievement) => achievement.id);
      if (unlocked.length > 0) {
        this.#data.achievements.push(...unlocked);
        this.#save();
      }
      return unlocked;
    }

    #save() {
      if (this.#persist) writeJson(STORAGE_KEY, this.#data);
      this.dispatchEvent(new Event('change'));
    }
  }

  Object.assign(Keeper, { Progress });
})();
