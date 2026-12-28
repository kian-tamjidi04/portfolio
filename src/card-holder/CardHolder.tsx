import { use, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import type { Ref } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { Box3, MathUtils, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import type { Group, Object3D } from 'three';
import { fontReady } from '../briefcase/letters';
import { inlayMonogram } from '../briefcase/monogram';
import { SECTIONS } from '../briefcase/pages';
import type { Section } from '../briefcase/pages';
import data from './card-animations.json';
import { EDGE, TURN, fit } from './flight';
import { plate, studio } from './metal';

/** The 3D Builds web export, compressed in the same way as the briefcase. */
const MODEL = `${import.meta.env.BASE_URL}models/card-holder.glb`;

/** The holder stands up in the model. */
const FRONT = { across: new Vector3(1, 0, 0), down: new Vector3(0, -1, 0), out: new Vector3(0, 0, 1) };

const HEIGHT = data.holder.size_m[1];
const CARD = { width: data.card.size_m[0], height: data.card.size_m[1] };
/** How far the holder tips towards or away from the viewer, in radians. */
const TIP = 0.4;
/** A finger that moves less than this, in pixels, is a tap. */
const TAP = 8;
/** Seconds to become a page, to go back, and to fade when motion is reduced. */
const TIME = { open: 1.35, close: 1.1, fade: 0.25 };

export interface CardHolderHandle {
  /** Turns the holder with a finger, by pixels. */
  drag: (x: number, y: number) => void;
  /** Lets go, and the holder settles on its nearer side. */
  drop: () => void;
  /** Turns to the side that a card is on. */
  show: (section: Section) => void;
  open: (section: Section) => void;
  close: () => void;
}

interface CardHolderProps {
  ref: Ref<CardHolderHandle>;
  /** The card that is already open at the start, from the address. */
  start: Section | null;
  reducedMotion: boolean;
  onPick: (section: Section) => void;
  /** Called with a card's place in its journey, from 0 to 1, whenever it moves. */
  onFly: (at: number) => void;
  onLand: (at: 0 | 1) => void;
}

const isBack = (section: Section) => data.sides.back.includes(section);

/** The nearest turn, in radians, that has this card's side facing the viewer. */
function facing(section: Section, yaw: number) {
  const side = isBack(section) ? Math.PI : 0;
  return side + 2 * Math.PI * Math.round((yaw - side) / (2 * Math.PI));
}

/** A copy of the model with its shadows on and its cards in metal, and where they rest and which way they slide. */
function prepare(model: Object3D) {
  const scene = model.clone();
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.castShadow = o.receiveShadow = true;
    const material = o.material as MeshStandardMaterial;
    for (const texture of [material.map, material.normalMap]) if (texture) texture.anisotropy = 8;
  });
  const front: Record<string, Mesh> = {};
  scene.getObjectByName('front_side')!.traverse((o) => {
    if (o instanceof Mesh) front[(o.material as MeshStandardMaterial).name] = o;
  });
  inlayMonogram(front.gold_foil, front.leather_grain, FRONT, { weight: 0.071, lift: 0.0014 });
  const cards = SECTIONS.map((section) => {
    const node = scene.getObjectByName(`${section}_card`)!;
    return {
      section,
      node,
      rest: node.position.clone(),
      /** Its top edge, above the middle of the holder. */
      top: new Box3().setFromObject(node).max.y - HEIGHT / 2,
      up: new Vector3(...data.joints[`${section}_move.x`].axis),
      // Just clear of its pocket
      clear: data.clips[`${section}_out`][0].to / 1000,
    };
  });
  return { scene, cards, metal: plate(cards) };
}

export function CardHolder({ ref, start, reducedMotion, onPick, onFly, onLand }: CardHolderProps) {
  const gltf = useGLTF(MODEL);
  use(fontReady);
  const { scene, cards, metal } = useMemo(() => prepare(gltf.scene), [gltf]);
  const invalidate = useThree((three) => three.invalidate);
  const gl = useThree((three) => three.gl);
  const spinner = useRef<Group>(null);

  const turn = useRef({
    // It spins into view, unless a card is already open
    yaw: start ? facing(start, 0) : reducedMotion ? 0 : -2.6,
    aim: start ? facing(start, 0) : 0,
    tip: 0,
    held: false,
    speed: 0,
  });
  const flight = useRef({
    section: start,
    at: start ? 1 : 0,
    from: 0,
    to: start ? 1 : 0,
    clock: 1,
    seconds: 1,
    /** How fast it is going, as a share of the journey per second, and how fast it set off. */
    speed: 0,
    launch: 0,
    fresh: false,
  });

  useImperativeHandle(ref, () => {
    const fly = (to: 0 | 1, seconds: number) => {
      const now = flight.current;
      const time = reducedMotion ? TIME.fade : seconds;
      // Turning back part of the way hands the speed on, so that the card never stops dead
      const launch = now.at === 0 ? 1 : MathUtils.clamp((now.speed * time) / (to - now.at || 1), 0, 2.5);
      Object.assign(now, { from: now.at, to, clock: 0, seconds: time, launch, fresh: true });
      invalidate();
    };
    return {
      drag(x, y) {
        const now = turn.current;
        now.held = true;
        now.speed = MathUtils.lerp(now.speed, x * 0.009, 0.5);
        now.yaw += x * 0.009;
        now.tip = MathUtils.clamp(now.tip + y * 0.005, -TIP, TIP);
        invalidate();
      },
      drop() {
        const now = turn.current;
        if (!now.held) return;
        now.held = false;
        // A flick carries on to the other side
        now.aim = Math.PI * Math.round((now.yaw + MathUtils.clamp(now.speed * 14, -2.2, 2.2)) / Math.PI);
        now.speed = 0;
        invalidate();
      },
      show(section) {
        turn.current.aim = facing(section, turn.current.yaw);
        invalidate();
      },
      open(section) {
        turn.current.held = false;
        turn.current.aim = facing(section, turn.current.yaw);
        flight.current.section = section;
        fly(1, TIME.open);
      },
      close() {
        fly(0, TIME.close);
      },
    };
  }, [invalidate, reducedMotion]);

  useEffect(() => {
    const room = studio(gl);
    for (const material of metal.materials) material.envMap = room.texture;
    invalidate();
    return () => {
      room.dispose();
      metal.dispose();
    };
  }, [gl, invalidate, metal]);

  useFrame(({ size, camera }, sinceLast) => {
    const trip = flight.current;
    // The first frame after a rest would jump
    const delta = trip.fresh ? 1 / 60 : Math.min(sinceLast, 0.05);
    trip.fresh = false;
    let settling = false;
    const ease = (from: number, to: number, pace: number) => {
      if (reducedMotion || Math.abs(to - from) < 0.001) return to;
      settling = true;
      return MathUtils.damp(from, to, pace, delta);
    };
    const { distance, holderY, ceiling, cardZ } = fit(size.width, size.height);
    camera.position.set(0, 0, distance);

    const now = turn.current;
    if (!now.held) {
      now.yaw = ease(now.yaw, now.aim, 6);
      now.tip = ease(now.tip, 0, 6);
    }
    spinner.current!.rotation.set(now.tip, now.yaw, 0);

    const before = trip.at;
    // A card on the far side waits for the holder to turn most of the way round
    const waiting = trip.at === 0 && trip.to === 1 && Math.abs(now.yaw - now.aim) > 0.6;
    if (trip.clock < 1 && !waiting) {
      trip.clock = Math.min(1, trip.clock + delta / trip.seconds);
      // It eases into and out of being a page. At the slot end the lift does the easing.
      const [c, land] = [trip.clock, trip.to === 0 ? 1 : 0];
      const gone = trip.launch * c * (1 - c) ** 2 + c * c * (3 - 2 * c) - land * c * c * (1 - c);
      trip.at = MathUtils.lerp(trip.from, trip.to, gone);
      if (trip.clock === 1) trip.at = trip.to;
      else settling = true;
    }
    trip.speed = MathUtils.lerp(trip.speed, (trip.at - before) / delta, 0.5);
    const landed = trip.section !== null && trip.clock === 1 && trip.at === trip.to;

    // Where there's no room above for a card to rise clear of its pocket, the holder slides down off it instead
    const lift = reducedMotion ? 0 : MathUtils.smoothstep(trip.at, 0, 0.36);
    const flying = cards.find((card) => card.section === trip.section);
    const over = flying ? Math.max(0, holderY + flying.top + flying.clear - ceiling) : 0;
    spinner.current!.position.setY(holderY - over * lift);

    cards.forEach(({ section, node, rest, up, clear }) => {
      const at = section === trip.section && !reducedMotion ? trip.at : 0;
      const out = at > 0 ? lift * clear : 0;
      node.position.copy(rest).addScaledVector(up, out);
      const angle = (Math.PI / 2) * MathUtils.clamp((at - EDGE + TURN) / TURN, 0, 1) ** 2;
      if (at > 0) {
        // Forward once it is clear of its pocket, then down in front of the holder to the middle
        node.parent!.updateWorldMatrix(true, false);
        const middle = node.parent!.worldToLocal(new Vector3(0, 0, cardZ));
        const forward = MathUtils.smoothstep(at, 0.3, 0.52);
        const down = MathUtils.smoothstep(at, 0.32, EDGE);
        const { z } = node.position; // slides lean forward, like the pockets
        node.position.lerp(middle, down).setZ(MathUtils.lerp(z, middle.z, forward));
        // It looks taller as it comes nearer, its leading edge most of all, so it comes down enough to stay in view
        const place = node.parent!.localToWorld(node.position);
        const nearest = place.z + (Math.sin(angle) * CARD.width) / 2;
        place.setY(Math.min(place.y, ceiling * (1 - nearest / distance) - CARD.height / 2));
        node.parent!.worldToLocal(place);
      }
      node.rotation.set(0, angle, 0);
      node.visible = at < EDGE;
    });

    if (trip.section) onFly(trip.at);
    if (landed && trip.from !== trip.to) {
      trip.from = trip.to;
      if (trip.to === 0) {
        trip.section = null;
        settling = true;
      }
      onLand(trip.to === 0 ? 0 : 1);
    }
    if (settling) invalidate();
  });

  const pick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation(); // only what is in front
    if (e.delta > TAP) return;
    for (let o: Object3D | null = e.object; o; o = o.parent) {
      const card = cards.find((c) => c.node === o);
      if (card) return onPick(card.section);
    }
  };

  return (
    <group ref={spinner}>
      <primitive object={scene} position={[0, -HEIGHT / 2, 0]} onClick={pick} />
    </group>
  );
}
