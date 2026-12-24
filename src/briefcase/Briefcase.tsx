import { useEffect, useMemo, useRef } from 'react';
import type { ComponentRef } from 'react';
import { OrbitControls, useAnimations, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { LoopOnce, MathUtils, Spherical, Vector3 } from 'three';
import type { Object3D, PerspectiveCamera } from 'three';
import { CardLinks } from './CardLinks';
import data from './animations.json';
import { FolderPages } from './FolderPages';
import { HUSH } from './mood';
import type { Mood } from './mood';
import type { Section } from './pages';
import { SLOTS, rig } from './rig';
import type { Slot } from './rig';

/** Shut, open, or open with the business card or that section's folder out. */
export type State = 'shut' | 'open' | 'card' | Section;
/** What a click can land on. Loose things in the case are only decoration. */
export type Pick = 'case' | Slot;
/** A change of state: which clip plays, and which one it undoes. */
export interface Move {
  clip: string;
  undoes: string;
}

/**
 * The 3D Builds web export, compressed with:
 * npx @gltf-transform/cli optimize briefcase.glb out.glb --compress meshopt --texture-compress webp
 *   --flatten false --join false --instance false --palette false --prune false
 * The last flag keeps the empty `*_anchor` nodes, where page content will go.
 */
const MODEL = `${import.meta.env.BASE_URL}models/briefcase.glb`;

/** Loose things, which clicks pass over. */
const DECORATION = /^(notebook|glasses|pencil|pen|eye|key|clover|duck)(_|$)/;

/** Face-on views of the case. The card's comes with the model, and a folder's from the folder itself. */
const SHOTS = {
  shut: { target: [0, 0.05, 0.03], position: [0, 0.92, 1.05] },
  open: { target: [0, 0.185, 0], position: [0, 0.64, 1.42] },
  card: data.cameras.card,
};
/** Room to leave around an open folder, in metres. */
const SPREAD = { width: 0.67, height: 0.31 };
/**
 * How far a folder rises, and the card slides out, for a pointer. In metres. Any more than this and
 * a folder would cover the labels behind it, which a pointer coming from below is trying to reach.
 */
const LIFT = { folder: 0.0035, card: 0.016 };
/** When the light changes, in seconds from the start of a folder's clip: as its cover swings. */
const DIM = [1.0, 1.95];
const BRIGHTEN = [0, 0.7];

interface BriefcaseProps {
  state: State;
  /** The move being played, or null at rest. */
  move: Move | null;
  reducedMotion: boolean;
  /** The folder whose pages show: out, or on its way out or back. */
  reading: Section | null;
  /** What the pointer is on, here or in the menu. */
  hovered: Slot | null;
  /** Counts up each time that the view should go back to where it started. */
  resets: number;
  onMood: (mood: Mood) => void;
  onHover: (slot: Slot | null) => void;
  onPick: (pick: Pick) => void;
  onDone: () => void;
}

export function Briefcase({
  state,
  move,
  reducedMotion,
  reading,
  hovered,
  resets,
  onMood,
  onHover,
  onPick,
  onDone,
}: BriefcaseProps) {
  const gltf = useGLTF(MODEL);
  const { scene, parts } = useMemo(() => rig(gltf.scene), [gltf]);
  const { actions, mixer } = useAnimations(gltf.animations, scene);

  useEffect(() => {
    if (!move) return;
    const action = actions[move.clip]!;
    mixer.addEventListener('finished', onDone);
    actions[move.undoes]?.stop();
    action.reset().setLoop(LoopOnce, 1);
    // eslint-disable-next-line react-hooks/immutability -- three.js clips are set up by assignment
    action.clampWhenFinished = true;
    action.play();
    if (reducedMotion) mixer.update(action.getClip().duration);
    return () => mixer.removeEventListener('finished', onDone);
  }, [move, actions, mixer, reducedMotion, onDone]);

  const hush = useRef(0);
  // How far each thing is lifted for the pointer, from 0 to 1
  const lifts = useRef(Object.fromEntries(SLOTS.map((slot) => [slot, 0])) as Record<Slot, number>);
  // Lifts what the pointer is on, keeps an opening folder centred, and sets how dark the room is
  useFrame(({ invalidate }, sinceLast) => {
    const delta = Math.min(sinceLast, 0.05); // the first frame after a rest would jump
    const up = state === 'open' && !move ? hovered : null;
    let settling = false;
    const ease = (from: number, to: number) => {
      if (reducedMotion || Math.abs(to - from) < 0.002) return to;
      settling = true;
      return MathUtils.damp(from, to, 11, delta);
    };

    hush.current = ease(hush.current, up ? 1 : 0);
    let dark = 0;
    const time = move ? actions[move.clip]!.time : 0;
    if (reading && state === reading) dark = move ? MathUtils.smoothstep(time, DIM[0], DIM[1]) : 1;
    else if (reading) dark = 1 - MathUtils.smoothstep(time, BRIGHTEN[0], BRIGHTEN[1]);

    onMood({ dark, hush: hush.current });

    for (const slot of SLOTS) {
      const part = parts[slot];
      const lift = (lifts.current[slot] = ease(lifts.current[slot], slot === up ? 1 : 0));
      if (part.hinge) {
        // The cover swings out to the left, so the folder moves right by half as much
        const swung = 1 - part.hinge.quaternion.w ** 2;
        part.nudge.position.set(-part.hinge.position.x * swung, 0, lift * LIFT.folder);
      } else part.nudge.position.setX(lift * LIFT.card);
      // Makes up for the light that the rest of the case loses
      const glow = 1 + lift * (1 / (1 - HUSH * hush.current) - 1);
      for (const { material, color } of part.materials) material.color.copy(color).multiplyScalar(glow);
    }
    if (settling) invalidate();
  });

  // Holds what the camera looks at, which dragging then turns around
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  useEffect(() => {
    // Uses up what is left of a drag, so that it doesn't carry on after the camera moves
    if (!controls.current) return;
    controls.current.enableDamping = false;
    controls.current.update();
    controls.current.enableDamping = !reducedMotion;
  }, [move, resets, reducedMotion]);
  // The view last settled on. Once there, the camera is left for the visitor to move.
  const settled = useRef('');
  const resetsDone = useRef(0);
  useFrame(({ camera, size, invalidate }, sinceLast) => {
    const delta = Math.min(sinceLast, 0.05);
    const view = `${state} ${size.width}x${size.height}`;
    const resetting = !move && settled.current === view && resetsDone.current !== resets;
    if (!controls.current || (!move && !resetting && settled.current === view)) return;
    settled.current = move ? '' : view;
    const aspect = size.width / size.height;
    if (state === 'shut' || state === 'open' || state === 'card') {
      const shot = SHOTS[state];
      aim.fromArray(shot.target);
      // The shots are framed for a wide screen, so stand further back on a narrow one
      goal
        .fromArray(shot.position)
        .sub(aim)
        .multiplyScalar(Math.max(1, 1.25 / aspect));
    } else {
      // Square on to the folder, and in line with the middle of the case
      const page = scene.getObjectByName(`${state}_page_anchor`)!;
      page.updateWorldMatrix(true, false);
      const half = Math.tan(((camera as PerspectiveCamera).fov * Math.PI) / 360);
      const distance = Math.max(SPREAD.width / aspect, SPREAD.height) / 2 / half;
      aim.setFromMatrixPosition(page.matrixWorld).setX(0);
      goal.set(0, 0, 1).transformDirection(page.matrixWorld).multiplyScalar(distance);
    }
    const { target } = controls.current;
    let amount = (move || resetting) && !reducedMotion ? 1 - Math.exp(-(move ? 4 : 7) * delta) : 1;
    // Swings around the case instead of cutting through it
    from.setFromVector3(offset.subVectors(camera.position, target));
    to.setFromVector3(goal);
    const turn = Math.atan2(Math.sin(to.theta - from.theta), Math.cos(to.theta - from.theta));
    const left = Math.abs(turn) + Math.abs(to.phi - from.phi) + Math.abs(to.radius - from.radius);
    if (!move && left + target.distanceTo(aim) < 0.002) amount = 1;
    target.lerp(aim, amount);
    from.theta += turn * amount;
    from.phi = MathUtils.lerp(from.phi, to.phi, amount);
    from.radius = MathUtils.lerp(from.radius, to.radius, amount);
    camera.position.setFromSpherical(from).add(target);
    camera.lookAt(target);
    if (move || amount === 1) resetsDone.current = resets;
    else invalidate();
  });

  return (
    <>
      <primitive
        object={scene}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if (e.delta > 4) return; // the end of a drag
          const pick = reading ? 'case' : partOf(e.object);
          if (pick) onPick(pick);
        }}
        onPointerMove={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          const pick = e.buttons ? null : partOf(e.object); // not while dragging
          document.body.style.cursor = pick ? 'pointer' : '';
          onHover(pick === 'case' ? null : pick);
        }}
        onPointerOut={() => {
          document.body.style.cursor = '';
          onHover(null);
        }}
      />
      {reading && <FolderPages key={reading} section={reading} scene={scene} open={!move} />}
      {state === 'card' && !move && <CardLinks scene={scene} />}
      <OrbitControls
        ref={controls}
        enabled={!move && !reading}
        // Dragging takes over from a reset
        onStart={() => (resetsDone.current = resets)}
        zoomToCursor
        minDistance={0.25}
        maxDistance={2.5}
        maxPolarAngle={Math.PI / 2 - 0.03}
      />
    </>
  );
}

const goal = new Vector3();
const aim = new Vector3();
const offset = new Vector3();
const from = new Spherical();
const to = new Spherical();

/** What a clicked mesh belongs to, or null for decoration. */
function partOf(object: Object3D | null): Pick | null {
  if (!object) return 'case';
  if (DECORATION.test(object.name)) return null;
  if (object.name === 'business_card' || object.name === 'card_pocket') return 'card';
  const folder = object.name.match(/^(.+)_folder$/);
  return folder ? (folder[1] as Section) : partOf(object.parent);
}
