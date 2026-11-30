(() => {
  'use strict';

  const { LEVELS } = Keeper;

  const levelsOf = (chapter) => LEVELS.filter((level) => level.chapter === chapter);
  const solvedAll = (levels, snapshot) => levels.every((level) => (snapshot.stars[level.number] ?? 0) > 0);

  /**
   * Achievements, checked after every solve and save. Each `test` receives a
   * snapshot of the player's progress:
   * `{ stars, stats, endless, daily, customCount }`.
   * Names and descriptions live in the locales under `achievements.<id>`.
   */
  const ACHIEVEMENTS = [
    { id: 'firstLight', test: (s) => s.stats.solved >= 1 },
    { id: 'perfectTen', test: (s) => s.stats.perfect >= 10 },
    { id: 'selfReliant', test: (s) => s.stats.solvedWithoutHints >= 25 },
    { id: 'prismMaster', test: (s) => solvedAll(levelsOf('prisms'), s) },
    { id: 'portalWalker', test: (s) => solvedAll(levelsOf('portals'), s) },
    { id: 'gatekeeper', test: (s) => solvedAll(levelsOf('locks'), s) },
    { id: 'keeperOfLights', test: (s) => solvedAll(LEVELS, s) },
    { id: 'allStars', test: (s) => LEVELS.every((level) => s.stars[level.number] === 3) },
    { id: 'nightOwl', test: (s) => s.endless.solved >= 10 },
    { id: 'tireless', test: (s) => s.endless.solved >= 50 },
    { id: 'regular', test: (s) => s.daily.streak >= 3 },
    { id: 'devoted', test: (s) => s.daily.best >= 7 },
    { id: 'architect', test: (s) => s.customCount >= 1 },
    { id: 'patient', test: (s) => s.stats.playSeconds >= 3600 },
  ];

  Object.assign(Keeper, { ACHIEVEMENTS });
})();
