(() => {
  'use strict';

  const { pieceModels, modelKit, hash1, easeOutBack, COLOR_LETTERS } = Keeper;
  const { mat, box } = modelKit;
  const { buildPiece, orientationAngle, LIGHT_HEX, linkHex } = pieceModels;

  const TILE = 1;
  const TILE_HEIGHT = 0.12;
  const TURN_SECONDS = 0.22;
  const HINT_SECONDS = 1.6;
  const LIT_POP_SECONDS = 0.35;
  const DOOR_SECONDS = 0.45;
  const LABEL_SIZE = 64;
  const LINKED_KINDS = new Set(['portal', 'switch', 'door']);

  /**
   * The board in 3D: stone tiles, the pieces on them, hover, hint and
   * keyboard-cursor highlights, pair numbers on linked pieces and optional
   * colour letters. Board coordinates map to world space with column → +X
   * and row → +Z, centred on the origin.
   */
  class BoardView {
    #models = new Map();
    #labels = [];
    #hover;
    #hintMarker;
    #cursor;
    #lit = new Set();
    #openDoors = new Set();

    constructor({ loop }) {
      this.loop = loop;
      this.group = new THREE.Group();
      this.pickables = [];
      this.#hover = this.#buildMarker(0xfff3c4, 0.35);
      this.#hintMarker = this.#buildMarker(0xffd166, 0.8);
      this.#cursor = this.#buildCursor();
    }

    get size() {
      return { width: this.board.columns * TILE, depth: this.board.rows * TILE };
    }

    toWorld(x, y, target = new THREE.Vector3()) {
      return target.set((x - (this.board.columns - 1) / 2) * TILE, 0, (y - (this.board.rows - 1) / 2) * TILE);
    }

    /** Rebuilds everything for a new board. */
    show(board, { labels }) {
      this.board = board;
      this.group.clear();
      this.#models.clear();
      this.#lit.clear();
      this.#openDoors.clear();
      this.pickables = [];
      this.#labels = [];

      board.cells.forEach((piece, index) => {
        const col = index % board.columns;
        const row = Math.floor(index / board.columns);
        const tile = new THREE.Mesh(box(TILE * 0.96, TILE_HEIGHT, TILE * 0.96), mat(hash1(index, 3) < 0.5 ? 0x8a909b : 0x7f8590));
        this.toWorld(col, row, tile.position);
        tile.position.y = -TILE_HEIGHT / 2;
        tile.userData.index = index;
        this.group.add(tile);
        this.pickables.push(tile);

        if (!piece) return;
        const model = buildPiece(piece);
        this.toWorld(col, row, model.position);
        this.group.add(model);
        this.#models.set(index, model);
        if (piece.color) this.#addColourLabel(model, piece.color);
        if (LINKED_KINDS.has(piece.kind)) this.#addBadge(model, String(piece.link), linkHex(piece.link));
      });
      this.group.add(this.#hover, this.#hintMarker, this.#cursor);
      this.#hover.visible = false;
      this.#hintMarker.visible = false;
      this.#cursor.visible = false;
      this.setLabelsVisible(labels);
      this.loop.request();
    }

    /** Animates a mirror or splitter to its new orientation. */
    turn(index, orientation) {
      const pivot = this.#models.get(index)?.userData.pivot;
      if (!pivot) return;
      const from = pivot.rotation.y;
      const to = orientationAngle(orientation);
      const target = from + Math.atan2(Math.sin(to - from), Math.cos(to - from));
      this.loop.animate(TURN_SECONDS, (t) => {
        pivot.rotation.y = from + (target - from) * easeOutBack(t);
      });
    }

    /** Shows a traced board: lit crystals (newly lit ones pop), switches and doors. */
    updateLight({ crystals, switches = [], doors = [] }) {
      this.#updateCrystals(crystals);
      for (const { index, on } of switches) this.#models.get(index).userData.setOn(on);
      for (const { index, open } of doors) this.#setDoor(index, open);
      this.loop.request();
    }

    #updateCrystals(crystals) {
      for (const { index, lit } of crystals) {
        const model = this.#models.get(index);
        model.userData.setLit(lit);
        if (lit && !this.#lit.has(index)) {
          const gem = model.userData.gem;
          const base = gem.scale.clone();
          this.loop.animate(LIT_POP_SECONDS, (t) => gem.scale.copy(base).multiplyScalar(1 + Math.sin(t * Math.PI) * 0.35));
        }
        if (lit) this.#lit.add(index);
        else this.#lit.delete(index);
      }
    }

    #setDoor(index, open) {
      if (open === this.#openDoors.has(index)) return;
      if (open) this.#openDoors.add(index);
      else this.#openDoors.delete(index);
      const model = this.#models.get(index);
      const { panel, openOffset } = model.userData;
      const from = panel.position.y;
      const to = open ? openOffset : 0;
      this.loop.animate(DOOR_SECONDS, (t) => {
        panel.position.y = from + (to - from) * t;
        panel.visible = panel.position.y > openOffset + 0.05;
      });
    }

    setHover(index) {
      this.#hover.visible = index !== null;
      if (index !== null) this.#placeMarker(this.#hover, index);
      this.loop.request();
    }

    /** Pulses a marker under the piece the hint suggests. */
    showHint(index) {
      const marker = this.#hintMarker;
      this.#placeMarker(marker, index);
      marker.visible = true;
      this.loop.animate(HINT_SECONDS, (t) => {
        marker.material.opacity = 0.85 * Math.abs(Math.sin(t * Math.PI * 3));
      }, () => { marker.visible = false; });
    }

    /** Outline for keyboard play; `null` hides it. */
    setCursor(index) {
      this.#cursor.visible = index !== null;
      if (index !== null) {
        this.#placeMarker(this.#cursor, index);
        this.#cursor.position.y = 0.03;
      }
      this.loop.request();
    }

    setLabelsVisible(visible) {
      for (const label of this.#labels) label.visible = visible;
      this.loop.request();
    }

    #placeMarker(marker, index) {
      this.toWorld(index % this.board.columns, Math.floor(index / this.board.columns), marker.position);
      marker.position.y = 0.015;
    }

    #buildMarker(color, opacity) {
      return new THREE.Mesh(
        new THREE.PlaneGeometry(TILE * 0.94, TILE * 0.94).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
      );
    }

    #buildCursor() {
      const cursor = new THREE.Group();
      const material = new THREE.MeshBasicMaterial({ color: 0x9fd3ff, transparent: true, opacity: 0.9, depthWrite: false });
      const length = TILE * 0.94;
      const edge = 0.05;
      for (const [x, z, w, d] of [
        [0, -length / 2, length, edge], [0, length / 2, length, edge],
        [-length / 2, 0, edge, length], [length / 2, 0, edge, length],
      ]) {
        const bar = new THREE.Mesh(box(w, 0.02, d), material);
        bar.position.set(x, 0, z);
        cursor.add(bar);
      }
      return cursor;
    }

    /** A letter above the piece for players who find colours hard to tell apart. */
    #addColourLabel(model, color) {
      const sprite = this.#addBadge(model, COLOR_LETTERS[color].toUpperCase(), LIGHT_HEX[color]);
      this.#labels.push(sprite);
    }

    #addBadge(model, text, hex) {
      const sprite = new THREE.Sprite(badgeMaterial(text, hex));
      sprite.position.y = 1.05;
      sprite.scale.setScalar(0.38);
      model.add(sprite);
      return sprite;
    }
  }

  const badgeMaterials = new Map();

  /** A round dark badge with coloured text, drawn once per text and colour. */
  function badgeMaterial(text, hex) {
    const key = `${text}:${hex}`;
    if (badgeMaterials.has(key)) return badgeMaterials.get(key);
    const canvas = document.createElement('canvas');
    canvas.width = LABEL_SIZE;
    canvas.height = LABEL_SIZE;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(15, 20, 35, 0.85)';
    ctx.beginPath();
    ctx.arc(LABEL_SIZE / 2, LABEL_SIZE / 2, LABEL_SIZE / 2 - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `#${hex.toString(16).padStart(6, '0')}`;
    ctx.font = `bold ${LABEL_SIZE * 0.55}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, LABEL_SIZE / 2, LABEL_SIZE / 2 + 2);
    const material = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthTest: false });
    badgeMaterials.set(key, material);
    return material;
  }

  Object.assign(Keeper, { BoardView });
})();
