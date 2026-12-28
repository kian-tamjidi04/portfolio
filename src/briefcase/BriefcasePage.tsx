import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { useReducedMotion } from 'framer-motion';
import { NeutralToneMapping } from 'three';
import { Briefcase } from './Briefcase';
import type { Move, Pick, State } from './Briefcase';
import { Lights } from './Lights';
import { HUSH } from './mood';
import type { Mood } from './mood';
import { folders, name } from './pages';
import { Reflections } from './Reflections';
import { SLOTS } from './rig';
import type { Slot } from './rig';
import { SideMenu } from './SideMenu';
import { SkillsPanel } from './SkillsPanel';
import { Table } from './Table';

type Step = Slot | 'open' | 'shut';

export function BriefcasePage() {
  const [state, setState] = useState<State>('shut');
  const [move, setMove] = useState<Move | null>(null);
  // Whether the case is open, which About leaves as it is
  const [caseOpen, setCaseOpen] = useState(false);
  // What to do once the current move is over: open or shut the case, or take something out
  const [queue, setQueue] = useState<Step[]>([]);
  // What was last put back, whose place in the menu takes the focus again
  const [last, setLast] = useState<Slot | null>(null);
  const [hovered, setHovered] = useState<Slot | null>(null);
  const [peeking, setPeeking] = useState(false);
  const [moved, setMoved] = useState(false);
  const caseButton = useRef<HTMLButtonElement>(null);
  const [swatch, setSwatch] = useState(0);
  const [hoveredSwatch, setHoveredSwatch] = useState<number | null>(null);
  const [resets, setResets] = useState(0);
  const [ready, setReady] = useState(false);
  const mood = useRef<Mood>({ dark: 0, lit: 'folder', hush: 0 });
  const backdrop = useRef<HTMLDivElement>(null);
  const setMood = useCallback((now: Mood) => {
    mood.current = now;
    // The canvas draws a few more frames after the page has gone, when the card holder takes over
    if (backdrop.current) backdrop.current.style.opacity = String(Math.max(now.dark, HUSH * now.hush));
  }, []);
  const reducedMotion = useReducedMotion() ?? false;

  const go = useCallback((to: State, clip: string, undoes: string) => {
    setState(to);
    setMove({ clip, undoes });
    setHovered(null);
    setPeeking(false);
  }, []);
  const begin = useCallback(
    (step: Step) => {
      if (step === 'shut' || step === 'open') {
        setLast(null);
        setCaseOpen(step === 'open');
        if (step === 'open') go('open', 'open_case', 'close_case');
        else go('shut', 'close_case', 'open_case');
      } else if (step === 'card') go('card', 'card_show', 'card_hide');
      else {
        if (step === 'skills') setSwatch(0);
        go(step, `${step}_open`, `${step}_return`);
      }
    },
    [go],
  );
  const done = useCallback(() => {
    const [next, ...rest] = queue;
    setMove(null);
    setQueue(rest);
    if (next) begin(next);
  }, [queue, begin]);

  const pick = (what: Pick) => {
    if (move) return; // clicks are ignored while something is moving
    if (state === 'shut') begin(what === 'about' ? 'about' : 'open');
    else if (state !== 'open') {
      // Any click puts back what is out
      setLast(state);
      if (state === 'card') go('open', 'card_hide', 'card_show');
      else go(caseOpen ? 'open' : 'shut', `${state}_return`, `${state}_open`);
    } else begin(what === 'case' ? 'shut' : what);
  };
  /** Takes something out from the menu, putting the card back first. */
  const visit = (slot: Slot) => {
    if (move) return;
    if (state === 'open') return begin(slot);
    pick('case');
    if (state !== slot) setQueue([slot]);
  };

  const out = state === 'shut' || state === 'open' || state === 'card' ? null : state;
  // With something out, the only way on is to put it back
  const atCase = state === 'shut' || state === 'open';
  const reading = out ?? (last && last !== 'card' && move?.clip === `${last}_return` ? last : null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !atCase) pick('case');
      if (!atCase || e.metaKey || e.ctrlKey || e.altKey || e.repeat || move) return;
      const key = e.key.toLowerCase();
      if (key === 'r') setResets((n) => n + 1);
      if (key === (caseOpen ? 'c' : 'o')) pick('case');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Back to where the keyboard was, once the tag is on the shut case again
  const tagButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (state === 'shut' && !move && last === 'about') tagButton.current?.focus({ preventScroll: true });
  }, [state, move, last]);

  return (
    <div className={`briefcase${out ? ' briefcase-dark' : state === 'card' ? ' briefcase-dark briefcase-card' : ''}`}>
      <div ref={backdrop} className="briefcase-backdrop" />
      <h1>{name}</h1>
      <main className="briefcase-stage">
        <Canvas
          frameloop={move ? 'always' : 'demand'}
          shadows="percentage"
          dpr={[1, 2]}
          camera={{ fov: 27, near: 0.05, far: 20 }}
          onPointerMissed={() => !atCase && pick('case')}
          gl={{ toneMapping: NeutralToneMapping }}
        >
          <Reflections />
          <Table />
          <Suspense fallback={null}>
            <Briefcase
              state={state}
              move={move}
              reducedMotion={reducedMotion}
              reading={reading}
              hovered={hovered}
              peeking={peeking}
              swatch={swatch}
              hoveredSwatch={hoveredSwatch}
              resets={resets}
              onMood={setMood}
              onHover={setHovered}
              onPeek={setPeeking}
              onMoved={setMoved}
              onHoverSwatch={setHoveredSwatch}
              onSwatch={setSwatch}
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
          {state === 'shut' && (
            <button
              ref={tagButton}
              type="button"
              className="briefcase-key-button"
              aria-disabled={move !== null}
              onClick={() => pick('about')}
              onFocus={(e) => e.currentTarget.matches(':focus-visible') && setHovered('about')}
              onBlur={() => setHovered(null)}
            >
              Open the {folders.about.tab} tag
            </button>
          )}
          {state === 'skills' && !move && (
            <SkillsPanel at={swatch} onChoose={setSwatch} onHover={setHoveredSwatch} />
          )}
          {!atCase && !move && (
            <button
              type="button"
              className="briefcase-button briefcase-main-button is-return-button"
              aria-keyshortcuts="Escape"
              onClick={() => pick('case')}
            >
              {caseOpen ? 'Return to briefcase' : 'Close tag'} <kbd>Esc</kbd>
            </button>
          )}
          <SideMenu
            slots={SLOTS}
            shown={caseOpen && !out}
            opening={move?.clip === 'open_case'}
            focus={last}
            busy={move !== null}
            onHover={setHovered}
            onVisit={visit}
          />
          {/* Not between putting one thing back and taking out the next */}
          {atCase && queue.length === 0 && (
            <div className="briefcase-buttons">
              {moved && (
                <button
                  type="button"
                  className="briefcase-button is-reset-button"
                  aria-keyshortcuts="R"
                  aria-disabled={move !== null}
                  onClick={() => {
                    if (move) return;
                    setResets((n) => n + 1);
                    // This button is about to go, and would take the keyboard's place with it
                    caseButton.current?.focus({ preventScroll: true });
                  }}
                >
                  Reset view <kbd>R</kbd>
                </button>
              )}
              <button
                ref={caseButton}
                type="button"
                className={`briefcase-button${caseOpen ? '' : ' briefcase-main-button is-open-button'}`}
                aria-keyshortcuts={caseOpen ? 'C' : 'O'}
                aria-disabled={move !== null}
                onClick={() => pick('case')}
                onPointerEnter={() => setPeeking(true)}
                onPointerLeave={() => setPeeking(false)}
                onFocus={(e) => e.currentTarget.matches(':focus-visible') && setPeeking(true)}
                onBlur={() => setPeeking(false)}
              >
                {caseOpen ? 'Close' : 'Open'} briefcase <kbd>{caseOpen ? 'C' : 'O'}</kbd>
              </button>
            </div>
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
