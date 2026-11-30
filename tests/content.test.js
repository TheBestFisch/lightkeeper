'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ROOT, loadScripts, loadPuzzle, scriptsOf } = require('./load');

function keysOf(object, prefix = '') {
  return Object.entries(object).flatMap(([key, value]) =>
    (value && typeof value === 'object' ? keysOf(value, `${prefix}${key}.`) : [`${prefix}${key}`]));
}

test('every language has exactly the same text keys as English', () => {
  const Keeper = loadScripts(['src/namespace.js', 'src/i18n/locales/en.js', 'src/i18n/locales/de.js', 'src/i18n/locales/ro.js']);
  const english = keysOf(Keeper.locales.en).sort();
  for (const [code, locale] of Object.entries(Keeper.locales)) {
    assert.deepEqual(keysOf(locale).sort(), english, `locale "${code}" differs from English`);
  }
});

test('every chapter has a name and a tip, and every colour has a name', () => {
  const Keeper = loadScripts(['src/namespace.js', 'src/i18n/locales/en.js', 'src/puzzle/board.js', 'src/data/levels.js']);
  const { en } = Keeper.locales;
  for (const chapter of Keeper.CHAPTERS) {
    assert.ok(en.chapters[chapter.id], `missing chapter name ${chapter.id}`);
    assert.ok(en.tips[chapter.id], `missing tip ${chapter.id}`);
  }
  for (const letter of Object.keys(Keeper.COLORS)) assert.ok(en.colors[letter], `missing colour ${letter}`);
});

test('every script in index.html exists, and every source file is loaded', () => {
  const referenced = new Set(scriptsOf('index.html'));
  for (const script of referenced) assert.ok(fs.existsSync(path.join(ROOT, script)), `missing ${script}`);
  const walk = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((entry) =>
    (entry.isDirectory() ? walk(`${dir}/${entry.name}`) : entry.name.endsWith('.js') ? [`${dir}/${entry.name}`] : []));
  for (const source of walk('src')) assert.ok(referenced.has(source), `${source} is not loaded by index.html`);
});

test('every kind of piece has a model, and moving parts are exposed to the view', () => {
  const scripts = scriptsOf('index.html').filter((script) => /vendor|namespace|core\/math|puzzle\/board|models\//.test(script));
  const Keeper = loadScripts(scripts);
  const board = Keeper.parseBoard('r> /. \\! S/ Fg Tm ## P. O1 K2 D2');
  for (const piece of board.cells) {
    const model = Keeper.pieceModels.buildPiece(piece);
    let meshes = 0;
    model.traverse((node) => { if (node.isMesh) meshes++; });
    assert.ok(meshes > 0, `${piece.kind} has no meshes`);
    if ('orientation' in piece) assert.ok(model.userData.pivot, `${piece.kind} has no pivot`);
    if (piece.kind === 'crystal') assert.equal(typeof model.userData.setLit, 'function');
    if (piece.kind === 'switch') assert.equal(typeof model.userData.setOn, 'function');
    if (piece.kind === 'door') assert.ok(model.userData.panel, 'door has a sliding panel');
  }
  const scenery = Keeper.sceneryModels.buildScenery({ width: 6, depth: 6 });
  assert.ok(scenery.userData.lamp);
});

test('every editor tool has a label, and every problem a message', () => {
  const Keeper = loadPuzzle();
  const { en } = loadScripts(['src/namespace.js', 'src/i18n/locales/en.js']).locales;
  for (const tool of Keeper.EDITOR_TOOLS) assert.ok(en.tools[tool.id], `missing tool label ${tool.id}`);
  const problems = ['noLantern', 'noCrystal', 'portalPair', 'doorWithoutSwitch', 'tooManyTurnable', 'nothingToTurn', 'startsSolved', 'unsolvable'];
  for (const key of problems) assert.ok(en.problems[key], `missing problem text ${key}`);
});

test('a LICENSE file ships at the top level', () => {
  const license = fs.readFileSync(path.join(ROOT, 'LICENSE'), 'utf8');
  assert.match(license, /MIT License/);
});
