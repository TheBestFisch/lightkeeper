(() => {
  'use strict';

  const { DX, DY, REFLECT, portalPartner } = Keeper;

  /** How far short of a blocking piece's centre a beam stops, in tiles. */
  const STOP_SHORT = 0.42;

  /**
   * Where a prism sends each colour, relative to the incoming direction:
   * red turns left, green goes straight on, blue turns right.
   */
  const PRISM_TURNS = [[1, 3], [2, 0], [4, 1]];

  /**
   * Follows every beam from every lantern across the board.
   *
   * Beams pass through each other, bounce off mirrors, fork at splitters, are
   * narrowed by filters, fanned out by prisms and carried between portals.
   * They end at walls, closed doors, lanterns, crystals, switches or the edge.
   * A crystal is lit when the colours reaching it, mixed together, are
   * exactly the colour it needs.
   *
   * Doors make the trace iterative: light that reaches a switch opens its
   * doors, which can let more light through. Opening a door only ever adds
   * light, so repeating until no new switch turns on always settles.
   *
   * @returns {{
   *   segments: { from: {x, y}, to: {x, y}, color: number }[],
   *   crystals: { index: number, needs: number, receives: number, lit: boolean }[],
   *   switches: { index: number, link: number, on: boolean }[],
   *   doors: { index: number, link: number, open: boolean }[],
   *   solved: boolean,
   * }}
   */
  function traceBoard(board) {
    let openLinks = new Set();
    for (;;) {
      const result = traceOnce(board, openLinks);
      const lit = new Set(result.switches.filter((entry) => entry.on).map((entry) => entry.link));
      if ([...lit].every((link) => openLinks.has(link))) return result;
      openLinks = new Set([...openLinks, ...lit]);
    }
  }

  function traceOnce(board, openLinks) {
    const { columns, rows, cells } = board;
    const receives = new Array(cells.length).fill(0);
    const segments = [];
    const visited = new Set();
    const queue = [];

    cells.forEach((piece, index) => {
      if (piece?.kind === 'lantern') {
        queue.push({ col: index % columns, row: Math.floor(index / columns), dir: piece.dir, color: piece.color });
      }
    });

    while (queue.length > 0) {
      let { col, row, dir, color } = queue.pop();
      let start = { x: col, y: row };
      const end = (x, y) => segments.push({ from: start, to: { x, y }, color });

      for (;;) {
        const key = `${col},${row},${dir},${color}`;
        if (visited.has(key)) {
          end(col, row);
          break;
        }
        visited.add(key);
        col += DX[dir];
        row += DY[dir];

        if (col < 0 || row < 0 || col >= columns || row >= rows) {
          end(col - DX[dir] * 0.5, row - DY[dir] * 0.5);
          break;
        }
        const index = row * columns + col;
        const piece = cells[index];
        if (!piece) continue;

        const blocked = piece.kind === 'wall' || piece.kind === 'lantern'
          || (piece.kind === 'door' && !openLinks.has(piece.link));
        if (blocked) {
          end(col - DX[dir] * STOP_SHORT, row - DY[dir] * STOP_SHORT);
          break;
        }
        if (piece.kind === 'door') continue;
        if (piece.kind === 'crystal' || piece.kind === 'switch') {
          receives[index] |= color;
          end(col, row);
          break;
        }

        end(col, row);
        start = { x: col, y: row };
        if (piece.kind === 'mirror') {
          dir = REFLECT[piece.orientation][dir];
        } else if (piece.kind === 'splitter') {
          queue.push({ col, row, dir: REFLECT[piece.orientation][dir], color });
        } else if (piece.kind === 'filter') {
          color &= piece.color;
          if (color === 0) break;
        } else if (piece.kind === 'prism') {
          for (const [mask, turn] of PRISM_TURNS) {
            if (color & mask) queue.push({ col, row, dir: (dir + turn) % 4, color: mask });
          }
          break;
        } else if (piece.kind === 'portal') {
          const partner = portalPartner(board, index);
          if (partner === -1) break;
          col = partner % columns;
          row = Math.floor(partner / columns);
          start = { x: col, y: row };
        }
      }
    }

    const collect = (kind, describe) => cells.flatMap((piece, index) => (piece?.kind === kind ? [describe(piece, index)] : []));
    const crystals = collect('crystal', (piece, index) => ({
      index, needs: piece.color, receives: receives[index], lit: receives[index] === piece.color,
    }));
    const switches = collect('switch', (piece, index) => ({ index, link: piece.link, on: receives[index] !== 0 }));
    const doors = collect('door', (piece, index) => ({ index, link: piece.link, open: openLinks.has(piece.link) }));
    return {
      segments,
      crystals,
      switches,
      doors,
      solved: crystals.length > 0 && crystals.every((crystal) => crystal.lit),
    };
  }

  Object.assign(Keeper, { traceBoard, PRISM_TURNS });
})();
