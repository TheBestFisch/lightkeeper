(() => {
  'use strict';

  const { traceBoard, solveBoard, cloneBoard, rotatableCells } = Keeper;

  /** Turns at or under par earn 3 stars; this many over par still earns 2. */
  const TWO_STAR_MARGIN = 2;

  /**
   * One puzzle being played: the board, the turns made (with undo), hints and
   * the traced light. Dispatches `change` after every turn, undo or reset.
   */
  class PuzzleSession extends EventTarget {
    #start;
    #history = [];
    #turnable;

    /**
     * @param {{
     *   board, par: number,
     *   mode: 'campaign'|'endless'|'daily'|'custom',
     *   number?: number, day?: string, customId?: string, name?: string,
     * }} puzzle  `number` for campaign and endless, `day` for the daily puzzle,
     *   `customId` and `name` for Workshop puzzles.
     */
    constructor({ board, par, mode, number = null, day = null, customId = null, name = '' }) {
      super();
      this.#start = cloneBoard(board);
      this.board = cloneBoard(board);
      this.par = par;
      this.mode = mode;
      this.number = number;
      this.day = day;
      this.customId = customId;
      this.name = name;
      this.hintsUsed = 0;
      this.startedAt = Date.now();
      this.#turnable = new Set(rotatableCells(board));
      this.light = traceBoard(this.board);
    }

    get moves() {
      return this.#history.length;
    }

    /** Seconds since the puzzle was opened, for the statistics. */
    get seconds() {
      return (Date.now() - this.startedAt) / 1000;
    }

    get solved() {
      return this.light.solved;
    }

    get canUndo() {
      return this.#history.length > 0 && !this.solved;
    }

    /** Stars for the current result: fewer turns is better, a hint caps it at two. */
    get stars() {
      const byMoves = this.moves <= this.par ? 3 : this.moves <= this.par + TWO_STAR_MARGIN ? 2 : 1;
      return this.hintsUsed > 0 ? Math.min(2, byMoves) : byMoves;
    }

    canTurn(index) {
      return this.#turnable.has(index) && !this.solved;
    }

    turn(index) {
      if (!this.canTurn(index)) return false;
      this.board.cells[index].orientation ^= 1;
      this.#history.push(index);
      this.#update();
      return true;
    }

    undo() {
      if (!this.canUndo) return null;
      const index = this.#history.pop();
      this.board.cells[index].orientation ^= 1;
      this.#update();
      return index;
    }

    reset() {
      if (this.solved) return;
      this.board = cloneBoard(this.#start);
      this.#history = [];
      this.#update();
    }

    /** A piece that the fastest solution from here would turn, or null if solved. */
    hint() {
      if (this.solved) return null;
      const solution = solveBoard(this.board);
      if (!solution || solution.flips.length === 0) return null;
      this.hintsUsed++;
      return solution.flips[0];
    }

    #update() {
      this.light = traceBoard(this.board);
      this.dispatchEvent(new Event('change'));
    }
  }

  Object.assign(Keeper, { PuzzleSession });
})();
