(() => {
  'use strict';

  const {
    COLORS, DX, DY, REFLECT, MAX_TURNABLE, traceBoard, solveBoard, createRng, randomInt, shuffled,
  } = Keeper;

  const MAX_ATTEMPTS = 200;
  const LANTERN_COLORS = [COLORS.r, COLORS.g, COLORS.b];

  /** Board size and clutter grow with the puzzle number. */
  function difficultyOf(number) {
    return {
      columns: Math.min(9, 5 + Math.floor(number / 3)),
      rows: Math.min(8, 5 + Math.floor(number / 4)),
      lanterns: number < 3 ? 1 : number < 8 ? 2 : 3,
      maxTurns: Math.min(4, 1 + Math.floor(number / 3)),
      decoys: Math.min(6, Math.floor(number / 2)),
      walls: Math.min(4, Math.floor(number / 3)),
      minPar: Math.min(4, 1 + Math.floor(number / 4)),
    };
  }

  /**
   * Builds endless-mode puzzle `number` (1, 2, 3…) from `seed`. Same inputs,
   * same puzzle. Solvable by construction: each beam is laid out first with
   * mirrors at its turns, then the mirrors are scrambled. The solver then
   * confirms it and gives the par.
   *
   * @returns {{ board, par: number }}
   */
  function generatePuzzle(seed, number) {
    const rng = createRng(seed * 7919 + number);
    const settings = difficultyOf(number);
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const result = tryBuild(rng, settings);
      if (result) return result;
    }
    throw new Error(`Could not generate puzzle ${number} from seed ${seed}`);
  }

  function tryBuild(rng, settings) {
    const { columns, rows } = settings;
    const board = { columns, rows, cells: new Array(columns * rows).fill(null) };
    const beamCells = new Set();
    const essential = [];
    const at = (col, row) => row * columns + col;
    const inside = (col, row) => col >= 0 && row >= 0 && col < columns && row < rows;
    const free = (index) => board.cells[index] === null && !beamCells.has(index);

    const colors = shuffled(rng, LANTERN_COLORS).slice(0, settings.lanterns);
    for (const color of colors) {
      const lantern = placeLantern(rng, board, free);
      if (!lantern) return null;
      board.cells[lantern.index] = { kind: 'lantern', color, dir: lantern.dir };

      let col = lantern.col;
      let row = lantern.row;
      let dir = lantern.dir;
      const path = [];
      const turns = randomInt(rng, 1, settings.maxTurns);
      for (let turn = 0; ; turn++) {
        const steps = randomInt(rng, 1, 3);
        for (let step = 0; step < steps; step++) {
          col += DX[dir];
          row += DY[dir];
          if (!inside(col, row) || board.cells[at(col, row)] !== null) return null;
          path.push(at(col, row));
        }
        const index = at(col, row);
        if (!free(index)) return null;
        if (turn === turns) {
          board.cells[index] = { kind: 'crystal', color };
          break;
        }
        const nextDir = (dir + (rng() < 0.5 ? 1 : 3)) % 4;
        const orientation = REFLECT[0][dir] === nextDir ? 0 : 1;
        board.cells[index] = { kind: 'mirror', orientation, locked: false };
        essential.push(index);
        dir = nextDir;
      }
      for (const index of path) beamCells.add(index);
    }

    const room = MAX_TURNABLE - essential.length;
    scatter(rng, board, free, Math.min(settings.decoys, room), () => ({ kind: 'mirror', orientation: rng() < 0.5 ? 0 : 1, locked: false }));
    scatter(rng, board, free, settings.walls, () => ({ kind: 'wall' }));

    if (!traceBoard(board).solved) return null;
    for (const index of essential) if (rng() < 0.7) board.cells[index].orientation ^= 1;
    if (traceBoard(board).solved) board.cells[essential[0]].orientation ^= 1;

    const solution = solveBoard(board);
    if (!solution || solution.par < Math.min(settings.minPar, essential.length)) return null;
    return { board, par: solution.par };
  }

  /** A lantern on the board edge (not a corner), facing inwards. */
  function placeLantern(rng, board, free) {
    const { columns, rows } = board;
    for (let tries = 0; tries < 20; tries++) {
      const side = randomInt(rng, 0, 3);
      const along = randomInt(rng, 1, (side % 2 === 0 ? columns : rows) - 2);
      const [col, row, dir] = [
        [along, 0, 2],
        [columns - 1, along, 3],
        [along, rows - 1, 0],
        [0, along, 1],
      ][side];
      const index = row * columns + col;
      if (free(index)) return { col, row, dir, index };
    }
    return null;
  }

  function scatter(rng, board, free, count, make) {
    for (let placed = 0, tries = 0; placed < count && tries < 100; tries++) {
      const index = randomInt(rng, 0, board.cells.length - 1);
      if (!free(index)) continue;
      board.cells[index] = make();
      placed++;
    }
  }

  Object.assign(Keeper, { generatePuzzle, difficultyOf });
})();
