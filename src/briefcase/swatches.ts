import {
  CanvasTexture,
  ExtrudeGeometry,
  Float32BufferAttribute,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  Shape,
  Vector3,
} from 'three';
import type { Object3D } from 'three';
import data from './animations.json';
import { CAPITALS, setType } from './letters';
import { skills } from './pages';

/** The swatches from front to back: the category in content.ts, a name short enough for its tip, its colour, and its part in the model. */
export const STRIPS = [
  { label: 'Languages and Frameworks', short: 'Languages', color: '#d9a53a', node: 'design' },
  { label: 'Design', short: 'Design', color: '#6fa368', node: 'frontend' },
  { label: 'AI Tools', short: 'AI Tools', color: '#dd6f2c', node: 'ai' },
  { label: 'Soft Skills', short: 'Soft Skills', color: '#8fb3c4', node: 'backend' },
].map((strip) => ({ ...strip, items: skills.categories.find((c) => c.label === strip.label)!.items }));

// ─── How they move ─────────────────────────────────────────────

/*
 * Angles are clockwise from straight up, in radians. The rivet goes through a corner, so a swatch's weight is
 * off to its right: left alone it hangs with its tip a little right of straight down, and falls to the right.
 */
const HANG = MathUtils.degToRad(158);
/** How far apart they hang. The rivet pinches them, or they would all hang in line. */
const SPACING = MathUtils.degToRad(26);
/** How far one swings out for the pointer. */
const NUDGE = MathUtils.degToRad(7);

/** Gravity's pull and the rivet's friction. */
const PULL = 46;
const FRICTION = 4.6;
/** The flick of the wrist that sends one up: quick, and a touch past the top before it settles. */
const FLICK = { stiffness: 58, damping: 10.6 };
/** Gathering them up to go back in the pocket, without overshooting. */
const GATHER = { stiffness: 190, damping: 27.6 };
/** The push that tips the old one off the top, in radians a second. */
const PUSH = 1.7;
/** How long after the one before each swatch is let go, when they first drop. In seconds. */
const STAGGER = 0.07;
const STEP = 1 / 240;

interface Blade {
  pivot: Object3D;
  angle: number;
  speed: number;
  /** The angle that it is on its way to, counting whole turns. */
  goal: number;
  /** Seconds until it is let go. */
  held: number;
  way: 'gathered' | 'up' | 'hanging';
  /** Its writing for when it stands up, and its name the other way up for when it hangs. */
  upright: MeshStandardMaterial[];
  hanging: MeshStandardMaterial[];
}

/** The model's last swatch, which there is no category for. */
const SPARE = 'skills_research_pivot';

/** The fan of swatches: one stands straight up from the rivet, and the rest dangle below it. */
export class Swatches {
  /** The cover, and then the swatches behind it. */
  private blades: Blade[];
  /** The swatch at the top, or null while they are gathered. */
  private top: number | null = null;
  private nudged: number | null = null;

  constructor(scene: Object3D) {
    scene.getObjectByName(SPARE)!.removeFromParent();
    const cover = makeBlade(scene.getObjectByName('skills_cover_pivot')!);
    shortenCover(scene.getObjectByName('fan_cover')!);
    cover.hanging = turnCoverLabel(cover.pivot);
    this.blades = [
      cover,
      ...STRIPS.map((strip, i) => {
        const blade = makeBlade(scene.getObjectByName(`skills_${strip.node}_pivot`)!);
        const anchor = scene.getObjectByName(`skills_${strip.node}_anchor`)!;
        addSwatch(anchor, scene.getObjectByName(`fan_${strip.node}`) as Mesh, drawBands(i));
        blade.upright = [addWriting(anchor, drawWriting(i))];
        blade.hanging = [addWriting(anchor, drawTip(i))];
        return blade;
      }),
    ];
    this.place();
  }

  /** Stands a swatch up and lets the others hang, or with null gathers them all. */
  show(top: number | null) {
    if (top === this.top) return;
    const before = this.top;
    this.top = top;
    if (top === null) {
      this.nudged = null;
      for (const blade of this.blades) {
        blade.angle = MathUtils.euclideanModulo(blade.angle + Math.PI / 2, 2 * Math.PI) - Math.PI / 2;
        Object.assign(blade, { way: 'gathered', goal: 0, held: 0 });
      }
      return;
    }

    const riser = this.blades[top + 1];
    // Up by the shorter side, which pushes the old one off the other
    const from = Math.atan2(Math.sin(riser.angle), Math.cos(riser.angle));
    const turning = from > 0 ? -1 : 1;
    const hanging = this.blades.filter((blade) => blade !== riser);
    hanging.forEach((blade, i) => {
      const place = HANG + (i - (hanging.length - 1) / 2) * SPACING;
      const wasUp = before !== null && blade === this.blades[before + 1];
      let left = MathUtils.euclideanModulo(place - blade.angle, 2 * Math.PI);
      if (wasUp ? turning < 0 : blade.way === 'hanging' && left > Math.PI) left -= 2 * Math.PI;
      if (wasUp) blade.speed = turning * PUSH;
      // The first drop goes from the front one to the back
      blade.held = before === null ? i * STAGGER : 0;
      blade.goal = blade.angle + left;
      blade.way = 'hanging';
    });
    riser.goal = riser.angle - from;
    riser.way = 'up';
    riser.held = 0;
  }

  /** Swings a hanging swatch out a little for the pointer, or none. */
  nudge(which: number | null) {
    this.nudged = which === this.top ? null : which;
  }

  /** Moves them on by some seconds, or with null straight to where they are going. Says if any still moves. */
  move(seconds: number | null) {
    let moving = false;
    this.blades.forEach((blade, i) => {
      const goal = blade.goal + (blade.way === 'hanging' && this.nudged === i - 1 ? NUDGE : 0);
      if (seconds === null) {
        Object.assign(blade, { angle: goal, speed: 0, held: 0 });
        return;
      }
      for (let left = seconds; left > 0; left -= STEP) {
        const dt = Math.min(STEP, left);
        if (blade.held > 0) {
          blade.held -= dt;
          continue;
        }
        blade.speed += push(blade, goal) * dt;
        blade.angle += blade.speed * dt;
      }
      if (blade.held <= 0 && Math.abs(blade.angle - goal) < 0.0006 && Math.abs(blade.speed) < 0.004) {
        blade.angle = goal;
        blade.speed = 0;
      } else moving = true;
    });
    this.place();
    return moving;
  }

  private place() {
    for (const { pivot, angle, upright, hanging } of this.blades) {
      pivot.quaternion.setFromAxisAngle(UP, angle);
      const standing = MathUtils.smoothstep(Math.cos(angle), -0.15, 0.55);
      fade(upright, standing);
      fade(hanging, 1 - standing);
    }
  }
}

const UP = new Vector3(0, 1, 0);

function push({ way, angle, speed }: Blade, goal: number) {
  const off = angle - goal;
  if (way === 'up') return -FLICK.stiffness * off - FLICK.damping * speed;
  if (way === 'gathered') return -GATHER.stiffness * off - GATHER.damping * speed;
  // A pendulum. Near the top gravity hardly turns it, so the least it feels there keeps it from balancing.
  const lean = Math.abs(off) > Math.PI / 2 ? Math.max(Math.sin(Math.min(Math.abs(off), Math.PI)), 0.12) : Math.sin(Math.abs(off));
  return -Math.sign(off) * PULL * lean - FRICTION * speed;
}

function fade(materials: MeshStandardMaterial[], opacity: number) {
  for (const material of materials) {
    material.opacity = opacity;
    material.visible = opacity > 0.01;
  }
}

const makeBlade = (pivot: Object3D): Blade => ({
  pivot,
  angle: 0,
  speed: 0,
  goal: 0,
  held: 0,
  way: 'gathered',
  upright: [],
  hanging: [],
});

/** Which swatch a mesh is part of: its place in STRIPS, -1 for the cover, or null for neither. */
export function swatchOf(object: Object3D | null): number | null {
  if (!object) return null;
  const name = object.name.match(/^skills_([a-z]+)_pivot$/)?.[1];
  if (!name) return swatchOf(object.parent);
  return STRIPS.findIndex((strip) => strip.node === name);
}

/** Brings the tip of the cover down to the swatches'. Its corners and its label keep their shape. */
function shortenCover(cover: Object3D) {
  cover.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const from = o.geometry.attributes.position;
    const points = Array.from({ length: from.count }, (_, i) => {
      const z = from.getZ(i);
      return [from.getX(i), from.getY(i), z > 0 ? z - SHORTER / cover.scale.z : z];
    }).flat();
    o.geometry = o.geometry.clone().setAttribute('position', new Float32BufferAttribute(points, 3));
    o.geometry.computeBoundingBox();
    o.geometry.computeBoundingSphere();
  });
}

/** Copies the cover's label upside down, so that it can still be read while the cover hangs. */
function turnCoverLabel(pivot: Object3D) {
  const parts: Mesh[] = [];
  pivot.traverse((o) => void (o instanceof Mesh && /^card_(f7efdd|3b2115)$/.test(o.material.name) && parts.push(o)));
  const label = parts.find((mesh) => mesh.material instanceof MeshStandardMaterial && mesh.material.name === 'card_f7efdd')!;
  label.geometry.computeBoundingBox();
  const middle = label.geometry.boundingBox!.getCenter(new Vector3());
  return parts.map((mesh) => {
    const lettering = mesh !== label;
    const from = mesh.geometry.attributes.position;
    const lifted = lettering ? 0.004 : 0.002; // in the mesh's own scale, about a tenth of a millimetre
    const points = Array.from({ length: from.count }, (_, i) => [
      2 * middle.x - from.getX(i),
      from.getY(i) - lifted,
      2 * middle.z - from.getZ(i),
    ]).flat();
    const material = (mesh.material as MeshStandardMaterial).clone();
    material.transparent = true;
    const turned = new Mesh(mesh.geometry.clone().setAttribute('position', new Float32BufferAttribute(points, 3)), material);
    turned.renderOrder = lettering ? 2 : 1;
    turned.receiveShadow = true;
    mesh.add(turned);
    return material;
  });
}

// ─── What is printed on them ───────────────────────────────────

/**
 * How much shorter the swatches and their cover are than in the model, in metres. There, they reach over the leather
 * above their pocket. This keeps them off it even while they are lifted for a pointer.
 */
const SHORTER = 0.013;
const WIDTH = data.skills.size_m[0];
const HEIGHT = data.skills.size_m[1] - SHORTER;
/** Pixels to the metre, on the swatches' prints. */
const SHARP = 1024 / WIDTH;
const SIZE = { width: 1024, height: Math.round(HEIGHT * SHARP) };
/** A swatch's thickness and the radius of its corners, in metres. */
const THICK = 0.00085;
const ROUND = 0.004;
const mm = (length: number) => (length / 1000) * SHARP;
/** The plain colour at a swatch's tip, with its name, and at its foot, where the rivet goes. */
const TIP = mm(24);
const FOOT = mm(12.5);
const MARGIN = mm(4.5);
const INK = '#2c211a';
const PAPER = '#fbf5e6';

function bandsOf(i: number) {
  const { color, items } = STRIPS[i];
  const height = (SIZE.height - TIP - FOOT) / items.length;
  return items.map((item, n) => ({ item, y: TIP + n * height, height, color: shade(color, n, items.length) }));
}

/** Each skill gets its own shade of the swatch's colour, from deep to pale. */
function shade(hex: string, i: number, count: number): Rgb {
  const k = -0.24 + (0.86 * i) / (count - 1);
  return channelsOf(hex).map((v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)) as Rgb;
}

type Rgb = [number, number, number];
const channelsOf = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as Rgb;

/** Dark ink, or white where that stands out more. */
function inkOn(color: Rgb) {
  const [r, g, b] = color.map((v) => (v / 255) ** 2.2);
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (light + 0.05) > (light + 0.05) / 0.066 ? '#fff' : INK;
}

function drawBands(i: number) {
  return (pen: CanvasRenderingContext2D) => {
    pen.fillStyle = STRIPS[i].color;
    pen.fillRect(0, 0, SIZE.width, SIZE.height);
    const gap = mm(0.45);
    for (const { y, height, color } of bandsOf(i)) {
      pen.fillStyle = PAPER;
      pen.fillRect(0, y, SIZE.width, height);
      pen.fillStyle = `rgb(${color.join(', ')})`;
      pen.fillRect(0, y + gap, SIZE.width, height);
    }
    pen.fillStyle = PAPER;
    pen.fillRect(0, SIZE.height - FOOT, SIZE.width, gap);
    pen.fillStyle = STRIPS[i].color;
    pen.fillRect(0, SIZE.height - FOOT + gap, SIZE.width, FOOT);
  };
}

/** Font sizes, in millimetres: a swatch's name, and its skills. */
const NAME = 5.4;
const SKILL = 3.8;
/** How far below its middle a line of text's baseline is. */
const drop = (size: number) => mm(size * CAPITALS) / 2;

/** A swatch's full name and its skills, to read while it stands up. */
function drawWriting(i: number) {
  return (pen: CanvasRenderingContext2D) => {
    const { label, color } = STRIPS[i];
    pen.textBaseline = 'alphabetic';
    pen.fillStyle = inkOn(channelsOf(color));
    setType(pen, mm(NAME));
    const lines = [''];
    for (const word of label.split(' ')) {
      const longer = `${lines.at(-1)} ${word}`.trim();
      if (pen.measureText(longer).width <= SIZE.width - 2 * MARGIN) lines[lines.length - 1] = longer;
      else lines.push(word);
    }
    const leading = mm(NAME * 1.2);
    const first = TIP / 2 + drop(NAME) - ((lines.length - 1) * leading) / 2;
    lines.forEach((line, n) => pen.fillText(line, MARGIN, first + n * leading));
    for (const { item, y, height, color } of bandsOf(i)) {
      pen.fillStyle = inkOn(color);
      let size = SKILL;
      setType(pen, mm(size), 400);
      const wide = pen.measureText(item).width / (SIZE.width - 2 * MARGIN);
      if (wide > 1) setType(pen, mm((size /= wide)), 400);
      pen.fillText(item, MARGIN, y + height / 2 + drop(size));
    }
  };
}

/** Its short name, the other way up, to read while it hangs. */
function drawTip(i: number) {
  return (pen: CanvasRenderingContext2D) => {
    const { short, color } = STRIPS[i];
    // Towards the side and the end that the swatch in front leaves clear
    pen.translate(SIZE.width / 2 + mm(7), TIP / 2 - mm(4));
    pen.rotate(Math.PI);
    pen.textAlign = 'center';
    pen.textBaseline = 'alphabetic';
    pen.fillStyle = inkOn(channelsOf(color));
    setType(pen, mm(NAME));
    pen.fillText(short, 0, drop(NAME));
  };
}

type Drawing = (pen: CanvasRenderingContext2D) => void;

function print(draw: Drawing) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, SIZE);
  const pen = canvas.getContext('2d')!;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  draw(pen);
  return texture;
}

/**
 * A blank swatch with the bands printed on it, in place of the model's, which has its placeholder's name cut
 * through it. Its face is at the anchor.
 */
function addSwatch(anchor: Object3D, model: Mesh, draw: Drawing) {
  const [x, y] = [WIDTH / 2, HEIGHT / 2];
  const outline = new Shape();
  outline.moveTo(-x + ROUND, -y);
  outline.lineTo(x - ROUND, -y).absarc(x - ROUND, -y + ROUND, ROUND, -Math.PI / 2, 0, false);
  outline.lineTo(x, y - ROUND).absarc(x - ROUND, y - ROUND, ROUND, 0, Math.PI / 2, false);
  outline.lineTo(-x + ROUND, y).absarc(-x + ROUND, y - ROUND, ROUND, Math.PI / 2, Math.PI, false);
  outline.lineTo(-x, -y + ROUND).absarc(-x + ROUND, -y + ROUND, ROUND, Math.PI, 1.5 * Math.PI, false);
  const geometry = new ExtrudeGeometry(outline, { depth: THICK, bevelEnabled: false, curveSegments: 8 });
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / WIDTH + 0.5, position.getY(i) / HEIGHT + 0.5);
  const swatch = new Mesh(geometry, new MeshStandardMaterial({ map: print(draw), roughness: 0.88 }));
  // Shorter at the tip only, as the rivet goes through the foot
  swatch.position.set(0, -SHORTER / 2, -THICK);
  swatch.castShadow = swatch.receiveShadow = true;
  model.visible = false;
  anchor.add(swatch);
}

/** Lays writing just over a swatch's face. */
function addWriting(anchor: Object3D, draw: Drawing) {
  const material = new MeshStandardMaterial({ map: print(draw), transparent: true, depthWrite: false, roughness: 0.88 });
  const sheet = new Mesh(new PlaneGeometry(WIDTH, HEIGHT), material);
  sheet.position.set(0, -SHORTER / 2, 0.00012);
  sheet.receiveShadow = true;
  sheet.renderOrder = 1;
  anchor.add(sheet);
  return material;
}
