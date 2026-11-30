'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadPuzzle } = require('./load');

const {
  COLORS, parseBoard, formatBoard, traceBoard, solveBoard, generatePuzzle, rotatableCells,
  LEVELS, PuzzleSession, Progress,
} = loadPuzzle();

const board = (text) => parseBoard(String.raw`${text}`);
const crystal = (light) => light.crystals[0];

test('grids parse and format back to the same text', () => {
  const text = 'r> /. \\! S/\nFg Tm ## ..';
  assert.equal(formatBoard(parseBoard(text)), text);
  assert.throws(() => parseBoard('r> xx'), /Unknown token "xx"/);
  assert.throws(() => parseBoard('.. ..\n..'), /same number/);
});

test('mirrors turn beams: "/" sends a rightward beam up, "\\" sends it down', () => {
  const up = board('.. .. Tr\nr> .. /.\n.. .. Tb');
  assert.equal(traceBoard(up).solved, false);
  assert.equal(traceBoard(up).crystals[0].receives, COLORS.r);
  const down = board('.. .. Tb\nr> .. \\.\n.. .. Tr');
  assert.equal(traceBoard(down).crystals[1].receives, COLORS.r);
});

test('splitters send light both straight on and sideways', () => {
  const light = traceBoard(board('.. .. Tg ..\ng> .. S/ Tg'));
  assert.equal(light.crystals.length, 2);
  assert.ok(light.crystals.every((entry) => entry.lit));
});

test('filters keep only their colour, and colours mix at crystals', () => {
  assert.equal(crystal(traceBoard(board('w> Fr Tr'))).lit, true);
  assert.equal(crystal(traceBoard(board('r> Fb Tr'))).receives, 0);
  const redOnly = traceBoard(board('r> Tm'));
  assert.equal(crystal(redOnly).receives, COLORS.r);
  assert.equal(crystal(redOnly).lit, false);
  const both = traceBoard(board('r> Tm\n.. b^'));
  assert.equal(crystal(both).receives, COLORS.m);
  assert.equal(crystal(both).lit, true);
});

test('a crystal needs exactly its colour: too much light does not count', () => {
  const light = traceBoard(board('w> Tr'));
  assert.equal(crystal(light).receives, COLORS.w);
  assert.equal(crystal(light).lit, false);
});

test('walls and lanterns stop beams, and beams that loop still finish', () => {
  assert.equal(crystal(traceBoard(board('r> ## Tr'))).receives, 0);
  const loop = board('.. .. .. ..\n.. /! \\! ..\nr> S/ /! ..\n.. .. .. Tr');
  assert.ok(Array.isArray(traceBoard(loop).segments));
});

test('the solver finds the fewest turns, or reports an impossible board', () => {
  const two = board('.. .. .. ..\nr> .. /. ..\n.. .. .. ##\n.. .. /. Tr');
  const solution = solveBoard(two);
  assert.equal(solution.par, 2);
  assert.equal([...solution.flips].sort((a, b) => a - b).join(','), '6,14');
  assert.equal(solveBoard(board('r> ## Tr')), null);
});

test('every campaign level is solvable, unsolved at the start and within solver limits', () => {
  for (const level of LEVELS) {
    const parsed = parseBoard(level.grid);
    assert.equal(traceBoard(parsed).solved, false, `level ${level.number} starts solved`);
    const solution = solveBoard(parsed);
    assert.ok(solution, `level ${level.number} cannot be solved`);
    assert.ok(solution.par >= 1);
  }
});

test('generated puzzles are reproducible, unsolved at the start and solvable', () => {
  assert.equal(formatBoard(generatePuzzle(7, 9).board), formatBoard(generatePuzzle(7, 9).board));
  assert.notEqual(formatBoard(generatePuzzle(7, 9).board), formatBoard(generatePuzzle(8, 9).board));
  for (let number = 1; number <= 25; number++) {
    const { board: generated, par } = generatePuzzle(2024, number);
    assert.equal(traceBoard(generated).solved, false, `puzzle ${number} starts solved`);
    assert.equal(solveBoard(generated).par, par);
    assert.ok(rotatableCells(generated).length <= 16);
  }
});

test('a session counts turns, undoes, resets and earns stars against par', () => {
  const level = LEVELS[1];
  const parsed = parseBoard(level.grid);
  const { par, flips } = solveBoard(parsed);
  const session = new PuzzleSession({ board: parsed, par, mode: 'campaign', number: level.number });

  session.turn(flips[0]);
  session.undo();
  assert.equal(session.moves, 0);
  session.turn(flips[0]);
  session.reset();
  assert.equal(session.moves, 0);

  for (const index of flips) session.turn(index);
  assert.equal(session.solved, true);
  assert.equal(session.stars, 3);
  assert.equal(session.turn(flips[0]), false, 'a solved board cannot be changed');
});

test('following hints always solves the puzzle, and hints cap the stars at two', () => {
  const { board: generated, par } = generatePuzzle(5, 12);
  const session = new PuzzleSession({ board: generated, par, mode: 'endless', number: 12 });
  for (let i = 0; i < 20 && !session.solved; i++) session.turn(session.hint());
  assert.equal(session.solved, true);
  assert.equal(session.moves, par);
  assert.equal(session.stars, 2);
});

test('fixed pieces and empty floor cannot be turned', () => {
  const parsed = parseBoard('r> \\! /. Tr');
  const session = new PuzzleSession({ board: parsed, par: 1, mode: 'campaign', number: 1 });
  assert.equal(session.turn(1), false);
  assert.equal(session.turn(0), false);
  assert.equal(session.turn(2), true);
});

test('progress keeps the best stars, unlocks the next level and tracks the endless run', () => {
  const progress = new Progress({ persist: false });
  assert.equal(progress.isUnlocked(1), true);
  assert.equal(progress.isUnlocked(2), false);
  assert.equal(progress.recordLevel(1, 2), true);
  assert.equal(progress.recordLevel(1, 1), false);
  assert.equal(progress.starsFor(1), 2);
  assert.equal(progress.isUnlocked(2), true);
  assert.equal(progress.nextLevel, 2);

  progress.advanceEndless({ solved: true });
  progress.advanceEndless({ solved: false });
  assert.equal(progress.endless.current, 3);
  assert.equal(progress.endless.solved, 1);
});
