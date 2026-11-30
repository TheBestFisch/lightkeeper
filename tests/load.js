'use strict';

/**
 * Loads the game's plain scripts into an isolated context, the same way
 * index.html does, so the rules can be tested in Node without a browser.
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

/**
 * `storage` seeds localStorage with raw strings by key; writes go back into
 * the same object so a test can inspect what was saved.
 */
function loadScripts(files, { storage = {} } = {}) {
  const context = {
    console, structuredClone, EventTarget, Event, CustomEvent,
    navigator: { language: 'en-US' },
    localStorage: {
      getItem: (key) => storage[key] ?? null,
      setItem: (key, value) => { storage[key] = String(value); },
    },
  };
  context.window = context;
  vm.createContext(context);
  for (const file of files) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), context, { filename: file });
  }
  return context.Keeper;
}

/** Loads the puzzle rules, levels, editor and saved data (no Three.js, no DOM). */
function loadPuzzle(options) {
  return loadScripts([
    'src/namespace.js',
    'src/core/math.js',
    'src/core/storage.js',
    'src/puzzle/board.js',
    'src/puzzle/trace.js',
    'src/puzzle/solver.js',
    'src/puzzle/generator.js',
    'src/puzzle/daily.js',
    'src/puzzle/editor.js',
    'src/data/levels.js',
    'src/data/achievements.js',
    'src/game/PuzzleSession.js',
    'src/game/Progress.js',
    'src/game/CustomLibrary.js',
  ], options);
}

/** Script paths listed in an HTML page, in load order. */
function scriptsOf(page) {
  const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
  return [...html.matchAll(/<script src="([^"]+)"/g)].map((match) => match[1]);
}

module.exports = { ROOT, loadScripts, loadPuzzle, scriptsOf };
