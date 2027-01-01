import { Component, Suspense, useEffect, useMemo, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import {
  AdditiveBlending,
  Color,
  ConeGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
} from 'three';
import type { Object3D } from 'three';
import { CAR_SCALE, MIDDLE, RUN_LASTS, carAt, stuntEdge } from './stunt';
import type { Show } from './stunt';

/** The toy car's 3D Builds mesh, in metres with its nose towards +x, compressed in the same way as the briefcase. */
const MODEL = `${import.meta.env.BASE_URL}models/toy-car.glb`;

/** How brightly its lights glow. */
const GLOW: Record<string, number> = { headlight: 2.2, taillight: 2.5 };

/** Its black paint is lighter than the model's, which would hide its shape in the dim room. */
const PAINT = { parts: ['body', 'rail_right', 'rail_left'], color: '#303237', roughness: 0.38 };

/** What is drawn first, after the table and the case. */
const ORDER = { mask: 1, car: 2, jets: 3 };

/** Where its jets are, in the model's metres, and how far each is turned from pointing down. */
const JETS: { at: [number, number, number]; turn: number; length: number }[] = [
  ...[-0.03, 0.03].flatMap((x) => [-0.013, 0.013].map((z) => ({ at: [x, 0.006, z] as [number, number, number], turn: 0, length: 0.042 }))),
  ...[-0.011, 0.011].map((z) => ({ at: [-0.058, 0.012, z] as [number, number, number], turn: -Math.PI / 2, length: 0.055 })),
];
/** Each flame is a bright core inside a wider glow. */
const FLAMES = [
  { radius: 0.0032, reach: 0.6, color: '#e6f4ff' },
  { radius: 0.0066, reach: 1, color: '#2f7dff' },
];

interface ToyCarProps {
  running: boolean;
  /** How far its run has got, for the lights and the page. */
  show: RefObject<Show>;
  onReady: () => void;
  onDone: () => void;
}

/** The toy car that jumps over the case. The rest of the page carries on without it if it can't be loaded. */
export function ToyCar(props: ToyCarProps) {
  return (
    <Optional>
      <Suspense fallback={null}>
        <Car {...props} />
      </Suspense>
    </Optional>
  );
}

function Car({ running, show, onReady, onDone }: ToyCarProps) {
  const gltf = useGLTF(MODEL);
  const car = useMemo(() => assemble(gltf.scene), [gltf]);
  const { gl, scene, camera } = useThree();

  // Readies its materials before it is needed, which would otherwise hold up its first run
  useEffect(() => {
    let gone = false;
    void gl.compileAsync(car.whole, camera, scene).then(() => !gone && onReady());
    return () => void (gone = true);
  }, [gl, scene, camera, car, onReady]);

  const time = useRef(0);
  useFrame(({ size }, sinceLast) => {
    if (!running) return;
    // The first frame after a rest would jump, and a hidden page should pick up where it left off
    time.current += Math.min(sinceLast, 0.05);
    const over = time.current >= RUN_LASTS;
    const pose = carAt(time.current, stuntEdge(size.width / size.height));
    place(car, pose, time.current);
    Object.assign(show.current, { dim: over ? 0 : pose.dim, solid: pose.solid, x: pose.x, y: pose.y });
    if (!over) return;
    time.current = 0;
    onDone();
  });

  return <primitive object={car.whole} />;
}

type Assembled = ReturnType<typeof assemble>;

/** Copies the model, in groups to turn it with, and adds its jets. */
function assemble(model: Object3D) {
  const toy = model.clone(true);
  // Draws the car's outer shape into the depth buffer alone, so that as it fades what is inside doesn't show through
  const mask = new MeshBasicMaterial({ colorWrite: false, transparent: true });
  const masks: Mesh[] = [];
  const paints: MeshStandardMaterial[] = [];
  const axles = ['front_axle', 'rear_axle'].map((name) => toy.getObjectByName(name)!);
  toy.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.castShadow = o.receiveShadow = true;
    const material = (o.material as MeshStandardMaterial).clone();
    o.material = material;
    // Always see-through, as changing that part way would hold up the run
    material.transparent = true;
    o.renderOrder = ORDER.car;
    paints.push(material);
    const cover = new Mesh(o.geometry, mask);
    cover.renderOrder = ORDER.mask;
    masks.push(cover);
    const glow = GLOW[material.name];
    if (glow) {
      material.emissive.copy(material.color);
      material.emissiveIntensity = glow;
    }
    if (PAINT.parts.includes(material.name)) {
      material.color.set(PAINT.color);
      material.roughness = PAINT.roughness;
    }
  });
  // Not while going through the model, which would go through these too
  const meshes: Mesh[] = [];
  toy.traverse((o) => void (o instanceof Mesh && meshes.push(o)));
  meshes.forEach((mesh, i) => mesh.add(masks[i]));
  // All but the wheels, which stay on the table as it sinks
  const body = new Group();
  const shell = axles[0].parent!;
  for (const part of shell.children.filter((child) => !axles.includes(child))) body.add(part);
  shell.add(body);

  const flames = FLAMES.map(({ radius, reach, color }) => ({ geometry: flame(radius, color), reach }));
  const fire = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  });
  const jets = JETS.flatMap(({ at, turn, length }) =>
    flames.map(({ geometry, reach }) => {
      const mesh = new Mesh(geometry, fire);
      mesh.position.set(...at);
      mesh.rotation.z = turn;
      mesh.renderOrder = ORDER.jets;
      body.add(mesh);
      return { mesh, length: length * reach };
    }),
  );

  // Turns about its middle, rather than the ground under it
  toy.scale.setScalar(CAR_SCALE);
  toy.position.y = -MIDDLE;
  const whole = new Group();
  // Rolls about its own length, whichever way its nose points
  whole.rotation.order = 'ZXY';
  whole.visible = false;
  whole.add(toy);
  return { whole, body, axles, jets, masks, paints };
}

/** Puts the car where it should be at a moment. */
function place({ whole, body, axles, jets, masks, paints }: Assembled, pose: ReturnType<typeof carAt>, time: number) {
  whole.visible = pose.shown;
  for (const paint of paints) paint.opacity = pose.solid;
  for (const cover of masks) cover.visible = pose.solid < 1;
  whole.position.set(pose.x, pose.y + MIDDLE, 0);
  whole.rotation.set(pose.roll, 0, pose.pitch);
  body.position.y = -pose.dip;
  for (const axle of axles) axle.rotation.z = -pose.wheels;
  jets.forEach(({ mesh, length }, i) => {
    mesh.visible = pose.jets > 0;
    const flicker = 1 + 0.12 * Math.sin(time * 71 + i * 2.1) + 0.08 * Math.sin(time * 113 + i);
    mesh.scale.set(0.6 + 0.4 * pose.jets, Math.max(length * pose.jets * flicker, 1e-4), 0.6 + 0.4 * pose.jets);
  });
}

/** A flame one metre long, pointing down and fading out towards its tip. */
function flame(radius: number, color: string) {
  const geometry = new ConeGeometry(radius, 1, 20, 8, true).rotateX(Math.PI).translate(0, -0.5, 0);
  const { position } = geometry.attributes;
  const hot = new Color(color);
  const colors = Array.from({ length: position.count }, (_, i) => {
    const left = (1 + position.getY(i)) ** 1.5;
    return [hot.r * left, hot.g * left, hot.b * left];
  }).flat();
  return geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
}

/** Leaves out what can't be loaded, rather than letting it take the page down with it. */
class Optional extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
