(() => {
  'use strict';

  const {
    COLORS, SIZE_LIMITS, MAX_TURNABLE, parseBoard, formatBoard, checkBoard, traceBoard, solveBoard, rotatableCells,
  } = Keeper;

  const DEFAULT_SIZE = 6;
  const MAX_UNDO = 100;

  /**
   * Workshop tools, in palette order. `make` builds a new piece from the
   * editor's current colour and link; `adjust` changes a piece of the same
   * kind already on the cell (so clicking twice turns or recolours it).
   */
  const TOOLS = [
    { id: 'erase' },
    { id: 'wall', make: () => ({ kind: 'wall' }) },
    {
      id: 'lantern',
      make: ({ color }) => ({ kind: 'lantern', color, dir: 1 }),
      adjust: (piece, { color }) => (piece.color === color ? { ...piece, dir: (piece.dir + 1) % 4 } : { ...piece, color }),
    },
    {
      id: 'mirror',
      make: () => ({ kind: 'mirror', orientation: 0, locked: false }),
      adjust: (piece) => ({ ...piece, orientation: piece.orientation ^ 1 }),
      matches: (piece) => piece.kind === 'mirror' && !piece.locked,
    },
    {
      id: 'fixedMirror',
      make: () => ({ kind: 'mirror', orientation: 0, locked: true }),
      adjust: (piece) => ({ ...piece, orientation: piece.orientation ^ 1 }),
      matches: (piece) => piece.kind === 'mirror' && piece.locked,
    },
    {
      id: 'splitter',
      make: () => ({ kind: 'splitter', orientation: 0, locked: false }),
      adjust: (piece) => ({ ...piece, orientation: piece.orientation ^ 1 }),
    },
    { id: 'filter', make: ({ color }) => ({ kind: 'filter', color }), adjust: (piece, { color }) => ({ ...piece, color }) },
    { id: 'crystal', make: ({ color }) => ({ kind: 'crystal', color }), adjust: (piece, { color }) => ({ ...piece, color }) },
    { id: 'prism', make: () => ({ kind: 'prism' }) },
    { id: 'portal', make: ({ link }) => ({ kind: 'portal', link }), adjust: (piece, { link }) => ({ ...piece, link }) },
    { id: 'switch', make: ({ link }) => ({ kind: 'switch', link }), adjust: (piece, { link }) => ({ ...piece, link }) },
    { id: 'door', make: ({ link }) => ({ kind: 'door', link }), adjust: (piece, { link }) => ({ ...piece, link }) },
  ];

  const TOOLS_BY_ID = Object.fromEntries(TOOLS.map((tool) => [tool.id, tool]));
  const TOOL_KIND = { fixedMirror: 'mirror' };

  /** Which tools use the colour or link pickers. */
  const USES_COLOR = new Set(['lantern', 'filter', 'crystal']);
  const USES_LINK = new Set(['portal', 'switch', 'door']);

  /**
   * The Workshop's puzzle being built: a board, the chosen tool, colour and
   * link, and undo history. Dispatches `change` after every edit to the
   * board and `select` when the tool, colour or link changes.
   */
  class PuzzleEditor extends EventTarget {
    tool = 'mirror';
    color = COLORS.r;
    link = 1;
    #history = [];

    constructor({ grid = null, columns = DEFAULT_SIZE, rows = DEFAULT_SIZE } = {}) {
      super();
      this.board = grid ? parseBoard(grid) : PuzzleEditor.emptyBoard(columns, rows);
    }

    static emptyBoard(columns, rows) {
      return { columns, rows, cells: new Array(columns * rows).fill(null) };
    }

    get canUndo() {
      return this.#history.length > 0;
    }

    setTool(id) {
      if (!TOOLS_BY_ID[id]) throw new Error(`Unknown tool "${id}"`);
      this.tool = id;
      this.#selected();
    }

    setColor(color) {
      this.color = color;
      this.#selected();
    }

    setLink(link) {
      this.link = link;
      this.#selected();
    }

    /**
     * Uses the current tool on a cell: places a new piece, adjusts a piece of
     * the same kind (turn a mirror, rotate a lantern, recolour, relink), or
     * erases. Returns true if the board changed.
     */
    apply(index) {
      const current = this.board.cells[index];
      const next = this.#pieceFor(current);
      if (JSON.stringify(next) === JSON.stringify(current)) return false;
      this.#remember();
      this.board.cells[index] = next;
      this.#changed();
      return true;
    }

    erase(index) {
      if (!this.board.cells[index]) return false;
      this.#remember();
      this.board.cells[index] = null;
      this.#changed();
      return true;
    }

    /** Changes the board size, keeping everything that still fits (anchored top-left). */
    resize(columns, rows) {
      const clamp = (value) => Math.max(SIZE_LIMITS.min, Math.min(SIZE_LIMITS.max, value));
      const width = clamp(columns);
      const height = clamp(rows);
      if (width === this.board.columns && height === this.board.rows) return false;
      this.#remember();
      const resized = PuzzleEditor.emptyBoard(width, height);
      for (let row = 0; row < Math.min(height, this.board.rows); row++) {
        for (let col = 0; col < Math.min(width, this.board.columns); col++) {
          resized.cells[row * width + col] = this.board.cells[row * this.board.columns + col];
        }
      }
      this.board = resized;
      this.#changed();
      return true;
    }

    clear() {
      if (this.board.cells.every((piece) => piece === null)) return false;
      this.#remember();
      this.board = PuzzleEditor.emptyBoard(this.board.columns, this.board.rows);
      this.#changed();
      return true;
    }

    undo() {
      const previous = this.#history.pop();
      if (previous === undefined) return false;
      this.board = parseBoard(previous);
      this.#changed();
      return true;
    }

    toText() {
      return formatBoard(this.board);
    }

    /** Replaces the board with a grid in the level format. Throws on a malformed grid. */
    loadText(text) {
      const board = parseBoard(text);
      if (board.columns > SIZE_LIMITS.max || board.rows > SIZE_LIMITS.max) throw new Error('tooLarge');
      this.#remember();
      this.board = board;
      this.#changed();
    }

    /**
     * Checks the puzzle the way the game will play it. Returns
     * `{ playable, par, problems }`; problems are locale keys under
     * `problems.` with parameters.
     */
    validate() {
      const problems = checkBoard(this.board);
      const turnable = rotatableCells(this.board).length;
      if (turnable > MAX_TURNABLE) problems.push({ key: 'tooManyTurnable', params: { max: MAX_TURNABLE, count: turnable } });
      if (turnable === 0 && problems.length === 0) problems.push({ key: 'nothingToTurn' });
      if (problems.length > 0) return { playable: false, par: null, problems };

      if (traceBoard(this.board).solved) return { playable: false, par: null, problems: [{ key: 'startsSolved' }] };
      const solution = solveBoard(this.board);
      if (!solution) return { playable: false, par: null, problems: [{ key: 'unsolvable' }] };
      return { playable: true, par: solution.par, problems: [] };
    }

    #pieceFor(current) {
      if (this.tool === 'erase') return null;
      const tool = TOOLS_BY_ID[this.tool];
      const options = { color: this.color, link: this.link };
      const kind = TOOL_KIND[tool.id] ?? tool.id;
      const sameKind = current && (tool.matches ? tool.matches(current) : current.kind === kind);
      if (sameKind) return tool.adjust ? tool.adjust(current, options) : current;
      return tool.make(options);
    }

    #remember() {
      this.#history.push(formatBoard(this.board));
      if (this.#history.length > MAX_UNDO) this.#history.shift();
    }

    #changed() {
      this.dispatchEvent(new Event('change'));
    }

    #selected() {
      this.dispatchEvent(new Event('select'));
    }
  }

  Object.assign(Keeper, {
    PuzzleEditor, EDITOR_TOOLS: TOOLS, TOOL_USES_COLOR: USES_COLOR, TOOL_USES_LINK: USES_LINK,
  });
})();
