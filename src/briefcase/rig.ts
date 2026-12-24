import { Color, Group, Mesh, MeshStandardMaterial } from 'three';
import type { Material, Object3D } from 'three';
import { SECTIONS } from './pages';
import type { Section } from './pages';

/** What can come out of the case. */
export type Slot = 'card' | Section;
export const SLOTS: Slot[] = [...SECTIONS, 'card'];

/** One thing that comes out: a group to nudge it with, beside its own clips, and its own materials. */
export interface Part {
  nudge: Group;
  /** The hinge of a folder's cover. */
  hinge?: Object3D;
  materials: { material: MeshStandardMaterial; color: Color }[];
}

const PAPER = 'card_fbf5e6';

/** Copies the model and readies it for the scene. */
export function rig(model: Object3D) {
  const scene = model.clone(true);
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.castShadow = o.receiveShadow = true;
    // Marks that stand in for writing on the paper, where the real pages go
    if (o.material.name !== PAPER && /_page(_|$)/.test(o.parent!.name + o.name)) o.visible = false;
  });
  const pocket = splitCardPocket(scene.getObjectByName('small_pockets')!);

  const parts = Object.fromEntries(
    SLOTS.map((slot): [Slot, Part] => {
      const object = scene.getObjectByName(slot === 'card' ? 'business_card' : `${slot}_folder`)!;
      const nudge = new Group();
      object.parent!.add(nudge);
      nudge.add(object);
      return [
        slot,
        {
          nudge,
          hinge: scene.getObjectByName(`${slot}_cover_pivot`),
          materials: ownMaterials(slot === 'card' ? [object, pocket] : [object]),
        },
      ];
    }),
  ) as Record<Slot, Part>;
  return { scene, parts };
}

/** The card's pocket and the pen holder are one part in the model. Moves the pocket to its own group. */
function splitCardPocket(both: Object3D) {
  const pocket = new Group();
  pocket.name = 'card_pocket';
  pocket.position.copy(both.position);
  pocket.quaternion.copy(both.quaternion);
  pocket.scale.copy(both.scale);
  both.parent!.add(pocket);
  const meshes: Mesh[] = [];
  both.traverse((o) => void (o instanceof Mesh && meshes.push(o)));
  for (const mesh of meshes) {
    const { position } = mesh.geometry.attributes;
    const index = mesh.geometry.index!;
    const sides: [number[], number[]] = [[], []];
    for (let i = 0; i < index.count; i += 3) {
      const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      sides[position.getX(corners[0]) > 0 ? 1 : 0].push(...corners);
    }
    const right = new Mesh(mesh.geometry.clone().setIndex(sides[1]), mesh.material);
    right.castShadow = right.receiveShadow = true;
    pocket.add(right);
    mesh.geometry = mesh.geometry.clone().setIndex(sides[0]);
  }
  return pocket;
}

/** Gives objects materials that nothing else shares, so that they can be lit on their own. */
function ownMaterials(objects: Object3D[]) {
  const own = new Map<Material, MeshStandardMaterial>();
  for (const object of objects) {
    object.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      if (!own.has(o.material)) own.set(o.material, o.material.clone());
      o.material = own.get(o.material);
    });
  }
  return [...own.values()].map((material) => ({ material, color: material.color.clone() }));
}
