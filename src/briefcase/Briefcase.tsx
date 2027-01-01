import { use, useEffect, useMemo, useRef } from 'react';
import type { ComponentRef } from 'react';
import { OrbitControls, useAnimations, useGLTF } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { Box3, Euler, LoopOnce, MathUtils, Matrix4, Mesh, Quaternion, Raycaster, Spherical, Vector2, Vector3 } from 'three';
import type { AnimationAction, Camera, Object3D, PerspectiveCamera } from 'three';
import data from './animations.json';
import { ContactCard } from './ContactCard';
import { flowingClips, leaveClip } from './flowingClips';
import { FolderPages } from './FolderPages';
import { fontReady } from './letters';
import { CARD_BEAM, HUSH } from './mood';
import type { Mood } from './mood';
import type { Section } from './pages';
import { OPEN_TAG, SLOTS, isFolder, rig } from './rig';
import type { FolderSection, Slot } from './rig';
import { STUNT_TARGET, stuntDistance } from './stunt';
import { swatchOf } from './swatches';
import { TagPages } from './TagPages';

/** Shut, open, or with the business card or that section out. All but About need the case open. */
export type State = 'shut' | 'open' | 'card' | Section;
/** What a click can land on. Loose things in the case are only decoration. */
export type Pick = 'case' | Slot;
/** A change of state, and the clip that it plays. */
export interface Move {
  clip: string;
  /**
   * The folder that goes back as another comes out. They open in the same place, so the room stays dark and the
   * camera hardly moves.
   */
  leaving: FolderSection | null;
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

/** How much larger the card is on the screen than from the model's own camera. */
const CARD_ZOOM = 1.15;

/** Face-on views of the case. The card's comes with the model, and a folder's from the folder itself. */
const SHOTS = {
  shut: { target: [0, 0.05, 0.085], position: [0, 1.0, 1.19] },
  open: { target: [0, 0.165, 0.03], position: [0, 0.69, 1.55] },
  card: {
    target: data.cameras.card.target,
    position: data.cameras.card.position.map((at, i) => {
      const middle = data.cameras.card.target[i];
      return middle + (at - middle) / CARD_ZOOM;
    }),
  },
};
/** Room to leave around an open folder, in metres. */
const SPREAD = { width: 0.67, height: 0.31 };
const TAG_SPREAD = { width: 0.2, height: 0.18 };
/** How far towards the case from the middle of the tag's cards to look, to take in its strap and the handle. In metres. */
const TAG_STRAP = 0.02;
/** How far from straight down the tag is seen, in radians. At exactly 0, the camera wouldn't know which way is up. */
const OVERHEAD = 0.001;
/** Leaves room under the swatches for the button that puts them back. */
const FAN_SPREAD = { width: 0.3, height: 0.26 };
/** The middle of the hanging and standing swatches, from their rivet. In metres. */
const FAN_MIDDLE = new Vector3(0.012, 0, 0.002);
/**
 * How far a folder or the swatches rise, and the card slides out, for a pointer. In metres. Any more than this and
 * a folder would cover the labels behind it, which a pointer coming from below is trying to reach.
 */
const LIFT = { folder: 0.0035, card: 0.016, skills: 0.009 };
/**
 * For a pointer, the handle swings up and the tag hangs from it, facing the viewer. How far the handle swings and the
 * tag leans, in radians, and how much larger the tag gets. Together they keep its foot just off the table, where the
 * pointer is.
 */
const HOLD_UP = { handle: MathUtils.degToRad(62), tag: MathUtils.degToRad(40), larger: 0.15 };
/** Where the tag is tied on, in metres from its middle. */
const TIE = new Vector3(0, -0.0224, -0.0502);
/** How far the shut case's clasps and lid come up, to show that it opens, in radians. */
const PEEK = { clasps: MathUtils.degToRad(40), lid: MathUtils.degToRad(5) };
/** When the case does that by itself: after each wait, for a moment, a few times at most. In seconds. */
const HINT = { wait: 5, lasts: 0.8, times: 3 };
/** The spring that the tag comes up on, which carries it a touch too far, and how much it bounces on the table. */
const SPRING = { stiffness: 110, damping: 14, bounce: 0.2, step: 1 / 240 };
/** How far the card leans away from a pointer at its edge, in radians. */
const TILT = MathUtils.degToRad(4);
/** When the light changes, in seconds from the start of a clip: as a folder's cover swings, or the card rises. */
const DIM = { folder: [0.8, 1.6], card: [0.5, 1.4], tag: [0.3, 1.2], swatches: [0.7, 1.6] };
/** When the swatches are let go, in seconds from the start of their clip. */
const DROP = 0.95;
const BRIGHTEN = [0, 0.7];

/**
 * How far the visitor can take the view, in metres and radians. The camera turns around a point that dragging
 * and zooming move, so that point is kept in a box around the case. The camera is always above it, and so
 * always above the table.
 */
const BOUNDS = {
  box: {
    shut: new Box3(new Vector3(-0.16, 0.04, -0.12), new Vector3(0.16, 0.24, 0.14)),
    // Up to the top of the lid
    open: new Box3(new Vector3(-0.16, 0.04, -0.12), new Vector3(0.16, 0.44, 0.14)),
  },
  nearest: 0.45,
  furthest: 1.9,
  lowest: MathUtils.degToRad(80),
};

/**
 * How far around the case the view can turn from the front, each way, in radians. Shut, that is just past side-on.
 * Open, it is a little less, as the lid would hide the folders from behind.
 */
const TURN = { shut: MathUtils.degToRad(100), open: MathUtils.degToRad(80) };

/** How far the camera and what it looks at go, together, before the view counts as moved. In metres. */
const MOVED = 0.01;

interface BriefcaseProps {
  state: State;
  /** The move being played, or null at rest. */
  move: Move | null;
  reducedMotion: boolean;
  /** The section to read: out, or on its way out or back. */
  reading: Section | null;
  /** What the pointer is on, here or in the menu. */
  hovered: Slot | null;
  /** Whether the pointer is on the shut case, or the pointer or the keyboard on the button that opens it. */
  peeking: boolean;
  /** The swatch at the top of the fan, and the one that the pointer or the keyboard is on. */
  swatch: number;
  hoveredSwatch: number | null;
  /** Whether the toy car is on its run. Only the view can be moved until it is over. */
  stunt: boolean;
  /** Counts up each time that the view should go back to where it started. */
  resets: number;
  onMood: (mood: Mood) => void;
  onHover: (slot: Slot | null) => void;
  onPeek: (peeking: boolean) => void;
  /** Whether the visitor has moved the view from where it started. */
  onMoved: (moved: boolean) => void;
  onHoverSwatch: (swatch: number | null) => void;
  onSwatch: (swatch: number) => void;
  onPick: (pick: Pick) => void;
  onDone: () => void;
}

export function Briefcase({
  state,
  move,
  reducedMotion,
  reading,
  hovered,
  peeking,
  swatch,
  hoveredSwatch,
  stunt,
  resets,
  onMood,
  onHover,
  onPeek,
  onMoved,
  onHoverSwatch,
  onSwatch,
  onPick,
  onDone,
}: BriefcaseProps) {
  const gltf = useGLTF(MODEL);
  use(fontReady);
  const { scene, parts, grip, lid, clasps, swatches } = useMemo(() => rig(gltf.scene), [gltf]);
  /** The business card's own materials, without its pocket's. */
  const cardFaces = useMemo(() => {
    const faces = new Set<unknown>();
    parts.card.object.traverse((o) => void (o instanceof Mesh && faces.add(o.material)));
    return faces;
  }, [parts]);
  const clips = useMemo(() => {
    const flowing = flowingClips(gltf.scene, gltf.animations);
    const others = gltf.animations.filter(({ name }) => !flowing.some((clip) => clip.name === name));
    return [...others, ...flowing];
  }, [gltf]);
  const { actions, mixer } = useAnimations(clips, scene);

  // On its own, as what comes next can change during a clip, which shouldn't start it again. It comes first,
  // as with reduced motion a clip is over as soon as it starts.
  useEffect(() => {
    // A folder that is leaving is back before the next one is open
    const finished = ({ action }: { action: AnimationAction }) => action.getClip().name === move?.clip && onDone();
    mixer.addEventListener('finished', finished);
    return () => mixer.removeEventListener('finished', finished);
  }, [mixer, move, onDone]);

  useEffect(() => {
    if (!move) return;
    if (move.leaving) play(actions, leaveClip(move.leaving));
    play(actions, move.clip);
    if (reducedMotion) mixer.update(actions[move.clip]!.getClip().duration);
  }, [move, actions, mixer, reducedMotion]);

  // Where the pointer is on the screen, or null for a finger, which can't hover. The canvas's own events
  // won't do, as they stop over the card.
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const invalidate = useThree((three) => three.invalidate);
  useEffect(() => {
    const track = (e: PointerEvent) => {
      if (e.buttons) return; // the card follows hovering, not dragging
      pointer.current = e.type === 'pointerleave' || e.pointerType === 'touch' ? null : { x: e.clientX, y: e.clientY };
      if (state === 'card') invalidate();
    };
    const page = document.documentElement;
    page.addEventListener('pointermove', track);
    page.addEventListener('pointerleave', track);
    return () => {
      page.removeEventListener('pointermove', track);
      page.removeEventListener('pointerleave', track);
    };
  }, [state, invalidate]);

  // How far the lid is up, from 0 to 1, and how much longer it stays there by itself
  const peek = useRef(0);
  const hintLeft = useRef(0);
  const hints = useRef(0);
  useEffect(() => {
    if (state === 'open') hints.current = HINT.times; // the visitor knows by now
    if (state !== 'shut' || move || hovered || peeking || reducedMotion) return;
    const timer = setInterval(() => {
      if (hints.current >= HINT.times) return clearInterval(timer);
      hints.current += 1;
      hintLeft.current = HINT.lasts;
      invalidate();
    }, HINT.wait * 1000);
    return () => {
      clearInterval(timer);
      hintLeft.current = 0;
    };
  }, [state, move, hovered, peeking, reducedMotion, invalidate]);

  const hush = useRef(0);
  // Where on the card it leans towards, from -1 to 1 each way
  const lean = useRef({ x: 0, y: 0 });
  // How far each thing is lifted for the pointer, from 0 to 1
  const lifts = useRef(Object.fromEntries(SLOTS.map((slot) => [slot, 0])) as Record<Slot, number>);
  const tagSpeed = useRef(0);
  // Lifts what the pointer is on, keeps an opening folder centred, and sets how dark the room is
  useFrame(({ camera, gl, invalidate }, sinceLast) => {
    const delta = Math.min(sinceLast, 0.05); // the first frame after a rest would jump
    const up = (state === 'open' || state === 'shut') && !move ? hovered : null;
    let settling = false;
    const ease = (from: number, to: number, speed = 11) => {
      if (reducedMotion || Math.abs(to - from) < 0.002) return to;
      settling = true;
      return MathUtils.damp(from, to, speed, delta);
    };

    /** Lifts the tag as if by its handle, and sets it down again. */
    const spring = (from: number, to: number) => {
      if (reducedMotion || (Math.abs(to - from) < 0.002 && Math.abs(tagSpeed.current) < 0.02)) {
        tagSpeed.current = 0;
        return to;
      }
      settling = true;
      let at = from;
      for (let left = delta; left > 0; left -= SPRING.step) {
        const dt = Math.min(SPRING.step, left);
        tagSpeed.current += ((to - at) * SPRING.stiffness - tagSpeed.current * SPRING.damping) * dt;
        at += tagSpeed.current * dt;
        if (at < 0) {
          at = 0;
          tagSpeed.current *= -SPRING.bounce;
        }
      }
      return at;
    };

    const hinting = hintLeft.current > 0;
    if (hinting) {
      hintLeft.current -= delta;
      settling = true;
    }
    peek.current = ease(peek.current, state === 'shut' && !move && (peeking || hinting) ? 1 : 0, 7);
    lid.quaternion.setFromAxisAngle(SIDEWAYS, -peek.current * PEEK.lid);
    for (const clasp of clasps) clasp.quaternion.setFromAxisAngle(SIDEWAYS, -peek.current * PEEK.clasps);

    hush.current = ease(hush.current, up ? 1 : 0);
    let dark = 0;
    const time = move ? actions[move.clip]!.time : 0;
    const out = reading ?? (state === 'card' || move?.clip === 'card_hide' ? 'card' : null);
    const lit = out === 'card' ? 'card' : out === 'about' ? 'tag' : out === 'skills' ? 'swatches' : 'folder';
    if (move?.leaving) dark = 1;
    else if (out && state === out) dark = move ? MathUtils.smoothstep(time, DIM[lit][0], DIM[lit][1]) : 1;
    else if (out) dark = 1 - MathUtils.smoothstep(time, BRIGHTEN[0], BRIGHTEN[1]);

    onMood({ dark, lit, hush: hush.current });

    for (const slot of SLOTS) {
      const part = parts[slot];
      // The tag only bounces for a pointer. Opening or shutting, it is laid down gently.
      const raise = slot === 'about' && !move ? spring : ease;
      if (move) tagSpeed.current = 0; // or the spring would carry on from there afterwards
      const lift = (lifts.current[slot] = raise(lifts.current[slot], slot === up ? 1 : 0));
      if (part.hinge) {
        // The cover swings out to the left, so the folder moves right by half as much
        const swung = 1 - part.hinge.quaternion.w ** 2;
        // Once out, all the folders open in the same place
        const away = MathUtils.smoothstep(part.object.position.distanceTo(part.home), 0, 0.2);
        part.nudge.position
          .set(-part.hinge.position.x * swung, 0, lift * LIFT.folder)
          .addScaledVector(part.settle, 1 - away);
      } else if (slot === 'about') {
        grip.quaternion.setFromAxisAngle(SIDEWAYS, -lift * HOLD_UP.handle);
        // Turns and grows from where it is tied to the handle
        part.nudge.quaternion.setFromAxisAngle(SIDEWAYS, lift * (HOLD_UP.handle + HOLD_UP.tag));
        part.nudge.scale.setScalar(1 + lift * HOLD_UP.larger);
        tie.copy(TIE).add(part.home);
        part.nudge.position.copy(tie).sub(tie.multiply(part.nudge.scale).applyQuaternion(part.nudge.quaternion));
      } else if (slot === 'skills') part.nudge.position.set(0, 0, lift * LIFT.skills);
      else part.nudge.position.set(lift * LIFT.card, 0, 0);
      // Makes up for the light that the rest of the case loses
      const glow = 1 + lift * (1 / (1 - HUSH * hush.current) - 1);
      // And for its own weak spotlight, as the room darkens around the card
      const spotlit = out === 'card' ? MathUtils.lerp(1, 1 / CARD_BEAM, dark) : 1;
      for (const { material, color } of part.materials) {
        material.color.copy(color).multiplyScalar(cardFaces.has(material) ? glow * spotlit : glow);
      }
    }

    swatches.show(state === 'skills' && (!move || time >= DROP) ? swatch : null);
    swatches.nudge(hoveredSwatch);
    // Keeps up with the clip that puts them back, even when frames are slow
    if (swatches.move(reducedMotion ? null : move ? Math.min(sinceLast, 0.25) : delta)) settling = true;

    const { nudge } = parts.card;
    const face = scene.getObjectByName(data.card.anchor)!;
    // Measured against the card lying flat, so that leaning can't move it out from under the pointer
    nudge.quaternion.identity();
    face.updateWorldMatrix(true, false);
    const over =
      state === 'card' && !move && !reducedMotion && pointer.current
        ? pointOnCard(pointer.current, gl.domElement, camera, face)
        : null;
    lean.current.x = ease(lean.current.x, over?.x ?? 0, 6);
    lean.current.y = ease(lean.current.y, over?.y ?? 0, 6);
    if (lean.current.x || lean.current.y) {
      // Turns about the card's own middle and axes, which are not those of the group around it
      tilt.setFromEuler(euler.set(-lean.current.y * TILT, lean.current.x * TILT, 0));
      middle.setFromMatrixPosition(face.matrixWorld);
      nudge.worldToLocal(middle);
      axes.setFromRotationMatrix(relative.copy(nudge.matrixWorld).invert().multiply(face.matrixWorld));
      nudge.quaternion.copy(axes).multiply(tilt).multiply(axes.invert());
      nudge.position.add(middle).sub(middle.applyQuaternion(nudge.quaternion));
    }
    if (settling) invalidate();
  });

  /** What the pointer is on. Shut, all but the tag is the case, even what shows inside as the lid comes up. */
  const under = (object: Object3D) => {
    const part = partOf(object);
    return state === 'shut' && part !== 'about' ? 'case' : part;
  };

  const turn = state === 'shut' ? TURN.shut : TURN.open;
  const aspect = useThree(({ size }) => size.width / size.height);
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
  // Where the camera was then, and what it looked at
  const home = useRef({ position: new Vector3(), target: new Vector3() });
  // Where what is coming out will be, and which way it will face
  const landing = useRef<{ move: Move | null; at: Vector3; out: Vector3 }>({ move: null, at: new Vector3(), out: new Vector3() });
  useFrame(({ camera, size, invalidate }, sinceLast) => {
    const delta = Math.min(sinceLast, 0.05);
    const view = `${state} ${size.width}x${size.height}`;
    const resetting = !move && settled.current === view && resetsDone.current !== resets;
    if (!controls.current) return;
    // The toy car's run always starts from the same view. From there on it is the visitor's to move.
    if (stunt) controls.current.enabled = !resetting;
    if (!move && !resetting && settled.current === view) {
      if (!controls.current.enabled) return;
      // Moves the camera along with what it looks at, so that the view stops at the edge without turning
      const { target } = controls.current;
      BOUNDS.box[state === 'shut' ? 'shut' : 'open'].clampPoint(target, aim);
      camera.position.add(offset.subVectors(aim, target));
      target.copy(aim);
      const { position, target: middle } = home.current;
      onMoved(camera.position.distanceTo(position) + target.distanceTo(middle) > MOVED);
      return;
    }
    settled.current = move ? '' : view;
    onMoved(false);
    if (stunt) {
      aim.fromArray(STUNT_TARGET);
      goal.fromArray(SHOTS.open.position).sub(offset.fromArray(SHOTS.open.target)).setLength(stuntDistance(aspect));
    } else if (state === 'shut' || state === 'open' || state === 'card') {
      const shot = SHOTS[state];
      aim.fromArray(shot.target);
      // The shots are framed for a wide screen, so stand further back on a narrow one
      goal
        .fromArray(shot.position)
        .sub(aim)
        .multiplyScalar(standBack(aspect));
    } else if (state === 'about') {
      // From above, as it opens where it lies
      aim.fromArray(OPEN_TAG);
      aim.z -= TAG_STRAP;
      goal.setFromSphericalCoords(distanceFor(TAG_SPREAD, camera as PerspectiveCamera, aspect), OVERHEAD, 0);
    } else {
      // Square on to the swatches, or to the folder and in line with the middle of the case
      const look = () => {
        if (state === 'skills') {
          const fan = parts.skills.object;
          fan.updateWorldMatrix(true, false);
          fan.localToWorld(aim.copy(FAN_MIDDLE));
          goal.set(0, -1, 0).transformDirection(fan.matrixWorld);
        } else {
          const page = scene.getObjectByName(`${state}_page_anchor`)!;
          page.updateWorldMatrix(true, false);
          aim.setFromMatrixPosition(page.matrixWorld).setX(0);
          goal.set(0, 0, 1).transformDirection(page.matrixWorld);
        }
      };
      if (move) {
        // Straight to where it will be, as it sways on the way
        if (landing.current.move !== move) {
          const action = actions[move.clip]!;
          if (!action.isRunning()) return;
          const { position } = parts[state].nudge;
          const nudged = position.clone();
          position.set(0, 0, 0);
          atEnd(action, look);
          landing.current = { move, at: aim.clone(), out: goal.clone() };
          position.copy(nudged);
        }
        aim.copy(landing.current.at);
        goal.copy(landing.current.out);
      } else look();
      goal.multiplyScalar(distanceFor(state === 'skills' ? FAN_SPREAD : SPREAD, camera as PerspectiveCamera, aspect));
    }
    const { target } = controls.current;
    let amount = (move || resetting) && !reducedMotion ? 1 - Math.exp(-(move ? 4 : stunt ? 11 : 7) * delta) : 1;
    if (move) {
      // Easing alone never quite arrives, and the rest would show as a jolt. This is there just as the clip ends.
      const action = actions[move.clip]!;
      const left = Math.max(action.getClip().duration - action.time, 0);
      amount = 1 - (1 - amount) * (left / (left + sinceLast));
    }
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
    if (amount === 1) {
      home.current.position.copy(camera.position);
      home.current.target.copy(target);
    }
    if (move || amount === 1) resetsDone.current = resets;
    else invalidate();
  });

  return (
    <>
      <primitive
        object={scene}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if (stunt) return;
          if (e.delta > 4) return; // the end of a drag
          if (state === 'card' && isCard(e.object)) return; // it only answers to hovering
          const strip = state === 'skills' && !move ? swatchOf(e.object) : null;
          if (strip !== null && strip >= 0) return onSwatch(strip);
          // With something out, even loose things put it back
          const pick = under(e.object) ?? (reading ? 'case' : null);
          if (pick) onPick(pick);
        }}
        onPointerMove={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          if (stunt) return;
          const idle = e.buttons || (state === 'card' && isCard(e.object)); // not while dragging
          const pick = idle ? null : under(e.object);
          const strip = state === 'skills' && !move && !idle ? swatchOf(e.object) : null;
          onHoverSwatch(strip === -1 ? null : strip);
          document.body.style.cursor = pick && (strip === null || strip !== swatch) ? 'pointer' : '';
          onHover(pick === 'case' ? null : pick);
          onPeek(state === 'shut' && !move && pick === 'case' && e.pointerType !== 'touch');
        }}
        onPointerOut={() => {
          document.body.style.cursor = '';
          onHover(null);
          onPeek(false);
          onHoverSwatch(null);
        }}
      />
      {[move?.leaving, reading].map(
        (section) => section && isFolder(section) && <FolderPages key={section} section={section} scene={scene} open={!move} />,
      )}
      {reading === 'about' && <TagPages scene={scene} open={!move} />}
      {((state === 'card' && !move) || move?.clip === 'card_hide') && <ContactCard scene={scene} out={!move} />}
      <OrbitControls
        ref={controls}
        enabled={!move && !reading && state !== 'card'}
        // Dragging takes over from a reset
        onStart={() => (resetsDone.current = resets)}
        zoomToCursor
        // What is out is seen from closer up, and the camera shouldn't jump back as it leaves
        minDistance={move || reading || state === 'card' ? 0 : BOUNDS.nearest}
        maxDistance={Math.max(BOUNDS.furthest * standBack(aspect), stuntDistance(aspect) + 0.05)}
        maxPolarAngle={BOUNDS.lowest}
        minAzimuthAngle={-turn}
        maxAzimuthAngle={turn}
      />
    </>
  );
}

/** Plays a clip once, taking over from whichever one left the same things where they are. */
function play(actions: Record<string, AnimationAction | null>, name: string) {
  const action = actions[name]!;
  for (const other of Object.values(actions)) if (other && other !== action && sharesTracks(other, action)) other.stop();
  action.reset().setLoop(LoopOnce, 1);
  action.clampWhenFinished = true;
  action.play();
}

/** Whether two clips move any of the same things. */
function sharesTracks(one: AnimationAction, other: AnimationAction) {
  const names = new Set(one.getClip().tracks.map((track) => track.name));
  return other.getClip().tracks.some((track) => names.has(track.name));
}

/** Does something with the scene as a clip will leave it, and goes back to where the clip was. */
function atEnd(action: AnimationAction, look: () => void) {
  const { time } = action;
  const mixer = action.getMixer();
  action.time = action.getClip().duration;
  mixer.update(0);
  look();
  action.time = time;
  mixer.update(0);
}

/** How many times further away the camera goes to fit the case on a narrow screen. */
const standBack = (aspect: number) => Math.max(1, 1.25 / aspect);

/** How far away the camera has to be to fit something in. */
function distanceFor({ width, height }: { width: number; height: number }, { fov }: PerspectiveCamera, aspect: number) {
  return Math.max(width / aspect, height) / 2 / Math.tan((fov * Math.PI) / 360);
}

const SIDEWAYS = new Vector3(1, 0, 0);
const tie = new Vector3();
const goal = new Vector3();
const aim = new Vector3();
const offset = new Vector3();
const from = new Spherical();
const to = new Spherical();

const tilt = new Quaternion();
const axes = new Quaternion();
const euler = new Euler();
const middle = new Vector3();
const relative = new Matrix4();
const ray = new Raycaster();
const toCard = new Matrix4();
const [CARD_WIDTH, CARD_HEIGHT] = data.card.size_m;

/** Where the pointer falls on the card, from -1 to 1 each way, or null if it is off it. */
function pointOnCard(at: { x: number; y: number }, canvas: HTMLElement, camera: Camera, face: Object3D) {
  const box = canvas.getBoundingClientRect();
  ray.setFromCamera(
    new Vector2(((at.x - box.left) / box.width) * 2 - 1, 1 - ((at.y - box.top) / box.height) * 2),
    camera,
  );
  // In the card's own space, its face is the plane where z is 0
  const { origin, direction } = ray.ray.applyMatrix4(toCard.copy(face.matrixWorld).invert());
  const distance = -origin.z / direction.z;
  const x = (origin.x + direction.x * distance) / (CARD_WIDTH / 2);
  const y = (origin.y + direction.y * distance) / (CARD_HEIGHT / 2);
  return Math.abs(x) <= 1 && Math.abs(y) <= 1 ? { x, y } : null;
}

/** Whether a mesh is the business card itself, and not its pocket. */
function isCard(object: Object3D | null): boolean {
  return !!object && (object.name === 'business_card' || isCard(object.parent));
}

/** What a clicked mesh belongs to, or null for decoration. */
function partOf(object: Object3D | null): Pick | null {
  if (!object) return 'case';
  if (DECORATION.test(object.name)) return null;
  if (object.name === 'business_card' || object.name === 'card_pocket') return 'card';
  if (object.name === 'about_tag' || object.name === 'tag_strap') return 'about';
  if (object.name === 'skills_fan' || object.name === 'skills_pocket') return 'skills';
  const folder = object.name.match(/^(.+)_folder$/);
  return folder ? (folder[1] as Section) : partOf(object.parent);
}
