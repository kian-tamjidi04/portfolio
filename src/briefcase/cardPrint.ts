import { CanvasTexture, Mesh, MeshStandardMaterial } from 'three';
import type { Object3D, Texture } from 'three';
import data from './animations.json';
import { CARD, COLOURS, CONTACT, FRAME, GUIDES, MONOGRAM, NAME, TITLES, WORD_SPACING, inkOf } from './cardDesign';
import { setType } from './letters';
import { linesFor } from './monogram';

/** The print's pixels to one of the design's. */
const DETAIL = 2;

/**
 * Prints the business card again, over the model's texture. It is the design at rest, which is what shows while the
 * card is in its pocket or on its way. ContactCard.tsx lays the live one over it.
 */
export function printCard(card: Object3D) {
  card.traverse((o) => {
    if (!(o instanceof Mesh) || o.material.name !== 'business_card_front') return;
    const material = (o.material as MeshStandardMaterial).clone();
    const given = material.map as Texture;
    // What it is printed on is a little larger than the card, and see-through around it
    o.geometry.computeBoundingBox();
    const { min, max } = o.geometry.boundingBox!;
    const [across, down] = data.card.size_m;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round((CARD.width * DETAIL * (max.x - min.x) * o.scale.x) / across);
    canvas.height = Math.round((CARD.height * DETAIL * (max.z - min.z) * o.scale.z) / down);
    const pen = canvas.getContext('2d')!;
    pen.translate((canvas.width - CARD.width * DETAIL) / 2, (canvas.height - CARD.height * DETAIL) / 2);
    pen.scale(DETAIL, DETAIL);
    draw(pen);
    const print = new CanvasTexture(canvas);
    print.flipY = given.flipY;
    print.colorSpace = given.colorSpace;
    print.anisotropy = 8;
    material.map = print;
    o.material = material;
  });
}

function draw(pen: CanvasRenderingContext2D) {
  const { width, height, radius } = CARD;
  pen.fillStyle = COLOURS.dark;
  pen.beginPath();
  pen.roundRect(0, 0, width, height, radius);
  pen.fill();
  pen.clip();

  /** Writes a line of text as the page does, and says where its ink is. */
  const write = (text: string, x: number, y: number, size: number, line: number) => {
    setType(pen, size);
    pen.wordSpacing = WORD_SPACING;
    const w = pen.measureText(text).width;
    const ink = inkOf(pen, text, size, { x, y, w, h: line });
    pen.fillText(text, x, ink.baseline);
    return { ...ink, w };
  };

  pen.fillStyle = COLOURS.light;
  write(NAME.text, NAME.left, NAME.top, NAME.size, NAME.line);
  CONTACT.links.forEach(({ text, nudge }, i) =>
    write(text, CONTACT.left + nudge, CONTACT.top + i * CONTACT.line, CONTACT.size, CONTACT.line),
  );
  const [chosen, other] = TITLES.text;
  const title = write(chosen, TITLES.left, TITLES.top, TITLES.size, TITLES.line);
  pen.globalAlpha = TITLES.faded;
  write(other, TITLES.left + title.w + TITLES.gap, TITLES.top, TITLES.size, TITLES.line);
  pen.globalAlpha = 1;

  const left = title.left - FRAME.title.across;
  const right = title.right + FRAME.title.across;
  const top = title.middle - title.capitals / 2 - FRAME.title.down;
  const bottom = title.middle + title.capitals / 2 + FRAME.title.down;

  pen.save();
  const gap = new Path2D();
  gap.rect(0, 0, width, height);
  gap.rect(left - FRAME.clear, top - FRAME.clear, right - left + 2 * FRAME.clear, bottom - top + 2 * FRAME.clear);
  pen.clip(gap, 'evenodd');
  pen.globalAlpha = GUIDES.opacity;
  pen.lineWidth = GUIDES.weight;
  for (const [guide, lies] of [[GUIDES.across, true], [GUIDES.outer, false], [GUIDES.middle, false]] as const) {
    const fade = pen.createLinearGradient(0, 0, lies ? guide.to : 0, lies ? 0 : guide.to);
    for (const [at, opacity] of guide.stops) {
      fade.addColorStop(at, COLOURS.blue + Math.round(opacity * 255).toString(16).padStart(2, '0'));
    }
    pen.strokeStyle = fade;
    for (const at of guide.at) {
      pen.beginPath();
      pen.moveTo(lies ? 0 : at, lies ? at : 0);
      pen.lineTo(lies ? guide.to : at, lies ? at : guide.to);
      pen.stroke();
    }
  }
  pen.restore();

  const weight = MONOGRAM.weight * MONOGRAM.width;
  pen.strokeStyle = COLOURS.light;
  pen.lineWidth = weight;
  pen.lineCap = 'round';
  pen.beginPath();
  for (const [x1, y1, x2, y2] of linesFor(MONOGRAM.left, MONOGRAM.top, MONOGRAM.width, weight)) {
    pen.moveTo(x1, y1);
    pen.lineTo(x2, y2);
  }
  pen.stroke();

  pen.strokeStyle = COLOURS.blue;
  pen.lineWidth = FRAME.weight;
  pen.strokeRect(left, top, right - left, bottom - top);
  const { size, weight: edge } = FRAME.handle;
  pen.fillStyle = COLOURS.dark;
  pen.lineWidth = edge;
  for (const x of [left, right]) {
    for (const y of [top, bottom]) {
      pen.fillRect(x - size / 2, y - size / 2, size, size);
      pen.strokeRect(x - size / 2, y - size / 2, size, size);
    }
  }
}
