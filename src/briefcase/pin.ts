import { Matrix4 } from 'three';
import type { Camera, Object3D } from 'three';

const view = new Matrix4();
const flat = new Matrix4();

/**
 * Lays an element over a flat rectangle in the scene, centred on an anchor that faces out of it. Its size is in
 * metres, and the element's and the canvas's in pixels. The element goes straight to its place on the screen:
 * drei's own `transform` scales it down into the scene and up again, which Chrome blurs or drops when it's small.
 */
export function pin(
  element: HTMLElement,
  anchor: Object3D,
  [metresWide, metresHigh]: number[],
  pixels: { width: number; height: number },
  camera: Camera,
  canvas: { width: number; height: number },
) {
  camera.updateMatrixWorld();
  anchor.updateWorldMatrix(true, false);
  const { elements: m } = view
    .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    .multiply(anchor.matrixWorld);
  // Where a pixel across, a pixel down, and the element's top left corner end up, before dividing by depth
  const place = (x: number, y: number, one: number) => {
    const [cx, cy, , cw] = [0, 1, 2, 3].map((row) => m[row] * x + m[row + 4] * y + m[row + 12] * one);
    return [((cx + cw) * canvas.width) / 2, ((cw - cy) * canvas.height) / 2, 0, cw];
  };
  const across = place(metresWide / pixels.width, 0, 0);
  const down = place(0, -metresHigh / pixels.height, 0);
  const corner = place(-metresWide / 2, metresHigh / 2, 1);
  flat.fromArray([...across, ...down, 0, 0, corner[3], 0, ...corner]).multiplyScalar(1 / corner[3]);
  element.style.transformOrigin = '0 0';
  element.style.transform = `matrix3d(${flat.elements.map((n) => n.toFixed(9)).join()})`;
}

/** Puts drei's `<Html>` at the canvas's top left corner, for `pin` to move what is in it. */
export const atCorner = () => [0, 0];

/** Where a point in the window falls on a pinned element, in the element's own pixels. */
export function unpin(element: HTMLElement, clientX: number, clientY: number) {
  const canvas = element.parentElement!.getBoundingClientRect();
  const { x, y, w } = new DOMMatrix(element.style.transform)
    .inverse()
    .transformPoint(new DOMPoint(clientX - canvas.left, clientY - canvas.top));
  return { x: x / w, y: y / w };
}
