import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { CanvasTexture, MathUtils, RepeatWrapping, SRGBColorSpace } from 'three';

/** How wide the table is, in metres. It has faded out well before its edges. */
const SIZE = 16;
/** How far from the case the haze starts, and where it hides the table altogether, in metres. */
const HAZE = { from: 0.9, to: 7 };
/** The stretch of wood that the grain is drawn for, and then repeated, in metres. */
const TILE = 1.6;
const BOARDS = 14;

/** The oak table under the case. It fades into the page behind it, so the haze darkens along with the room. */
export function Table() {
  const gl = useThree((three) => three.gl);
  const { wood, haze } = useMemo(() => {
    const wood = new CanvasTexture(drawWood());
    wood.colorSpace = SRGBColorSpace;
    wood.wrapS = wood.wrapT = RepeatWrapping;
    wood.repeat.setScalar(SIZE / TILE);
    // Keeps the boards sharp where they are seen at a low angle
    wood.anisotropy = gl.capabilities.getMaxAnisotropy();
    return { wood, haze: new CanvasTexture(drawHaze()) };
  }, [gl]);
  useEffect(
    () => () => {
      wood.dispose();
      haze.dispose();
    },
    [wood, haze],
  );

  // Drawn before other see-through things, like the business card. Sorted by its distance, it can end up painted over them.
  return (
    <mesh rotation-x={-Math.PI / 2} renderOrder={-1} receiveShadow>
      <planeGeometry args={[SIZE, SIZE]} />
      <meshStandardMaterial map={wood} alphaMap={haze} transparent roughness={0.72} />
    </mesh>
  );
}

/** White where the table shows, to black where the haze has hidden it. */
function drawHaze() {
  const size = 1024;
  const { canvas, pen } = sheet(size);
  const middle = size / 2;
  const fade = pen.createRadialGradient(middle, middle, 0, middle, middle, middle);
  for (let i = 0; i <= 32; i++) {
    const distance = (i / 32) * (SIZE / 2);
    // Thickens quickly at first, then slowly, as haze does
    const shown = (1 - MathUtils.smoothstep(distance, HAZE.from, HAZE.to)) ** 1.6;
    const level = Math.round(shown * 255);
    fade.addColorStop(i / 32, `rgb(${level}, ${level}, ${level})`);
  }
  pen.fillStyle = fade;
  pen.fillRect(0, 0, size, size);
  return canvas;
}

/** Long oak boards, running away from the viewer. Every line ends where it began, so that the tiles join up. */
function drawWood() {
  const size = 2048;
  const { canvas, pen } = sheet(size);
  const random = seeded(7);
  const between = (low: number, high: number) => low + random() * (high - low);
  const width = size / BOARDS;

  for (let board = 0; board < BOARDS; board++) {
    const left = board * width;
    pen.save();
    pen.beginPath();
    pen.rect(left, 0, width, size);
    pen.clip();
    pen.fillStyle = `hsl(${between(33, 37)}, ${between(36, 44)}%, ${between(69, 76)}%)`;
    pen.fillRect(left, 0, width, size);

    // The grain of one board bends together
    const bend = between(4, 14);
    const start = between(0, Math.PI * 2);
    for (let i = 0; i < 110; i++) {
      const x = left + between(-0.1, 1.1) * width;
      const dark = random() < 0.65;
      pen.strokeStyle = dark
        ? `hsla(29, 42%, 44%, ${between(0.04, 0.2)})`
        : `hsla(40, 60%, 88%, ${between(0.05, 0.22)})`;
      pen.lineWidth = between(0.6, dark ? 3 : 7);
      pen.beginPath();
      for (let y = -32; y <= size + 32; y += 32) {
        const turn = (y / size) * Math.PI * 2;
        pen.lineTo(x + bend * Math.sin(turn + start) + (bend / 3) * Math.sin(3 * turn + start + i * 0.02), y);
      }
      pen.stroke();
    }
    // Pores
    pen.fillStyle = 'hsla(27, 40%, 34%, 0.2)';
    for (let i = 0; i < 260; i++) pen.fillRect(left + random() * width, random() * size, 1.2, between(8, 38));
    pen.restore();

    // The seam between two boards, with light catching the edge
    pen.fillStyle = 'hsla(26, 40%, 26%, 0.6)';
    pen.fillRect(left, 0, 2, size);
    pen.fillStyle = 'hsla(42, 70%, 92%, 0.35)';
    pen.fillRect(left + 2, 0, 2, size);
  }
  return canvas;
}

function sheet(size: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return { canvas, pen: canvas.getContext('2d')! };
}

/** Random numbers that come out the same every time (mulberry32), so that the table never changes. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
