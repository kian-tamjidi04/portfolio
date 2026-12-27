import type { BufferGeometry } from 'three';

/** Fills a model's lettering as seen from its front, given where each corner goes on the canvas. */
export function fillLetters(
  pen: CanvasRenderingContext2D,
  text: BufferGeometry,
  x: (corner: number) => number,
  y: (corner: number) => number,
) {
  const index = text.index!;
  // One path, so that no seams show between the triangles
  pen.beginPath();
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    // Only those that face the viewer. The others would cancel them out.
    if ((x(b) - x(a)) * (y(c) - y(a)) - (x(c) - x(a)) * (y(b) - y(a)) >= 0) continue;
    pen.moveTo(x(a), y(a));
    pen.lineTo(x(b), y(b));
    pen.lineTo(x(c), y(c));
    pen.closePath();
  }
  pen.fillStyle = '#fff';
  pen.fill();
}
