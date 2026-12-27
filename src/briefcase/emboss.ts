import { CanvasTexture, Color, Float32BufferAttribute, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { fillLetters } from './letters';
import { inlayMonogram } from './monogram';
import { areaOf, cornersOf, isWithin, layOver, surfaceOf } from './surface';
import type { Area, Face, Surface } from './surface';

/** The tag lies flat in the model. */
const FACE: Face = { across: new Vector3(1, 0, 0), down: new Vector3(0, 0, 1), out: new Vector3(0, 1, 0) };
/** The gold of the monogram above the lettering. */
const FOIL = '#e6bb66';
/** How much larger the lettering is than in the model, now that no label has to fit around it. */
const LARGER = 1.2;
/** The lettering's texture, in pixels to the mesh's own unit. */
const DETAIL = 900;
/** The leather that is patched, around the middle of the label: half its width and height, in the mesh's own units. */
const PATCH = { x: 0.78, z: 0.19 };
/** Just enough above the leather around it to be drawn over it, in the same units. */
const LIFT = 0.0015;
/** What stands further out of the leather than this, where the label was, is left over from it. In the same units. */
const RIDGE = 0.005;

/**
 * Presses the luggage tag's lettering into its leather in gold, under the initials, like the engraving on the card holder's cards,
 * in place of the paper label in the model. Returns the new leather's material.
 */
export function embossTag(flap: Object3D) {
  const parts: Record<string, Mesh<BufferGeometry, MeshStandardMaterial>> = {};
  flap.traverse((o) => void (o instanceof Mesh && (parts[o.material.name] = o)));
  const { leather_6e3a1c: leather, card_f7efdd: label, card_3b2115: text, foil_d9ae55: foil } = parts;
  const area: Area = { middle: areaOf(label.geometry, FACE).middle, half: [PATCH.x, PATCH.z] };

  // The leather has a hole where the label was, so a patch carries on its slope and its grain
  const surface = surfaceOf(leather.geometry, FACE, area);
  leather.geometry = withoutRidges(leather.geometry, surface, area);
  const geometry = layOver(surface, [cornersOf(area)], FACE, LIFT);
  geometry.setAttribute('press', new Float32BufferAttribute([0, 1, 0, 0, 1, 0, 1, 1], 2));

  const patch = new Mesh(geometry, pressed(leather.material, lettering(text.geometry)));
  patch.receiveShadow = true;
  leather.parent!.add(patch);
  inlayMonogram(foil, leather, FACE, { weight: 0.062, lift: 2 * LIFT });
  label.removeFromParent();
  text.removeFromParent();
  return patch.material;
}

/** Takes out the outlines of the label and its letters, which the model's leather has too. They would show through the patch. */
function withoutRidges(geometry: BufferGeometry, surface: Surface, area: Area) {
  const { position } = geometry.attributes;
  const isRidge = (i: number) => {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    return isWithin(area, x, z) && y - surface(x, z).at.y > RIDGE;
  };
  const index = geometry.index!;
  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (!corners.some(isRidge)) kept.push(...corners);
  }
  return geometry.clone().setIndex(kept);
}

/** The model's own lettering as a mask: white where the leather is pressed in. */
function lettering(text: BufferGeometry) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(2 * PATCH.x * DETAIL);
  canvas.height = Math.round(2 * PATCH.z * DETAIL);
  const pen = canvas.getContext('2d')!;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  text.computeBoundingBox();
  const middle = text.boundingBox!.getCenter(new Vector3());
  const { position } = text.attributes;
  fillLetters(
    pen,
    text,
    (i) => canvas.width / 2 + (position.getX(i) - middle.x) * LARGER * DETAIL,
    (i) => canvas.height / 2 + (position.getZ(i) - middle.z) * LARGER * DETAIL,
  );
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

/** Leather with foil pressed into it. The shading follows the card holder's metal.ts. */
function pressed(leather: MeshStandardMaterial, letters: CanvasTexture) {
  const material = leather.clone();
  const base = material.color.clone();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.letters = { value: letters };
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
        varying vec2 vPress;
        varying vec3 vRight;
        varying vec3 vUp;
        // Offsets are in the mesh's own units
        float cutAt(vec2 offset) {
          return texture2D(letters, vPress + offset / vec2(${(2 * PATCH.x).toFixed(3)}, ${(2 * PATCH.z).toFixed(3)})).r;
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
