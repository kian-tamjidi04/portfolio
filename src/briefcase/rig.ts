import { BoxGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3 } from 'three';
import type { Material, Object3D } from 'three';
import { embossPouch, embossTag } from './emboss';
import { printCard } from './cardPrint';
import { coarsenGrain } from './leather';
import { LETTERING, reletter } from './letters';
import type { Section } from './pages';
import { Swatches } from './swatches';

/** What can come out of the case, or open on its handle. */
export type Slot = 'card' | Section;
/** All of them, in the order of the side menu. */
export const SLOTS: Slot[] = ['card', 'about', 'experience', 'education', 'projects', 'certifications', 'skills'];

/** The sections that are folders, from front to back. */
export const FOLDERS = ['experience', 'education', 'projects', 'certifications'] as const;
export type FolderSection = (typeof FOLDERS)[number];
export const isFolder = (slot: string | null): slot is FolderSection => FOLDERS.some((f) => f === slot);

/** The names of what each thing is, in the model. */
const objectName = (slot: Slot) =>
  slot === 'card' ? 'business_card' : slot === 'about' ? 'about_tag' : slot === 'skills' ? 'skills_fan' : `${slot}_folder`;

/** One thing that comes out: a group to nudge it with, beside its own clips, and its own materials. */
export interface Part {
  object: Object3D;
  /** Where the object is while put away. */
  home: Vector3;
  nudge: Group;
  /** How far a folder is moved while put away, to sit less steeply than in the model. */
  settle: Vector3;
  /** The hinge of a folder's cover. */
  hinge?: Object3D;
  materials: { material: MeshStandardMaterial; color: Color }[];
}

const PAPER = 'card_fbf5e6';
/** What stands in for writing and photos, where the real ones go. */
const PLACEHOLDER = /_page(_|$)|^skills_[a-z]+_text|about_(photo|text)/;

/** Folder tabs are this much taller than in the model, from where they leave the folder, in metres. */
const TALLER = 1.15;
const TAB_FOOT = 0.2235;

/** How far each folder stands above and behind the one in front, in the model and here, in metres. */
const STEP = { model: { up: 0.017, back: 0.011 }, here: { up: 0.0095, back: 0.0085 } };

/** The middle of the two cards in the tag, once it lies open on the table. In metres. */
export const OPEN_TAG = [-0.0705, 0.0064, 0.31] as const;

/** Room around the tag that still counts as on it, as it is small on the screen. In metres. */
const TAG_REACH = [0.115, 0.05, 0.15] as const;

/** Copies the model and readies it for the scene. */
export function rig(model: Object3D) {
  const scene = model.clone(true);
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.castShadow = o.receiveShadow = true;
    if (o.material.name !== PAPER && (PLACEHOLDER.test(o.name) || PLACEHOLDER.test(o.parent!.name))) o.visible = false;
  });
  for (const section of FOLDERS) raiseTab(scene.getObjectByName(section)!);
  reletter(scene);
  const pockets = splitPockets(scene.getObjectByName('small_pockets')!);
  coarsenGrain(scene);
  printCard(scene.getObjectByName('business_card')!);

  /** Puts everything on a hinge in a group, to swing it with, beside the model's own pose. */
  const swinging = (name: string) => {
    const group = new Group();
    const hinge = scene.getObjectByName(name)!;
    group.add(...hinge.children);
    hinge.add(group);
    return group;
  };
  const grip = swinging('handle_pivot');
  const clasps = [swinging('clasp_left_pivot'), swinging('clasp_right_pivot')];
  const lid = swinging('lid');

  const tag = scene.getObjectByName('about_tag')!;
  const reach = new Mesh(new BoxGeometry(...TAG_REACH), new MeshBasicMaterial());
  reach.visible = false; // not drawn, but the pointer still finds it
  tag.add(reach);

  /** What is lit up along with each thing. */
  const beside: Partial<Record<Slot, Object3D[]>> = {
    skills: [pockets.skills],
    card: [pockets.card],
    about: [scene.getObjectByName('tag_strap')!],
  };
  const parts = Object.fromEntries(
    SLOTS.map((slot): [Slot, Part] => {
      const object = scene.getObjectByName(objectName(slot))!;
      const nudge = new Group();
      object.parent!.add(nudge);
      nudge.add(object);
      const place = isFolder(slot) ? FOLDERS.indexOf(slot) : 0;
      return [
        slot,
        {
          object,
          home: object.position.clone(),
          nudge,
          settle: new Vector3(0, STEP.here.back - STEP.model.back, STEP.here.up - STEP.model.up).multiplyScalar(place),
          hinge: isFolder(slot) ? scene.getObjectByName(`${slot}_cover_pivot`) : undefined,
          materials: ownMaterials([object, ...(beside[slot] ?? [])]),
        },
      ];
    }),
  ) as Record<Slot, Part>;
  const embossed = { about: embossTag(scene.getObjectByName('tag_flap')!), card: embossPouch(pockets.card) };
  for (const slot of ['about', 'card'] as const) {
    parts[slot].materials.push({ material: embossed[slot], color: embossed[slot].color.clone() });
  }
  return { scene, parts, grip, lid, clasps, swatches: new Swatches(scene) };
}

/** Makes a folder's tab and label taller. The lettering keeps its shape, in the middle of the label. */
function raiseTab(back: Object3D) {
  const raise = (z: number) => (z > TAB_FOOT ? TAB_FOOT + (z - TAB_FOOT) * TALLER : z);
  back.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const from = o.geometry.attributes.position;
    const at = Array.from({ length: from.count }, (_, i) => from.getZ(i) * back.scale.z + back.position.z);
    const middle = (Math.min(...at) + Math.max(...at)) / 2;
    const points = at.flatMap((z, i) => {
      const raised = o.material.name === LETTERING ? z + raise(middle) - middle : raise(z);
      return [from.getX(i), from.getY(i), (raised - back.position.z) / back.scale.z];
    });
    o.geometry = o.geometry.clone().setAttribute('position', new Float32BufferAttribute(points, 3));
    o.geometry.computeBoundingBox();
    o.geometry.computeBoundingSphere();
  });
}

/** The pen holder and the pockets for the swatches and the card are one part in the model. Gives the pockets their own groups. */
function splitPockets(all: Object3D) {
  const pocket = (name: string) => {
    const group = new Group();
    group.name = name;
    group.position.copy(all.position);
    group.quaternion.copy(all.quaternion);
    group.scale.copy(all.scale);
    all.parent!.add(group);
    return group;
  };
  const pockets = { skills: pocket('skills_pocket'), card: pocket('card_pocket') };
  const meshes: Mesh[] = [];
  all.traverse((o) => void (o instanceof Mesh && meshes.push(o)));
  for (const mesh of meshes) {
    const { position } = mesh.geometry.attributes;
    const index = mesh.geometry.index!;
    const triangles = { pens: [] as number[], skills: [] as number[], card: [] as number[] };
    for (let i = 0; i < index.count; i += 3) {
      const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      const across = position.getX(corners[0]) * all.scale.x + all.position.x;
      triangles[across < -0.09 ? 'pens' : across < 0.02 ? 'skills' : 'card'].push(...corners);
    }
    for (const which of ['skills', 'card'] as const) {
      const part = new Mesh(mesh.geometry.clone().setIndex(triangles[which]), mesh.material);
      part.castShadow = part.receiveShadow = true;
      pockets[which].add(part);
    }
    mesh.geometry = mesh.geometry.clone().setIndex(triangles.pens);
  }
  return pockets;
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
