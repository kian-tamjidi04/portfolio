import { useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, Object3D } from 'three';
import type { DirectionalLight, HemisphereLight, SpotLight } from 'three';
import data from './animations.json';
import { CARD_BEAM, HUSH } from './mood';
import type { Mood } from './mood';
import { OPEN_TAG } from './rig';

/** Each light's brightness in the lit room, and with the room dark around what is out. */
const ROOM = { reflections: 0.45, sky: 0.5, sun: 1.7, spot: 0 };
const DARK = { reflections: 0.1, sky: 0.08, sun: 0.12, spot: 4.2 };
/** Around the business card it gets darker still, so that there is nothing else to look at. */
const DARKEST = { reflections: 0.025, sky: 0.015, sun: 0.02, spot: 4.2 };

/**
 * Where the spotlight points, how far up and forward of there it hangs, and how wide its beam is.
 * The card's is narrower, and shines the way the camera looks, so that the card hides its own shadow.
 * The tag's hangs over the table, just far enough forward for the handle's shadow to fall away from the tag.
 * It is weaker, as the pale table faces it squarely, and would outshine the tag and the name in the corner.
 */
const BEAMS = {
  folder: { target: data.cameras.folder.target, up: 1.15, forward: 0.85, angle: 0.27, strength: 1 },
  card: { target: data.cameras.card.target, up: 0.3, forward: 1.4, angle: 0.075, strength: CARD_BEAM },
  tag: { target: OPEN_TAG, up: 1.25, forward: 0.3, angle: 0.108, strength: 0.72 },
  swatches: { target: data.cameras.skills.target, up: 0.75, forward: 1.1, angle: 0.15, strength: 1 },
};

/** Daylight, which gives way to a spotlight on what is out. */
export function Lights({ mood }: { mood: RefObject<Mood> }) {
  const sky = useRef<HemisphereLight>(null);
  const sun = useRef<DirectionalLight>(null);
  const lamp = useRef<SpotLight>(null);
  const aim = useMemo(() => new Object3D(), []);

  useFrame(({ scene }) => {
    const { dark, hush, lit } = mood.current;
    const level = (light: keyof typeof ROOM) =>
      MathUtils.lerp(ROOM[light], (lit === 'card' ? DARKEST : DARK)[light], dark) * (1 - HUSH * hush);
    scene.environmentIntensity = level('reflections');
    sky.current!.intensity = level('sky');
    sun.current!.intensity = level('sun');
    const { target, up, forward, angle, strength } = BEAMS[lit];
    lamp.current!.intensity = level('spot') * strength;
    const x = lit === 'tag' || lit === 'swatches' ? target[0] : 0;
    const [, y, z] = target;
    aim.position.set(x, y, z);
    lamp.current!.position.set(x, y + up, z + forward);
    lamp.current!.angle = angle;
  });

  return (
    <>
      <hemisphereLight ref={sky} args={['#fff8ea', '#cbb896', ROOM.sky]} />
      <directionalLight
        ref={sun}
        position={[-0.7, 1.5, 1.1]}
        intensity={ROOM.sun}
        color="#fff1dc"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0002}
        shadow-normalBias={0.002}
        shadow-radius={5}
        shadow-camera-left={-0.8}
        shadow-camera-right={0.8}
        shadow-camera-top={0.8}
        shadow-camera-bottom={-0.8}
        shadow-camera-near={0.3}
        shadow-camera-far={4}
      />
      <primitive object={aim} />
      <spotLight
        ref={lamp}
        target={aim}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.002}
        shadow-radius={6}
        intensity={ROOM.spot}
        color="#fff1d6"
        penumbra={0.8}
        decay={0}
      />
    </>
  );
}
