import { Suspense, useCallback, useEffect, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { useReducedMotion } from 'framer-motion';
import { NeutralToneMapping, PMREMGenerator } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Briefcase } from './Briefcase';
import type { Move, State } from './Briefcase';

/** Soft room reflections, which the brass needs to look like metal. */
function Reflections() {
  const { gl, scene, invalidate } = useThree();
  useEffect(() => {
    const generator = new PMREMGenerator(gl);
    const room = generator.fromScene(new RoomEnvironment(), 0.04);
    // eslint-disable-next-line react-hooks/immutability -- a three.js scene is set up by assignment
    scene.environment = room.texture;
    scene.environmentIntensity = 0.45;
    invalidate();
    return () => {
      scene.environment = null;
      room.dispose();
      generator.dispose();
    };
  }, [gl, scene, invalidate]);
  return null;
}

export function BriefcasePage() {
  const [state, setState] = useState<State>('shut');
  const [move, setMove] = useState<Move | null>(null);
  const [ready, setReady] = useState(false);
  const reducedMotion = useReducedMotion() ?? false;
  const done = useCallback(() => setMove(null), []);

  const go = (next: State, clip: string, undoes: string) => {
    setState(next);
    setMove({ clip, undoes });
  };
  const pick = (what: 'case' | 'about') => {
    if (move) return; // clicks are ignored while something is moving
    if (state === 'shut') go('open', 'open_case', 'close_case');
    else if (state === 'about') go('open', 'about_return', 'about_open'); // any click puts it back
    else if (what === 'about') go('about', 'about_open', 'about_return');
    else go('shut', 'close_case', 'open_case');
  };

  return (
    <main className="briefcase">
      <Canvas
        aria-hidden="true"
        frameloop={move ? 'always' : 'demand'}
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ fov: 27, near: 0.05, far: 20 }}
        gl={{ toneMapping: NeutralToneMapping }}
      >
        <Reflections />
        <hemisphereLight args={['#fff8ea', '#cbb896', 0.5]} />
        <directionalLight
          position={[-0.7, 1.5, 1.1]}
          intensity={1.7}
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
        <mesh rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[8, 8]} />
          <shadowMaterial color="#4a2f1a" opacity={0.28} />
        </mesh>
        <Suspense fallback={null}>
          <Briefcase state={state} move={move} reducedMotion={reducedMotion} onPick={pick} onDone={done} />
          <Ready onReady={setReady} />
        </Suspense>
      </Canvas>
      {!ready && <p className="briefcase-loading">Loading the briefcase…</p>}
      {ready && (
        <div className="briefcase-controls">
          {state !== 'about' && (
            <button type="button" aria-disabled={move !== null} onClick={() => pick('case')}>
              {state === 'shut' ? 'Open the case' : 'Close the case'}
            </button>
          )}
          {state !== 'shut' && (
            <button type="button" aria-disabled={move !== null} onClick={() => pick('about')}>
              {state === 'about' ? 'Put About back' : 'Open About'}
            </button>
          )}
        </div>
      )}
    </main>
  );
}

/** Mounts once the model has loaded. */
function Ready({ onReady }: { onReady: (ready: boolean) => void }) {
  useEffect(() => onReady(true), [onReady]);
  return null;
}
