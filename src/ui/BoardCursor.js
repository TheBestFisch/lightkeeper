(() => {
  'use strict';

  const MOVES = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
  };

  /**
   * Keyboard position on the board, for playing without a mouse. The cursor
   * appears in the middle on the first arrow press and stays on the board.
   */
  class BoardCursor {
    index = null;

    static isMoveKey(code) {
      return code in MOVES;
    }

    /** Moves by an arrow key and returns the new cell index. */
    move(code, board) {
      if (this.index === null || this.index >= board.cells.length) {
        this.index = Math.floor(board.rows / 2) * board.columns + Math.floor(board.columns / 2);
        return this.index;
      }
      const [dx, dy] = MOVES[code];
      const col = Math.min(board.columns - 1, Math.max(0, (this.index % board.columns) + dx));
      const row = Math.min(board.rows - 1, Math.max(0, Math.floor(this.index / board.columns) + dy));
      this.index = row * board.columns + col;
      return this.index;
    }

    hide() {
      this.index = null;
    }
  }

  Object.assign(Keeper, { BoardCursor });
})();
