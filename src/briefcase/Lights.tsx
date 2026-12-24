import { useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, Object3D } from 'three';
import type { DirectionalLight, HemisphereLight, SpotLight } from 'three';
import data from './animations.json';
import { HUSH } from './mood';
import type { Mood } from './mood';

/** Each light's brightness in the lit room, and with the room dark around an open folder. */
const ROOM = { reflections: 0.45, sky: 0.5, sun: 1.7, spot: 0 };
const DARK = { reflections: 0.1, sky: 0.08, sun: 0.12, spot: 4.2 };

const [, y, z] = data.cameras.folder.target;

/** Daylight, which gives way to a spotlight on an open folder. */
export function Lights({ mood }: { mood: RefObject<Mood> }) {
  const sky = useRef<HemisphereLight>(null);
  const sun = useRef<DirectionalLight>(null);
  const lamp = useRef<SpotLight>(null);
  const folder = useMemo(() => new Object3D(), []);

  useFrame(({ scene }) => {
    const { dark, hush } = mood.current;
    const level = (light: keyof typeof ROOM) =>
      MathUtils.lerp(ROOM[light], DARK[light], dark) * (1 - HUSH * hush);
    scene.environmentIntensity = level('reflections');
    sky.current!.intensity = level('sky');
    sun.current!.intensity = level('sun');
    lamp.current!.intensity = level('spot');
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
      <primitive object={folder} position={[0, y, z]} />
      <spotLight
        ref={lamp}
        target={folder}
        position={[0, y + 1.15, z + 0.85]}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.002}
        shadow-radius={6}
        intensity={ROOM.spot}
        color="#fff1d6"
        angle={0.27}
        penumbra={0.8}
        decay={0}
      />
    </>
  );
}
