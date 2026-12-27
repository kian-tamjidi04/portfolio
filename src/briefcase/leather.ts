import { Mesh, MeshStandardMaterial } from 'three';
import type { Object3D, Texture } from 'three';

/** The case, its handle and the name tag, and the pockets and dividers. The stitching stays smooth. */
const GRAINED = /^leather_(6e3a1c|5c2e16)$/;

/**
 * How wide one tile of grain is in the model, and here, in metres. The model's is the card holder's, but the
 * case is seen from further away, where grain that fine would blur into nothing. The name tag keeps the
 * model's, as it comes up close.
 */
const TILE = { model: 0.032, here: 0.08 };
/** How deep the grain is, as on the card holder. */
const DEPTH = 0.9;
/** How dull it is. The model's is shinier, which greys it under the light. */
const ROUGHNESS = 0.62;
const TAG = /^tag_(body|flap|strap)/;

/** Coarsens the grain that the model's leather comes with. The scene has to be a copy, as its materials change. */
export function coarsenGrain(scene: Object3D) {
  const coarse = new Map<MeshStandardMaterial, MeshStandardMaterial>();
  const fine = new Map<MeshStandardMaterial, MeshStandardMaterial>();
  const prepare = (texture: Texture | null, isTag: boolean) => {
    if (!texture) return null;
    const own = texture.clone();
    if (!isTag) own.repeat.multiplyScalar(TILE.model / TILE.here);
    own.anisotropy = 8;
    return own;
  };
  scene.traverse((o) => {
    if (!(o instanceof Mesh) || !GRAINED.test(o.material.name)) return;
    const given = o.material as MeshStandardMaterial;
    const isTag = TAG.test(o.name) || TAG.test(o.parent!.name);
    const made = isTag ? fine : coarse;
    if (!made.has(given)) {
      const material = given.clone();
      material.map = prepare(given.map, isTag);
      material.normalMap = prepare(given.normalMap, isTag);
      material.normalScale.setScalar(DEPTH);
      material.roughness = ROUGHNESS;
      made.set(given, material);
    }
    o.material = made.get(given)!;
  });
}
