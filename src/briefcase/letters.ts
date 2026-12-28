import { CanvasTexture, Mesh, MeshStandardMaterial, PlaneGeometry, Shape, ShapeGeometry } from 'three';
import type { BufferGeometry, Object3D } from 'three';

const typeface = (pixels: number, weight: 400 | 600) =>
  `${weight} ${pixels}px "Plus Jakarta Sans", system-ui, sans-serif`;

/** Sets a canvas to write in the site's typeface, spaced as in fonts.css. */
export function setType(pen: CanvasRenderingContext2D, pixels: number, weight: 400 | 600 = 600) {
  pen.font = typeface(pixels, weight);
  pen.wordSpacing = `${0.07 * pixels}px`;
}

/** The height of its capitals, as a share of the font size. */
export const CAPITALS = 0.745;

/**
 * Settles once the typeface can be drawn with. What is on a canvas doesn't change when a font arrives, so
 * anything with lettering waits for this. If the font fails to load, the lettering falls back like the page does.
 */
export const fontReady: Promise<unknown> =
  typeof document === 'undefined' ? Promise.resolve() : document.fonts.load(typeface(40, 600)).catch(() => {});

/** The paper labels in the model: their part, what they say, and the font size in the part's own units. */
const LABELS = [
  { part: 'experience', text: 'Experience', size: 0.058 },
  { part: 'education', text: 'Education', size: 0.058 },
  { part: 'projects', text: 'Projects', size: 0.058 },
  { part: 'certifications', text: 'Certifications', size: 0.058 },
  { part: 'fan_cover', text: 'Skills', size: 0.17 },
  { part: 'small_pockets', text: 'Contact Me', size: 0.052 },
];
const PAPER = 'card_f7efdd';
export const LETTERING = 'card_3b2115';
/** The stitches around the label on the card's pocket. */
const STITCHES = 'leather_b98a4e';
/**
 * How far the new paper is in front of the old letters, and the new letters in front of that, in the part's own
 * units. What is under a label has the outlines of its old letters too, standing out about as far as they did.
 */
const LIFT = { paper: 0.0014, letters: 0.0015 };
/** How wide a label's texture is, in pixels. */
const DETAIL = 1024;

/** Writes the model's labels again in the site's typeface. Its own lettering is another one. */
export function reletter(scene: Object3D) {
  for (const { part, text, size } of LABELS) {
    const meshes: Record<string, Mesh<BufferGeometry, MeshStandardMaterial>> = {};
    scene.getObjectByName(part)!.traverse((o) => void (o instanceof Mesh && (meshes[o.material.name] = o)));
    const { [PAPER]: paper, [LETTERING]: lettering, [STITCHES]: stitches } = meshes;
    paper.geometry.computeBoundingBox();
    lettering.geometry.computeBoundingBox();
    const { min, max } = paper.geometry.boundingBox!;
    const [width, height] = [max.x - min.x, max.z - min.z];
    /** Stands a flat shape up where the label is, facing the viewer. */
    const place = (shape: BufferGeometry, depth: number) =>
      shape.rotateX(Math.PI / 2).translate((min.x + max.x) / 2, depth, (min.z + max.z) / 2);

    // The old letters are cut out of the paper, so that is new as well
    const front = lettering.geometry.boundingBox!.min.y - LIFT.paper;
    paper.geometry = place(new ShapeGeometry(rounded(width, height, height * 0.1)), front);
    if (stitches) stitches.geometry = stitches.geometry.clone().translate(0, front - min.y, 0);
    lettering.geometry = place(new PlaneGeometry(width, height), front - LIFT.letters);
    lettering.material = lettering.material.clone();
    // The alpha test keeps its shadow in the shape of the letters
    Object.assign(lettering.material, { map: written(text, size, width, height), transparent: true, alphaTest: 0.02 });
  }
}

function rounded(width: number, height: number, radius: number) {
  const [x, y] = [width / 2 - radius, height / 2 - radius];
  return new Shape()
    .absarc(x, y, radius, 0, Math.PI / 2)
    .absarc(-x, y, radius, Math.PI / 2, Math.PI)
    .absarc(-x, -y, radius, Math.PI, 1.5 * Math.PI)
    .absarc(x, -y, radius, 1.5 * Math.PI, 2 * Math.PI);
}

/** White text in the middle of a clear texture, to be tinted by its material. */
function written(text: string, size: number, width: number, height: number) {
  const scale = DETAIL / width;
  const canvas = document.createElement('canvas');
  canvas.width = DETAIL;
  canvas.height = Math.round(height * scale);
  const pen = canvas.getContext('2d')!;
  setType(pen, size * scale);
  pen.textAlign = 'center';
  pen.fillStyle = '#fff';
  pen.fillText(text, canvas.width / 2, (canvas.height + CAPITALS * size * scale) / 2);
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}
