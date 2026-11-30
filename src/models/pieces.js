(() => {
  'use strict';

  const { modelKit } = Keeper;
  const { mat, box, sphere, cylinder, cone, part, group, geo } = modelKit;

  /*
   * Board pieces. Each fits one 1×1 tile and stands on y = 0.
   * Mirrors and splitters put their panel in `userData.pivot`, rotated to the
   * piece's orientation with `orientationAngle`. Crystals expose
   * `userData.setLit(lit)`.
   */

  /** Display colour for each light bitmask (see COLORS in board.js). */
  const LIGHT_HEX = {
    1: 0xff5a4e, 2: 0x5cf07a, 4: 0x5a8dff, 3: 0xffde4d, 6: 0x52f2f0, 5: 0xff5af0, 7: 0xffffff,
  };

  /** Colours that tell linked pairs apart (portals 1–9, doors and switches 1–9). */
  const LINK_HEX = [0x8f7cff, 0xff9f43, 0x2ed3b7, 0xff6b9a, 0xa3e635, 0x60a5fa, 0xfacc15, 0xf472b6, 0x94a3b8];
  const linkHex = (link) => LINK_HEX[(link - 1) % LINK_HEX.length];

  const BRASS = 0xc9a050;
  const DOOR_TRAVEL = 0.62;
  const STONE = 0x6f7580;
  const BEAM_HEIGHT = 0.42;

  /** Y rotation for a panel: `/` runs from front-left to back-right, `\` the other way. */
  const orientationAngle = (orientation) => (orientation === 0 ? Math.PI / 4 : -Math.PI / 4);

  /** Y rotation that points a model built facing up the board (−Z) in direction `dir`. */
  const directionAngle = (dir) => -dir * (Math.PI / 2);

  const glow = (mask) => mat(LIGHT_HEX[mask], { emissive: LIGHT_HEX[mask] });

  function plinth(color = STONE) {
    return part(cylinder(0.36, 0.4, 10), mat(color), { at: [0, 0.06, 0], scale: [1, 0.12, 1] });
  }

  function buildLantern(color, dir) {
    const body = group(
      part(cylinder(0.16, 0.2, 10), mat(BRASS, { shine: 0.7 }), { at: [0, 0.42, 0], scale: [1, 0.36, 1], rotation: [Math.PI / 2, 0, 0] }),
      part(cylinder(0.13, 0.13, 10), glow(color), { at: [0, 0.42, -0.19], scale: [1, 0.04, 1], rotation: [Math.PI / 2, 0, 0] }),
      part(cone(10), mat(0x2c2f36, { shine: 0.4 }), { at: [0, 0.42, 0.24], scale: [0.16, 0.14, 0.16], rotation: [-Math.PI / 2, 0, 0] }),
    );
    body.rotation.y = directionAngle(dir);
    return group(
      plinth(0x4c525c),
      part(box(0.18, 0.22, 0.18), mat(0x3a3f48), { at: [0, 0.22, 0] }),
      body,
    );
  }

  function panelPiece({ panel, locked = false, rim }) {
    const pivot = group(
      panel,
      part(box(0.66, 0.06, 0.07), mat(rim, { shine: 0.6 }), { at: [0, 0.74, 0] }),
      part(box(0.66, 0.05, 0.07), mat(rim, { shine: 0.6 }), { at: [0, 0.14, 0] }),
    );
    const piece = group(plinth(locked ? 0x3f444d : STONE), pivot);
    if (!locked) {
      piece.add(part(geo('turnRing', () => new THREE.TorusGeometry(0.38, 0.025, 4, 24).rotateX(Math.PI / 2)), mat(BRASS, { shine: 0.6 }), { at: [0, 0.13, 0] }));
    } else {
      for (const angle of [0.6, 2.2, 3.8, 5.4]) {
        piece.add(part(sphere(0), mat(0x9aa0a8, { shine: 0.6 }), { at: [Math.sin(angle) * 0.3, 0.13, Math.cos(angle) * 0.3], scale: 0.035 }));
      }
    }
    piece.userData.pivot = pivot;
    return piece;
  }

  function buildMirror(orientation, locked) {
    const piece = panelPiece({
      panel: part(box(0.62, 0.56, 0.05), mat(0xdfe8f0, { shine: 1 }), { at: [0, 0.44, 0] }),
      locked,
      rim: locked ? 0x8a9099 : BRASS,
    });
    piece.userData.pivot.rotation.y = orientationAngle(orientation);
    return piece;
  }

  function buildSplitter(orientation) {
    const piece = panelPiece({
      panel: part(box(0.62, 0.56, 0.04), mat(0xbfe6ff, { shine: 1, opacity: 0.45, emissive: 0x1a3a55 }), { at: [0, 0.44, 0] }),
      rim: 0x9ad0e8,
    });
    piece.userData.pivot.rotation.y = orientationAngle(orientation);
    return piece;
  }

  function buildFilter(color) {
    const frame = mat(0x3a3f48);
    return group(
      plinth(0x4c525c),
      part(box(0.07, 0.62, 0.07), frame, { at: [-0.3, 0.43, 0] }),
      part(box(0.07, 0.62, 0.07), frame, { at: [0.3, 0.43, 0] }),
      part(box(0.68, 0.07, 0.07), frame, { at: [0, 0.76, 0] }),
      part(box(0.53, 0.5, 0.53), mat(LIGHT_HEX[color], { opacity: 0.4, emissive: LIGHT_HEX[color], shine: 0.8 }), { at: [0, 0.44, 0] }),
    );
  }

  function buildCrystal(color) {
    const dim = mat(LIGHT_HEX[color], { opacity: 0.55, shine: 0.8 });
    const lit = mat(LIGHT_HEX[color], { emissive: LIGHT_HEX[color], shine: 0.8 });
    const gem = part(geo('gem', () => new THREE.OctahedronGeometry(1, 0)), dim, { at: [0, 0.52, 0], scale: [0.2, 0.3, 0.2] });
    const halo = part(sphere(1), mat(LIGHT_HEX[color], { emissive: LIGHT_HEX[color], opacity: 0.18 }), { at: [0, 0.52, 0], scale: 0.36 });
    halo.visible = false;
    const piece = group(
      plinth(0x4c525c),
      part(cylinder(0.12, 0.2, 8), mat(0x2c2f36), { at: [0, 0.2, 0], scale: [1, 0.2, 1] }),
      part(geo('crystalRing', () => new THREE.TorusGeometry(0.22, 0.03, 4, 20).rotateX(Math.PI / 2)), mat(LIGHT_HEX[color], { emissive: LIGHT_HEX[color] }), { at: [0, 0.3, 0] }),
      gem,
      halo,
    );
    piece.userData.setLit = (isLit) => {
      gem.material = isLit ? lit : dim;
      halo.visible = isLit;
    };
    piece.userData.gem = gem;
    return piece;
  }

  function buildWall() {
    return group(
      part(box(0.86, 0.7, 0.86), mat(0x5d636d), { at: [0, 0.35, 0] }),
      part(box(0.9, 0.08, 0.9), mat(0x777e89), { at: [0, 0.72, 0] }),
    );
  }

  /** Triangular glass prism that fans light out into its colours. */
  function buildPrism() {
    const glass = part(cylinder(0.3, 0.3, 3), mat(0xe8f6ff, { opacity: 0.55, shine: 1, emissive: 0x223344 }), {
      at: [0, 0.44, 0], scale: [1, 0.56, 1], rotation: [0, Math.PI / 6, 0],
    });
    const rainbow = [0xff5a4e, 0xffde4d, 0x5cf07a, 0x5a8dff].map((color, i) =>
      part(box(0.04, 0.5, 0.02), mat(color, { emissive: color }), { at: [-0.06 + i * 0.04, 0.44, 0.16] }));
    return group(plinth(0x4c525c), part(cylinder(0.34, 0.34, 3), mat(BRASS, { shine: 0.6 }), {
      at: [0, 0.15, 0], scale: [1, 0.04, 1], rotation: [0, Math.PI / 6, 0],
    }), glass, ...rainbow);
  }

  /** Stone ring with a swirling disc in its pair's colour. */
  function buildPortal(link) {
    const color = linkHex(link);
    const ring = part(geo('portalRing', () => new THREE.TorusGeometry(0.3, 0.07, 6, 20)), mat(0x5d636d), {
      at: [0, 0.46, 0],
    });
    const disc = part(geo('portalDisc', () => new THREE.CircleGeometry(0.26, 20)), mat(color, { emissive: color, opacity: 0.75 }), {
      at: [0, 0.46, 0],
    });
    disc.material.side = THREE.DoubleSide;
    const swirl = group(ring, disc);
    swirl.rotation.y = Math.PI / 4;
    return group(plinth(0x3f444d), part(box(0.12, 0.16, 0.12), mat(0x3a3f48), { at: [0, 0.2, 0] }), swirl);
  }

  /** Light switch: a lamp bowl that glows while light reaches it. */
  function buildSwitch(link) {
    const color = linkHex(link);
    const off = mat(0x2c2f36, { shine: 0.4 });
    const on = mat(color, { emissive: color });
    const bulb = part(sphere(1), off, { at: [0, 0.46, 0], scale: 0.16 });
    const piece = group(
      plinth(0x3f444d),
      part(cylinder(0.08, 0.12, 8), mat(BRASS, { shine: 0.6 }), { at: [0, 0.24, 0], scale: [1, 0.24, 1] }),
      part(cylinder(0.24, 0.12, 10), mat(BRASS, { shine: 0.6 }), { at: [0, 0.38, 0], scale: [1, 0.12, 1] }),
      part(geo('switchBand', () => new THREE.TorusGeometry(0.22, 0.025, 4, 20).rotateX(Math.PI / 2)), mat(color, { emissive: color }), { at: [0, 0.13, 0] }),
      bulb,
    );
    piece.userData.setOn = (isOn) => { bulb.material = isOn ? on : off; };
    return piece;
  }

  /** Gate whose panel sinks into the floor when its switch is lit. */
  function buildDoor(link) {
    const color = linkHex(link);
    const frame = mat(0x3a3f48);
    const panel = group(
      part(box(0.58, 0.6, 0.12), mat(0x6b5136), { at: [0, 0.44, 0] }),
      part(box(0.6, 0.06, 0.14), mat(color, { emissive: color }), { at: [0, 0.6, 0] }),
    );
    const piece = group(
      part(box(0.08, 0.8, 0.16), frame, { at: [-0.33, 0.4, 0] }),
      part(box(0.08, 0.8, 0.16), frame, { at: [0.33, 0.4, 0] }),
      part(box(0.74, 0.08, 0.16), frame, { at: [0, 0.8, 0] }),
      panel,
    );
    piece.userData.panel = panel;
    piece.userData.openOffset = -DOOR_TRAVEL;
    return piece;
  }

  const PIECE_BUILDERS = {
    lantern: (piece) => buildLantern(piece.color, piece.dir),
    mirror: (piece) => buildMirror(piece.orientation, piece.locked),
    splitter: (piece) => buildSplitter(piece.orientation),
    filter: (piece) => buildFilter(piece.color),
    crystal: (piece) => buildCrystal(piece.color),
    wall: () => buildWall(),
    prism: () => buildPrism(),
    portal: (piece) => buildPortal(piece.link),
    switch: (piece) => buildSwitch(piece.link),
    door: (piece) => buildDoor(piece.link),
  };

  function buildPiece(piece) {
    return PIECE_BUILDERS[piece.kind](piece);
  }

  Object.assign(Keeper, {
    pieceModels: { buildPiece, orientationAngle, directionAngle, LIGHT_HEX, LINK_HEX, linkHex, BEAM_HEIGHT },
  });
})();
