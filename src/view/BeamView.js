(() => {
  'use strict';

  const { pieceModels } = Keeper;
  const { LIGHT_HEX, BEAM_HEIGHT } = pieceModels;

  const CORE_WIDTH = 0.06;
  const GLOW_WIDTH = 0.2;
  const OVERLAP = 0.03;

  /**
   * Draws traced light as glowing bars: a bright core and a soft additive
   * glow per segment. Rebuilt from scratch on every change; boards are small.
   */
  class BeamView {
    #unit = new THREE.BoxGeometry(1, 1, 1);
    #materials = new Map();

    constructor({ boardView }) {
      this.boardView = boardView;
      this.group = new THREE.Group();
    }

    show(segments) {
      this.group.clear();
      const from = new THREE.Vector3();
      const to = new THREE.Vector3();
      for (const segment of segments) {
        this.boardView.toWorld(segment.from.x, segment.from.y, from);
        this.boardView.toWorld(segment.to.x, segment.to.y, to);
        const length = from.distanceTo(to);
        if (length < 0.01) continue;
        const { core, glow } = this.#materialsFor(segment.color);
        this.group.add(this.#bar(from, to, length, CORE_WIDTH, core), this.#bar(from, to, length, GLOW_WIDTH, glow));
      }
    }

    #bar(from, to, length, width, material) {
      const bar = new THREE.Mesh(this.#unit, material);
      bar.position.copy(from).add(to).multiplyScalar(0.5).setY(BEAM_HEIGHT);
      bar.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
      bar.scale.set(width, width, length + OVERLAP);
      return bar;
    }

    #materialsFor(color) {
      if (!this.#materials.has(color)) {
        const hex = LIGHT_HEX[color];
        this.#materials.set(color, {
          core: new THREE.MeshBasicMaterial({ color: hex, fog: false }),
          glow: new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
        });
      }
      return this.#materials.get(color);
    }
  }

  Object.assign(Keeper, { BeamView });
})();
