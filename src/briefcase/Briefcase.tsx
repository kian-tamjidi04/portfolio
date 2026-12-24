import { useEffect, useMemo, useRef } from 'react';
import type { ComponentRef } from 'react';
import { OrbitControls, useAnimations, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { LoopOnce, Mesh, Vector3 } from 'three';
import type { Object3D, PerspectiveCamera } from 'three';
import { CardLinks } from './CardLinks';
import data from './animations.json';
import { FolderPages } from './FolderPages';
import type { Section } from './pages';

/** Shut, open, or open with the business card or that section's folder out. */
export type State = 'shut' | 'open' | 'card' | Section;
/** What a click can land on. Loose things in the case are only decoration. */
export type Pick = 'case' | 'card' | Section;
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

const PAPER = 'card_fbf5e6';

/** Loose things, which clicks pass over. */
const DECORATION = /^(notebook|glasses|pencil|pen|eye|key|clover|duck)(_|$)/;

/** Face-on views of the case. The card's comes with the model, and a folder's from the folder itself. */
const SHOTS = {
  shut: { target: [0, 0.05, 0.03], position: [0, 0.92, 1.05] },
  open: { target: [0, 0.19, -0.05], position: [0, 1.36, 1.33] },
  card: data.cameras.card,
};
/** Room to leave around an open folder, in metres. */
const SPREAD = { width: 0.67, height: 0.31 };

interface BriefcaseProps {
  state: State;
  /** The move being played, or null at rest. */
  move: Move | null;
  reducedMotion: boolean;
  /** The folder whose pages show: out, or on its way out or back. */
  reading: Section | null;
  onPick: (pick: Pick) => void;
  onDone: () => void;
}

export function Briefcase({ state, move, reducedMotion, reading, onPick, onDone }: BriefcaseProps) {
  const gltf = useGLTF(MODEL);
  const scene = useMemo(() => {
    const copy = gltf.scene.clone(true);
    copy.traverse((o) => {
      if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
      // Marks that stand in for writing on the paper, where the real pages go
      if (o instanceof Mesh && o.material.name !== PAPER && /_page(_|$)/.test(o.parent!.name + o.name))
        o.visible = false;
    });
    return copy;
  }, [gltf]);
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

  // Holds what the camera looks at, which dragging then turns around
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  useEffect(() => {
    // Uses up what is left of a drag, so that it doesn't carry on after the move
    if (move) controls.current?.update();
  }, [move]);
  // The view last settled on. Once there, the camera is left for the visitor to move.
  const settled = useRef('');
  useFrame(({ camera, size }, delta) => {
    const view = `${state} ${size.width}x${size.height}`;
    if (!controls.current || (!move && settled.current === view)) return;
    settled.current = move ? '' : view;
    const aspect = size.width / size.height;
    if (state === 'shut' || state === 'open' || state === 'card') {
      const shot = SHOTS[state];
      aim.fromArray(shot.target);
      // The shots are framed for a wide screen, so stand further back on a narrow one
      goal
        .fromArray(shot.position)
        .sub(aim)
        .multiplyScalar(Math.max(1, 1.25 / aspect))
        .add(aim);
    } else {
      // Square on to the folder, centred on its hinge
      const page = scene.getObjectByName(`${state}_page_anchor`)!;
      const hinge = scene.getObjectByName(`${state}_cover_pivot`)!;
      page.updateWorldMatrix(true, false);
      hinge.updateWorldMatrix(true, false);
      const half = Math.tan(((camera as PerspectiveCamera).fov * Math.PI) / 360);
      const distance = Math.max(SPREAD.width / aspect, SPREAD.height) / 2 / half;
      aim.setFromMatrixPosition(hinge.matrixWorld);
      aim.add(
        goal
          .set(0, 0, page.position.z)
          .transformDirection(hinge.parent!.matrixWorld)
          .multiplyScalar(page.position.z),
      );
      goal.set(0, 0, 1).transformDirection(page.matrixWorld).multiplyScalar(distance).add(aim);
    }
    const amount = move && !reducedMotion ? 1 - Math.exp(-4 * delta) : 1;
    const { target } = controls.current;
    target.lerp(aim, amount);
    camera.position.lerp(goal, amount);
    camera.lookAt(target);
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
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          document.body.style.cursor = partOf(e.object) ? 'pointer' : '';
        }}
        onPointerOut={() => (document.body.style.cursor = '')}
      />
      {reading && <FolderPages key={reading} section={reading} scene={scene} open={!move} />}
      {state === 'card' && !move && <CardLinks scene={scene} />}
      <OrbitControls
        ref={controls}
        enabled={!move && !reading}
        enableDamping={!reducedMotion && !move}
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

/** What a clicked mesh belongs to, or null for decoration. */
function partOf(object: Object3D | null): Pick | null {
  if (!object) return 'case';
  if (DECORATION.test(object.name)) return null;
  if (object.name === 'business_card') return 'card';
  const folder = object.name.match(/^(.+)_folder$/);
  return folder ? (folder[1] as Section) : partOf(object.parent);
}
