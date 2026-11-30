# Lightkeeper

A light-beam puzzle game at a lighthouse at night, built with
[Three.js](https://threejs.org/). Turn mirrors and splitters to send coloured
light from the lanterns into the crystals. Mix it, too: red and blue make
magenta, and all three make white. Later chapters add prisms, portals, and
doors opened by light switches. When every crystal glows, the lighthouse lamp
comes on.

## Features

- 21 hand-made levels in six chapters: mirrors, splitters, colours, prisms, portals, and locks and keys
- Endless mode with generated puzzles that grow in size and difficulty, each one checked by a built-in solver
- A daily puzzle, the same for every player on a given day, with a streak for solving on consecutive days
- The Workshop: build your own puzzles, test them, save them to a library and share them as a short text code
- Par for every puzzle (the fewest possible turns, computed by the solver), with 1–3 stars
- Undo, reset and hints (the solver points at a piece to turn; a hint caps the result at two stars)
- Hover info for every piece, optional colour letters for colour-blind players, and full keyboard play
- 14 achievements and a statistics screen (puzzles solved, perfect solves, turns, hints, time played, streaks)
- Synthesised sound effects (Web Audio, no sound files), switchable in settings
- Main menu, level select, settings, pause and result screens; progress is saved
- Internationalization with English, German and Romanian built in
- Turn-based with render on demand: nothing is drawn while you think, so it runs on very slow machines
- No build step, no server, no internet: open `index.html` directly

## Getting started

Double-click `index.html` (or drag it into Chrome).

The game is split into plain scripts that share a `Keeper` namespace instead
of ES modules, because browsers refuse to load modules from `file://` URLs. The
script tags at the bottom of `index.html` are in dependency order, so a new
file must be added there after the scripts it uses (`npm test` fails if a
source file is not loaded).

Serving the folder also works: `npm start`, then open `http://localhost:5173`.

## How to play

| Input             | Action                                  |
| ----------------- | --------------------------------------- |
| Click             | Turn a mirror or splitter               |
| Arrow keys        | Move the keyboard cursor over the board |
| `Space` / `Enter` | Turn the piece under the cursor         |
| `Z`               | Undo                                    |
| `R`               | Reset the puzzle                        |
| `H`               | Hint                                    |
| `Esc`             | Pause                                   |

| Piece          | What it does                                                          |
| -------------- | --------------------------------------------------------------------- |
| Lantern        | Shines a beam of its colour in one direction                          |
| Mirror         | Turns the beam 90°; brass ring = you can turn it, rivets = fixed      |
| Splitter       | Lets the beam through and reflects a copy                             |
| Filter         | Lets only its colour through (a yellow filter passes red and green)   |
| Crystal        | Needs exactly its colour; too much light does not count               |
| Wall           | Stops light                                                           |
| Prism          | Splits light by colour: red turns left, green goes on, blue turns right |
| Portal         | Light entering one comes out of the other with the same number        |
| Light switch   | Opens every door with its number while light reaches it               |
| Door           | Stops light until its switch is lit                                   |

## The Workshop

Open **Workshop** from the main menu to see your saved puzzles, then **New
puzzle**. Pick a piece on the right and click tiles to place it; click again to
turn or recolour it, right-click to erase (or use the arrow keys, `Enter` and
`Delete`). The panel checks the puzzle as you build: it needs a lantern and a
crystal, paired portals, a switch for every door, at least one piece to turn,
and it must be solvable without already being solved. Once it is, the solver
shows its par and you can **Test** or **Save** it.

**Share** shows the puzzle as a code in the level format below. Paste a code
into **Import a code** to load someone else's puzzle into the Workshop.

## How it works

Light colours are 3-bit RGB masks, so mixing is a bitwise OR and a filter is
a bitwise AND. `traceBoard` follows every beam from every lantern and reports
the segments to draw, what each crystal receives, and which switches are lit.
Doors make that a loop: a lit switch opens its doors, so the board is traced
again with them open until no new switch lights up. Opening a door only ever
adds light, so this always settles.

Every turnable piece has two orientations, so a board with *n* of them has
2ⁿ states. `solveBoard` tries them all (levels stay at 16 or fewer turnable
pieces, at most 65,536 states) and returns the fewest turns that solve the
board. That gives each puzzle its par and powers hints.

`generatePuzzle(seed, number)` builds endless puzzles that are solvable by
construction: it lays each beam out from a lantern with mirrors at its turns,
ends it at a crystal of the same colour, adds decoy mirrors and walls, then
scrambles the mirrors. The solver confirms the result and sets its par. The
same seed and number always give the same puzzle, so the endless run is saved
as just a seed and a counter.

The daily puzzle is a generated puzzle whose seed is a hash of the date
(`src/puzzle/daily.js`), so every player gets the same one without a server.
That relies on the generator being identical in every browser, which a test
pins down with a known seed.

## Level format

Levels in `src/data/levels.js` are grids of two-character tokens:

```
..        empty floor           ##        wall
r> g^ wv  lantern: colour + direction (r g b y c m w; ^ > v <)
/. \.     mirror you can turn   /! \!     fixed mirror
S/ S\     splitter              P.        prism
Fr        filter (colour)       Tm        crystal (needs colour)
O1        portal (pair number)  K1 D1     light switch and door (number 1-9)
```

For example, level 1:

```
.. .. .. .. ..
.. .. .. .. ..
r> .. .. /. ..
.. .. .. .. ..
.. .. .. Tr ..
```

`npm test` checks that every level is solvable and does not start solved.

## Tests

```bash
npm test
```

Everything except drawing runs in Node, without a browser or GPU. The tests
cover parsing, beam tracing (mirrors, splitters, filters, mixing, walls,
loops, prisms, portals, chains of switches and doors), the solver, every
campaign level, the generator (reproducible, engine-independent, never
pre-solved, always solvable), puzzle sessions, the Workshop editor (placing,
adjusting, undo, resizing, validation, codes), the custom library, daily keys
and streaks, statistics, achievements, repairing damaged saves, matching text
keys across all three languages, a model for every kind of piece, every
script being loaded, and the LICENSE file.

## Project structure

```
index.html                Canvas, HUD, screens and script load order
LICENSE                   MIT license
vendor/three.min.js       Three.js r165 bundled as a global `THREE` script
css/style.css             UI styling
src/
  namespace.js            Creates the shared `Keeper` namespace
  main.js                 Entry point
  Game.js                 Screen flow, input, wiring rules to the 3D view and UI
  core/                   math, storage, Settings
  render/RenderLoop.js    Render on demand with short tweens
  puzzle/
    board.js              Colours, directions, level parsing and formatting
    trace.js              Follows the light across a board
    solver.js             Fewest-turns solver (par and hints)
    generator.js          Endless-mode puzzle generator
    daily.js              Day keys and the daily puzzle
    editor.js             PuzzleEditor: the Workshop's board, tools, undo and validation
  data/
    levels.js             The campaign
    achievements.js       Achievement conditions
  game/
    PuzzleSession.js      One puzzle being played: turns, undo, reset, hints, stars
    Progress.js           Saved stars, unlocks, endless run, daily streak, stats, achievements
    CustomLibrary.js      Puzzles saved from the Workshop
  audio/Sound.js          Synthesised sound effects
  workshop/Workshop.js    Workshop controller (editor + panel + library)
  models/                 Low-poly models: kit, pieces, scenery (island, lighthouse, sea, stars)
  view/
    BoardView.js          Tiles, pieces, hover and hint markers, colour letters
    BeamView.js           Glowing beams
  ui/                     Screens and settings, HUD, level select, stats, achievements,
                          library, Workshop panel, keyboard cursor, piece descriptions
  i18n/                   Translation service and en/de/ro locales
tests/                    Node tests (`npm test`)
```

## Common changes

**Add a level.** Add a grid to a chapter in `src/data/levels.js` and run
`npm test`. It fails if the level cannot be solved or starts solved.

**Add a chapter.** Add it to `CHAPTERS` in `src/data/levels.js`, with
`chapters.<id>` and `tips.<id>` text in every locale.

**Tune endless mode.** Board size, lanterns, turns, decoys and walls by puzzle
number are in `difficultyOf` in `src/puzzle/generator.js`.

**Add a piece.** Add a token in `parseToken` and `formatBoard`
(`src/puzzle/board.js`), its behaviour in `traceBoard`, a model in
`src/models/pieces.js`, its hover text under `pieces.` in every locale and in
`describePiece` (`src/ui/pieceInfo.js`), and a Workshop tool in
`src/puzzle/editor.js` with its label under `tools.`.

**Add an achievement.** Add an `{ id, test }` entry in
`src/data/achievements.js` and `achievements.<id>.name` and `.description` in
every locale. `test` receives a snapshot of the player's progress.

**Add a setting.** Add the default in `src/core/Settings.js`, a field in the
settings form in `index.html`, an entry in `SETTING_FIELDS` in `src/ui/UI.js`
and its label in every locale.

**Add a language.** Copy `src/i18n/locales/en.js` to e.g. `fr.js`, change the
first line to `Keeper.locales.fr = {`, translate the strings (keep the keys and
`{placeholders}`), and add a script tag for it in `index.html` before
`i18n.js`. Missing keys fall back to English.

## Updating Three.js

```bash
npm install && npm run vendor
```

## License

MIT, see [LICENSE](LICENSE). Three.js is MIT licensed too, see `vendor/three.LICENSE`.
