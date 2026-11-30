'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadPuzzle } = require('./load');

const Keeper = loadPuzzle();
const { PuzzleEditor, COLORS, EDITOR_TOOLS, SIZE_LIMITS } = Keeper;

const editorWith = (rows) => new PuzzleEditor({ grid: rows.join('\n') });
const problemKeys = (editor) => editor.validate().problems.map((problem) => problem.key).join();

test('placing a piece and using the same tool again adjusts it', () => {
  const editor = new PuzzleEditor({ columns: 4, rows: 4 });
  editor.setTool('lantern');
  assert.equal(editor.apply(0), true);
  assert.equal(editor.board.cells[0].dir, 1);
  editor.apply(0);
  assert.equal(editor.board.cells[0].dir, 2, 'same colour turns the lantern');
  editor.setColor(COLORS.b);
  editor.apply(0);
  assert.equal(editor.board.cells[0].color, COLORS.b, 'another colour recolours it');
  assert.equal(editor.board.cells[0].dir, 2);

  editor.setTool('mirror');
  editor.apply(1);
  editor.apply(1);
  assert.equal(editor.board.cells[1].orientation, 1);
});

test('a fixed mirror tool replaces a turnable mirror instead of turning it', () => {
  const editor = new PuzzleEditor({ columns: 3, rows: 3 });
  editor.apply(4);
  editor.setTool('fixedMirror');
  editor.apply(4);
  assert.equal(editor.board.cells[4].locked, true);
  assert.equal(editor.board.cells[4].orientation, 0);
});

test('an edit that changes nothing is not recorded', () => {
  const editor = new PuzzleEditor({ columns: 3, rows: 3 });
  editor.setTool('wall');
  editor.apply(0);
  assert.equal(editor.apply(0), false);
  assert.equal(editor.erase(1), false);
  editor.undo();
  assert.equal(editor.canUndo, false);
});

test('undo walks back through edits, resizes and clears', () => {
  const editor = new PuzzleEditor({ columns: 4, rows: 4 });
  editor.setTool('wall');
  editor.apply(5);
  editor.resize(6, 5);
  editor.clear();
  assert.equal(editor.board.cells.filter(Boolean).length, 0);
  editor.undo();
  assert.equal(`${editor.board.columns}x${editor.board.rows}`, '6x5');
  assert.equal(editor.board.cells[7].kind, 'wall', 'the wall keeps its column and row');
  editor.undo();
  assert.equal(`${editor.board.columns}x${editor.board.rows}`, '4x4');
  editor.undo();
  assert.equal(editor.board.cells[5], null);
  assert.equal(editor.undo(), false);
});

test('resizing is clamped and drops pieces that no longer fit', () => {
  const editor = editorWith(['## .. .. ##', '.. .. .. ..', '.. .. .. ..', '## .. .. ..']);
  editor.resize(1, 1);
  assert.equal(`${editor.board.columns}x${editor.board.rows}`, `${SIZE_LIMITS.min}x${SIZE_LIMITS.min}`);
  assert.equal(editor.board.cells.filter(Boolean).length, 1, 'only the top-left wall still fits');
  editor.resize(99, 1);
  assert.equal(editor.board.columns, SIZE_LIMITS.max);
  assert.equal(editor.board.rows, SIZE_LIMITS.min);
});

test('validation finds the par of a playable puzzle', () => {
  const editor = editorWith(['r> /. ..', '.. .. ..', '.. Tr ..']);
  const result = editor.validate();
  assert.equal(result.playable, true);
  assert.equal(result.par, 1);
});

test('validation explains why a puzzle cannot be played yet', () => {
  assert.equal(problemKeys(new PuzzleEditor()), 'noLantern,noCrystal');
  assert.equal(problemKeys(editorWith(['r> .. Tr'])), 'nothingToTurn');
  assert.equal(problemKeys(editorWith(['r> \\. ..', '.. Tr ..'])), 'startsSolved');
  assert.equal(problemKeys(editorWith(['r> /. ..', '.. .. Tg'])), 'unsolvable');

  const crowded = new PuzzleEditor({ columns: 10, rows: 10 });
  crowded.setTool('mirror');
  for (let index = 0; index < 20; index++) crowded.apply(index);
  assert.match(problemKeys(crowded), /tooManyTurnable/);
});

test('codes load and print in the level format, and oversized codes are refused', () => {
  const editor = new PuzzleEditor();
  editor.loadText('r> /. ..\n.. Tr ..');
  assert.equal(editor.toText(), 'r> /. ..\n.. Tr ..');
  const wide = Array.from({ length: 11 }, () => '..').join(' ');
  assert.throws(() => editor.loadText(wide), /tooLarge/);
  assert.throws(() => editor.loadText('this is not a puzzle'));
  assert.equal(editor.toText(), 'r> /. ..\n.. Tr ..', 'a failed load keeps the board');
});

test('every editor tool can be selected and placed', () => {
  const editor = new PuzzleEditor({ columns: 4, rows: 4 });
  EDITOR_TOOLS.forEach((tool, index) => {
    editor.setTool(tool.id);
    editor.apply(index);
  });
  assert.equal(editor.board.cells[0], null, 'the eraser leaves the first cell empty');
  assert.equal(editor.board.cells.filter(Boolean).length, EDITOR_TOOLS.length - 1);
  assert.throws(() => editor.setTool('teleporter'));
});
