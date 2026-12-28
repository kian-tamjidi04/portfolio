import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';

/** Which way a flat face lies in its mesh: across it, down it, and out of it. */
export interface Face {
  across: Vector3;
  down: Vector3;
  out: Vector3;
}
/** A rectangle on a face: its middle, across and down, and half its size. */
export interface Area {
  middle: [number, number];
  half: [number, number];
}
interface Spot {
  at: Vector3;
  normal: Vector3;
  uv: [number, number];
}
/** Finds any spot on a face, from how far across and down it is. */
export type Surface = (across: number, down: number) => Spot;

/** Where a point is on a face: across, down, and out. */
export const placeOn = ({ across, down, out }: Face, point: Vector3) => [point.dot(across), point.dot(down), point.dot(out)];

/** Whether a point on a face is within an area. */
export const isWithin = ({ middle, half }: Area, across: number, down: number) =>
  Math.abs(across - middle[0]) < half[0] && Math.abs(down - middle[1]) < half[1];

/** The area that a geometry covers on a face. */
export function areaOf(geometry: BufferGeometry, face: Face): Area {
  const { position } = geometry.attributes;
  const places = Array.from({ length: position.count }, (_, i) =>
    placeOn(face, new Vector3().fromBufferAttribute(position, i)),
  );
  const [across, down] = [0, 1].map((n) => {
    const values = places.map((place) => place[n]);
    return [Math.min(...values), Math.max(...values)];
  });
  return {
    middle: [(across[0] + across[1]) / 2, (down[0] + down[1]) / 2],
    half: [(across[1] - across[0]) / 2, (down[1] - down[0]) / 2],
  };
}

/** The flat face around an area, holes included, from the largest triangle with a corner there. */
export function surfaceOf({ attributes, index }: BufferGeometry, face: Face, area: Area): Surface {
  const { position, uv } = attributes;
  const cornersOf = (i: number) => [0, 1, 2].map((n) => new Vector3().fromBufferAttribute(position, index!.getX(i + n)));
  let [largest, size] = [0, 0];
  for (let i = 0; i < index!.count; i += 3) {
    const [a, b, c] = cornersOf(i);
    const touches = [a, b, c].some((corner) => {
      const [across, down] = placeOn(face, corner);
      return isWithin(area, across, down);
    });
    const facing = b.clone().sub(a).cross(c.clone().sub(a)).dot(face.out);
    if (touches && facing > size) [largest, size] = [i, facing];
  }
  const [a, b, c] = cornersOf(largest);
  const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
  const [p, q, r] = [a, b, c].map((corner) => placeOn(face, corner));
  const uvs = [0, 1, 2].map((n) => index!.getX(largest + n)).map((i) => [uv.getX(i), uv.getY(i)]);
  const whole = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]);
  return (across, down) => {
    const [x, y] = [across - p[0], down - p[1]];
    const s = (x * (r[1] - p[1]) - (r[0] - p[0]) * y) / whole;
    const t = ((q[0] - p[0]) * y - x * (q[1] - p[1])) / whole;
    const mix = (i: number, j: number, k: number) => i + s * (j - i) + t * (k - i);
    const at = new Vector3()
      .addScaledVector(face.across, across)
      .addScaledVector(face.down, down)
      .addScaledVector(face.out, mix(p[2], q[2], r[2]));
    return { at, normal, uv: [mix(uvs[0][0], uvs[1][0], uvs[2][0]), mix(uvs[0][1], uvs[1][1], uvs[2][1])] };
  };
}

/** Flat shapes just over a surface. Each is convex, with its corners going counterclockwise as seen from outside. */
export function layOver(surface: Surface, shapes: [number, number][][], face: Face, lift: number) {
  const spots = shapes.flat().map(([across, down]) => surface(across, down));
  const index: number[] = [];
  let first = 0;
  for (const { length } of shapes) {
    for (let i = 2; i < length; i++) index.push(first, first + i - 1, first + i);
    first += length;
  }
  const geometry = new BufferGeometry();
  const set = (name: string, values: number[][]) =>
    geometry.setAttribute(name, new Float32BufferAttribute(values.flat(), values[0].length));
  set('position', spots.map(({ at }) => at.addScaledVector(face.out, lift).toArray()));
  set('normal', spots.map(({ normal }) => normal.toArray()));
  set('uv', spots.map(({ uv }) => uv));
  return geometry.setIndex(index);
}

/** An area's corners, for `layOver`, from the top left. */
export const cornersOf = ({ middle: [x, y], half: [w, h] }: Area): [number, number][] => [
  [x - w, y - h],
  [x - w, y + h],
  [x + w, y + h],
  [x + w, y - h],
];
