import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { useReducedMotion } from 'framer-motion';
import { NeutralToneMapping, PMREMGenerator } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Briefcase } from './Briefcase';
import type { Move, Pick, State } from './Briefcase';
import { Lights } from './Lights';
import { HUSH } from './mood';
import type { Mood } from './mood';
import { folders, name } from './pages';
import { SLOTS } from './rig';
import type { Slot } from './rig';
import { SideMenu } from './SideMenu';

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
  // What to take out once the current move is over, for the menu's shortcuts
  const [next, setNext] = useState<Slot | null>(null);
  // What was last put back, whose place in the menu takes the focus again
  const [last, setLast] = useState<Slot | null>(null);
  const [hovered, setHovered] = useState<Slot | null>(null);
  const [resets, setResets] = useState(0);
  const [ready, setReady] = useState(false);
  const mood = useRef<Mood>({ dark: 0, hush: 0 });
  const backdrop = useRef<HTMLDivElement>(null);
  const setMood = useCallback((now: Mood) => {
    mood.current = now;
    backdrop.current!.style.opacity = String(Math.max(now.dark, HUSH * now.hush));
  }, []);
  const reducedMotion = useReducedMotion() ?? false;

  const go = useCallback((to: State, clip: string, undoes: string) => {
    setState(to);
    setMove({ clip, undoes });
    setHovered(null);
  }, []);
  const takeOut = useCallback(
    (slot: Slot) => {
      if (slot === 'card') go('card', 'card_show', 'card_hide');
      else go(slot, `${slot}_open`, `${slot}_return`);
    },
    [go],
  );
  const done = useCallback(() => {
    setMove(null);
    setNext(null);
    if (next) takeOut(next);
  }, [next, takeOut]);

  const pick = (what: Pick) => {
    if (move) return; // clicks are ignored while something is moving
    if (state === 'shut') go('open', 'open_case', 'close_case');
    else if (state !== 'open') {
      // Any click puts back what is out
      setLast(state);
      if (state === 'card') go('open', 'card_hide', 'card_show');
      else go('open', `${state}_return`, `${state}_open`);
    } else if (what === 'case') go('shut', 'close_case', 'open_case');
    else takeOut(what);
  };
  /** Takes something out from the menu, opening the case or putting the card back first. */
  const visit = (slot: Slot) => {
    if (move) return;
    if (state === 'open') return takeOut(slot);
    pick('case');
    if (state !== slot) setNext(slot);
  };

  const out = state === 'shut' || state === 'open' || state === 'card' ? null : state;
  const reading = out ?? (last && last !== 'card' && move?.clip === `${last}_return` ? last : null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (out || state === 'card')) pick('case');
      const plain = !e.metaKey && !e.ctrlKey && !e.altKey;
      if (e.key.toLowerCase() === 'r' && plain && !e.repeat && !out && !move) setResets((n) => n + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className={`briefcase${out ? ' briefcase-dark' : ''}`}>
      <div ref={backdrop} className="briefcase-backdrop" />
      <h1>{name}</h1>
      <main className="briefcase-stage">
        <Canvas
          aria-hidden="true"
          frameloop={move ? 'always' : 'demand'}
          shadows="percentage"
          dpr={[1, 2]}
          camera={{ fov: 27, near: 0.05, far: 20 }}
          onPointerMissed={() => out && pick('case')}
          gl={{ toneMapping: NeutralToneMapping }}
        >
          <Reflections />
          <mesh rotation-x={-Math.PI / 2} receiveShadow>
            <planeGeometry args={[8, 8]} />
            <shadowMaterial color="#1b0f06" opacity={0.2} />
          </mesh>
          <Suspense fallback={null}>
            <Briefcase
              state={state}
              move={move}
              reducedMotion={reducedMotion}
              reading={reading}
              hovered={hovered}
              resets={resets}
              onMood={setMood}
              onHover={setHovered}
              onPick={pick}
              onDone={done}
            />
            <Lights mood={mood} />
            <Ready onReady={setReady} />
          </Suspense>
        </Canvas>
        {!ready && <p className="briefcase-loading">Loading the briefcase…</p>}
      </main>
      {ready && (
        <>
          <button
            type="button"
            className="briefcase-key-button"
            aria-disabled={move !== null}
            onClick={() => pick('case')}
          >
            {out
              ? `Put ${folders[out].tab} back`
              : state === 'card'
                ? 'Put the card back'
                : state === 'shut'
                  ? 'Open the case'
                  : 'Close the case'}
          </button>
          {!out && (
            <>
              <SideMenu
                slots={SLOTS}
                focus={last}
                busy={move !== null}
                onHover={setHovered}
                onVisit={visit}
              />
              <button
                type="button"
                className="briefcase-reset"
                aria-keyshortcuts="R"
                aria-disabled={move !== null}
                onClick={() => !move && setResets((n) => n + 1)}
              >
                Reset view <kbd>R</kbd>
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}

/** Mounts once the model has loaded. */
function Ready({ onReady }: { onReady: (ready: boolean) => void }) {
  useEffect(() => onReady(true), [onReady]);
  return null;
}
