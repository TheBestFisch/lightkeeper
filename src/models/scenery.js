(() => {
  'use strict';

  const { modelKit, createRng } = Keeper;
  const { mat, box, sphere, cylinder, cone, part, group } = modelKit;

  const STAR_COUNT = 400;
  const SCENERY_SEED = 31;
  /** Just below the board tiles (top at y = 0), so the two surfaces never overlap. */
  const ISLAND_TOP = -0.14;
  const LIGHTHOUSE_SCALE = 0.32;

  /** Striped lighthouse; `userData.lamp` is the lamp room glass that lights up on a win. */
  function buildLighthouse() {
    const white = mat(0xf2efe8);
    const red = mat(0xc84a3f);
    const tower = group();
    for (let i = 0; i < 5; i++) {
      const bottom = 1.6 - i * 0.18;
      tower.add(part(cylinder(bottom - 0.18, bottom, 12), i % 2 ? red : white, { at: [0, 0.9 + i * 1.8, 0], scale: [1, 1.8, 1] }));
    }
    const lamp = part(cylinder(0.62, 0.62, 12), mat(0x3a4a5e, { opacity: 0.8, shine: 0.8 }), { at: [0, 9.6, 0], scale: [1, 1, 1] });
    tower.add(
      part(cylinder(1, 1, 12), mat(0x2c2f36), { at: [0, 9, 0], scale: [1, 0.2, 1] }),
      lamp,
      part(cone(12), red, { at: [0, 10.55, 0], scale: [0.85, 0.9, 0.85] }),
      part(sphere(0), mat(0xc9a050, { shine: 0.8 }), { at: [0, 11.05, 0], scale: 0.12 }),
    );
    tower.userData.lamp = lamp;
    return tower;
  }

  function buildRocks(rng, count, radius) {
    const rocks = group();
    const stone = modelKit.geo('dodeca', () => new THREE.DodecahedronGeometry(1, 0));
    for (let i = 0; i < count; i++) {
      const angle = rng() * Math.PI * 2;
      const distance = radius * (0.85 + rng() * 0.3);
      rocks.add(part(stone, mat(i % 2 ? 0x4a505a : 0x3d434c), {
        at: [Math.sin(angle) * distance, -0.1, Math.cos(angle) * distance],
        scale: [0.6 + rng() * 1.2, 0.4 + rng() * 0.8, 0.6 + rng() * 1.2],
        rotation: [rng(), rng() * 3, rng()],
      }));
    }
    return rocks;
  }

  function buildStars(rng) {
    const positions = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
      const theta = rng() * Math.PI * 2;
      const phi = rng() * Math.PI * 0.42;
      const radius = 90;
      positions.set([Math.sin(phi) * Math.cos(theta) * radius, Math.cos(phi) * radius * 0.7 + 5, Math.sin(phi) * Math.sin(theta) * radius - 20], i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    return new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xe8eeff, size: 0.35, sizeAttenuation: true, fog: false }));
  }

  /** Sea, rocky island, lighthouse, moon and stars around a board of the given size. */
  function buildScenery({ width, depth }) {
    const rng = createRng(SCENERY_SEED);
    const radius = Math.hypot(width, depth) / 2 + 1.6;
    const lighthouse = buildLighthouse();
    // Beside the board's far left corner, low enough that its lamp stays in view when a puzzle is solved.
    lighthouse.position.set(-width / 2 - 1.3, ISLAND_TOP, -depth / 2 + 1);
    lighthouse.scale.setScalar(LIGHTHOUSE_SCALE);

    const scenery = group(
      part(box(240, 0.1, 240), mat(0x10243f, { shine: 0.6 }), { at: [0, -0.6, 0] }),
      part(cylinder(radius + 1.2, radius + 2, 24), mat(0x3d434c), { at: [0, -0.45, 0], scale: [1, 0.5, 1] }),
      part(cylinder(radius, radius + 0.3, 24), mat(0x565c66), { at: [0, ISLAND_TOP - 0.06, 0], scale: [1, 0.12, 1] }),
      buildRocks(rng, 18, radius + 2.2),
      lighthouse,
      part(sphere(2), mat(0xf6f1da, { emissive: 0xbdb69a }), { at: [30, 32, -70], scale: 4 }),
      buildStars(rng),
    );
    scenery.userData.lamp = lighthouse.userData.lamp;
    return scenery;
  }

  Object.assign(Keeper, { sceneryModels: { buildScenery, buildLighthouse } });
})();
