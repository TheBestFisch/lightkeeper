(() => {
  'use strict';

  const { traceBoard, rotatableCells } = Keeper;

  /** Above this many turnable pieces the brute-force search gets slow, so levels stay below it. */
  const MAX_TURNABLE = 16;

  const popcount = (n) => {
    let count = 0;
    for (let value = n; value; value &= value - 1) count++;
    return count;
  };

  /**
   * Finds the fewest turns that solve the board from its current state.
   * Every turnable piece has two orientations, so it tries every combination
   * (at most 2^16) and keeps the one that flips the fewest pieces.
   *
   * @returns {{ par: number, flips: number[] } | null} the minimum number of
   *   turns and which cells to turn, or null when the board cannot be solved.
   */
  function solveBoard(board) {
    const turnable = rotatableCells(board);
    if (turnable.length > MAX_TURNABLE) throw new Error(`Too many turnable pieces to solve (${turnable.length})`);
    const pieces = turnable.map((index) => board.cells[index]);
    const start = pieces.map((piece) => piece.orientation);

    let best = null;
    for (let mask = 0; mask < 1 << pieces.length; mask++) {
      const flips = popcount(mask);
      if (best && flips >= best.par) continue;
      pieces.forEach((piece, i) => { piece.orientation = start[i] ^ ((mask >> i) & 1); });
      if (traceBoard(board).solved) best = { par: flips, mask };
    }
    pieces.forEach((piece, i) => { piece.orientation = start[i]; });

    if (!best) return null;
    return { par: best.par, flips: turnable.filter((_, i) => (best.mask >> i) & 1) };
  }

  Object.assign(Keeper, { solveBoard, MAX_TURNABLE });
})();
