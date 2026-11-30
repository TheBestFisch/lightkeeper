'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadPuzzle } = require('./load');

const Keeper = loadPuzzle();
const { parseBoard, traceBoard, checkBoard, portalPartner, solveBoard } = Keeper;

const trace = (grid) => traceBoard(parseBoard(grid));
const crystalAt = (light, index) => light.crystals.find((crystal) => crystal.index === index);
const problemKeys = (grid) => checkBoard(parseBoard(grid)).map((problem) => problem.key).sort().join();

test('a prism splits white light: red turns left, green goes on, blue turns right', () => {
  const light = trace([
    '.. Tr ..',
    'w> P. Tg',
    '.. Tb ..',
  ].join('\n'));
  assert.equal(light.solved, true);
  assert.equal(light.crystals.map((crystal) => crystal.receives).join(), '1,2,4');
});

test('a prism passes a single colour along that colour\'s path only', () => {
  const light = trace([
    '.. Tr ..',
    'b> P. Tg',
    '.. Tb ..',
  ].join('\n'));
  assert.equal(crystalAt(light, 1).receives, 0);
  assert.equal(crystalAt(light, 5).receives, 0);
  assert.equal(crystalAt(light, 7).lit, true);
});

test('light entering a portal leaves its partner in the same direction', () => {
  const grid = [
    'r> O1 Tr',
    '.. .. ..',
    '.. O1 Tr',
  ].join('\n');
  const light = trace(grid);
  assert.equal(crystalAt(light, 2).receives, 0, 'the cell straight after the first portal stays dark');
  assert.equal(crystalAt(light, 8).lit, true);
  assert.equal(portalPartner(parseBoard(grid), 1), 7);
  assert.equal(portalPartner(parseBoard(grid), 7), 1);
});

test('a door blocks light until a switch with the same number is lit', () => {
  const closed = trace(['.. K1 ..', 'g> D1 Tg'].join('\n'));
  assert.equal(closed.doors[0].open, false);
  assert.equal(crystalAt(closed, 5).receives, 0);

  const open = trace(['r> K1 ..', 'g> D1 Tg'].join('\n'));
  assert.equal(open.switches[0].on, true);
  assert.equal(open.doors[0].open, true);
  assert.equal(open.solved, true);
});

test('opening one door can light the switch for the next', () => {
  const light = trace([
    'r> K1 ..',
    'g> D1 K2',
    'b> D2 Tb',
  ].join('\n'));
  assert.equal(light.doors.map((door) => door.open).join(), 'true,true');
  assert.equal(light.solved, true);
});

test('a switch absorbs light like a crystal', () => {
  const light = trace('r> K1 Tr');
  assert.equal(light.switches[0].on, true);
  assert.equal(crystalAt(light, 2).receives, 0);
});

test('checkBoard reports missing pieces, unpaired portals and doors without switches', () => {
  assert.equal(problemKeys('r> .. Tr'), '');
  assert.equal(problemKeys('.. .. ..'), 'noCrystal,noLantern');
  assert.equal(problemKeys('r> O1 Tr'), 'portalPair');
  assert.equal(problemKeys('r> O1 O1 O1 Tr'), 'portalPair');
  assert.equal(problemKeys('r> D2 Tr'), 'doorWithoutSwitch');
  assert.equal(problemKeys('r> D2 Tr K2'), '');
});

test('new tokens survive a round trip through the level format', () => {
  const grid = ['r> P. O3 K4', 'D4 O3 Tw ##'].join('\n');
  assert.equal(Keeper.formatBoard(parseBoard(grid)), grid);
});

test('the solver handles boards that need a door opened first', () => {
  // The mirror must turn to send red down into the switch before green can pass.
  const board = parseBoard([
    'r> /. .. ..',
    '.. K1 .. ..',
    'g> D1 .. Tg',
  ].join('\n'));
  assert.equal(traceBoard(board).solved, false);
  const solution = solveBoard(board);
  assert.ok(solution, 'solvable');
  assert.equal(solution.par, 1);
  assert.equal(solution.flips.join(), '1');
});
