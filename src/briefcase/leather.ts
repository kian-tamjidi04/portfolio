import { Float32BufferAttribute, Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three';
import type { BufferGeometry, Material, Object3D, Texture } from 'three';

const FOLDER = `${import.meta.env.BASE_URL}models/`;
/** The card holder's leather, taken out of its model so that the briefcase needn't download the rest of it. */
export const LEATHER = { normalMap: `${FOLDER}leather-normal.webp`, map: `${FOLDER}leather-shade.webp` };
export type Leather = Record<keyof typeof LEATHER, Texture>;

/** The case and its handle, and its pockets and dividers. The stitching and the name tag stay smooth. */
const GRAINED = /^leather_(6e3a1c|5c2e16)$/;

/**
 * How wide one tile of grain is, in metres. The card holder's is 0.032, but the case is seen from further
 * away, where grain that fine would blur into nothing.
 */
const TILE = 0.08;
/** How deep the grain is, as on the card holder. */
const DEPTH = 0.9;
/** Makes up for the shade map, which darkens the creases, so that the leather keeps its colour. */
const BRIGHTER = 1.08;

/** Gives the case's leather the card holder's grain. The scene has to be a copy, as its meshes change. */
export function addGrain(scene: Object3D, leather: Leather) {
  leather.map.colorSpace = SRGBColorSpace;
  for (const texture of Object.values(leather)) {
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.anisotropy = 8;
  }
  const grained = new Map<Material, MeshStandardMaterial>();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!(o instanceof Mesh) || !GRAINED.test(o.material.name)) return;
    const plain = o.material as MeshStandardMaterial;
    if (!grained.has(plain)) {
      const material = plain.clone();
      material.setValues(leather);
      material.normalScale.setScalar(DEPTH);
      material.color.multiplyScalar(BRIGHTER);
      grained.set(plain, material);
    }
    o.material = grained.get(plain)!;
    o.geometry = wrap(o.geometry, o.getWorldScale(new Vector3()).x / TILE);
  });
}

/**
 * The model has no texture coordinates for its leather, so each triangle takes them from the side of a box
 * that it faces most. Triangles stop sharing corners, as neighbours can face different sides.
 */
function wrap(shared: BufferGeometry, tiles: number) {
  const geometry = shared.index ? shared.toNonIndexed() : shared.clone();
  const { position, normal } = geometry.attributes;
  const uv: number[] = [];
  const facing = new Vector3();
  const corner = new Vector3();
  for (let i = 0; i < position.count; i += 3) {
    facing.set(0, 0, 0);
    for (let j = i; j < i + 3; j++) facing.add(corner.fromBufferAttribute(normal, j));
    const [x, y, z] = facing.toArray().map(Math.abs);
    for (let j = i; j < i + 3; j++) {
      corner.fromBufferAttribute(position, j).multiplyScalar(tiles);
      if (y >= x && y >= z) uv.push(corner.x, corner.z);
      else if (x >= z) uv.push(corner.z, corner.y);
      else uv.push(corner.x, corner.y);
    }
  }
  return geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
}
