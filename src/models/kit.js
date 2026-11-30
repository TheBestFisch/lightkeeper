(() => {
  'use strict';

  /*
   * Shared building blocks for every model. Geometries and materials are
   * cached, so models are cheap to build and removing one never needs a
   * dispose. Models stand on y = 0, centred on x/z, and face +Z (towards the
   * camera in the map view).
   */

  const materialCache = new Map();
  const geometryCache = new Map();

  function mat(color, { shine = 0, emissive = 0x000000, opacity = 1 } = {}) {
    const key = `${color}:${shine}:${emissive}:${opacity}`;
    if (!materialCache.has(key)) {
      materialCache.set(key, new THREE.MeshStandardMaterial({
        color,
        emissive,
        flatShading: true,
        roughness: 1 - shine * 0.6,
        metalness: shine * 0.4,
        transparent: opacity < 1,
        opacity,
      }));
    }
    return materialCache.get(key);
  }

  function geo(key, create) {
    if (!geometryCache.has(key)) geometryCache.set(key, create());
    return geometryCache.get(key);
  }

  const box = (w, h, d) => geo(`box:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d));
  const sphere = (detail = 1) => geo(`sphere:${detail}`, () => new THREE.IcosahedronGeometry(1, detail));
  const cylinder = (top, bottom, segments = 8) =>
    geo(`cyl:${top}:${bottom}:${segments}`, () => new THREE.CylinderGeometry(top, bottom, 1, segments));
  const cone = (segments = 8) => geo(`cone:${segments}`, () => new THREE.ConeGeometry(1, 1, segments));
  /** Triangular prism with its ridge along X, apex at y = 1, base at y = -0.5. */
  const gable = () => geo('gable', () => new THREE.CylinderGeometry(1, 1, 1, 3).rotateX(-Math.PI / 2).rotateY(Math.PI / 2));

  /**
   * Creates a mesh. `scale` may be a number or `[x, y, z]`; `rotation` is `[x, y, z]` in radians.
   */
  function part(geometry, material, { at = [0, 0, 0], scale = 1, rotation = [0, 0, 0] } = {}) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...at);
    if (Array.isArray(scale)) mesh.scale.set(...scale);
    else mesh.scale.setScalar(scale);
    mesh.rotation.set(...rotation);
    return mesh;
  }

  function group(...children) {
    const result = new THREE.Group();
    if (children.length) result.add(...children);
    return result;
  }

  /** Shared palette so the whole game reads as one cozy set. */
  const PALETTE = {
    soil: 0x8a5a3b,
    soilWet: 0x5e3b26,
    grass: 0x8cc66a,
    grassDark: 0x79b35a,
    wood: 0xb07a4a,
    woodDark: 0x7a4e2e,
    metal: 0xb8c2c8,
    straw: 0xe8c96a,
    cream: 0xf6ecd6,
    roofRed: 0xc2533f,
    stone: 0x9a968e,
    gold: 0xe9b93c,
  };

  Object.assign(Keeper, { modelKit: { mat, geo, box, sphere, cylinder, cone, gable, part, group, PALETTE } });
})();
