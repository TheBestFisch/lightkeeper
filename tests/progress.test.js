'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadPuzzle, loadScripts } = require('./load');

const Keeper = loadPuzzle();
const { Progress, CustomLibrary, LEVELS, ACHIEVEMENTS } = Keeper;

const fresh = () => new Progress({ persist: false });
const solve = (progress, overrides = {}) => progress.recordSolve({ stars: 3, moves: 2, hintsUsed: 0, seconds: 30, ...overrides });

test('day keys use the local calendar and step back across months and leap days', () => {
  assert.equal(Keeper.dayKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(Keeper.previousDayKey('2026-03-01'), '2026-02-28');
  assert.equal(Keeper.previousDayKey('2028-03-01'), '2028-02-29');
  assert.equal(Keeper.previousDayKey('2027-01-01'), '2026-12-31');
});

test('everyone gets the same daily puzzle, and it changes from day to day', () => {
  const today = Keeper.formatBoard(Keeper.dailyPuzzle('2026-11-30').board);
  assert.equal(Keeper.formatBoard(Keeper.dailyPuzzle('2026-11-30').board), today);
  assert.notEqual(Keeper.formatBoard(Keeper.dailyPuzzle('2026-12-01').board), today);
  assert.equal(Keeper.daySeed('2026-11-30'), Keeper.daySeed('2026-11-30'));
});

test('a generated puzzle does not depend on the JavaScript engine', () => {
  // Pinned so that a change to the generator (or an engine-dependent step
  // such as sorting with a random comparator) shows up as a failure.
  assert.equal(Keeper.formatBoard(Keeper.generatePuzzle(5, 3).board), [
    '.. .. /. .. .. ..',
    '/. .. .. \\. .. ..',
    '.. .. ## .. .. ..',
    'Tb \\. Tg .. .. ..',
    '.. g^ .. b^ .. ..',
  ].join('\n'));
});

test('the daily streak grows on consecutive days and restarts after a gap', () => {
  const progress = fresh();
  assert.equal(progress.recordDaily('2026-11-28'), true);
  progress.recordDaily('2026-11-29');
  assert.equal(progress.recordDaily('2026-11-29'), false, 'the same day counts once');
  progress.recordDaily('2026-11-30');
  assert.equal(progress.daily.streak, 3);
  assert.equal(progress.currentStreak('2026-12-01'), 3, 'still alive the next day');
  assert.equal(progress.currentStreak('2026-12-02'), 0, 'lapsed after a missed day');

  progress.recordDaily('2026-12-05');
  assert.equal(progress.daily.streak, 1);
  assert.equal(progress.daily.best, 3);
  assert.equal(progress.isDailySolved('2026-12-05'), true);
});

test('statistics add up solves, perfect games and capped play time', () => {
  const progress = fresh();
  solve(progress);
  solve(progress, { stars: 2, moves: 5, hintsUsed: 1, seconds: 4 * 3600 });
  const { stats } = progress;
  assert.equal(stats.solved, 2);
  assert.equal(stats.perfect, 1);
  assert.equal(stats.solvedWithoutHints, 1);
  assert.equal(stats.turns, 7);
  assert.equal(stats.hints, 1);
  assert.equal(stats.playSeconds, 30 + 30 * 60, 'one long idle puzzle counts at most half an hour');
});

test('achievements unlock once, when their condition first holds', () => {
  const progress = fresh();
  assert.equal(progress.checkAchievements().length, 0);
  solve(progress);
  assert.equal(progress.checkAchievements().join(), 'firstLight');
  assert.equal(progress.checkAchievements().length, 0, 'not reported twice');
  assert.equal(progress.checkAchievements({ customCount: 1 }).join(), 'architect');

  for (const level of LEVELS.filter((entry) => entry.chapter === 'portals')) progress.recordLevel(level.number, 1);
  assert.equal(progress.checkAchievements().join(), 'portalWalker');
  assert.equal(progress.achievementCount, 3);
});

test('every achievement has a name and description in every language', () => {
  const { locales } = loadScripts(['src/namespace.js', 'src/i18n/locales/en.js', 'src/i18n/locales/de.js', 'src/i18n/locales/ro.js']);
  for (const [code, locale] of Object.entries(locales)) {
    for (const { id } of ACHIEVEMENTS) {
      assert.ok(locale.achievements[id]?.name && locale.achievements[id]?.description, `${code}: ${id}`);
    }
  }
  const ids = ACHIEVEMENTS.map((achievement) => achievement.id);
  assert.equal(new Set(ids).size, ids.length, 'ids are unique');
});

test('old or damaged saves load as sensible defaults', () => {
  const storage = {
    'lightkeeper.progress': JSON.stringify({ stars: { 1: 3 }, daily: 'oops', stats: { solved: 'x', turns: -4 }, achievements: [7, 'firstLight'] }),
    'lightkeeper.custom': JSON.stringify([{ id: 'a', name: 'Fine', grid: 'r> /. Tr', par: 1, updated: 1 }, { id: 'b', grid: 'zz' }, null]),
  };
  const loaded = loadPuzzle({ storage });
  const progress = new loaded.Progress();
  assert.equal(progress.starsFor(1), 3, 'valid parts of the save are kept');
  assert.equal(progress.daily.streak, 0);
  assert.equal(progress.stats.solved, 0);
  assert.equal(progress.stats.turns, 0);
  assert.equal(progress.achievementCount, 1);

  const library = new loaded.CustomLibrary();
  assert.equal(library.list().map((entry) => entry.id).join(), 'a', 'broken entries are dropped');

  solve(progress);
  assert.equal(JSON.parse(storage['lightkeeper.progress']).stats.solved, 1, 'the repaired save is written back');
});

test('the custom library saves, updates, lists newest first and deletes', () => {
  const library = new CustomLibrary({ persist: false });
  const first = library.save({ name: '  First  ', grid: 'r> /. Tr', par: 1 });
  assert.equal(library.get(first).name, 'First');
  const second = library.save({ name: 'x'.repeat(80), grid: 'g> \\. ..\n.. Tg ..', par: 1 });
  assert.equal(library.get(second).name.length, Keeper.MAX_NAME_LENGTH);
  assert.equal(library.count, 2);

  assert.equal(library.save({ id: first, name: 'Renamed', grid: 'r> /. Tr', par: 1 }), first);
  assert.equal(library.count, 2, 'saving with an id updates in place');
  assert.equal(library.get(first).name, 'Renamed');

  library.remove(second);
  assert.equal(library.list().map((entry) => entry.id).join(), first);
  assert.equal(library.get('missing'), null);
});
