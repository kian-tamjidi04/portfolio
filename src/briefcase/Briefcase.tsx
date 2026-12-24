import { useEffect, useMemo } from 'react';
import { useAnimations, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { LoopOnce, Mesh, Vector3 } from 'three';
import type { Object3D } from 'three';
import data from './animations.json';

export type Section = 'about' | 'experience' | 'education' | 'projects' | 'skills' | 'certifications';
/** Shut, open, or open with that section's folder out. */
export type State = 'shut' | 'open' | Section;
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

/** Left out for now: the business card and the loose things in the case. */
const LEFT_OUT = /^(business_card$|(notebook|glasses|pencil|pen|eye|key|clover|duck)(_|$))/;

function shotFor(state: State) {
  if (state === 'shut') return data.cameras.case_shut;
  return state === 'open' ? data.cameras.case_open : data.cameras.folder;
}

interface BriefcaseProps {
  state: State;
  /** The move being played, or null at rest. */
  move: Move | null;
  reducedMotion: boolean;
  onPick: (pick: 'case' | Section) => void;
  onDone: () => void;
}

export function Briefcase({ state, move, reducedMotion, onPick, onDone }: BriefcaseProps) {
  const gltf = useGLTF(MODEL);
  const scene = useMemo(() => {
    const copy = gltf.scene.clone(true);
    const leftOut: Object3D[] = [];
    copy.traverse((o) => {
      if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
      if (LEFT_OUT.test(o.name)) leftOut.push(o);
    });
    // Taken out rather than hidden, since hidden meshes still catch clicks
    leftOut.forEach((o) => o.removeFromParent());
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

  const target = useMemo(() => new Vector3(...shotFor('shut').target), []);
  useFrame(({ camera, size }, delta) => {
    const shot = shotFor(state);
    // The shots are framed for a wide screen, so stand further back on a narrow one
    const back = Math.max(1, 1.25 / (size.width / size.height));
    const amount = move && !reducedMotion ? 1 - Math.exp(-4 * delta) : 1;
    target.lerp(goal.fromArray(shot.target), amount);
    camera.position.lerp(goal.fromArray(shot.position).sub(aim.fromArray(shot.target)).multiplyScalar(back).add(aim), amount);
    camera.lookAt(target);
  });

  return (
    <primitive
      object={scene}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onPick(partOf(e.object));
      }}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = '')}
    />
  );
}

const goal = new Vector3();
const aim = new Vector3();

/** The folder that a clicked mesh belongs to, or the case. */
function partOf(object: Object3D | null): 'case' | Section {
  if (!object) return 'case';
  const folder = object.name.match(/^(.+)_folder$/);
  return folder ? (folder[1] as Section) : partOf(object.parent);
}
