import { CanvasTexture, Mesh, MeshStandardMaterial } from 'three';
import type { Object3D, Texture } from 'three';
import { setType } from './letters';
import { name } from './pages';
import { areaOf, cornersOf, layOver, surfaceOf } from './surface';
import type { Face } from './surface';

type Line = [x1: number, y1: number, x2: number, y2: number];

/** Kian's initials as drawn, from "Portfolio Folders.svg": the lines' ends, with y going down. */
const DRAWN: Line[] = [
  [66.1975, 2, 66.1975, 130.809],
  [2.69337, 2, 2, 130.809],
  [2.69338, 2, 129.716, 2],
  [4.79327, 66.8829, 66.1975, 2],
  [2.93587, 67.5478, 66.1975, 130.809],
];
const LEFT = 2;
const TOP = 2;
const WIDE = 129.716 - LEFT;

/** The lines, to fill a given width with strokes of a given weight. */
function linesFor(left: number, top: number, width: number, weight: number) {
  const scale = (width - weight) / WIDE;
  const x = (at: number) => left + weight / 2 + (at - LEFT) * scale;
  const y = (at: number) => top + weight / 2 + (at - TOP) * scale;
  return DRAWN.map(([x1, y1, x2, y2]): Line => [x(x1), y(y1), x(x2), y(y2)]);
}

/** A line's outline with round ends, counterclockwise on the screen. */
function strokeOf([x1, y1, x2, y2]: Line, weight: number): [number, number][] {
  const steps = 12;
  const along = Math.atan2(y2 - y1, x2 - x1);
  const end = (x: number, y: number, from: number) =>
    Array.from({ length: steps + 1 }, (_, i): [number, number] => {
      const angle = from - (i / steps) * Math.PI;
      return [x + (weight / 2) * Math.cos(angle), y + (weight / 2) * Math.sin(angle)];
    });
  return [...end(x2, y2, along + Math.PI / 2), ...end(x1, y1, along - Math.PI / 2)];
}

/**
 * Replaces the model's gold initials, in the same place and at the same size. They were set into the leather, so
 * a patch fills the shape that they leave behind. The weight is a share of the width, and the lift is how far the
 * foil is above the leather, in the mesh's own units.
 */
export function inlayMonogram(foil: Mesh, leather: Mesh, face: Face, { weight, lift }: { weight: number; lift: number }) {
  const area = areaOf(foil.geometry, face);
  const around = { middle: area.middle, half: area.half.map((size) => size * 1.06) as [number, number] };
  const surface = surfaceOf(leather.geometry, face, around);
  const patch = new Mesh(layOver(surface, [cornersOf(around)], face, lift / 2), leather.material);
  patch.receiveShadow = true;
  leather.parent!.add(patch);

  const width = 2 * area.half[0];
  const [left, top] = [area.middle[0] - area.half[0], area.middle[1] - area.half[1]];
  // A face that slopes is longer than it looks from straight above
  const slope = surface(...area.middle).normal.dot(face.out);
  const strokes = linesFor(0, 0, width, weight * width).map((line) =>
    strokeOf(line, weight * width).map(([x, y]): [number, number] => [left + x, top + y * slope]),
  );
  foil.geometry = layOver(surface, strokes, face, lift);
}

/** Where the initials are on the business card's print, in pixels, and its colours. */
const PRINTED = { left: 790, top: 429, width: 151, weight: 10, ink: '#292217', paper: '#f7f1e3' };

/** The business card's lines, by where their baselines are, in pixels. CardLinks.tsx lays the links over the last three. */
const LINES = [
  { text: name, y: 171, size: 90, weight: 600 },
  { text: 'Design Engineer', y: 252, size: 48, weight: 400 },
  { text: 'LinkedIn', y: 447, size: 40, weight: 600 },
  { text: 'Email', y: 513, size: 40, weight: 600 },
  { text: 'GitHub', y: 578, size: 40, weight: 600 },
] as const;
const MARGIN = { text: 90, paper: 40 };

/** Prints the business card again, over the model's texture, which has another typeface and other initials. */
export function printCard(card: Object3D) {
  card.traverse((o) => {
    if (!(o instanceof Mesh) || o.material.name !== 'business_card_front') return;
    const material = (o.material as MeshStandardMaterial).clone();
    const given = material.map as Texture<HTMLImageElement>;
    const canvas = document.createElement('canvas');
    canvas.width = given.image.width;
    canvas.height = given.image.height;
    const pen = canvas.getContext('2d')!;
    pen.drawImage(given.image, 0, 0);
    const { left, top, width, weight, ink, paper } = PRINTED;
    pen.fillStyle = paper;
    pen.fillRect(MARGIN.paper, MARGIN.paper, canvas.width - 2 * MARGIN.paper, canvas.height - 2 * MARGIN.paper);
    pen.fillStyle = ink;
    for (const { text, y, size, weight } of LINES) {
      setType(pen, size, weight);
      pen.fillText(text, MARGIN.text, y);
    }
    pen.strokeStyle = ink;
    pen.lineWidth = weight;
    pen.lineCap = 'round';
    pen.beginPath();
    for (const [x1, y1, x2, y2] of linesFor(left, top, width, weight)) {
      pen.moveTo(x1, y1);
      pen.lineTo(x2, y2);
    }
    pen.stroke();
    const print = new CanvasTexture(canvas);
    print.flipY = given.flipY;
    print.colorSpace = given.colorSpace;
    print.anisotropy = given.anisotropy;
    material.map = print;
    o.material = material;
  });
}
