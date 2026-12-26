import {
  BackSide,
  BoxGeometry,
  CanvasTexture,
  Color,
  DataTexture,
  ExtrudeGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PMREMGenerator,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  Shape,
  Vector2,
} from 'three';
import type { BufferGeometry, Object3D, WebGLRenderer } from 'three';
import type { Section } from '../briefcase/pages';
import data from './card-animations.json';

interface Metal {
  colour: string;
  /** The engraved lettering: darker than a pale metal, and bare bright metal under a dark one. */
  etch: string;
  roughness: number;
  /** How brightly it reflects the studio. */
  shine: number;
  /** Brushed has fine lines across the card, and satin an even, blasted grain. */
  finish: 'brushed' | 'satin';
}

export const METALS: Record<Section, Metal> = {
  // Gold
  about: { colour: '#d3b176', etch: '#241604', roughness: 0.3, shine: 1, finish: 'brushed' },
  // Platinum
  experience: { colour: '#b9c6c9', etch: '#141d22', roughness: 0.36, shine: 0.95, finish: 'satin' },
  // Black
  education: { colour: '#37383d', etch: '#e4e2dc', roughness: 0.34, shine: 1.2, finish: 'satin' },
  // Navy blue
  projects: { colour: '#22344f', etch: '#e3e9f0', roughness: 0.34, shine: 1.2, finish: 'satin' },
  // Copper
  skills: { colour: '#ad735c', etch: '#1f0a04', roughness: 0.3, shine: 1, finish: 'brushed' },
  // Silver
  certifications: { colour: '#dedfe0', etch: '#1b1c1f', roughness: 0.28, shine: 1, finish: 'brushed' },
};

/*
 * The card meshes have no texture coordinates, so everything is placed by position on the card, in the
 * mesh's own units: half a card's height is 1, and x runs to the right as the viewer sees it.
 */
const LEAN = Math.asin(data.joints['about_move.x'].axis[2]);
const HALF_WIDTH = data.card.size_m[0] / data.card.size_m[1];
/** The band across the card that holds the lettering. */
const BAND = { bottom: 0.75, top: 0.97 };
/** The space beside the lettering and above its capitals, the same both ways so that it sits in the corner. */
const INSET = 0.1;
/** The height of the capitals, and of the baseline above the bottom of the model's label. */
const CAPITALS = 0.088;
const BASELINE = 0.046;
/** The lettering's texture, in pixels to the unit. */
const DETAIL = 1160;

/** A solid card. The model's own has a hole in it, behind where its label was. */
function blank(side: number) {
  const unit = data.card.size_m[1] / 2;
  const bevel = 0.0001 / unit;
  const [w, h] = [HALF_WIDTH - bevel, 1 - bevel];
  const r = data.card.cornerRadius_m / unit;
  const depth = data.card.thickness_m / unit - 2 * bevel;
  const shape = new Shape()
    .absarc(w - r, h - r, r, 0, Math.PI / 2)
    .absarc(r - w, h - r, r, Math.PI / 2, Math.PI)
    .absarc(r - w, r - h, r, Math.PI, 1.5 * Math.PI)
    .absarc(w - r, r - h, r, 1.5 * Math.PI, 2 * Math.PI);
  const geometry = new ExtrudeGeometry(shape, {
    depth,
    curveSegments: 12,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
  });
  // It leans back with its pocket
  return geometry.translate(0, 0, -depth / 2).rotateX(side * LEAN);
}

/** The model's own lettering, flattened into a mask to engrave: white where the metal is cut away. */
function lettering(text: BufferGeometry, label: BufferGeometry, side: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(2 * HALF_WIDTH * DETAIL);
  canvas.height = Math.round((BAND.top - BAND.bottom) * DETAIL);
  const context = canvas.getContext('2d')!;
  context.fillRect(0, 0, canvas.width, canvas.height);

  text.computeBoundingBox();
  label.computeBoundingBox();
  const ends = [text.boundingBox!.min.x * side, text.boundingBox!.max.x * side];
  // Without a label around it, the lettering lines up with the edge that its label was nearer to
  const onLeft = (label.boundingBox!.min.x + label.boundingBox!.max.x) * side < 0;
  const shift = onLeft ? INSET - HALF_WIDTH - Math.min(...ends) : HALF_WIDTH - INSET - Math.max(...ends);

  const lift = 1 - INSET - CAPITALS - (label.boundingBox!.min.y + BASELINE);

  const { position } = text.attributes;
  const index = text.index!;
  const x = (i: number) => (position.getX(i) * side + shift + HALF_WIDTH) * DETAIL;
  const y = (i: number) => (BAND.top - position.getY(i) - lift) * DETAIL;
  // One path, so that no seams show between the triangles
  context.beginPath();
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    // Only those that face the viewer. The others would cancel them out.
    if ((x(b) - x(a)) * (y(c) - y(a)) - (x(c) - x(a)) * (y(b) - y(a)) >= 0) continue;
    context.moveTo(x(a), y(a));
    context.lineTo(x(b), y(b));
    context.lineTo(x(c), y(c));
    context.closePath();
  }
  context.fillStyle = '#fff';
  context.fill();

  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

/** A tile of both finishes: brushed lines in red, and satin grain in green. */
function grain() {
  const size = 512;
  const knots = 8;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const line = Math.random();
    const along = Array.from({ length: knots }, Math.random);
    for (let x = 0; x < size; x++) {
      const at = (x / size) * knots;
      const knot = Math.floor(at);
      const drift = along[knot] + (along[(knot + 1) % knots] - along[knot]) * (at - knot);
      const i = (y * size + x) * 4;
      pixels[i] = 255 * (0.45 * line + 0.45 * drift + 0.1 * Math.random());
      pixels[i + 1] = 255 * Math.random();
      pixels[i + 3] = 255;
    }
  }
  const texture = new DataTexture(pixels, size, size);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

const VERTEX = /* glsl */ `
  uniform float side;
  varying vec2 vCard;
  varying vec3 vRight;
  varying vec3 vUp;
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D letters;
  uniform sampler2D grain;
  uniform vec2 grainKind;
  uniform vec3 etch;
  varying vec2 vCard;
  varying vec3 vRight;
  varying vec3 vUp;

  float cutAt(vec2 card) {
    vec2 at = vec2(card.x / ${(2 * HALF_WIDTH).toFixed(5)} + 0.5, (card.y - ${BAND.bottom.toFixed(3)}) / ${(BAND.top - BAND.bottom).toFixed(3)});
    return texture2D(letters, at).r;
  }
  float grainAt(vec2 card) {
    return dot(texture2D(grain, card * 0.85).rg, grainKind);
  }
`;

function metalMaterial(metal: Metal, letters: CanvasTexture, tile: DataTexture, side: number) {
  const material = new MeshStandardMaterial({
    color: metal.colour,
    metalness: 1,
    roughness: metal.roughness,
    envMapIntensity: metal.shine,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      side: { value: side },
      letters: { value: letters },
      grain: { value: tile },
      grainKind: { value: metal.finish === 'brushed' ? new Vector2(1, 0) : new Vector2(0, 1) },
      etch: { value: new Color(metal.etch) },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX}`)
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vCard = vec2(position.x * side, position.y);
        vRight = normalize(normalMatrix * vec3(side, 0.0, 0.0));
        vUp = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT}`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        float cut = cutAt(vCard);
        float speck = grainAt(vCard) - 0.5;
        // The light comes from the upper left, so that lip shades the cut, and the opposite one catches it
        float lit = cutAt(vCard + vec2(-0.0028, 0.0036));
        float shade = cut * (1.0 - lit);
        float glint = (1.0 - cut) * lit;
        diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 + 0.16 * speck), etch * (1.0 - 0.6 * shade), cut);
        diffuseColor.rgb = mix(diffuseColor.rgb, sqrt(diffuseColor.rgb), 0.6 * glint);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor + 0.16 * speck, 0.6, cut);`,
      )
      // The cut is mostly matt, so that it reads the same whatever the metal around it reflects
      .replace(
        '#include <metalnessmap_fragment>',
        /* glsl */ `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.25, cut);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        // A flat card would reflect a single spot. As if slightly bowed, it catches a slanting sweep of light.
        vec2 lean = vec2(0.3 * vCard.x + 0.22 * (vCard.y - 0.8), 0.16 * vCard.y);
        // The walls of the lettering, and the grain
        const float e = 0.0018;
        lean += 0.75 * vec2(cutAt(vCard + vec2(e, 0.0)) - cutAt(vCard - vec2(e, 0.0)),
                            cutAt(vCard + vec2(0.0, e)) - cutAt(vCard - vec2(0.0, e)));
        lean -= 0.035 * (1.0 - cut) * vec2(grainAt(vCard + vec2(e, 0.0)) - speck - 0.5,
                                           grainAt(vCard + vec2(0.0, e)) - speck - 0.5);
        normal = normalize(normal + vRight * lean.x + vUp * lean.y);`,
      );
  };
  return material;
}

/** Turns the model's paper cards into engraved metal ones, and returns what they are made of. */
export function plate(cards: { section: Section; node: Object3D }[]) {
  const tile = grain();
  const [front, back] = [blank(1), blank(-1)];
  const made: { dispose: () => void }[] = [tile, front, back];
  const materials = cards.map(({ section, node }) => {
    const parts: Record<string, Mesh> = {};
    node.traverse((o) => {
      if (o instanceof Mesh) parts[(o.material as MeshStandardMaterial).name] = o;
    });
    const { label_paper: label, label_text: text, [`card_${section}`]: body } = parts;
    const side = data.sides.back.includes(section) ? -1 : 1;
    const letters = lettering(text.geometry, label.geometry, side);
    made.push(letters);
    label.removeFromParent();
    text.removeFromParent();
    body.geometry = side === 1 ? front : back;
    return (body.material = metalMaterial(METALS[section], letters, tile, side));
  });
  return { materials, dispose: () => [...made, ...materials].forEach((thing) => thing.dispose()) };
}

/** What the metal reflects: a dim room with long softboxes, for bright bands with dark between them. */
export function studio(gl: WebGLRenderer) {
  const scene = new Scene();
  const box = new BoxGeometry(20, 20, 20);
  const plane = new PlaneGeometry();
  const paint = (brightness: number, tint = '#ffffff') =>
    new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(brightness) });
  const walls = paint(0.3, '#fff6ea');
  walls.side = BackSide;
  scene.add(new Mesh(box, walls));
  const light = (x: number, y: number, z: number, wide: number, tall: number, tilt: number, bright: number) => {
    const panel = new Mesh(plane, paint(bright));
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    panel.rotateZ(tilt);
    panel.scale.set(wide, tall, 1);
    scene.add(panel);
  };
  // Behind the viewer, which is what a card facing them shows, and then round the sides for when it turns
  light(-1.4, 1, 8, 1.7, 14, -0.45, 2.6);
  light(3.4, 0, 8, 0.6, 14, -0.45, 1.6);
  light(-8, 1, 4, 2, 12, -0.3, 2.4);
  light(8, 1, 3, 2.4, 12, -0.3, 2.2);
  light(0, 9, 2, 12, 4, 0, 2);

  const generator = new PMREMGenerator(gl);
  const target = generator.fromScene(scene, 0.03);
  generator.dispose();
  scene.traverse((o) => o instanceof Mesh && (o.material as MeshBasicMaterial).dispose());
  box.dispose();
  plane.dispose();
  return target;
}
