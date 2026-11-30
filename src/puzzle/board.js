(() => {
  'use strict';

  /**
   * Light colours are RGB bitmasks, so mixing is a bitwise OR and a filter
   * is a bitwise AND: red | blue = magenta, white & green = green.
   */
  const COLORS = { r: 1, g: 2, b: 4, y: 3, c: 6, m: 5, w: 7 };
  const COLOR_LETTERS = Object.fromEntries(Object.entries(COLORS).map(([letter, mask]) => [mask, letter]));

  /** Directions: 0 up, 1 right, 2 down, 3 left (rows grow downwards). */
  const DX = [0, 1, 0, -1];
  const DY = [-1, 0, 1, 0];
  const ARROWS = { '^': 0, '>': 1, v: 2, '<': 3 };
  const ARROW_OF = ['^', '>', 'v', '<'];

  /**
   * How a mirror or splitter turns a beam. Orientation 0 is `/`, 1 is `\`.
   * `/` sends a beam heading right upwards; `\` sends it downwards.
   */
  const REFLECT = [
    [1, 0, 3, 2],
    [3, 2, 1, 0],
  ];

  /** Pieces that pair up by a link number 1–9: portals with each other, doors with switches. */
  const LINK_DIGITS = '123456789';

  /** Board size limits, shared by the editor and the generator. */
  const SIZE_LIMITS = { min: 3, max: 10 };

  /**
   * Parses a level grid: rows of space-separated two-character tokens.
   *
   *   ..        empty floor            ##        stone wall
   *   r> g^ wv  lantern: colour + direction (r g b y c m w; ^ > v <)
   *   /. \.     mirror the player can turn  /! \!  fixed mirror
   *   S/ S\     beam splitter (passes light and reflects it; can be turned)
   *   Fr        colour filter (lets only that colour through)
   *   Tm        crystal that needs exactly that colour (here magenta)
   *   P.        prism: splits light into red (turns left), green and blue (turns right)
   *   O1        portal: light entering one leaves its partner with the same number
   *   K1        light switch: opens every door with the same number while lit
   *   D1        door: blocks light until its switch is lit
   */
  function parseBoard(text) {
    const lines = text.trim().split('\n').map((line) => line.trim().split(/\s+/));
    const columns = lines[0].length;
    if (lines.some((line) => line.length !== columns)) throw new Error('All grid rows need the same number of tokens');

    const cells = lines.flat().map((token, index) => {
      const piece = parseToken(token);
      if (piece === undefined) {
        throw new Error(`Unknown token "${token}" at column ${index % columns}, row ${Math.floor(index / columns)}`);
      }
      return piece;
    });
    return { columns, rows: lines.length, cells };
  }

  function parseToken(token) {
    const [a, b] = token;
    if (token === '..') return null;
    if (token === '##') return { kind: 'wall' };
    if (a in COLORS && b in ARROWS) return { kind: 'lantern', color: COLORS[a], dir: ARROWS[b] };
    if ((a === '/' || a === '\\') && (b === '.' || b === '!')) {
      return { kind: 'mirror', orientation: a === '/' ? 0 : 1, locked: b === '!' };
    }
    if (a === 'S' && (b === '/' || b === '\\')) return { kind: 'splitter', orientation: b === '/' ? 0 : 1, locked: false };
    if (a === 'F' && b in COLORS) return { kind: 'filter', color: COLORS[b] };
    if (a === 'T' && b in COLORS) return { kind: 'crystal', color: COLORS[b] };
    if (token === 'P.') return { kind: 'prism' };
    if (LINK_DIGITS.includes(b)) {
      const link = Number(b);
      if (a === 'O') return { kind: 'portal', link };
      if (a === 'K') return { kind: 'switch', link };
      if (a === 'D') return { kind: 'door', link };
    }
    return undefined;
  }

  /** The inverse of parseBoard, used for saving generated puzzles and in tests. */
  function formatBoard(board) {
    const tokens = board.cells.map((piece) => {
      if (!piece) return '..';
      switch (piece.kind) {
        case 'wall': return '##';
        case 'lantern': return COLOR_LETTERS[piece.color] + ARROW_OF[piece.dir];
        case 'mirror': return (piece.orientation ? '\\' : '/') + (piece.locked ? '!' : '.');
        case 'splitter': return `S${piece.orientation ? '\\' : '/'}`;
        case 'filter': return `F${COLOR_LETTERS[piece.color]}`;
        case 'crystal': return `T${COLOR_LETTERS[piece.color]}`;
        case 'prism': return 'P.';
        case 'portal': return `O${piece.link}`;
        case 'switch': return `K${piece.link}`;
        case 'door': return `D${piece.link}`;
        default: throw new Error(`Unknown piece "${piece.kind}"`);
      }
    });
    const rows = [];
    for (let row = 0; row < board.rows; row++) rows.push(tokens.slice(row * board.columns, (row + 1) * board.columns).join(' '));
    return rows.join('\n');
  }

  /**
   * Structural problems that make a board unplayable, as locale keys under
   * `problems.` with their parameters. Parsing accepts half-built boards (the
   * editor needs that); this says whether one is ready to play.
   */
  function checkBoard(board) {
    const problems = [];
    const kinds = board.cells.filter(Boolean).map((piece) => piece.kind);
    if (!kinds.includes('lantern')) problems.push({ key: 'noLantern' });
    if (!kinds.includes('crystal')) problems.push({ key: 'noCrystal' });

    const count = (kind, link) => board.cells.filter((piece) => piece?.kind === kind && piece.link === link).length;
    for (const link of new Set(board.cells.filter((piece) => piece?.kind === 'portal').map((piece) => piece.link))) {
      if (count('portal', link) !== 2) problems.push({ key: 'portalPair', params: { link } });
    }
    for (const link of new Set(board.cells.filter((piece) => piece?.kind === 'door').map((piece) => piece.link))) {
      if (count('switch', link) === 0) problems.push({ key: 'doorWithoutSwitch', params: { link } });
    }
    return problems;
  }

  /** The cell index of the other portal with the same link, or -1. */
  function portalPartner(board, index) {
    const { link } = board.cells[index];
    return board.cells.findIndex((piece, other) => other !== index && piece?.kind === 'portal' && piece.link === link);
  }

  const cloneBoard = (board) => ({ ...board, cells: board.cells.map((piece) => (piece ? { ...piece } : null)) });

  /** Indices of the pieces the player can turn, in board order. */
  const rotatableCells = (board) =>
    board.cells.flatMap((piece, index) => (piece && 'orientation' in piece && !piece.locked ? [index] : []));

  Object.assign(Keeper, {
    COLORS, COLOR_LETTERS, DX, DY, REFLECT, ARROW_OF, SIZE_LIMITS,
    parseBoard, parseToken, formatBoard, checkBoard, portalPartner, cloneBoard, rotatableCells,
  });
})();
