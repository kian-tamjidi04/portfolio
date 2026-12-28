import { CanvasTexture, Color, Float32BufferAttribute, Mesh, MeshStandardMaterial, Vector2, Vector3 } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { CAPITALS, setType } from './letters';
import { inlayMonogram } from './monogram';
import { areaOf, cornersOf, isWithin, layOver, placeOn, surfaceOf } from './surface';
import type { Area, Face, Surface } from './surface';

/** The tag lies flat in the model, and the card's pouch stands up, facing the viewer. */
const TAG: Face = { across: new Vector3(1, 0, 0), down: new Vector3(0, 0, 1), out: new Vector3(0, 1, 0) };
const POUCH: Face = { across: new Vector3(1, 0, 0), down: new Vector3(0, 0, -1), out: new Vector3(0, -1, 0) };
/** The gold of the monogram on the tag. */
const FOIL = '#e6bb66';

/** The tag's own unit, in metres. All the sizes below are in it, so that the lettering is the same size everywhere. */
const UNIT = 0.0433;
/** The lettering's font size. */
const SIZE = 0.27;
/** The lettering's texture, in pixels to the unit. */
const DETAIL = 900;
/** Just enough above the leather around it to be drawn over it. */
const LIFT = 0.0015;
/** What stands further out of the leather than this, where the label was, is left over from it. */
const RIDGE = 0.005;

type Leather = Mesh<BufferGeometry, MeshStandardMaterial>;
interface Words {
  text: string;
  /** Half the width and height of the leather that is patched. It has to cover the label that was there, and stay off the stitches. */
  patch: [number, number];
  /** How far the words are to the right of the middle of that label, and above it. */
  moved?: [number, number];
}

/** What the model's paper labels are made of: the paper, its letters, and on the pouch its stitches and backing. */
const LABEL = /^(card_f7efdd|card_3b2115|leather_b98a4e|leather_6d452c)$/;

/** Presses the luggage tag's lettering into its leather, under the initials. Returns the new leather's material. */
export function embossTag(flap: Object3D) {
  const { leather_6e3a1c: leather, foil_d9ae55: foil } = partsOf(flap);
  const material = emboss(flap, leather, TAG, { text: 'About', patch: [0.78, 0.19] });
  inlayMonogram(foil, leather, TAG, { weight: 0.062, lift: 2 * LIFT });
  return material;
}

/** Does the same to the business card's pouch, with the words as far from the stitches on its left as from those below. */
export function embossPouch(pouch: Object3D) {
  return emboss(pouch, partsOf(pouch).leather_5c2e16, POUCH, { text: 'Contact Me', patch: [0.8, 0.178], moved: [0.17, -0.016] });
}

function partsOf(object: Object3D) {
  const parts: Record<string, Leather> = {};
  object.traverse((o) => void (o instanceof Mesh && (parts[o.material.name] = o)));
  return parts;
}

/**
 * Presses words into leather in gold, like the engraving on the card holder's cards, in place of the paper label
 * in the model.
 */
function emboss(object: Object3D, leather: Leather, face: Face, { text, patch: half, moved: [right, up] = [0, 0] }: Words) {
  const labels = Object.values(partsOf(object)).filter((part) => LABEL.test(part.material.name));
  const unit = UNIT / leather.getWorldScale(new Vector3()).x;
  const [across, down] = areaOf(partsOf(object).card_f7efdd.geometry, face).middle;
  const area: Area = { middle: [across + right * unit, down - up * unit], half: [half[0] * unit, half[1] * unit] };

  // The leather has a hole where the label was, so a patch carries on its slope and its grain
  const surface = surfaceOf(leather.geometry, face, area);
  leather.geometry = withoutRidges(leather.geometry, surface, face, area, RIDGE * unit);
  const geometry = layOver(surface, [cornersOf(area)], face, LIFT * unit);
  geometry.setAttribute('press', new Float32BufferAttribute([0, 1, 0, 0, 1, 0, 1, 1], 2));

  const patch = new Mesh(geometry, pressed(leather.material, lettering(text, half), half));
  patch.receiveShadow = true;
  leather.parent!.add(patch);
  for (const label of labels) label.removeFromParent();
  return patch.material;
}

/** Takes out the outlines of the label and its letters, which the model's leather has too. They would show through the patch. */
function withoutRidges(geometry: BufferGeometry, surface: Surface, face: Face, area: Area, height: number) {
  const { position } = geometry.attributes;
  const isRidge = (i: number) => {
    const [across, down, out] = placeOn(face, new Vector3().fromBufferAttribute(position, i));
    return isWithin(area, across, down) && out - surface(across, down).at.dot(face.out) > height;
  };
  const index = geometry.index!;
  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (!corners.some(isRidge)) kept.push(...corners);
  }
  return geometry.clone().setIndex(kept);
}

/** The lettering as a mask: white where the leather is pressed in. */
function lettering(text: string, half: [number, number]) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(2 * half[0] * DETAIL);
  canvas.height = Math.round(2 * half[1] * DETAIL);
  const pen = canvas.getContext('2d')!;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  setType(pen, SIZE * DETAIL);
  pen.textAlign = 'center';
  pen.fillStyle = '#fff';
  pen.fillText(text, canvas.width / 2, (canvas.height + CAPITALS * SIZE * DETAIL) / 2);
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

/** Leather with foil pressed into it. The shading follows the card holder's metal.ts. */
function pressed(leather: MeshStandardMaterial, letters: CanvasTexture, half: [number, number]) {
  const material = leather.clone();
  const base = material.color.clone();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.letters = { value: letters };
    // Not written into the shader, as three.js would take the tag's and the pouch's for the same one
    shader.uniforms.across = { value: new Vector2(2 * half[0], 2 * half[1]) };
    // Relative to the leather's own colour, so that it brightens along with it
    const { r, g, b } = new Color(FOIL);
    shader.uniforms.foil = { value: new Color(r / base.r, g / base.g, b / base.b) };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        attribute vec2 press;
        varying vec2 vPress;
        varying vec3 vRight;
        varying vec3 vUp;`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vPress = press;
        vRight = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));
        vUp = normalize(normalMatrix * cross(normal, vec3(1.0, 0.0, 0.0)));`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform sampler2D letters;
        uniform vec3 foil;
        uniform vec2 across;
        varying vec2 vPress;
        varying vec3 vRight;
        varying vec3 vUp;
        // Offsets are in the tag's own unit
        float cutAt(vec2 offset) {
          return texture2D(letters, vPress + offset / across).r;
        }`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        float cut = cutAt(vec2(0.0));
        // The light comes from the upper left, so that lip shades the cut, and the opposite one catches it
        float lit = cutAt(vec2(-0.008, 0.01));
        float shade = cut * (1.0 - lit);
        float glint = (1.0 - cut) * lit;
        diffuseColor.rgb = mix(diffuseColor.rgb, foil * diffuse * (1.0 - 0.7 * shade), cut);
        diffuseColor.rgb = mix(diffuseColor.rgb, sqrt(diffuseColor.rgb), 0.35 * glint);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.5, cut);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        // The walls of the lettering
        const float e = 0.005;
        vec2 lean = 0.75 * vec2(cutAt(vec2(e, 0.0)) - cutAt(vec2(-e, 0.0)), cutAt(vec2(0.0, e)) - cutAt(vec2(0.0, -e)));
        normal = normalize(normal + vRight * lean.x + vUp * lean.y);`,
      );
  };
  return material;
}
